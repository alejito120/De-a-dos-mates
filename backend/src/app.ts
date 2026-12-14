import express from "express";
import cors from "cors";
import helmet from "helmet";
import type { PrismaClient } from "@prisma/client";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { createHealthRouter } from "./routes/health.routes.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createCategoriesRouter } from "./routes/categories.routes.js";
import { createProductsRouter } from "./routes/products.routes.js";
import { createOrdersRouter } from "./routes/orders.routes.js";
import { createStatsRouter } from "./routes/stats.routes.js";
import { createSettingsRouter } from "./routes/settings.routes.js";

export function createApp(db: PrismaClient = prisma) {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(",").map((o) => o.trim());

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
          cb(null, true);
          return;
        }
        cb(new Error("Origen no permitido por CORS"));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));

  app.use("/uploads", express.static(env.UPLOAD_DIR));

  app.use("/api/health", createHealthRouter(db));
  app.use("/api/auth", createAuthRouter(db));
  app.use("/api/categories", createCategoriesRouter(db));
  app.use("/api/products", createProductsRouter(db));
  app.use("/api/orders", createOrdersRouter(db));
  app.use("/api/stats", createStatsRouter(db));
  app.use("/api/settings", createSettingsRouter(db));

  app.use((_req, res) => {
    res.status(404).json({ error: "Ruta no encontrada" });
  });

  app.use(errorHandler);

  return app;
}
