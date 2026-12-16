import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import type { CategoryAttributeField } from "../src/schemas/attributeSchema.js";

const prisma = new PrismaClient();

interface SeedCategory {
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  attributeSchema: CategoryAttributeField[];
}

const CATEGORIES: SeedCategory[] = [
  {
    name: "Mates",
    slug: "mates",
    description: "Mates artesanales en cuero, cuero crudo y madera.",
    displayOrder: 1,
    attributeSchema: [
      {
        key: "material",
        label: "Material",
        type: "select",
        required: true,
        allowCustom: false,
        options: ["Cuero", "Cuero crudo", "Madera"],
      },
      {
        key: "modelo",
        label: "Modelo",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Imperial", "Camionero", "Torpedo", "Criollo", "Clásico"],
      },
      {
        key: "virolaCincelada",
        label: "Virola cincelada",
        type: "boolean",
        required: true,
      },
    ],
  },
  {
    name: "Yerbas",
    slug: "yerbas",
    description: "Yerbas seleccionadas despaladas y con palo para cada gusto.",
    displayOrder: 2,
    attributeSchema: [
      {
        key: "marca",
        label: "Marca",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Baldo", "Sara Tradicional", "Sara Extra Suave", "Rei Verde Premium"],
      },
      {
        key: "tipoPalo",
        label: "Molienda / Palo",
        type: "select",
        required: true,
        allowCustom: false,
        options: ["Despalada", "Con palo"],
      },
      {
        key: "intensidad",
        label: "Intensidad",
        type: "select",
        required: true,
        allowCustom: false,
        options: ["Suave", "Fuerte"],
      },
      {
        key: "peso",
        label: "Peso",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["500g", "1kg"],
      },
    ],
  },
  {
    name: "Termos",
    slug: "termos",
    description: "Termos de acero y térmicos con distintos modelos, picos y capacidades.",
    displayOrder: 3,
    attributeSchema: [
      {
        key: "marca",
        label: "Marca",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Stanley", "Lumilagro", "Waterdog", "Contigo", "Genérico"],
      },
      {
        key: "modelo",
        label: "Modelo",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Media Manija", "Clásico", "Bala", "Térmico Acero"],
      },
      {
        key: "color",
        label: "Color",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Negro", "Verde", "Blanco", "Acero", "Azul", "Bordó"],
      },
      {
        key: "tipoPico",
        label: "Tipo de pico",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Pico cebador", "Tapón media vuelta", "Tapón clásico", "Push"],
      },
      {
        key: "capacidadLitros",
        label: "Capacidad",
        type: "number",
        required: true,
        unit: "L",
      },
    ],
  },
  {
    name: "Bombillas",
    slug: "bombillas",
    description: "Bombillas y bombillones en alpaca, acero inoxidable y bronce.",
    displayOrder: 4,
    attributeSchema: [
      {
        key: "modelo",
        label: "Modelo",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Bombilla", "Bombillón", "Pico de loro", "Chata"],
      },
      {
        key: "material",
        label: "Material",
        type: "select",
        required: true,
        allowCustom: true,
        options: ["Alpaca", "Acero inoxidable", "Bronce", "Plata"],
      },
    ],
  },
];

interface SeedProduct {
  categorySlug: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  isFeatured: boolean;
  attributes: Record<string, string | number | boolean>;
}

const PRODUCTS: SeedProduct[] = [
  {
    categorySlug: "mates",
    name: "Mate Imperial Cuero Virola Cincelada",
    slug: "mate-imperial-calabaza-virola-cincelada",
    sku: "MAT-IMP-001",
    description:
      "Mate imperial artesanal forrado en cuero vacuno seleccionado con calabaza gruesa y virola de alpaca cincelada a mano.",
    price: 38500,
    compareAtPrice: 42000,
    isFeatured: true,
    attributes: {
      material: "Cuero",
      modelo: "Imperial",
      virolaCincelada: true,
    },
  },
  {
    categorySlug: "mates",
    name: "Mate Camionero Madera Liso",
    slug: "mate-camionero-algarrobo-liso",
    sku: "MAT-CAM-002",
    description:
      "Mate camionero torneado en madera de algarrobo estacionada, boca ancha y virola de acero inoxidable lisa.",
    price: 24900,
    isFeatured: true,
    attributes: {
      material: "Madera",
      modelo: "Camionero",
      virolaCincelada: false,
    },
  },
  {
    categorySlug: "mates",
    name: "Mate Torpedo Cuero Crudo",
    slug: "mate-torpedo-cuero-crudo",
    sku: "MAT-TOR-003",
    description:
      "Mate torpedo forrado en cuero crudo artesanal con base firme y virola lisa.",
    price: 32500,
    isFeatured: false,
    attributes: {
      material: "Cuero crudo",
      modelo: "Torpedo",
      virolaCincelada: false,
    },
  },
  {
    categorySlug: "yerbas",
    name: "Yerba Baldo 1kg Despalada",
    slug: "yerba-baldo-1kg-despalada",
    sku: "YER-BAL-1KG",
    description:
      "Yerba mate Baldo molienda tradicional uruguaya despalada, sabor equilibrado y duradero ideal para mateadas largas.",
    price: 11200,
    isFeatured: true,
    attributes: {
      marca: "Baldo",
      tipoPalo: "Despalada",
      intensidad: "Fuerte",
      peso: "1kg",
    },
  },
  {
    categorySlug: "yerbas",
    name: "Yerba Sara Tradicional 1kg",
    slug: "yerba-sara-tradicional-1kg",
    sku: "YER-SAR-1KG",
    description:
      "Yerba mate Sara Tradicional despalada de cuerpo intenso y excelente rendimiento.",
    price: 10800,
    isFeatured: false,
    attributes: {
      marca: "Sara Tradicional",
      tipoPalo: "Despalada",
      intensidad: "Fuerte",
      peso: "1kg",
    },
  },
  {
    categorySlug: "yerbas",
    name: "Yerba Sara Extra Suave 500g",
    slug: "yerba-sara-extra-suave-500g",
    sku: "YER-SES-500",
    description:
      "Yerba mate Sara Extra Suave despalada, pensada para quienes prefieren una cebada suave sin acidez.",
    price: 6200,
    isFeatured: false,
    attributes: {
      marca: "Sara Extra Suave",
      tipoPalo: "Despalada",
      intensidad: "Suave",
      peso: "500g",
    },
  },
  {
    categorySlug: "yerbas",
    name: "Yerba Rei Verde Premium 500g",
    slug: "yerba-rei-verde-premium-500g",
    sku: "YER-RVP-500",
    description:
      "Yerba mate Rei Verde Premium despalada de selección especial, aroma fresco y espuma consistente.",
    price: 7500,
    isFeatured: true,
    attributes: {
      marca: "Rei Verde Premium",
      tipoPalo: "Despalada",
      intensidad: "Fuerte",
      peso: "500g",
    },
  },
  {
    categorySlug: "termos",
    name: "Termo Media Manija Acero 1L Negro",
    slug: "termo-media-manija-acero-1l-negro",
    sku: "TER-MM-1L-NEG",
    description:
      "Termo doble pared de acero inoxidable con media manija ergonómica y pico cebador de precisión.",
    price: 46000,
    compareAtPrice: 51000,
    isFeatured: true,
    attributes: {
      marca: "Waterdog",
      modelo: "Media Manija",
      color: "Negro",
      tipoPico: "Pico cebador",
      capacidadLitros: 1,
    },
  },
  {
    categorySlug: "bombillas",
    name: "Bombillón Pico de Loro Alpaca",
    slug: "bombillon-pico-de-loro-alpaca",
    sku: "BOM-PL-ALP",
    description:
      "Bombillón reforzado en alpaca maciza con filtro ranurado ideal para yerbas despaladas.",
    price: 16500,
    isFeatured: true,
    attributes: {
      modelo: "Bombillón",
      material: "Alpaca",
    },
  },
];

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || "admin@deadosmates.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin1234!";
  const adminName = process.env.ADMIN_NAME || "Administrador";
  const whatsappPhone = process.env.DEFAULT_WHATSAPP_PHONE || "5493413633233";
  const storeName = process.env.STORE_NAME || "De a dos mates";

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash,
      recoveryPhone: whatsappPhone,
      role: "ADMIN",
      isActive: true,
    },
  });

  await prisma.storeSetting.upsert({
    where: { key: "whatsapp_sales_phone" },
    update: {},
    create: {
      key: "whatsapp_sales_phone",
      value: whatsappPhone,
    },
  });

  await prisma.storeSetting.upsert({
    where: { key: "store_name" },
    update: {},
    create: {
      key: "store_name",
      value: storeName,
    },
  });

  const categoryMap = new Map<string, number>();

  for (const cat of CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        displayOrder: cat.displayOrder,
        attributeSchema: JSON.stringify(cat.attributeSchema),
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        displayOrder: cat.displayOrder,
        attributeSchema: JSON.stringify(cat.attributeSchema),
        isActive: true,
      },
    });
    categoryMap.set(cat.slug, saved.id);
  }

  for (const prod of PRODUCTS) {
    const categoryId = categoryMap.get(prod.categorySlug);
    if (!categoryId) continue;

    await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        description: prod.description,
        attributes: JSON.stringify(prod.attributes),
      },
      create: {
        categoryId,
        name: prod.name,
        slug: prod.slug,
        sku: prod.sku,
        description: prod.description,
        price: prod.price,
        compareAtPrice: prod.compareAtPrice ?? null,
        attributes: JSON.stringify(prod.attributes),
        isAvailable: true,
        isFeatured: prod.isFeatured,
        isActive: true,
      },
    });
  }

  console.log("Seed completado correctamente para De a dos mates.");
}

main()
  .catch((err) => {
    console.error("Error ejecutando seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
