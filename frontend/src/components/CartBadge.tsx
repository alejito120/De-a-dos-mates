import { useStore } from "@nanostores/react";
import { cartCount, openCart } from "../stores/cart";

export default function CartBadge() {
  const count = useStore(cartCount);

  return (
    <button
      type="button"
      onClick={openCart}
      aria-label="Abrir carrito de compras"
      className="relative inline-flex items-center gap-2 rounded-full bg-yerba-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-yerba-700 cursor-pointer"
    >
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>
      <span>Carrito</span>
      {count > 0 && (
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-cuero-500 px-1.5 py-0.5 text-xs font-bold text-white">
          {count}
        </span>
      )}
    </button>
  );
}
