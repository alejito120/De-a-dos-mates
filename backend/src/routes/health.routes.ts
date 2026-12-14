import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler } from "../middlewares/errorHandler.js";

export function createHealthRouter(db: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    asyncHandler(async (_req, res) => {
      await db.$queryRaw`SELECT 1`;
      res.json({ status: "ok", timestamp: new Date().toISOString() });
    })
  );

  return router;
}
