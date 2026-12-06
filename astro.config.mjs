import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  output: "server",
  adapter: node({
    mode: "standalone",
    // Backstop for request bodies without a Content-Length. Image uploads
    // are capped at 20 MB in /api/upload; nothing else comes close.
    bodySizeLimit: 25 * 1024 * 1024,
  }),
  integrations: [react()],
  server: {
    port: 4321,
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
