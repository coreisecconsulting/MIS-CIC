import { lazy } from "react";
import type { RouteObject } from "react-router";
import { PageHeader } from "../components/PageHeader";
import { AppLayout } from "./AppLayout";

const HomePage = lazy(() => import("../features/home/HomePage"));
const SystemStatusPage = lazy(() => import("../features/system-status/SystemStatusPage"));

const notFound = (
  <PageHeader
    title="Halaman tidak ditemukan"
    description="Alamatnya mungkin salah, atau halaman ini belum tersedia."
  />
);

export const routes: RouteObject[] = [
  {
    path: "/app",
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "status", element: <SystemStatusPage /> },
      { path: "*", element: notFound },
    ],
  },
  { path: "*", element: <main className="p-6">{notFound}</main> },
];
