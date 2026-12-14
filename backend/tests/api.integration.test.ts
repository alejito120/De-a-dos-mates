import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { PrismaClient } from "@prisma/client";
import { createApp } from "../src/app.js";
import { signAdminToken } from "../src/middlewares/auth.js";

function createMockPrisma() {
  const sampleCategory = {
    id: 1,
    name: "Yerbas",
    slug: "yerbas",
    description: "Yerbas seleccionadas",
    imageUrl: null,
    attributeSchema: JSON.stringify([
      { key: "marca", label: "Marca", type: "select", required: true, allowCustom: true, options: ["Baldo"] },
      { key: "tipoPalo", label: "Molienda / Palo", type: "select", required: true, allowCustom: false, options: ["Despalada", "Con palo"] },
    ]),
    displayOrder: 1,
    isActive: true,
    _count: { products: 1 },
  };

  const sampleProduct = {
    id: 10,
    categoryId: 1,
    name: "Yerba Baldo 1kg Despalada",
    slug: "yerba-baldo-1kg-despalada",
    sku: "YER-BAL-1KG",
    description: "Yerba despalada",
    price: 11200,
    compareAtPrice: null,
    attributes: JSON.stringify({ marca: "Baldo", tipoPalo: "Despalada" }),
    isAvailable: true,
    isFeatured: true,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    category: sampleCategory,
    images: [],
  };

  const mockOrders = [
    {
      id: 1,
      orderNumber: "DM-20261214-0001",
      customerFirstName: "Ana",
      customerLastName: "García",
      customerName: "Ana García",
      status: "CONFIRMED",
      totalAmount: 22400,
      createdAt: new Date(),
      items: [
        {
          id: 1,
          orderId: 1,
          productId: 10,
          productName: "Yerba Baldo 1kg Despalada",
          categoryName: "Yerbas",
          unitPrice: 11200,
          quantity: 2,
          subtotal: 22400,
        },
      ],
    },
    {
      id: 2,
      orderNumber: "DM-20261214-0002",
      customerFirstName: "Lucas",
      customerLastName: "Méndez",
      customerName: "Lucas Méndez",
      status: "CANCELLED",
      totalAmount: 11200,
      createdAt: new Date(),
      items: [
        {
          id: 2,
          orderId: 2,
          productId: 10,
          productName: "Yerba Baldo 1kg Despalada",
          categoryName: "Yerbas",
          unitPrice: 11200,
          quantity: 1,
          subtotal: 11200,
        },
      ],
    },
  ];

  const db = {
    $queryRaw: vi.fn().mockResolvedValue([1]),
    storeSetting: {
      findMany: vi.fn().mockResolvedValue([
        { key: "whatsapp_sales_phone", value: "5493413633233" },
        { key: "store_name", value: "De a dos mates" },
      ]),
    },
    category: {
      findMany: vi.fn().mockResolvedValue([sampleCategory]),
    },
    product: {
      findMany: vi.fn().mockResolvedValue([sampleProduct]),
    },
    order: {
      create: vi.fn().mockImplementation(async ({ data }) => ({
        id: 99,
        ...data,
        createdAt: new Date(),
        items: data.items.create.map((it: Record<string, unknown>, idx: number) => ({
          id: idx + 1,
          orderId: 99,
          ...it,
        })),
      })),
      findMany: vi.fn().mockResolvedValue(mockOrders),
    },
  };

  return db as unknown as PrismaClient;
}

describe("API integration", () => {
  it("blocks unauthenticated access to admin CRUD and stats", async () => {
    const app = createApp(createMockPrisma());

    const prodPost = await request(app).post("/api/products").send({ name: "Test" });
    expect(prodPost.status).toBe(401);

    const statsGet = await request(app).get("/api/stats");
    expect(statsGet.status).toBe(401);
  });

  it("requires customerFirstName and customerLastName when creating WhatsApp order", async () => {
    const app = createApp(createMockPrisma());

    const missingName = await request(app)
      .post("/api/orders")
      .send({
        items: [{ productId: 10, quantity: 2 }],
      });

    expect(missingName.status).toBe(400);
  });

  it("creates order, ignores client price, and returns WhatsApp link", async () => {
    const app = createApp(createMockPrisma());

    const res = await request(app)
      .post("/api/orders")
      .send({
        customerFirstName: "María",
        customerLastName: "López",
        items: [{ productId: 10, quantity: 3 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.order.customerName).toBe("María López");
    expect(res.body.order.totalAmount).toBe(33600);
    expect(res.body.whatsappUrl).toContain("https://wa.me/5493413633233?text=");
    expect(res.body.whatsappMessage).toContain("Nombre y Apellido: María López");
    expect(res.body.whatsappMessage).toContain("3x Yerba Baldo 1kg Despalada");
  });

  it("returns most requested products in /api/stats for admin", async () => {
    const app = createApp(createMockPrisma());
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const res = await request(app)
      .get("/api/stats?period=30d")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.summary.totalOrders).toBe(1);
    expect(res.body.summary.totalUnits).toBe(2);
    expect(res.body.topProducts[0]).toMatchObject({
      productName: "Yerba Baldo 1kg Despalada",
      categoryName: "Yerbas",
      totalUnits: 2,
      orderCount: 1,
    });
    expect(res.body.byStatus.CANCELLED).toBe(1);
  });
});
