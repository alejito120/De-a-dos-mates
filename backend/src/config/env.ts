import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:4321"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://postgres:postgres@localhost:5432/dosmates"),
  DIRECT_URL: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default("product-images"),
  JWT_SECRET: z.string().min(8).default("dev-only-change-this-secret-in-production"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  DEFAULT_WHATSAPP_PHONE: z.string().default("5493413633233"),
  STORE_NAME: z.string().default("De a dos mates"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Error en variables de entorno:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
