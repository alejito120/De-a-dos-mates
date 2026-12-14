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

const CART_STORAGE_KEY = "deadosmates_cart_v1";

function loadInitialCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const cartItems = atom<CartItem[]>(loadInitialCart());
export const isCartOpen = atom<boolean>(false);

if (typeof window !== "undefined") {
  cartItems.subscribe((items) => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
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
