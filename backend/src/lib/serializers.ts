import {
  parseAttributeSchemaJson,
  parseProductAttributesJson,
  type CategoryAttributeField,
} from "../schemas/attributeSchema.js";

export interface SerializedCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  attributeSchema: CategoryAttributeField[];
  displayOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface SerializedProductImage {
  id: number;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  displayOrder: number;
}

export interface SerializedProduct {
  id: number;
  categoryId: number;
  category?: {
    id: number;
    name: string;
    slug: string;
    attributeSchema: CategoryAttributeField[];
  };
  name: string;
  slug: string;
  sku: string | null;
  description: string | null;
  price: number;
  compareAtPrice: number | null;
  attributes: Record<string, string | number | boolean>;
  isAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  images: SerializedProductImage[];
  createdAt: Date;
  updatedAt: Date;
}

export function toNumber(val: unknown): number {
  if (typeof val === "number") return val;
  if (val && typeof val === "object" && "toNumber" in val && typeof (val as { toNumber: () => number }).toNumber === "function") {
    return (val as { toNumber: () => number }).toNumber();
  }
  return Number(val);
}

export function serializeCategory(cat: {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  attributeSchema: string;
  displayOrder: number;
  isActive: boolean;
  _count?: { products: number };
}): SerializedCategory {
  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    imageUrl: cat.imageUrl,
    attributeSchema: parseAttributeSchemaJson(cat.attributeSchema),
    displayOrder: cat.displayOrder,
    isActive: cat.isActive,
    ...(cat._count ? { productCount: cat._count.products } : {}),
  };
}

export function serializeProduct(product: {
  id: number;
  categoryId: number;
  name: string;
  slug: string;
  sku: string | null;
  description: string | null;
  price: unknown;
  compareAtPrice: unknown | null;
  attributes: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  category?: {
    id: number;
    name: string;
    slug: string;
    attributeSchema: string;
  };
  images?: Array<{
    id: number;
    url: string;
    altText: string | null;
    isPrimary: boolean;
    displayOrder: number;
  }>;
}): SerializedProduct {
  return {
    id: product.id,
    categoryId: product.categoryId,
    ...(product.category
      ? {
          category: {
            id: product.category.id,
            name: product.category.name,
            slug: product.category.slug,
            attributeSchema: parseAttributeSchemaJson(product.category.attributeSchema),
          },
        }
      : {}),
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    description: product.description,
    price: toNumber(product.price),
    compareAtPrice: product.compareAtPrice !== null && product.compareAtPrice !== undefined ? toNumber(product.compareAtPrice) : null,
    attributes: parseProductAttributesJson(product.attributes),
    isAvailable: product.isAvailable,
    isFeatured: product.isFeatured,
    isActive: product.isActive,
    images: (product.images ?? [])
      .slice()
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.displayOrder - b.displayOrder),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}
