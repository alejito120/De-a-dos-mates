import { useState } from "react";
import { addToCart } from "../../stores/cart";
import "./AddToCartButton.css";

interface Props {
  productId: number;
  slug: string;
  name: string;
  categoryName: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  compact?: boolean;
}

export default function AddToCartButton({
  productId,
  slug,
  name,
  categoryName,
  price,
  imageUrl,
  isAvailable,
  compact = false,
}: Props) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    if (!isAvailable) return;
    addToCart({ productId, slug, name, categoryName, price, imageUrl }, qty, false);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  if (!isAvailable) {
    return (
      <button
        type="button"
        disabled
        className={compact ? "add-cart-unavailable" : "add-cart-unavailable-full"}
      >
        Sin stock
      </button>
    );
  }

  if (compact) {
    return (
      <button type="button" onClick={handleAdd} className="add-cart-btn-compact">
        <span className="material-symbols-outlined add-cart-icon" aria-hidden="true">
          {added ? "check" : "add"}
        </span>
        <span className="add-cart-label">{added ? "Agregado" : "Agregar"}</span>
      </button>
    );
  }

  return (
    <div className="add-cart-row">
      <div className="add-cart-qty-box">
        <button
          type="button"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          className="add-cart-qty-btn"
          aria-label="Restar unidad"
        >
          −
        </button>
        <span className="add-cart-qty-val">{qty}</span>
        <button
          type="button"
          onClick={() => setQty((q) => Math.min(99, q + 1))}
          className="add-cart-qty-btn"
          aria-label="Sumar unidad"
        >
          +
        </button>
      </div>

      <button type="button" onClick={handleAdd} className="add-cart-btn-full">
        <span className="material-symbols-outlined add-cart-icon" aria-hidden="true">
          {added ? "check" : "add"}
        </span>
        <span>{added ? "¡Agregado al carrito!" : "Agregar al carrito"}</span>
      </button>
    </div>
  );
}
