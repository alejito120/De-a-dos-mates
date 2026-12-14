import { env } from "./config/env.js";
import { createApp } from "./app.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`API De a dos mates escuchando en http://localhost:${env.PORT}`);
});
