import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { toNumber } from "../lib/serializers.js";
import { buildWhatsAppOrderMessage, buildWhatsAppUrl } from "../services/whatsapp.service.js";
import { getStoreSettingsMap } from "./settings.routes.js";

const checkoutSchema = z.object({
  customerFirstName: z
    .string()
    .trim()
    .min(2, "Ingresá tu nombre (mínimo 2 caracteres)")
    .max(100),
  customerLastName: z
    .string()
    .trim()
    .min(2, "Ingresá tu apellido (mínimo 2 caracteres)")
    .max(100),
  customerPhone: z.string().trim().max(50).nullable().optional(),
  customerNotes: z.string().trim().max(1000).nullable().optional(),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .min(1, "El carrito no puede estar vacío"),
});

export function createCheckoutRouter(db: PrismaClient): Router {
  const router = Router();

  const checkoutLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Realizaste demasiados intentos en poco tiempo. Probá en unos minutos." },
  });

  router.post(
    "/whatsapp",
    checkoutLimiter,
    asyncHandler(async (req, res) => {
      const data = checkoutSchema.parse(req.body);

      const consolidated = new Map<number, number>();
      for (const item of data.items) {
        consolidated.set(item.productId, (consolidated.get(item.productId) ?? 0) + item.quantity);
      }

      const productIds = Array.from(consolidated.keys());
      const products = await db.product.findMany({
        where: { id: { in: productIds } },
      });

      const productById = new Map(products.map((p) => [p.id, p]));
      const preparedItems: Array<{
        productId: number;
        productName: string;
        unitPrice: number;
        quantity: number;
        subtotal: number;
      }> = [];

      let totalAmount = 0;

      for (const [productId, quantity] of consolidated.entries()) {
        const product = productById.get(productId);
        if (!product || !product.isActive) {
          throw new HttpError(400, "Uno de los productos del carrito ya no está disponible.");
        }
        if (!product.isAvailable) {
          throw new HttpError(400, `El producto "${product.name}" no está disponible actualmente.`);
        }

        const unitPrice = toNumber(product.price);
        const subtotal = Number((unitPrice * quantity).toFixed(2));
        totalAmount = Number((totalAmount + subtotal).toFixed(2));

        preparedItems.push({
          productId: product.id,
          productName: product.name,
          unitPrice,
          quantity,
          subtotal,
        });
      }

      const customerFullName = `${data.customerFirstName} ${data.customerLastName}`.trim();
      const settings = await getStoreSettingsMap(db);

      const whatsappMessage = buildWhatsAppOrderMessage({
        storeName: settings.storeName,
        customerFullName,
        customerPhone: data.customerPhone,
        customerNotes: data.customerNotes,
        items: preparedItems,
        totalAmount,
      });

      const whatsappUrl = buildWhatsAppUrl(settings.whatsappSalesPhone, whatsappMessage);

      res.status(200).json({
        customerName: customerFullName,
        totalAmount,
        items: preparedItems,
        whatsappUrl,
        whatsappMessage,
      });
    })
  );

  return router;
}
