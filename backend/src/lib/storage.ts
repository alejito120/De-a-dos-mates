import crypto from "node:crypto";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";
import { HttpError } from "../middlewares/errorHandler.js";

let cachedClient: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new HttpError(
      500,
      "Supabase Storage no está configurado (faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY)."
    );
  }
  if (!cachedClient) {
    cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

export async function uploadProductImage(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<string> {
  const client = getSupabaseClient();
  const ext = path.extname(originalName).toLowerCase() || ".jpg";
  const objectPath = `products/${Date.now()}-${crypto.randomUUID()}${ext}`;

  const { error } = await client.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: false,
      cacheControl: "31536000",
    });

  if (error) {
    throw new HttpError(500, `Error al subir imagen a Supabase Storage: ${error.message}`);
  }

  const { data } = client.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .getPublicUrl(objectPath);

  return data.publicUrl;
}

function extractStorageObjectPath(url: string): string | null {
  if (env.SUPABASE_URL && !url.startsWith(env.SUPABASE_URL)) return null;
  const marker = `/storage/v1/object/public/${env.SUPABASE_STORAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

export async function deleteStoredImage(url: string): Promise<void> {
  if (!url) return;
  const objectPath = extractStorageObjectPath(url);
  if (!objectPath) return;
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return;

  try {
    const client = getSupabaseClient();
    const { error } = await client.storage
      .from(env.SUPABASE_STORAGE_BUCKET)
      .remove([objectPath]);
    if (error) {
      console.warn(`No se pudo borrar la imagen ${objectPath} en Supabase:`, error.message);
    }
  } catch (err) {
    console.warn(`No se pudo borrar la imagen ${objectPath} en Supabase:`, err);
  }
}
