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
} from "../../stores/cart";
import { createWhatsAppCheckout, formatPriceArs, resolveAssetUrl } from "../../lib/api";
import "./CartDrawer.css";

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
    <div className="cart-overlay-wrap">
      <div className="cart-backdrop" onClick={handleClose} />

      <aside aria-label="Carrito de compras" className="cart-drawer">
        <div className="cart-drawer-header">
          <div>
            <h2 className="cart-drawer-title">
              {step === "cart" && "Tu carrito"}
              {step === "customer_form" && "Tus datos para el pedido"}
              {step === "success" && "¡Pedido listo para enviar!"}
            </h2>
            <p className="cart-drawer-subtitle">De a dos mates · Compra directa por WhatsApp</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar carrito"
            className="cart-drawer-close"
          >
            ✕
          </button>
        </div>

        <div className="cart-drawer-body">
          {step === "cart" && items.length === 0 && (
            <div className="cart-empty">
              <div className="cart-empty-icon">
                <img src="/logo.png" alt="De a dos mates" className="cart-empty-logo" />
              </div>
              <p className="cart-empty-title">Tu carrito todavía está vacío</p>
              <p className="cart-empty-text">
                Elegí un mate, yerba, termo o bombilla para empezar la ronda.
              </p>
              <a href="/catalogo" onClick={handleClose} className="cart-empty-cta">
                Ver catálogo
              </a>
            </div>
          )}

          {step === "cart" && items.length > 0 && (
            <ul className="cart-items-list">
              {items.map((item) => (
                <li key={item.productId} className="cart-item-card">
                  {item.imageUrl ? (
                    <img
                      src={resolveAssetUrl(item.imageUrl)}
                      alt={item.name}
                      className="cart-item-img"
                    />
                  ) : (
                    <div className="cart-item-placeholder">
                      <img src="/logo.png" alt={item.name} className="cart-item-placeholder-logo" />
                    </div>
                  )}

                  <div className="cart-item-info">
                    <div className="cart-item-header">
                      <div>
                        <span className="cart-item-cat">{item.categoryName}</span>
                        <a href={`/productos/${item.slug}`} className="cart-item-name">
                          {item.name}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="cart-item-remove"
                        title="Quitar producto"
                      >
                        Quitar
                      </button>
                    </div>

                    <div className="cart-item-bottom">
                      <div className="cart-qty-control">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                          className="cart-qty-btn"
                          aria-label="Restar cantidad"
                        >
                          −
                        </button>
                        <span className="cart-qty-num">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                          className="cart-qty-btn"
                          aria-label="Sumar cantidad"
                        >
                          +
                        </button>
                      </div>
                      <span className="cart-item-subtotal">
                        {formatPriceArs(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {step === "customer_form" && (
            <form id="whatsapp-checkout-form" onSubmit={handleCheckoutSubmit} className="cart-form">
              <div className="cart-form-notice">
                Ingresá tu <strong>Nombre y Apellido</strong> para armar el mensaje de WhatsApp con
                el listado de tu carrito ({items.reduce((s, i) => s + i.quantity, 0)} producto/s).
              </div>

              {error && <div className="cart-form-error">{error}</div>}

              <div>
                <label className="cart-label-required">
                  Nombre <span className="cart-required-star">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ej. Juan"
                  className="cart-input"
                />
              </div>

              <div>
                <label className="cart-label-required">
                  Apellido <span className="cart-required-star">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Ej. Pérez"
                  className="cart-input"
                />
              </div>

              <div>
                <label className="cart-label-optional">
                  Teléfono (opcional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej. 341 555 1234"
                  className="cart-input"
                />
              </div>

              <div>
                <label className="cart-label-optional">
                  Aclaraciones / Entrega (opcional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Retiro o envío por Rosario, color preferido, etc."
                  className="cart-input"
                />
              </div>
            </form>
          )}

          {step === "success" && checkoutResult && (
            <div className="cart-success-wrap">
              <div className="cart-success-card">
                <p className="cart-success-title">¡Listo, {checkoutResult.customerName}!</p>
                <p className="cart-success-text">
                  Se abrió WhatsApp con el detalle de tu carrito. Si tu navegador bloqueó la ventana
                  emergente, tocá el botón de abajo.
                </p>
              </div>

              <pre className="cart-message-preview">{checkoutResult.whatsappMessage}</pre>

              <a
                href={checkoutResult.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cart-whatsapp-btn"
              >
                Abrir WhatsApp ahora
              </a>

              <button type="button" onClick={handleCopyMessage} className="cart-copy-btn">
                {copied ? "¡Mensaje copiado!" : "Copiar texto del pedido"}
              </button>
            </div>
          )}
        </div>

        {step === "cart" && items.length > 0 && (
          <div className="cart-drawer-footer">
            <div className="cart-total-row">
              <span>Total estimado</span>
              <span>{formatPriceArs(total)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep("customer_form");
              }}
              className="cart-buy-btn"
            >
              Comprar
            </button>
          </div>
        )}

        {step === "customer_form" && (
          <div className="cart-drawer-footer-form">
            <div className="cart-form-total-row">
              <span>Total del pedido</span>
              <span>{formatPriceArs(total)}</span>
            </div>
            <button
              type="submit"
              form="whatsapp-checkout-form"
              disabled={submitting}
              className="cart-submit-wa-btn"
            >
              {submitting ? "Preparando mensaje..." : "Enviar pedido por WhatsApp"}
            </button>
            <button type="button" onClick={() => setStep("cart")} className="cart-back-btn">
              Volver al carrito
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
