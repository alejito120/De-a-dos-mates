import { z } from "zod";

export const attributeFieldTypeSchema = z.enum(["text", "number", "boolean", "select"]);

export const categoryAttributeFieldSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "La clave del atributo es obligatoria")
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "La clave debe comenzar con letra y usar solo letras, números o _"),
  label: z.string().trim().min(1, "La etiqueta del atributo es obligatoria"),
  type: attributeFieldTypeSchema,
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1)).optional(),
  allowCustom: z.boolean().optional(),
  unit: z.string().trim().max(20).optional(),
});

export const categoryAttributeSchemaArray = z.array(categoryAttributeFieldSchema);

export type CategoryAttributeField = z.infer<typeof categoryAttributeFieldSchema>;

export function parseAttributeSchemaJson(raw: string | null | undefined): CategoryAttributeField[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    const result = categoryAttributeSchemaArray.safeParse(parsed);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export function parseProductAttributesJson(
  raw: string | null | undefined
): Record<string, string | number | boolean> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string | number | boolean>;
    }
    return {};
  } catch {
    return {};
  }
}

export interface AttributeValidationResult {
  ok: boolean;
  data: Record<string, string | number | boolean>;
  errors: Record<string, string>;
}

/**
 * Validates and normalizes a product's attributes payload against its category schema.
 * Preserves unknown keys only if they are primitive values when schema is empty,
 * otherwise enforces defined schema fields cleanly.
 */
export function validateAttributesAgainstSchema(
  input: Record<string, unknown>,
  schema: CategoryAttributeField[]
): AttributeValidationResult {
  const normalized: Record<string, string | number | boolean> = {};
  const errors: Record<string, string> = {};

  for (const field of schema) {
    const rawVal = input[field.key];
    const isEmpty =
      rawVal === undefined ||
      rawVal === null ||
      (typeof rawVal === "string" && rawVal.trim() === "");

    if (isEmpty) {
      if (field.required) {
        errors[field.key] = `El campo "${field.label}" es obligatorio`;
      }
      continue;
    }

    switch (field.type) {
      case "boolean": {
        if (typeof rawVal === "boolean") {
          normalized[field.key] = rawVal;
        } else if (rawVal === "true" || rawVal === "1" || rawVal === "Sí") {
          normalized[field.key] = true;
        } else if (rawVal === "false" || rawVal === "0" || rawVal === "No") {
          normalized[field.key] = false;
        } else {
          errors[field.key] = `El campo "${field.label}" debe ser Sí o No`;
        }
        break;
      }
      case "number": {
        const num = typeof rawVal === "number" ? rawVal : Number(String(rawVal).replace(",", "."));
        if (!Number.isFinite(num) || num <= 0) {
          errors[field.key] = `El campo "${field.label}" debe ser un número válido mayor a 0`;
        } else {
          normalized[field.key] = num;
        }
        break;
      }
      case "select": {
        const str = String(rawVal).trim();
        const options = field.options ?? [];
        if (!field.allowCustom && options.length > 0 && !options.includes(str)) {
          errors[field.key] = `El valor "${str}" no es válido para "${field.label}"`;
        } else {
          normalized[field.key] = str;
        }
        break;
      }
      case "text":
      default: {
        normalized[field.key] = String(rawVal).trim();
        break;
      }
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    data: normalized,
    errors,
  };
}
