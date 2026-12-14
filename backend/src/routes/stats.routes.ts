import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { requireAdmin } from "../middlewares/auth.js";
import { toNumber } from "../lib/serializers.js";

function resolveDateRange(
  period: string,
  fromStr?: string,
  toStr?: string
): { gte?: Date; lte?: Date } | undefined {
  if (fromStr || toStr) {
    const range: { gte?: Date; lte?: Date } = {};
    if (fromStr) {
      const fromDate = new Date(fromStr);
      if (!Number.isNaN(fromDate.getTime())) range.gte = fromDate;
    }
    if (toStr) {
      const toDate = new Date(toStr);
      if (!Number.isNaN(toDate.getTime())) {
        toDate.setHours(23, 59, 59, 999);
        range.lte = toDate;
      }
    }
    return Object.keys(range).length > 0 ? range : undefined;
  }

  const now = new Date();
  const daysMap: Record<string, number> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
  };
  const days = daysMap[period];
  if (!days) return undefined;

  const start = new Date(now);
  start.setDate(start.getDate() - days);
  start.setHours(0, 0, 0, 0);
  return { gte: start };
}

export function createStatsRouter(db: PrismaClient): Router {
  const router = Router();

  router.get(
    "/",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const period = typeof req.query.period === "string" ? req.query.period : "30d";
      const from = typeof req.query.from === "string" ? req.query.from : undefined;
      const to = typeof req.query.to === "string" ? req.query.to : undefined;
      const excludeCancelled = req.query.excludeCancelled !== "false";
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

      const dateFilter = resolveDateRange(period, from, to);

      const allOrdersInPeriod = await db.order.findMany({
        where: dateFilter ? { createdAt: dateFilter } : undefined,
        include: { items: true },
        orderBy: { createdAt: "desc" },
      });

      const byStatus: Record<string, number> = {
        PENDING_WHATSAPP: 0,
        CONFIRMED: 0,
        PREPARING: 0,
        COMPLETED: 0,
        CANCELLED: 0,
      };

      for (const order of allOrdersInPeriod) {
        byStatus[order.status] = (byStatus[order.status] ?? 0) + 1;
      }

      const activeOrders = excludeCancelled
        ? allOrdersInPeriod.filter((o) => o.status !== "CANCELLED")
        : allOrdersInPeriod;

      let totalUnits = 0;
      let totalEstimatedAmount = 0;

      const productMap = new Map<
        string,
        {
          productId: number | null;
          productName: string;
          categoryName: string;
          totalUnits: number;
          orderIds: Set<number>;
          totalAmount: number;
        }
      >();

      const categoryMap = new Map<
        string,
        {
          categoryName: string;
          totalUnits: number;
          orderIds: Set<number>;
          totalAmount: number;
        }
      >();

      for (const order of activeOrders) {
        totalEstimatedAmount = Number(
          (totalEstimatedAmount + toNumber(order.totalAmount)).toFixed(2)
        );

        for (const item of order.items) {
          totalUnits += item.quantity;
          const itemSubtotal = toNumber(item.subtotal);

          const productKey =
            item.productId !== null
              ? `id:${item.productId}`
              : `name:${item.productName}|${item.categoryName}`;

          let prodAgg = productMap.get(productKey);
          if (!prodAgg) {
            prodAgg = {
              productId: item.productId,
              productName: item.productName,
              categoryName: item.categoryName,
              totalUnits: 0,
              orderIds: new Set<number>(),
              totalAmount: 0,
            };
            productMap.set(productKey, prodAgg);
          }
          prodAgg.totalUnits += item.quantity;
          prodAgg.orderIds.add(order.id);
          prodAgg.totalAmount = Number((prodAgg.totalAmount + itemSubtotal).toFixed(2));

          let catAgg = categoryMap.get(item.categoryName);
          if (!catAgg) {
            catAgg = {
              categoryName: item.categoryName,
              totalUnits: 0,
              orderIds: new Set<number>(),
              totalAmount: 0,
            };
            categoryMap.set(item.categoryName, catAgg);
          }
          catAgg.totalUnits += item.quantity;
          catAgg.orderIds.add(order.id);
          catAgg.totalAmount = Number((catAgg.totalAmount + itemSubtotal).toFixed(2));
        }
      }

      const topProducts = Array.from(productMap.values())
        .map((p) => ({
          productId: p.productId,
          productName: p.productName,
          categoryName: p.categoryName,
          totalUnits: p.totalUnits,
          orderCount: p.orderIds.size,
          totalAmount: p.totalAmount,
          isDeleted: p.productId === null,
        }))
        .sort(
          (a, b) =>
            b.totalUnits - a.totalUnits ||
            b.orderCount - a.orderCount ||
            b.totalAmount - a.totalAmount
        )
        .slice(0, limit);

      const byCategory = Array.from(categoryMap.values())
        .map((c) => ({
          categoryName: c.categoryName,
          totalUnits: c.totalUnits,
          orderCount: c.orderIds.size,
          totalAmount: c.totalAmount,
        }))
        .sort((a, b) => b.totalUnits - a.totalUnits || b.totalAmount - a.totalAmount);

      const totalOrders = activeOrders.length;
      const averageOrderValue =
        totalOrders > 0 ? Number((totalEstimatedAmount / totalOrders).toFixed(2)) : 0;

      res.json({
        filters: { period, excludeCancelled },
        summary: {
          totalOrders,
          totalUnits,
          totalEstimatedAmount,
          averageOrderValue,
        },
        topProducts,
        byCategory,
        byStatus,
      });
    })
  );

  return router;
}
