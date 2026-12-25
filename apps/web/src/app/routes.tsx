import { lazy } from "react";
import type { RouteObject } from "react-router";
import { Button } from "@/components/atoms/Button";
import { PageHeader } from "@/components/molecules/PageHeader";
import { RequirePermission } from "@/session/RequirePermission";
import { AppLayout } from "./AppLayout";

const AuditLogsPage = lazy(() => import("../features/audit-logs/AuditLogsPage"));
const ClientsPage = lazy(() => import("../features/clients/ClientsPage"));
const ConsultantsPage = lazy(() => import("../features/consultants/ConsultantsPage"));
const DevicesPage = lazy(() => import("../features/devices/DevicesPage"));
const HomePage = lazy(() => import("../features/home/HomePage"));
const LoginPage = lazy(() => import("../features/login/LoginPage"));
const CrmPage = lazy(() => import("../features/clients/CrmPage"));
const CrmSettingsPage = lazy(() => import("../features/crm-settings/CrmSettingsPage"));
const OptionsPage = lazy(() => import("../features/master-data/OptionsPage"));
const OwnProfilePage = lazy(() => import("../features/consultants/own-profile/OwnProfilePage"));
const SystemStatusPage = lazy(() => import("../features/system-status/SystemStatusPage"));
const UsersPage = lazy(() => import("../features/users/UsersPage"));

const notFound = (
  <PageHeader
    title="Halaman tidak ditemukan"
    description="Alamatnya mungkin salah, atau halaman ini belum tersedia."
  />
);

/** Juga muncul bila file halaman versi lama sudah tidak ada setelah rilis baru. */
const crashed = (
  <main className="p-6">
    <PageHeader
      title="Halaman ini gagal ditampilkan"
      description="Muat ulang halaman. Bila masih terjadi, beri tahu tim pengembang."
    />
    <Button onClick={() => window.location.reload()}>Muat ulang</Button>
  </main>
);

export const routes: RouteObject[] = [
  { path: "/app/masuk", element: <LoginPage />, errorElement: crashed },
  {
    path: "/app",
    element: <AppLayout />,
    errorElement: crashed,
    children: [
      { index: true, element: <HomePage /> },
      { path: "perangkat", element: <DevicesPage /> },
      { path: "status", element: <SystemStatusPage /> },
      {
        element: <RequirePermission permission="users.manage" />,
        children: [{ path: "pengguna", element: <UsersPage /> }],
      },
      {
        element: <RequirePermission permission="crm-stages.manage" scope="all" />,
        children: [{ path: "tahap-klien", element: <CrmSettingsPage /> }],
      },
      {
        element: <RequirePermission permission="master-data.manage" />,
        children: [{ path: "kategori", element: <OptionsPage /> }],
      },
      {
        element: <RequirePermission permission="consultants.manage" scope="own" />,
        children: [{ path: "profil", element: <OwnProfilePage /> }],
      },
      {
        element: <RequirePermission permission="consultants.read" scope="all" />,
        children: [{ path: "konsultan/:id?", element: <ConsultantsPage /> }],
      },
      {
        element: <RequirePermission permission="clients.read" scope="all" />,
        children: [
          { path: "klien/:id?", element: <ClientsPage /> },
          { path: "crm/:id?", element: <CrmPage /> },
        ],
      },
      {
        element: <RequirePermission permission="audit-logs.read" />,
        children: [{ path: "riwayat-aktivitas", element: <AuditLogsPage /> }],
      },
      { path: "*", element: notFound },
    ],
  },
  { path: "*", element: <main className="p-6">{notFound}</main> },
];
