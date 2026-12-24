import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { App } from "@/app/App";
import { createQueryClient } from "@/app/query-client";
import { discardRestoredPage } from "@/app/restored-page";
import { routes } from "@/app/routes";

const root = document.getElementById("root");
if (!root) throw new Error("Elemen #root tidak ada");

discardRestoredPage(root, () => window.location.reload());

createRoot(root).render(
  <StrictMode>
    <App client={createQueryClient()} router={createBrowserRouter(routes)} />
  </StrictMode>,
);
