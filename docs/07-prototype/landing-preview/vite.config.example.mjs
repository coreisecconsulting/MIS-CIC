/*
 * CONTOH. Salin ke apps/web/.landing-preview/vite.config.mjs (folder itu diabaikan Git), lalu isi
 * outDir dan tunnelHost. Salinan berisi nama host tunnel: jangan di-commit.
 * Pratinjau statis landing page dalam mode demo, untuk diperlihatkan lewat tunnel (Ngrok).
 * - Hanya entri landing (index.html); tanpa dashboard, halaman masuk, 404, atau _redirects.
 * - Tanpa proxy /api dan /auth, tanpa source map, tanpa berkas sumber.
 * - Hanya berkas publik yang dibutuhkan landing yang disalin (font, logo, favicon).
 * - Peta Indonesia berlisensi (geoBoundaries, ODbL) ikut sebagai aset hasil build.
 * - Hasil build di luar repository dan di luar folder yang dilayani Worker (apps/web/dist).
 */
import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const web = path.resolve(import.meta.dirname, "..");
const outDir = "<folder-di-luar-repository>";
const tunnelHost = "<nama-host-tunnel>";
const assets = [
  "favicon.svg",
  "fonts/inter-latin.woff2",
  "fonts/inter-latin-ext.woff2",
  "fonts/montserrat-latin.woff2",
  "fonts/montserrat-latin-ext.woff2",
  "fonts/OFL-Inter.txt",
  "fonts/OFL-Montserrat.txt",
  "images/logo/logo-mark-128.webp",
  "images/logo/logo-mark-512.webp",
];

function copyLandingAssets() {
  return {
    name: "copy-landing-assets",
    apply: "build",
    closeBundle() {
      for (const file of assets) {
        const target = path.join(outDir, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(web, "public", file), target);
      }
    },
  };
}

export default defineConfig({
  root: web,
  mode: "demo",
  appType: "mpa",
  // Tidak membaca berkas .env lokal apa pun.
  envDir: import.meta.dirname,
  publicDir: false,
  plugins: [react(), tailwindcss(), copyLandingAssets()],
  resolve: { alias: [{ find: /^@\//, replacement: `${path.join(web, "src")}/` }] },
  build: {
    outDir,
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: { input: { landing: path.join(web, "index.html") } },
  },
  preview: {
    host: "localhost",
    port: 4173,
    strictPort: true,
    allowedHosts: [tunnelHost],
    headers: {
      "Content-Security-Policy":
        "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "no-store",
    },
  },
});
