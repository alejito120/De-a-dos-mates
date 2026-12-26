import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { getStoreCache } from "../lib/cache.js";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { serializeCategory } from "../lib/serializers.js";

export async function loadActiveCategories(db: PrismaClient) {
  const cache = getStoreCache(db);
  return cache.getOrLoad("categories:active", async () => {
    const categories = await db.category.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { products: true } },
      },
    });
    return categories.map(serializeCategory);
  });
}

export function createCategoriesRouter(db: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (_req, res) => {
      const categories = await loadActiveCategories(db);
      res.json({ categories });
    })
  );

  router.get(
    "/:slug",
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug);
      const categories = await loadActiveCategories(db);
      const category = categories.find((c) => c.slug === slug);
      if (!category) {
        throw new HttpError(404, "Categoría no encontrada");
      }
      res.json({ category });
    })
  );

  return router;
}
