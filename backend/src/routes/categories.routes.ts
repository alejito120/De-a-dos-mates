import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { requireAdmin, hasValidAdminToken } from "../middlewares/auth.js";
import { categoryAttributeSchemaArray } from "../schemas/attributeSchema.js";
import { ensureUniqueSlug } from "../lib/slug.js";
import { serializeCategory } from "../lib/serializers.js";

const categoryPayloadSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  attributeSchema: categoryAttributeSchemaArray.default([]),
});

export function createCategoriesRouter(db: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const includeInactive = req.query.includeInactive === "true" && hasValidAdminToken(req);
      const categories = await db.category.findMany({
        where: includeInactive ? undefined : { isActive: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        include: {
          _count: { select: { products: true } },
        },
      });

      res.json({ categories: categories.map(serializeCategory) });
    })
  );

  router.get(
    "/:slug",
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug);
      const category = await db.category.findUnique({
        where: { slug },
        include: { _count: { select: { products: true } } },
      });
      if (!category || !category.isActive) {
        throw new HttpError(404, "Categoría no encontrada");
      }
      res.json({ category: serializeCategory(category) });
    })
  );

  router.post(
    "/",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = categoryPayloadSchema.parse(req.body);
      const slug = await ensureUniqueSlug(data.slug || data.name, async (candidate) => {
        const existing = await db.category.findUnique({ where: { slug: candidate } });
        return Boolean(existing);
      });

      const created = await db.category.create({
        data: {
          name: data.name,
          slug,
          description: data.description ?? null,
          imageUrl: data.imageUrl ?? null,
          displayOrder: data.displayOrder,
          isActive: data.isActive,
          attributeSchema: JSON.stringify(data.attributeSchema),
        },
        include: { _count: { select: { products: true } } },
      });

      res.status(201).json({ category: serializeCategory(created) });
    })
  );

  router.put(
    "/:id",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de categoría inválido");
      }

      const existing = await db.category.findUnique({ where: { id } });
      if (!existing) {
        throw new HttpError(404, "Categoría no encontrada");
      }

      const data = categoryPayloadSchema.parse(req.body);
      const slug =
        data.slug && data.slug !== existing.slug
          ? await ensureUniqueSlug(data.slug, async (candidate) => {
              const found = await db.category.findUnique({ where: { slug: candidate } });
              return Boolean(found && found.id !== id);
            })
          : existing.slug;

      const updated = await db.category.update({
        where: { id },
        data: {
          name: data.name,
          slug,
          description: data.description ?? null,
          imageUrl: data.imageUrl ?? null,
          displayOrder: data.displayOrder,
          isActive: data.isActive,
          attributeSchema: JSON.stringify(data.attributeSchema),
        },
        include: { _count: { select: { products: true } } },
      });

      res.json({ category: serializeCategory(updated) });
    })
  );

  router.delete(
    "/:id",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de categoría inválido");
      }

      const existing = await db.category.findUnique({
        where: { id },
        include: { _count: { select: { products: true } } },
      });
      if (!existing) {
        throw new HttpError(404, "Categoría no encontrada");
      }

      if (existing._count.products > 0) {
        throw new HttpError(
          409,
          `No podés eliminar "${existing.name}" porque tiene ${existing._count.products} producto(s) asociado(s). Reasigná o eliminá esos productos primero.`
        );
      }

      await db.category.delete({ where: { id } });
      res.json({ message: "Categoría eliminada correctamente" });
    })
  );

  return router;
}
