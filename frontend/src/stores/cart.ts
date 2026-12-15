import { atom, computed } from "nanostores";

export interface CartItem {
  productId: number;
  slug: string;
  name: string;
  categoryName: string;
  price: number;
  imageUrl: string | null;
  quantity: number;
}

export const CART_STORAGE_KEY = "deadosmates_cart_v1";

function sanitizeCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const valid: CartItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<CartItem>;
    if (
      typeof item.productId !== "number" ||
      !Number.isFinite(item.productId) ||
      item.productId <= 0 ||
      typeof item.slug !== "string" ||
      !item.slug ||
      typeof item.name !== "string" ||
      !item.name ||
      typeof item.price !== "number" ||
      !Number.isFinite(item.price) ||
      item.price < 0 ||
      typeof item.quantity !== "number" ||
      !Number.isFinite(item.quantity) ||
      item.quantity < 1
    ) {
      continue;
    }

    valid.push({
      productId: item.productId,
      slug: item.slug,
      name: item.name,
      categoryName: typeof item.categoryName === "string" ? item.categoryName : "Producto",
      price: item.price,
      imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : null,
      quantity: Math.max(1, Math.min(99, Math.floor(item.quantity))),
    });
  }

  return valid;
}

function loadInitialCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeCartItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

function saveCartToStorage(items: readonly CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export const cartItems = atom<CartItem[]>(loadInitialCart());
export const isCartOpen = atom<boolean>(false);

if (typeof window !== "undefined") {
  cartItems.listen((items) => {
    saveCartToStorage(items);
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== CART_STORAGE_KEY) return;
    if (!event.newValue) {
      cartItems.set([]);
      return;
    }
    try {
      cartItems.set(sanitizeCartItems(JSON.parse(event.newValue)));
    } catch {
      cartItems.set([]);
    }
  });
}

export const cartCount = computed(cartItems, (items) =>
  items.reduce((sum, item) => sum + item.quantity, 0)
);

export const cartTotal = computed(cartItems, (items) =>
  items.reduce((sum, item) => sum + item.price * item.quantity, 0)
);

export function openCart(): void {
  isCartOpen.set(true);
}

export function closeCart(): void {
  isCartOpen.set(false);
}

export function addToCart(
  item: Omit<CartItem, "quantity">,
  quantity = 1,
  openDrawer = false
): void {
  const safeQty = Math.max(1, Math.min(99, Math.floor(quantity)));
  const current = cartItems.get();
  const idx = current.findIndex((i) => i.productId === item.productId);

  if (idx >= 0) {
    const updated = current.slice();
    updated[idx] = {
      ...updated[idx],
      ...item,
      quantity: Math.min(99, updated[idx].quantity + safeQty),
    };
    cartItems.set(updated);
  } else {
    cartItems.set([...current, { ...item, quantity: safeQty }]);
  }

  if (openDrawer) {
    isCartOpen.set(true);
  }
}

export function updateCartQuantity(productId: number, quantity: number): void {
  if (quantity <= 0) {
    removeFromCart(productId);
    return;
  }
  const safeQty = Math.min(99, Math.floor(quantity));
  cartItems.set(
    cartItems.get().map((item) =>
      item.productId === productId ? { ...item, quantity: safeQty } : item
    )
  );
}

export function removeFromCart(productId: number): void {
  cartItems.set(cartItems.get().filter((item) => item.productId !== productId));
}

export function clearCart(): void {
  cartItems.set([]);
}
