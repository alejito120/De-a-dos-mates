import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { requireAdmin, hasValidAdminToken } from "../middlewares/auth.js";
import { uploadProductImages } from "../middlewares/upload.js";
import { deleteStoredImage, uploadProductImage } from "../lib/storage.js";
import {
  parseAttributeSchemaJson,
  validateAttributesAgainstSchema,
} from "../schemas/attributeSchema.js";
import { ensureUniqueSlug } from "../lib/slug.js";
import { serializeProduct } from "../lib/serializers.js";
import { getStoreCache } from "../lib/cache.js";
import { env } from "../config/env.js";
import { loadActiveCategories } from "./categories.routes.js";

type SerializedProduct = ReturnType<typeof serializeProduct>;

interface ProductsSnapshot {
  allList: SerializedProduct[];
  activeList: SerializedProduct[];
  bySlug: Map<string, SerializedProduct>;
}

export async function loadActiveProductsSnapshot(
  db: PrismaClient
): Promise<ProductsSnapshot> {
  const cache = getStoreCache(db);
  return cache.getOrLoad("products:all", async () => {
    const raw = await db.product.findMany({
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      include: {
        category: {
          select: { id: true, name: true, slug: true, attributeSchema: true },
        },
        images: {
          orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
        },
      },
    });
    const allList = raw.map(serializeProduct);
    const activeList = allList.filter((p) => p.isActive);
    const bySlug = new Map(allList.map((p) => [p.slug, p]));
    return { allList, activeList, bySlug };
  });
}

function invalidateCatalogCache(db: PrismaClient, includeCategories = false): void {
  const cache = getStoreCache(db);
  cache.invalidatePrefix("products:");
  if (includeCategories) {
    cache.invalidatePrefix("categories:");
  }
  if (env.NODE_ENV !== "test") {
    void loadActiveProductsSnapshot(db).catch(() => {});
    if (includeCategories) {
      void loadActiveCategories(db).catch(() => {});
    }
  }
}

const productStatusPatchSchema = z
  .object({
    isAvailable: z.boolean().optional(),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.isAvailable !== undefined ||
      d.isActive !== undefined ||
      d.isFeatured !== undefined,
    { message: "Enviá al menos un campo de estado para actualizar" }
  );

const productPayloadSchema = z.object({
  categoryId: z.coerce.number().int().positive("Seleccioná una categoría"),
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(180),
  slug: z.string().trim().max(200).optional(),
  sku: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  price: z.coerce.number().positive("El precio debe ser mayor a 0"),
  compareAtPrice: z
    .union([z.coerce.number().positive(), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  attributes: z.record(z.unknown()).default({}),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export function createProductsRouter(db: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const categorySlug = typeof req.query.category === "string" ? req.query.category.trim() : "";
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const featuredOnly = req.query.featured === "true";
      const availableOnly = req.query.available === "true";
      const includeInactive = req.query.includeInactive === "true" && hasValidAdminToken(req);
      const sort = typeof req.query.sort === "string" ? req.query.sort : "newest";
      const minPriceRaw = req.query.minPrice ? Number(req.query.minPrice) : null;
      const maxPriceRaw = req.query.maxPrice ? Number(req.query.maxPrice) : null;
      const minPrice = minPriceRaw !== null && Number.isFinite(minPriceRaw) ? minPriceRaw : null;
      const maxPrice = maxPriceRaw !== null && Number.isFinite(maxPriceRaw) ? maxPriceRaw : null;
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));

      const attrFilters: Array<[string, string]> = [];
      for (const [key, rawVal] of Object.entries(req.query)) {
        if (key.startsWith("attr_") && typeof rawVal === "string" && rawVal.trim() !== "") {
          attrFilters.push([key.slice(5), rawVal.trim()]);
        }
      }

      const snapshot = await loadActiveProductsSnapshot(db);
      const sourceList = includeInactive ? snapshot.allList : snapshot.activeList;
      const searchLower = search.toLowerCase();

      const filtered = sourceList.filter((prod) => {
        if (featuredOnly && !prod.isFeatured) return false;
        if (availableOnly && !prod.isAvailable) return false;
        if (categorySlug && prod.category?.slug !== categorySlug) return false;
        if (minPrice !== null && prod.price < minPrice) return false;
        if (maxPrice !== null && prod.price > maxPrice) return false;
        if (searchLower) {
          const inName = prod.name.toLowerCase().includes(searchLower);
          const inDesc = (prod.description ?? "").toLowerCase().includes(searchLower);
          const inSku = (prod.sku ?? "").toLowerCase().includes(searchLower);
          if (!inName && !inDesc && !inSku) return false;
        }
        if (attrFilters.length > 0) {
          return attrFilters.every(([attrKey, expected]) => {
            const actual = prod.attributes[attrKey];
            if (actual === undefined || actual === null) return false;
            if (typeof actual === "boolean") {
              return String(actual) === expected.toLowerCase();
            }
            return String(actual).toLowerCase() === expected.toLowerCase();
          });
        }
        return true;
      });

      const sorted =
        sort === "price_asc"
          ? [...filtered].sort((a, b) => a.price - b.price)
          : sort === "price_desc"
            ? [...filtered].sort((a, b) => b.price - a.price)
            : sort === "name_asc"
              ? [...filtered].sort((a, b) => a.name.localeCompare(b.name, "es"))
              : filtered;

      const total = sorted.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const offset = (page - 1) * limit;
      const paginated = sorted.slice(offset, offset + limit);

      res.json({
        products: paginated,
        pagination: { page, limit, total, totalPages },
      });
    })
  );

  router.get(
    "/:slug",
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug);
      const snapshot = await loadActiveProductsSnapshot(db);
      const cached = snapshot.bySlug.get(slug);
      if (cached && (cached.isActive || hasValidAdminToken(req))) {
        res.json({ product: cached });
        return;
      }
      throw new HttpError(404, "Producto no encontrado");
    })
  );

  router.post(
    "/",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = productPayloadSchema.parse(req.body);
      if (data.compareAtPrice !== null && data.compareAtPrice <= data.price) {
        throw new HttpError(400, "El precio anterior debe ser mayor al precio actual");
      }

      const category = await db.category.findUnique({ where: { id: data.categoryId } });
      if (!category) {
        throw new HttpError(404, "La categoría seleccionada no existe");
      }

      const schema = parseAttributeSchemaJson(category.attributeSchema);
      const attrValidation = validateAttributesAgainstSchema(data.attributes, schema);
      if (!attrValidation.ok) {
        throw new HttpError(400, "Atributos del producto inválidos", attrValidation.errors);
      }

      const slug = await ensureUniqueSlug(data.slug || data.name, async (candidate) => {
        const existing = await db.product.findUnique({ where: { slug: candidate } });
        return Boolean(existing);
      });

      const sku =
        data.sku && data.sku.trim() !== ""
          ? data.sku.trim()
          : `PROD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

      const created = await db.product.create({
        data: {
          categoryId: data.categoryId,
          name: data.name,
          slug,
          sku,
          description: data.description || null,
          price: data.price,
          compareAtPrice: data.compareAtPrice,
          attributes: JSON.stringify(attrValidation.data),
          isAvailable: data.isAvailable,
          isFeatured: data.isFeatured,
          isActive: data.isActive,
        },
        include: {
          category: { select: { id: true, name: true, slug: true, attributeSchema: true } },
          images: true,
        },
      });

      invalidateCatalogCache(db, true);
      res.status(201).json({ product: serializeProduct(created) });
    })
  );

  router.put(
    "/:id",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de producto inválido");
      }

      const existing = await db.product.findUnique({ where: { id } });
      if (!existing) {
        throw new HttpError(404, "Producto no encontrado");
      }

      const data = productPayloadSchema.parse(req.body);
      if (data.compareAtPrice !== null && data.compareAtPrice <= data.price) {
        throw new HttpError(400, "El precio anterior debe ser mayor al precio actual");
      }

      const category = await db.category.findUnique({ where: { id: data.categoryId } });
      if (!category) {
        throw new HttpError(404, "La categoría seleccionada no existe");
      }

      const schema = parseAttributeSchemaJson(category.attributeSchema);
      const attrValidation = validateAttributesAgainstSchema(data.attributes, schema);
      if (!attrValidation.ok) {
        throw new HttpError(400, "Atributos del producto inválidos", attrValidation.errors);
      }

      const slug =
        data.slug && data.slug !== existing.slug
          ? await ensureUniqueSlug(data.slug, async (candidate) => {
              const found = await db.product.findUnique({ where: { slug: candidate } });
              return Boolean(found && found.id !== id);
            })
          : existing.slug;

      const updated = await db.product.update({
        where: { id },
        data: {
          categoryId: data.categoryId,
          name: data.name,
          slug,
          sku: data.sku !== undefined ? data.sku || null : existing.sku,
          description: data.description || null,
          price: data.price,
          compareAtPrice: data.compareAtPrice,
          attributes: JSON.stringify(attrValidation.data),
          isAvailable: data.isAvailable,
          isFeatured: data.isFeatured,
          isActive: data.isActive,
        },
        include: {
          category: { select: { id: true, name: true, slug: true, attributeSchema: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
        },
      });

      invalidateCatalogCache(db, true);
      res.json({ product: serializeProduct(updated) });
    })
  );

  router.patch(
    "/:id/status",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de producto inválido");
      }

      const patch = productStatusPatchSchema.parse(req.body);

      try {
        const updated = await db.product.update({
          where: { id },
          data: {
            ...(patch.isAvailable !== undefined ? { isAvailable: patch.isAvailable } : {}),
            ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
            ...(patch.isFeatured !== undefined ? { isFeatured: patch.isFeatured } : {}),
          },
          select: {
            id: true,
            isAvailable: true,
            isActive: true,
            isFeatured: true,
            updatedAt: true,
          },
        });

        invalidateCatalogCache(db);
        res.json({ product: updated });
      } catch (err) {
        if (
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: string }).code === "P2025"
        ) {
          throw new HttpError(404, "Producto no encontrado");
        }
        throw err;
      }
    })
  );

  router.delete(
    "/:id",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de producto inválido");
      }

      const existing = await db.product.findUnique({
        where: { id },
        include: { images: true },
      });
      if (!existing) {
        throw new HttpError(404, "Producto no encontrado");
      }

      await db.product.delete({ where: { id } });

      for (const img of existing.images) {
        await deleteStoredImage(img.url);
      }

      invalidateCatalogCache(db, true);
      res.json({ message: "Producto eliminado correctamente" });
    })
  );

  router.post(
    "/:id/images",
    requireAdmin,
    uploadProductImages.array("images", 3),
    asyncHandler(async (req, res) => {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];

      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de producto inválido");
      }

      const product = await db.product.findUnique({
        where: { id },
        include: { images: { orderBy: { displayOrder: "asc" } } },
      });
      if (!product) {
        throw new HttpError(404, "Producto no encontrado");
      }

      if (files.length === 0) {
        throw new HttpError(400, "Seleccioná al menos una imagen para subir");
      }

      if (product.images.length + files.length > 3) {
        throw new HttpError(400, "Cada producto puede tener como máximo 3 fotos");
      }

      const rawPrimaryIndex =
        req.body && req.body.primaryIndex !== undefined && req.body.primaryIndex !== ""
          ? Number(req.body.primaryIndex)
          : null;
      const validPrimaryIndex =
        rawPrimaryIndex !== null &&
        Number.isInteger(rawPrimaryIndex) &&
        rawPrimaryIndex >= 0 &&
        rawPrimaryIndex < files.length
          ? rawPrimaryIndex
          : null;

      if (validPrimaryIndex !== null && product.images.length > 0) {
        await db.productImage.updateMany({
          where: { productId: id },
          data: { isPrimary: false },
        });
      }

      const hasPrimary = validPrimaryIndex !== null || product.images.some((img) => img.isPrimary);
      let nextOrder = product.images.length;

      const uploadedUrls: string[] = [];
      const createdImages = [];
      try {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const url = await uploadProductImage(file.buffer, file.originalname, file.mimetype);
          uploadedUrls.push(url);
          const isPrimary =
            validPrimaryIndex !== null ? i === validPrimaryIndex : !hasPrimary && i === 0;
          const created = await db.productImage.create({
            data: {
              productId: id,
              url,
              altText: product.name,
              isPrimary,
              displayOrder: nextOrder++,
            },
          });
          createdImages.push(created);
        }
      } catch (err) {
        await Promise.all(uploadedUrls.map((url) => deleteStoredImage(url)));
        throw err;
      }

      invalidateCatalogCache(db);
      res.status(201).json({ images: createdImages });
    })
  );

  router.delete(
    "/:id/images/:imageId",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const productId = Number(req.params.id);
      const imageId = Number(req.params.imageId);
      if (!Number.isInteger(productId) || !Number.isInteger(imageId)) {
        throw new HttpError(400, "Identificadores inválidos");
      }

      const image = await db.productImage.findUnique({ where: { id: imageId } });
      if (!image || image.productId !== productId) {
        throw new HttpError(404, "Imagen no encontrada");
      }

      const totalImages = await db.productImage.count({ where: { productId } });
      if (totalImages <= 1) {
        throw new HttpError(400, "El producto debe tener al menos una foto. Subí otra antes de eliminar esta.");
      }

      await db.productImage.delete({ where: { id: imageId } });
      await deleteStoredImage(image.url);

      if (image.isPrimary) {
        const nextImage = await db.productImage.findFirst({
          where: { productId },
          orderBy: { displayOrder: "asc" },
        });
        if (nextImage) {
          await db.productImage.update({
            where: { id: nextImage.id },
            data: { isPrimary: true },
          });
        }
      }

      invalidateCatalogCache(db);
      res.json({ message: "Imagen eliminada" });
    })
  );

  router.patch(
    "/:id/images/:imageId/primary",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const productId = Number(req.params.id);
      const imageId = Number(req.params.imageId);
      if (!Number.isInteger(productId) || !Number.isInteger(imageId)) {
        throw new HttpError(400, "Identificadores inválidos");
      }

      const image = await db.productImage.findUnique({ where: { id: imageId } });
      if (!image || image.productId !== productId) {
        throw new HttpError(404, "Imagen no encontrada");
      }

      await db.productImage.updateMany({
        where: { productId },
        data: { isPrimary: false },
      });

      const updated = await db.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
      });

      invalidateCatalogCache(db);
      res.json({ image: updated });
    })
  );

  return router;
}
