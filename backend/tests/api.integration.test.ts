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
      findUnique: vi.fn().mockResolvedValue(sampleCategory),
    },
    product: {
      findMany: vi.fn().mockResolvedValue([sampleProduct]),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async ({ data }) => ({
        id: 11,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
        category: sampleCategory,
        images: [],
      })),
    },
    productImage: {
      count: vi.fn().mockResolvedValue(1),
      findUnique: vi.fn().mockResolvedValue({
        id: 100,
        productId: 10,
        url: "https://example.supabase.co/storage/v1/object/public/product-images/products/test.jpg",
        altText: "Test",
        isPrimary: true,
        displayOrder: 0,
      }),
      create: vi.fn().mockImplementation(async ({ data }) => ({ id: 101, ...data })),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn().mockImplementation(async ({ where, data }) => ({ id: where.id, productId: 10, ...data })),
      delete: vi.fn().mockResolvedValue({ id: 100 }),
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

  it("assigns auto-incremented product id and unique sku/slug on create without overwriting", async () => {
    const mockDb = createMockPrisma();
    let nextId = 11;
    (mockDb.product.create as ReturnType<typeof vi.fn>).mockImplementation(async ({ data }) => ({
      id: nextId++,
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: {
        id: 1,
        name: "Yerbas",
        slug: "yerbas",
        attributeSchema: "[]",
      },
      images: [],
    }));

    const app = createApp(mockDb);
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const first = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token}`)
      .send({
        id: 10,
        categoryId: 1,
        name: "Yerba Nueva",
        price: 15000,
        attributes: { marca: "Baldo", tipoPalo: "Despalada" },
      });

    const second = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${token}`)
      .send({
        id: 10,
        categoryId: 1,
        name: "Yerba Nueva",
        price: 18000,
        attributes: { marca: "Baldo", tipoPalo: "Despalada" },
      });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.body.product.id).toBe(11);
    expect(second.body.product.id).toBe(12);
    expect(first.body.product.sku).toMatch(/^PROD-[A-F0-9]{8}$/);
    expect(second.body.product.sku).not.toBe(first.body.product.sku);
    const createMock = mockDb.product.create as ReturnType<typeof vi.fn>;
    expect(createMock.mock.calls[0][0].data.id).toBeUndefined();
    expect(createMock.mock.calls[1][0].data.id).toBeUndefined();
  });

  it("updates existing product via PUT and preserves sku when omitted", async () => {
    const mockDb = createMockPrisma();
    (mockDb.product.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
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
    });
    mockDb.product.update = vi.fn().mockImplementation(async ({ where, data }) => ({
      id: where.id,
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: {
        id: 1,
        name: "Yerbas",
        slug: "yerbas",
        attributeSchema: "[]",
      },
      images: [],
    }));

    const app = createApp(mockDb);
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const res = await request(app)
      .put("/api/products/10")
      .set("Authorization", `Bearer ${token}`)
      .send({
        categoryId: 1,
        name: "Yerba Baldo Editada",
        price: 12500,
        attributes: { marca: "Baldo", tipoPalo: "Despalada" },
      });

    expect(res.status).toBe(200);
    expect(res.body.product.id).toBe(10);
    expect(res.body.product.sku).toBe("YER-BAL-1KG");
    expect(res.body.product.name).toBe("Yerba Baldo Editada");
  });

  it("blocks deleting the last remaining product image (min 1)", async () => {
    const mockDb = createMockPrisma();
    const app = createApp(mockDb);
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const res = await request(app)
      .delete("/api/products/10/images/100")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("al menos una foto");
  });

  it("rejects exceeding 3 total images per product", async () => {
    const mockDb = createMockPrisma();
    (mockDb.product.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 10,
      name: "Mate",
      images: [
        { id: 1, isPrimary: true, displayOrder: 0 },
        { id: 2, isPrimary: false, displayOrder: 1 },
        { id: 3, isPrimary: false, displayOrder: 2 },
      ],
    });
    const app = createApp(mockDb);
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const res = await request(app)
      .post("/api/products/10/images")
      .set("Authorization", `Bearer ${token}`)
      .attach("images", Buffer.from([0xff, 0xd8, 0xff]), {
        filename: "extra.jpg",
        contentType: "image/jpeg",
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("máximo 3 fotos");
  });

  it("allows selecting which image is the cover photo (primary)", async () => {
    const mockDb = createMockPrisma();
    const app = createApp(mockDb);
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const res = await request(app)
      .patch("/api/products/10/images/100/primary")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.image.isPrimary).toBe(true);
  });

  it("caches public product listings and invalidates cache immediately on admin update", async () => {
    const mockDb = createMockPrisma();
    const app = createApp(mockDb);
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    const firstGet = await request(app).get("/api/products");
    const secondGet = await request(app).get("/api/products?category=yerbas");

    expect(firstGet.status).toBe(200);
    expect(secondGet.status).toBe(200);
    expect((mockDb.product.findMany as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1);

    (mockDb.product.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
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
    });
    mockDb.product.update = vi.fn().mockImplementation(async ({ where, data }) => ({
      id: where.id,
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: { id: 1, name: "Yerbas", slug: "yerbas", attributeSchema: "[]" },
      images: [],
    }));

    const putRes = await request(app)
      .put("/api/products/10")
      .set("Authorization", `Bearer ${token}`)
      .send({
        categoryId: 1,
        name: "Yerba Baldo Actualizada",
        price: 13000,
        attributes: { marca: "Baldo", tipoPalo: "Despalada" },
      });
    expect(putRes.status).toBe(200);

    const thirdGet = await request(app).get("/api/products");
    expect(thirdGet.status).toBe(200);
    expect((mockDb.product.findMany as ReturnType<typeof vi.fn>).mock.calls.length).toBe(2);
  });

  it("toggles product status via lightweight PATCH /:id/status and invalidates cache", async () => {
    const mockDb = createMockPrisma();
    mockDb.product.update = vi.fn().mockImplementation(async ({ where, data }) => ({
      id: where.id,
      isAvailable: data.isAvailable ?? true,
      isActive: data.isActive ?? true,
      isFeatured: data.isFeatured ?? true,
      updatedAt: new Date(),
    }));

    const app = createApp(mockDb);
    const token = signAdminToken({ userId: 1, email: "admin@deadosmates.com", role: "ADMIN" });

    await request(app).get("/api/products");
    expect((mockDb.product.findMany as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1);

    const patchRes = await request(app)
      .patch("/api/products/10/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ isAvailable: false });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.product.isAvailable).toBe(false);

    await request(app).get("/api/products");
    expect((mockDb.product.findMany as ReturnType<typeof vi.fn>).mock.calls.length).toBe(2);
  });
});
