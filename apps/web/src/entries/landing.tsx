import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LandingPage } from "@/features/landing/LandingPage";
import type { LandingPreview } from "@/features/landing/landing.types";

const root = document.getElementById("root");
if (!root) throw new Error("Elemen #root tidak ada");

/*
 * Mode pratinjau hanya untuk `vite --mode demo`. Pada build biasa syarat ini menjadi konstanta
 * salah, sehingga data contoh tidak ikut dibundel.
 */
const preview: Promise<LandingPreview | undefined> =
  import.meta.env.MODE === "demo"
    ? import("@/features/landing/fixtures/preview").then((module) => module.landingPreview)
    : Promise.resolve(undefined);

void preview.then((data) => {
  createRoot(root).render(
    <StrictMode>
      <LandingPage preview={data} />
    </StrictMode>,
  );
});
