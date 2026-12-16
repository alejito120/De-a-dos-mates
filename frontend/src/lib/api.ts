export type AttributeFieldType = "text" | "number" | "boolean" | "select";

export interface CategoryAttributeField {
  key: string;
  label: string;
  type: AttributeFieldType;
  required: boolean;
  options?: string[];
  allowCustom?: boolean;
  unit?: string;
}

export interface Category {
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

export interface ProductImage {
  id: number;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  displayOrder: number;
}

export interface Product {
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
  images: ProductImage[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettings {
  whatsappSalesPhone: string;
  storeName: string;
}

const PUBLIC_API_URL =
  import.meta.env.PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:3001";

export function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return (
      import.meta.env.API_INTERNAL_URL?.replace(/\/$/, "") || PUBLIC_API_URL
    );
  }
  return PUBLIC_API_URL;
}

export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${PUBLIC_API_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function formatPriceArs(value: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatAttributeValue(
  field: CategoryAttributeField,
  value: string | number | boolean | undefined
): string {
  if (value === undefined || value === null || value === "") return "—";
  if (field.type === "boolean") return value ? "Sí" : "No";
  if (field.type === "number" && field.unit) return `${value} ${field.unit}`;
  return String(value);
}

const ADMIN_TOKEN_KEY = "dosmates_admin_token";

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (!(rest.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAdminToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof payload?.error === "string"
        ? payload.error
        : `Error de servidor (${res.status})`;
    const err = new Error(message) as Error & { status?: number; details?: unknown };
    err.status = res.status;
    err.details = payload?.details;
    throw err;
  }

  return payload as T;
}

export async function fetchPublicSettings(): Promise<StoreSettings> {
  return apiRequest<StoreSettings>("/api/settings/public");
}

export async function fetchCategories(): Promise<Category[]> {
  const data = await apiRequest<{ categories: Category[] }>("/api/categories");
  return data.categories;
}

export async function fetchProducts(params: {
  category?: string;
  search?: string;
  featured?: boolean;
  available?: boolean;
  includeInactive?: boolean;
  sort?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
  attributes?: Record<string, string>;
} = {}): Promise<{
  products: Product[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const searchParams = new URLSearchParams();
  if (params.category) searchParams.set("category", params.category);
  if (params.search) searchParams.set("search", params.search);
  if (params.featured) searchParams.set("featured", "true");
  if (params.available) searchParams.set("available", "true");
  if (params.includeInactive) searchParams.set("includeInactive", "true");
  if (params.sort) searchParams.set("sort", params.sort);
  if (params.minPrice !== undefined) searchParams.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) searchParams.set("maxPrice", String(params.maxPrice));
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.attributes) {
    for (const [key, val] of Object.entries(params.attributes)) {
      if (val !== "") searchParams.set(`attr_${key}`, val);
    }
  }

  const qs = searchParams.toString();
  return apiRequest(`/api/products${qs ? `?${qs}` : ""}`, {
    auth: Boolean(params.includeInactive),
  });
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  try {
    const data = await apiRequest<{ product: Product }>(`/api/products/${encodeURIComponent(slug)}`);
    return data.product;
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }
}

export async function createWhatsAppCheckout(payload: {
  customerFirstName: string;
  customerLastName: string;
  customerPhone?: string;
  customerNotes?: string;
  items: Array<{ productId: number; quantity: number }>;
}): Promise<{
  customerName: string;
  totalAmount: number;
  whatsappUrl: string;
  whatsappMessage: string;
}> {
  return apiRequest("/api/checkout/whatsapp", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Admin API ---

export interface AdminProfile {
  id: number;
  email: string;
  name: string;
  recoveryPhone: string | null;
  role: string;
}

export async function adminLogin(email: string, password: string) {
  return apiRequest<{
    token: string;
    admin: AdminProfile;
  }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function adminMe() {
  return apiRequest<{ admin: AdminProfile }>("/api/auth/me", { auth: true });
}

export async function adminUpdateAccount(payload: {
  email: string;
  recoveryPhone: string | null;
  currentPassword: string;
}) {
  return apiRequest<{
    token: string;
    admin: AdminProfile;
    message: string;
  }>("/api/auth/account", {
    method: "PATCH",
    auth: true,
    body: JSON.stringify(payload),
  });
}

export async function adminChangePassword(currentPassword: string, newPassword: string) {
  return apiRequest<{ message: string }>("/api/auth/password", {
    method: "PATCH",
    auth: true,
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function adminForgotPassword(payload: {
  channel: "email" | "phone";
  identifier: string;
}) {
  return apiRequest<{
    message: string;
    channel: "email" | "phone";
    delivered: boolean;
    deliveryMode?: "smtp" | "whatsapp" | "local";
    whatsappUrl?: string;
    devCode?: string;
  }>("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function adminResetPassword(payload: {
  channel: "email" | "phone";
  identifier: string;
  code: string;
  newPassword: string;
}) {
  return apiRequest<{ message: string }>("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function adminCreateProduct(payload: Record<string, unknown>) {
  return apiRequest<{ product: Product }>("/api/products", {
    method: "POST",
    auth: true,
    body: JSON.stringify(payload),
  });
}

export async function adminUpdateProduct(id: number, payload: Record<string, unknown>) {
  return apiRequest<{ product: Product }>(`/api/products/${id}`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify(payload),
  });
}

export async function adminDeleteProduct(id: number) {
  return apiRequest<{ message: string }>(`/api/products/${id}`, {
    method: "DELETE",
    auth: true,
  });
}

export async function adminUploadProductImages(
  productId: number,
  files: FileList | File[],
  primaryIndex?: number | null
) {
  const form = new FormData();
  for (const file of Array.from(files)) {
    form.append("images", file);
  }
  if (primaryIndex !== undefined && primaryIndex !== null) {
    form.append("primaryIndex", String(primaryIndex));
  }
  return apiRequest<{ images: Product["images"] }>(`/api/products/${productId}/images`, {
    method: "POST",
    auth: true,
    body: form,
  });
}

export async function adminDeleteProductImage(productId: number, imageId: number) {
  return apiRequest<{ message: string }>(`/api/products/${productId}/images/${imageId}`, {
    method: "DELETE",
    auth: true,
  });
}

export async function adminSetPrimaryImage(productId: number, imageId: number) {
  return apiRequest<{ image: Product["images"][number] }>(
    `/api/products/${productId}/images/${imageId}/primary`,
    { method: "PATCH", auth: true }
  );
}

export async function adminUpdateSettings(payload: StoreSettings): Promise<StoreSettings> {
  return apiRequest<StoreSettings>("/api/settings", {
    method: "PUT",
    auth: true,
    body: JSON.stringify(payload),
  });
}
