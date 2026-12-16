import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import { cartCount, openCart } from "../../stores/cart";
import "./CartBadge.css";

export default function CartBadge() {
  const count = useStore(cartCount);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const visibleCount = mounted ? count : 0;

  return (
    <button
      type="button"
      onClick={openCart}
      aria-label="Abrir carrito de compras"
      className="cart-badge-btn"
    >
      <svg
        className="cart-badge-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>
      <span>Carrito</span>
      {visibleCount > 0 && <span className="cart-badge-count">{visibleCount}</span>}
    </button>
  );
}
