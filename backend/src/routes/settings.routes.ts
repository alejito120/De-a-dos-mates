import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";
import { getStoreCache } from "../lib/cache.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { requireAdmin } from "../middlewares/auth.js";
import { normalizeWhatsAppPhone } from "../services/whatsapp.service.js";

const updateSettingsSchema = z.object({
  whatsappSalesPhone: z
    .string()
    .trim()
    .min(8, "Ingresá un número de WhatsApp válido con código de país")
    .max(30),
  storeName: z.string().trim().min(2, "El nombre del emprendimiento es obligatorio").max(120),
});

export async function getStoreSettingsMap(db: PrismaClient): Promise<{
  whatsappSalesPhone: string;
  storeName: string;
}> {
  const cache = getStoreCache(db);
  return cache.getOrLoad("settings:public", async () => {
    const rows = await db.storeSetting.findMany({
      where: { key: { in: ["whatsapp_sales_phone", "store_name"] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      whatsappSalesPhone: map.get("whatsapp_sales_phone") || env.DEFAULT_WHATSAPP_PHONE,
      storeName: map.get("store_name") || env.STORE_NAME,
    };
  });
}

export function createSettingsRouter(db: PrismaClient): Router {
  const router = Router();

  router.get(
    "/public",
    asyncHandler(async (_req, res) => {
      const settings = await getStoreSettingsMap(db);
      res.json(settings);
    })
  );

  router.get(
    "/",
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const settings = await getStoreSettingsMap(db);
      res.json(settings);
    })
  );

  router.put(
    "/",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = updateSettingsSchema.parse(req.body);
      const cleanPhone = normalizeWhatsAppPhone(data.whatsappSalesPhone);

      await db.storeSetting.upsert({
        where: { key: "whatsapp_sales_phone" },
        update: { value: cleanPhone },
        create: { key: "whatsapp_sales_phone", value: cleanPhone },
      });

      await db.storeSetting.upsert({
        where: { key: "store_name" },
        update: { value: data.storeName },
        create: { key: "store_name", value: data.storeName },
      });

      getStoreCache(db).invalidatePrefix("settings:");

      res.json({
        whatsappSalesPhone: cleanPhone,
        storeName: data.storeName,
      });
    })
  );

  return router;
}
