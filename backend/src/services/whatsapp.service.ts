export interface WhatsAppOrderItemInput {
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface WhatsAppMessageInput {
  storeName: string;
  orderNumber: string;
  customerFullName: string;
  customerPhone?: string | null;
  deliveryMethod?: string | null;
  deliveryAddress?: string | null;
  customerNotes?: string | null;
  items: WhatsAppOrderItemInput[];
  totalAmount: number;
}

export function formatCurrencyArs(amount: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function normalizeWhatsAppPhone(rawPhone: string): string {
  return rawPhone.replace(/[^\d]/g, "");
}

export function buildWhatsAppOrderMessage(input: WhatsAppMessageInput): string {
  const lines: string[] = [
    `¡Hola ${input.storeName}! Quiero realizar el siguiente pedido (#${input.orderNumber}):`,
    "",
  ];

  for (const item of input.items) {
    lines.push(
      `• ${item.quantity}x ${item.productName} (${formatCurrencyArs(item.unitPrice)} c/u) — Subtotal: ${formatCurrencyArs(item.subtotal)}`
    );
  }

  lines.push("");
  lines.push(`Total: ${formatCurrencyArs(input.totalAmount)}`);
  lines.push(`Nombre y Apellido: ${input.customerFullName}`);

  if (input.customerPhone?.trim()) {
    lines.push(`Teléfono: ${input.customerPhone.trim()}`);
  }
  if (input.deliveryMethod && input.deliveryMethod !== "A_CONVENIR") {
    const label =
      input.deliveryMethod === "ENVIO"
        ? "Envío a domicilio"
        : input.deliveryMethod === "RETIRO"
          ? "Retiro en persona"
          : input.deliveryMethod;
    const addr = input.deliveryAddress?.trim() ? ` (${input.deliveryAddress.trim()})` : "";
    lines.push(`Entrega: ${label}${addr}`);
  }
  if (input.customerNotes?.trim()) {
    lines.push(`Notas: ${input.customerNotes.trim()}`);
  }

  return lines.join("\n");
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
