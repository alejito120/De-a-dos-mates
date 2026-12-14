import { useState, type FormEvent } from "react";
import { useStore } from "@nanostores/react";
import {
  cartItems,
  cartTotal,
  clearCart,
  closeCart,
  isCartOpen,
  removeFromCart,
  updateCartQuantity,
} from "../stores/cart";
import { createWhatsAppCheckout, formatPriceArs, resolveAssetUrl } from "../lib/api";

type DrawerStep = "cart" | "customer_form" | "success";

export default function CartDrawer() {
  const open = useStore(isCartOpen);
  const items = useStore(cartItems);
  const total = useStore(cartTotal);

  const [step, setStep] = useState<DrawerStep>("cart");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<{
    customerName: string;
    whatsappUrl: string;
    whatsappMessage: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    closeCart();
    if (step === "success") {
      setStep("cart");
      setCheckoutResult(null);
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setError("Por favor completá tu Nombre y Apellido para enviar el pedido.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await createWhatsAppCheckout({
        customerFirstName: firstName.trim(),
        customerLastName: lastName.trim(),
        customerPhone: phone.trim() || undefined,
        customerNotes: notes.trim() || undefined,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      });

      setCheckoutResult({
        customerName: response.customerName,
        whatsappUrl: response.whatsappUrl,
        whatsappMessage: response.whatsappMessage,
      });
      clearCart();
      setStep("success");
      window.open(response.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo generar el mensaje.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!checkoutResult) return;
    try {
      await navigator.clipboard.writeText(checkoutResult.whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
        onClick={handleClose}
      />

      <aside
        aria-label="Carrito de compras"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-crema shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-yerba-900">
              {step === "cart" && "Tu carrito"}
              {step === "customer_form" && "Tus datos para el pedido"}
              {step === "success" && "¡Pedido listo para enviar!"}
            </h2>
            <p className="text-xs text-stone-500">De a dos mates · Compra directa por WhatsApp</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar carrito"
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {step === "cart" && items.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-yerba-100 text-yerba-800 text-2xl">
                🧉
              </div>
              <p className="font-semibold text-stone-800">Tu carrito está vacío</p>
              <p className="mt-1 text-sm text-stone-500">
                Explorá mates, yerbas, termos y bombillas para armar tu pedido.
              </p>
              <a
                href="/catalogo"
                onClick={handleClose}
                className="mt-5 rounded-full bg-yerba-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-yerba-700"
              >
                Ver catálogo
              </a>
            </div>
          )}

          {step === "cart" && items.length > 0 && (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={item.productId}
                  className="flex gap-3 rounded-xl border border-stone-200 bg-white p-3 shadow-xs"
                >
                  {item.imageUrl ? (
                    <img
                      src={resolveAssetUrl(item.imageUrl)}
                      alt={item.name}
                      className="h-20 w-20 shrink-0 rounded-lg object-cover bg-stone-100"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-yerba-50 text-2xl">
                      🧉
                    </div>
                  )}

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-medium uppercase tracking-wide text-cuero-600">
                          {item.categoryName}
                        </span>
                        <a
                          href={`/productos/${item.slug}`}
                          className="block text-sm font-semibold text-stone-900 hover:text-yerba-700"
                        >
                          {item.name}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="text-xs text-stone-400 hover:text-red-600 cursor-pointer"
                        title="Quitar producto"
                      >
                        Quitar
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-50">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                          className="px-2.5 py-1 text-sm font-bold text-stone-700 hover:bg-stone-200 cursor-pointer"
                          aria-label="Restar cantidad"
                        >
                          −
                        </button>
                        <span className="px-2.5 text-sm font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                          className="px-2.5 py-1 text-sm font-bold text-stone-700 hover:bg-stone-200 cursor-pointer"
                          aria-label="Sumar cantidad"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-bold text-yerba-900">
                        {formatPriceArs(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {step === "customer_form" && (
            <form id="whatsapp-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              <div className="rounded-xl border border-yerba-100 bg-yerba-50 p-3.5 text-sm text-yerba-900">
                Ingresá tu <strong>Nombre y Apellido</strong> para armar el mensaje de WhatsApp con el
                listado de tu carrito ({items.reduce((s, i) => s + i.quantity, 0)} producto/s).
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-semibold text-stone-800">
                  Nombre <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ej. Juan"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-yerba-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-stone-800">
                  Apellido <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ej. Pérez"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-yerba-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">
                  Teléfono (opcional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej. 341 555 1234"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-yerba-700"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">
                  Aclaraciones / Entrega (opcional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Retiro o envío por Rosario, color preferido, etc."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-yerba-700"
                />
              </div>
            </form>
          )}

          {step === "success" && checkoutResult && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                <p className="text-sm font-bold">¡Listo, {checkoutResult.customerName}!</p>
                <p className="mt-1 text-xs">
                  Se abrió WhatsApp con el detalle de tu carrito. Si tu navegador bloqueó la ventana
                  emergente, tocá el botón de abajo.
                </p>
              </div>

              <pre className="whitespace-pre-wrap rounded-xl border border-stone-200 bg-white p-3.5 text-xs text-stone-700">
                {checkoutResult.whatsappMessage}
              </pre>

              <a
                href={checkoutResult.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-95"
              >
                Abrir WhatsApp ahora
              </a>

              <button
                type="button"
                onClick={handleCopyMessage}
                className="w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                {copied ? "¡Mensaje copiado!" : "Copiar texto del pedido"}
              </button>
            </div>
          )}
        </div>

        {step === "cart" && items.length > 0 && (
          <div className="border-t border-stone-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between text-base font-bold text-yerba-900">
              <span>Total estimado</span>
              <span>{formatPriceArs(total)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep("customer_form");
              }}
              className="w-full rounded-xl bg-yerba-800 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-yerba-700 cursor-pointer"
            >
              Comprar
            </button>
          </div>
        )}

        {step === "customer_form" && (
          <div className="border-t border-stone-200 bg-white p-5 space-y-2">
            <div className="flex items-center justify-between text-sm font-bold text-yerba-900 pb-1">
              <span>Total del pedido</span>
              <span>{formatPriceArs(total)}</span>
            </div>
            <button
              type="submit"
              form="whatsapp-checkout-form"
              disabled={submitting}
              className="w-full rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:brightness-95 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Preparando mensaje..." : "Enviar pedido por WhatsApp"}
            </button>
            <button
              type="button"
              onClick={() => setStep("cart")}
              className="w-full rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
            >
              Volver al carrito
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
