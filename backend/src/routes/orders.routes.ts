import { Router } from "express";
import rateLimit from "express-rate-limit";
import crypto from "node:crypto";
import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler, HttpError } from "../middlewares/errorHandler.js";
import { requireAdmin } from "../middlewares/auth.js";
import { toNumber } from "../lib/serializers.js";
import { buildWhatsAppOrderMessage, buildWhatsAppUrl } from "../services/whatsapp.service.js";
import { getStoreSettingsMap } from "./settings.routes.js";

export const ORDER_STATUSES = [
  "PENDING_WHATSAPP",
  "CONFIRMED",
  "PREPARING",
  "COMPLETED",
  "CANCELLED",
] as const;

const createOrderSchema = z.object({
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
  deliveryMethod: z.enum(["A_CONVENIR", "RETIRO", "ENVIO"]).default("A_CONVENIR"),
  deliveryAddress: z.string().trim().max(300).nullable().optional(),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .min(1, "El carrito no puede estar vacío"),
});

const updateStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `DM-${y}${m}${d}-${suffix}`;
}

export function createOrdersRouter(db: PrismaClient): Router {
  const router = Router();

  const createOrderLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Realizaste demasiados pedidos en poco tiempo. Intentá nuevamente en unos minutos." },
  });

  router.post(
    "/",
    createOrderLimiter,
    asyncHandler(async (req, res) => {
      const data = createOrderSchema.parse(req.body);

      const consolidated = new Map<number, number>();
      for (const item of data.items) {
        consolidated.set(item.productId, (consolidated.get(item.productId) ?? 0) + item.quantity);
      }

      const productIds = Array.from(consolidated.keys());
      const products = await db.product.findMany({
        where: { id: { in: productIds } },
        include: { category: { select: { name: true } } },
      });

      const productById = new Map(products.map((p) => [p.id, p]));
      const preparedItems: Array<{
        productId: number;
        productName: string;
        categoryName: string;
        unitPrice: number;
        quantity: number;
        subtotal: number;
      }> = [];

      let totalAmount = 0;

      for (const [productId, quantity] of consolidated.entries()) {
        const product = productById.get(productId);
        if (!product || !product.isActive) {
          throw new HttpError(400, "Uno de los productos del carrito ya no está disponible en la tienda.");
        }
        if (!product.isAvailable) {
          throw new HttpError(400, `El producto "${product.name}" figura momentáneamente sin disponibilidad.`);
        }

        const unitPrice = toNumber(product.price);
        const subtotal = Number((unitPrice * quantity).toFixed(2));
        totalAmount = Number((totalAmount + subtotal).toFixed(2));

        preparedItems.push({
          productId: product.id,
          productName: product.name,
          categoryName: product.category.name,
          unitPrice,
          quantity,
          subtotal,
        });
      }

      const customerFullName = `${data.customerFirstName} ${data.customerLastName}`.trim();
      const orderNumber = generateOrderNumber();
      const settings = await getStoreSettingsMap(db);

      const whatsappMessage = buildWhatsAppOrderMessage({
        storeName: settings.storeName,
        orderNumber,
        customerFullName,
        customerPhone: data.customerPhone,
        deliveryMethod: data.deliveryMethod,
        deliveryAddress: data.deliveryAddress,
        customerNotes: data.customerNotes,
        items: preparedItems,
        totalAmount,
      });

      const whatsappUrl = buildWhatsAppUrl(settings.whatsappSalesPhone, whatsappMessage);

      const createdOrder = await db.order.create({
        data: {
          orderNumber,
          customerFirstName: data.customerFirstName,
          customerLastName: data.customerLastName,
          customerName: customerFullName,
          customerPhone: data.customerPhone || null,
          customerNotes: data.customerNotes || null,
          deliveryMethod: data.deliveryMethod,
          deliveryAddress: data.deliveryAddress || null,
          status: "PENDING_WHATSAPP",
          totalAmount,
          whatsappMessage,
          items: {
            create: preparedItems.map((item) => ({
              productId: item.productId,
              productName: item.productName,
              categoryName: item.categoryName,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              subtotal: item.subtotal,
            })),
          },
        },
        include: { items: true },
      });

      res.status(201).json({
        order: {
          id: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          customerName: createdOrder.customerName,
          status: createdOrder.status,
          totalAmount: toNumber(createdOrder.totalAmount),
          createdAt: createdOrder.createdAt,
          items: createdOrder.items.map((item) => ({
            ...item,
            unitPrice: toNumber(item.unitPrice),
            subtotal: toNumber(item.subtotal),
          })),
        },
        whatsappUrl,
        whatsappMessage,
      });
    })
  );

  router.get(
    "/",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

      const where = {
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { orderNumber: { contains: search } },
                { customerName: { contains: search } },
              ],
            }
          : {}),
      };

      const [total, orders] = await Promise.all([
        db.order.count({ where }),
        db.order.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * limit,
          take: limit,
          include: { items: true },
        }),
      ]);

      res.json({
        orders: orders.map((order) => ({
          ...order,
          totalAmount: toNumber(order.totalAmount),
          items: order.items.map((item) => ({
            ...item,
            unitPrice: toNumber(item.unitPrice),
            subtotal: toNumber(item.subtotal),
          })),
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    })
  );

  router.patch(
    "/:id/status",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de pedido inválido");
      }

      const { status } = updateStatusSchema.parse(req.body);
      const existing = await db.order.findUnique({ where: { id } });
      if (!existing) {
        throw new HttpError(404, "Pedido no encontrado");
      }

      const updated = await db.order.update({
        where: { id },
        data: { status },
        include: { items: true },
      });

      res.json({
        order: {
          ...updated,
          totalAmount: toNumber(updated.totalAmount),
          items: updated.items.map((item) => ({
            ...item,
            unitPrice: toNumber(item.unitPrice),
            subtotal: toNumber(item.subtotal),
          })),
        },
      });
    })
  );

  router.delete(
    "/:id",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, "ID de pedido inválido");
      }

      const existing = await db.order.findUnique({ where: { id } });
      if (!existing) {
        throw new HttpError(404, "Pedido no encontrado");
      }

      await db.order.delete({ where: { id } });
      res.json({ message: "Pedido eliminado correctamente" });
    })
  );

  return router;
}
