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
  };

  return db as unknown as PrismaClient;
}

describe("API integration", () => {
  it("blocks unauthenticated access to admin product CRUD", async () => {
    const app = createApp(createMockPrisma());

    const prodPost = await request(app).post("/api/products").send({ name: "Test" });
    expect(prodPost.status).toBe(401);
  });

  it("removes category creation, orders, and stats routes (404)", async () => {
    const app = createApp(createMockPrisma());
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const catPost = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Nueva" });
    expect(catPost.status).toBe(404);

    const ordersGet = await request(app)
      .get("/api/orders")
      .set("Authorization", `Bearer ${token}`);
    expect(ordersGet.status).toBe(404);

    const statsGet = await request(app)
      .get("/api/stats")
      .set("Authorization", `Bearer ${token}`);
    expect(statsGet.status).toBe(404);
  });

  it("requires customerFirstName and customerLastName for WhatsApp checkout", async () => {
    const app = createApp(createMockPrisma());

    const missingName = await request(app)
      .post("/api/checkout/whatsapp")
      .send({
        items: [{ productId: 10, quantity: 2 }],
      });

    expect(missingName.status).toBe(400);
  });

  it("validates products server-side and returns WhatsApp link", async () => {
    const app = createApp(createMockPrisma());

    const res = await request(app)
      .post("/api/checkout/whatsapp")
      .send({
        customerFirstName: "María",
        customerLastName: "López",
        items: [{ productId: 10, quantity: 3 }],
      });

    expect(res.status).toBe(200);
    expect(res.body.customerName).toBe("María López");
    expect(res.body.totalAmount).toBe(33600);
    expect(res.body.whatsappUrl).toContain("https://wa.me/5493413633233?text=");
    expect(res.body.whatsappMessage).toContain("Nombre y Apellido: María López");
    expect(res.body.whatsappMessage).toContain("3x Yerba Baldo 1kg Despalada");
  });
});
