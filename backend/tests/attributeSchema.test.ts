import { describe, expect, it } from "vitest";
import {
  validateAttributesAgainstSchema,
  type CategoryAttributeField,
} from "../src/schemas/attributeSchema.js";

describe("validateAttributesAgainstSchema", () => {
  const mateSchema: CategoryAttributeField[] = [
    { key: "material", label: "Material", type: "select", required: true, allowCustom: true, options: ["Calabaza", "Algarrobo"] },
    { key: "modelo", label: "Modelo", type: "select", required: true, allowCustom: true, options: ["Imperial", "Camionero"] },
    { key: "virolaCincelada", label: "Virola cincelada", type: "boolean", required: true },
  ];

  const yerbaSchema: CategoryAttributeField[] = [
    { key: "marca", label: "Marca", type: "select", required: true, allowCustom: true, options: ["Baldo", "Sara Tradicional"] },
    { key: "tipoPalo", label: "Molienda / Palo", type: "select", required: true, allowCustom: false, options: ["Despalada", "Con palo"] },
    { key: "intensidad", label: "Intensidad", type: "select", required: true, allowCustom: false, options: ["Suave", "Fuerte"] },
    { key: "peso", label: "Peso", type: "select", required: true, allowCustom: true, options: ["500g", "1kg"] },
  ];

  const termoSchema: CategoryAttributeField[] = [
    { key: "marca", label: "Marca", type: "select", required: true, allowCustom: true, options: ["Stanley"] },
    { key: "color", label: "Color", type: "select", required: true, allowCustom: true, options: ["Negro", "Verde"] },
    { key: "capacidadLitros", label: "Capacidad", type: "number", required: true, unit: "L" },
  ];

  it("validates mate attributes and coerces boolean virolaCincelada", () => {
    const res = validateAttributesAgainstSchema(
      { material: "Acero inoxidable", modelo: "Imperial", virolaCincelada: "true" },
      mateSchema
    );
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({
      material: "Acero inoxidable",
      modelo: "Imperial",
      virolaCincelada: true,
    });
  });

  it("rejects invalid fixed-select value on yerbas", () => {
    const res = validateAttributesAgainstSchema(
      { marca: "Baldo", tipoPalo: "Molida fina", intensidad: "Suave", peso: "1kg" },
      yerbaSchema
    );
    expect(res.ok).toBe(false);
    expect(res.errors.tipoPalo).toBeDefined();
  });

  it("validates termo numeric capacidadLitros and rejects zero/negative", () => {
    const okRes = validateAttributesAgainstSchema(
      { marca: "Stanley", color: "Verde", capacidadLitros: "1.2" },
      termoSchema
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.data.capacidadLitros).toBe(1.2);

    const badRes = validateAttributesAgainstSchema(
      { marca: "Stanley", color: "Verde", capacidadLitros: 0 },
      termoSchema
    );
    expect(badRes.ok).toBe(false);
    expect(badRes.errors.capacidadLitros).toBeDefined();
  });
});
