import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const root = import.meta.dirname;

/** Meniru aturan di public/_redirects saat pengembangan lokal. */
function appRoutes(): Plugin {
  return {
    name: "cic-app-routes",
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (/^\/(app|portal)(\/|\?|$)/.test(request.url ?? "")) request.url = "/app.html";
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), appRoutes()],
  // `@/` menunjuk ke src/. Sama dengan `paths` di tsconfig.json dan alias di vitest.config.ts.
  resolve: { alias: [{ find: /^@\//, replacement: `${path.join(root, "src")}/` }] },
  build: {
    rollupOptions: {
      input: {
        landing: path.join(root, "index.html"),
        app: path.join(root, "app.html"),
        notFound: path.join(root, "404.html"),
      },
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:8787",
      "/auth": "http://localhost:8787",
    },
  },
});
