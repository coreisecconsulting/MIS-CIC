import { lazy } from "react";
import { Navigate, type RouteObject } from "react-router";
import { Button } from "@/components/atoms/Button";
import { PageHeader } from "@/components/molecules/PageHeader";
import { RequirePermission } from "@/session/RequirePermission";
import { RequireRealm } from "@/session/RequireRealm";
import { AccountBoundary } from "./AccountBoundary";
import { AppLayout } from "./AppLayout";

const AuditLogsPage = lazy(() => import("../features/audit-logs/AuditLogsPage"));
const ClientsPage = lazy(() => import("../features/clients/ClientsPage"));
const ConsultantsPage = lazy(() => import("../features/consultants/ConsultantsPage"));
const RegistrationPage = lazy(() => import("../features/member-registration/RegistrationPage"));
const PortalLayout = lazy(() => import("../features/portal/PortalLayout"));
const MemberProfilePage = lazy(() => import("../features/portal/MemberProfilePage"));
const MemberRequestsPage = lazy(() => import("../features/portal/MemberRequestsPage"));
const MemberHome = lazy(() => import("../features/portal/MemberHome"));
const MembersPage = lazy(() => import("../features/members/MembersPage"));
const DevicesPage = lazy(() => import("../features/devices/DevicesPage"));
const HomePage = lazy(() => import("../features/home/HomePage"));
const LoginPage = lazy(() => import("../features/login/LoginPage"));
const CrmPage = lazy(() => import("../features/clients/CrmPage"));
const RequestsPage = lazy(() => import("../features/clients/RequestsPage"));
const CrmSettingsPage = lazy(() => import("../features/crm-settings/CrmSettingsPage"));
const OptionsPage = lazy(() => import("../features/master-data/OptionsPage"));
const OwnProfilePage = lazy(() => import("../features/consultants/own-profile/OwnProfilePage"));
const MyAvailabilityPage = lazy(() => import("../features/availability/MyAvailabilityPage"));
const SchedulingSetupPage = lazy(() => import("../features/scheduling-setup/SchedulingSetupPage"));
const ClosedDatesPage = lazy(() => import("../features/scheduling-setup/ClosedDatesPage"));
const MyProjectsPage = lazy(() => import("../features/projects/MyProjectsPage"));
const ProjectsPage = lazy(() => import("../features/projects/ProjectsPage"));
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
      description="Aplikasi mungkin baru diperbarui. Muat ulang halaman. Bila masih terjadi, beri tahu tim pengembang."
    />
    <Button onClick={() => window.location.reload()}>Muat ulang</Button>
  </main>
);

export const routes: RouteObject[] = [
  { path: "/app/masuk", element: <LoginPage />, errorElement: crashed },
  { path: "/portal/daftar", element: <Navigate to="/portal/masuk?lanjut=daftar" replace /> },
  { path: "/portal/masuk", element: <RegistrationPage />, errorElement: crashed },
  {
    path: "/portal",
    element: (
      <AccountBoundary>
        <RequireRealm realm="member">
          <PortalLayout />
        </RequireRealm>
      </AccountBoundary>
    ),
    errorElement: crashed,
    children: [
      { index: true, element: <MemberHome /> },
      { path: "profil", element: <MemberProfilePage /> },
      {
        element: <RequirePermission permission="portal.requests" scope="own" />,
        children: [{ path: "pengajuan", element: <MemberRequestsPage /> }],
      },
      { path: "perangkat", element: <DevicesPage /> },
      { path: "*", element: notFound },
    ],
  },
  {
    path: "/app",
    element: (
      <RequireRealm realm="internal">
        <AppLayout />
      </RequireRealm>
    ),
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
        element: <RequirePermission permission="scheduling.respond" scope="own" />,
        children: [{ path: "jadwal-saya", element: <MyAvailabilityPage /> }],
      },
      {
        element: <RequirePermission permission="scheduling.read" scope="all" />,
        children: [{ path: "tanggal-tutup", element: <ClosedDatesPage /> }],
      },
      {
        element: <RequirePermission permission="master-data.manage" scope="all" />,
        children: [{ path: "setelan-penjadwalan", element: <SchedulingSetupPage /> }],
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
          {
            element: <RequirePermission permission="consultation-requests.read" scope="all" />,
            children: [{ path: "pengajuan", element: <RequestsPage /> }],
          },
        ],
      },
      {
        element: <RequirePermission permission="members.read" scope="all" />,
        children: [{ path: "member", element: <MembersPage /> }],
      },
      {
        element: <RequirePermission permission="registration.manage" scope="all" />,
        children: [{ path: "member/pendaftaran", element: <MembersPage /> }],
      },
      {
        element: <RequirePermission permission="projects.read" scope="all" />,
        children: [{ path: "proyek/:id?", element: <ProjectsPage /> }],
      },
      {
        element: <RequirePermission permission="projects.read" scope="assigned" />,
        children: [{ path: "proyek-saya/:id?", element: <MyProjectsPage /> }],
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
