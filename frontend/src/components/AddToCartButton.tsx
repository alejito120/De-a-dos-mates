import { useState } from "react";
import { addToCart } from "../stores/cart";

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
    addToCart(
      { productId, slug, name, categoryName, price, imageUrl },
      qty,
      false
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  if (!isAvailable) {
    return (
      <span className="inline-flex w-full items-center justify-center rounded-xl bg-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-500">
        Sin disponibilidad
      </span>
    );
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleAdd}
        className="w-full rounded-xl bg-yerba-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-yerba-700 cursor-pointer"
      >
        {added ? "¡Agregado!" : "Agregar al carrito"}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="inline-flex items-center justify-between rounded-xl border border-stone-300 bg-white px-2 py-1">
        <button
          type="button"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          className="px-3 py-1.5 text-lg font-bold text-stone-700 hover:text-yerba-800 cursor-pointer"
          aria-label="Restar unidad"
        >
          −
        </button>
        <span className="min-w-10 text-center text-base font-bold">{qty}</span>
        <button
          type="button"
          onClick={() => setQty((q) => Math.min(99, q + 1))}
          className="px-3 py-1.5 text-lg font-bold text-stone-700 hover:text-yerba-800 cursor-pointer"
          aria-label="Sumar unidad"
        >
          +
        </button>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="flex-1 rounded-xl bg-yerba-800 px-6 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-yerba-700 cursor-pointer"
      >
        {added ? "¡Agregado al carrito!" : "Agregar al carrito"}
      </button>
    </div>
  );
}
