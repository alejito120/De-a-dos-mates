import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { getStoreSettingsMap } from "./routes/settings.routes.js";
import { loadActiveCategories } from "./routes/categories.routes.js";
import { loadActiveProductsSnapshot } from "./routes/products.routes.js";

const app = createApp(prisma);

app.listen(env.PORT, () => {
  console.log(`API De a dos mates escuchando en http://localhost:${env.PORT}`);
  void Promise.all([
    getStoreSettingsMap(prisma),
    loadActiveCategories(prisma),
    loadActiveProductsSnapshot(prisma),
  ]).catch((err) => {
    console.warn("No se pudo precalentar la caché inicial:", err.message);
  });
});
