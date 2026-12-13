import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Match the "@/..." import alias used by the app.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "node" },
});
