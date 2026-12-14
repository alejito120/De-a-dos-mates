import { describe, expect, it } from "vitest";
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
} from "../src/services/whatsapp.service.js";

describe("whatsapp.service", () => {
  it("normalizes Argentine phone strings to digits only", () => {
    expect(normalizeWhatsAppPhone("+54 9 341 363-3233")).toBe("5493413633233");
  });

  it("builds structured order message with customer full name and item list", () => {
    const message = buildWhatsAppOrderMessage({
      storeName: "De a dos mates",
      orderNumber: "DM-20261214-ABCD",
      customerFullName: "Juan Pérez",
      customerNotes: "Sin bombilla extra",
      items: [
        { productName: "Mate Imperial Calabaza", quantity: 1, unitPrice: 38500, subtotal: 38500 },
        { productName: "Yerba Baldo 1kg Despalada", quantity: 2, unitPrice: 11200, subtotal: 22400 },
      ],
      totalAmount: 60900,
    });

    expect(message).toContain("¡Hola De a dos mates!");
    expect(message).toContain("#DM-20261214-ABCD");
    expect(message).toContain("1x Mate Imperial Calabaza");
    expect(message).toContain("2x Yerba Baldo 1kg Despalada");
    expect(message).toContain("Nombre y Apellido: Juan Pérez");
    expect(message).toContain("Notas: Sin bombilla extra");
  });

  it("builds valid wa.me URL with encoded text", () => {
    const url = buildWhatsAppUrl("5493413633233", "Hola De a dos mates");
    expect(url).toBe("https://wa.me/5493413633233?text=Hola%20De%20a%20dos%20mates");
  });
});
