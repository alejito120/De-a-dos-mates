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
      <span>Carrito</span>
      {visibleCount > 0 && <span className="cart-badge-count">{visibleCount}</span>}
    </button>
  );
}
