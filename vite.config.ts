import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `npm run dev` = Dev test (screens 5173 → API 5180); `npm run dev:prodtest` = Prod test (screens 5174 → API 5181).
// API_URL overrides the API address.
export default defineConfig(({ mode }) => {
  const prodTest = mode === "prodtest";
  const target = process.env.API_URL || (prodTest ? "http://localhost:5181" : "http://localhost:5180");
  const api = {
    "/api": target,
    "/health": target
  };
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
    },
    build: { chunkSizeWarningLimit: 4000 },
    server: { port: prodTest ? 5174 : 5173, strictPort: true, proxy: api },
    preview: { port: 4173, proxy: api }
  };
});
