import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { serializeCategory } from "../lib/serializers.js";

export function createCategoriesRouter(db: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (_req, res) => {
      const categories = await db.category.findMany({
        where: { isActive: true },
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

  return router;
}
