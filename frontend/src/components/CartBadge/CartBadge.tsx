import { useStore } from "@nanostores/react";
import { cartCount, openCart } from "../../stores/cart";
import "./CartBadge.css";

export default function CartBadge() {
  const count = useStore(cartCount);

  return (
    <button
      type="button"
      onClick={openCart}
      aria-label="Abrir carrito de compras"
      className="cart-badge-btn"
    >
      <span>Carrito</span>
      {count > 0 && <span className="cart-badge-count">{count}</span>}
    </button>
  );
}
