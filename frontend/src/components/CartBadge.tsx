import { useStore } from "@nanostores/react";
import { cartCount, openCart } from "../stores/cart";

export default function CartBadge() {
  const count = useStore(cartCount);

  return (
    <button
      type="button"
      onClick={openCart}
      aria-label="Abrir carrito de compras"
      className="relative inline-flex items-center gap-2 rounded-full bg-yerba-900 px-7 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-yerba-800 cursor-pointer"
    >
      <span>Carrito</span>
      {count > 0 && (
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-cuero-600 px-1.5 py-0.5 text-xs font-bold text-white">
          {count}
        </span>
      )}
    </button>
  );
}
