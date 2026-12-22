import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LandingPage } from "../features/landing/LandingPage";

const root = document.getElementById("root");
if (!root) throw new Error("Elemen #root tidak ada");

createRoot(root).render(
  <StrictMode>
    <LandingPage />
  </StrictMode>,
);
