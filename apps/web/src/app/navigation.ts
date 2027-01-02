import type { Permission, Scope } from "@cic/contracts";
import {
  Activity,
  Building2,
  CalendarClock,
  CalendarCog,
  CalendarOff,
  FolderKanban,
  History,
  House,
  IdCard,
  Inbox,
  ListChecks,
  type LucideIcon,
  Milestone,
  SquareKanban,
  UserRound,
  Users,
  UsersRound,
} from "lucide-react";
import { matchPath } from "react-router";
import { useCan } from "@/session/session";

export type NavigationItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Judul kelompok di menu samping desktop. Menu sekelompok ditulis berurutan. */
  group?: string;
  /** Menu hanya tampil untuk yang punya izin ini. Pasang izin yang sama di routes.tsx. */
  permission?: Permission;
  /** Bila diisi, izinnya harus dimiliki dengan cakupan ini. Lihat `useCan`. */
  scope?: Scope;
  /** Izin kedua yang juga wajib, dengan cakupan yang sama. */
  also?: Permission;
};

/** Menu ditambahkan bersama fiturnya, supaya tidak ada menu yang mengarah ke halaman kosong. */
export const navigation: NavigationItem[] = [
  { to: "/app", label: "Beranda", icon: House },
  {
    to: "/app/konsultan",
    group: "Operasional",
    label: "Konsultan",
    icon: UsersRound,
    permission: "consultants.read",
    scope: "all",
  },
  {
    to: "/app/klien",
    group: "Operasional",
    label: "Klien",
    icon: Building2,
    permission: "clients.read",
    scope: "all",
  },
  {
    to: "/app/crm",
    group: "Operasional",
    label: "CRM",
    icon: SquareKanban,
    permission: "clients.read",
    scope: "all",
  },
  {
    to: "/app/pengajuan",
    group: "Operasional",
    label: "Pengajuan",
    icon: Inbox,
    permission: "consultation-requests.read",
    scope: "all",
    also: "clients.read",
  },
  {
    to: "/app/proyek",
    group: "Operasional",
    label: "Proyek",
    icon: FolderKanban,
    permission: "projects.read",
    scope: "all",
  },
  {
    to: "/app/proyek-saya",
    group: "Operasional",
    label: "Proyek Saya",
    icon: FolderKanban,
    permission: "projects.read",
    scope: "assigned",
  },
  {
    to: "/app/jadwal-saya",
    group: "Operasional",
    label: "Jadwal Saya",
    icon: CalendarClock,
    permission: "scheduling.respond",
    scope: "own",
  },
  {
    to: "/app/tanggal-tutup",
    group: "Operasional",
    label: "Tanggal Tutup",
    icon: CalendarOff,
    permission: "scheduling.read",
    scope: "all",
  },
  {
    to: "/app/member",
    group: "Operasional",
    label: "Member",
    icon: IdCard,
    permission: "members.read",
    scope: "all",
  },
  {
    to: "/app/pengguna",
    group: "Administrasi",
    label: "Pengguna",
    icon: Users,
    permission: "users.manage",
  },
  {
    to: "/app/kategori",
    group: "Administrasi",
    label: "Kategori",
    icon: ListChecks,
    permission: "master-data.manage",
  },
  {
    to: "/app/setelan-penjadwalan",
    group: "Administrasi",
    label: "Penjadwalan",
    icon: CalendarCog,
    permission: "master-data.manage",
    scope: "all",
  },
  {
    to: "/app/tahap-klien",
    group: "Administrasi",
    label: "Tahap Klien",
    icon: Milestone,
    permission: "crm-stages.manage",
    scope: "all",
  },
  {
    to: "/app/riwayat-aktivitas",
    group: "Administrasi",
    label: "Riwayat Aktivitas",
    icon: History,
    permission: "audit-logs.read",
  },
  { to: "/app/status", group: "Sistem", label: "Status", icon: Activity },
  {
    to: "/app/profil",
    group: "Sistem",
    label: "Profil",
    icon: UserRound,
    permission: "consultants.manage",
    scope: "own",
  },
];

const matches = ({ to }: NavigationItem, pathname: string) =>
  matchPath({ path: to, end: to === "/app" }, pathname) !== null;

/** Menu tempat alamat ini berada, termasuk rinciannya. */
export const findCurrent = (items: readonly NavigationItem[], pathname: string) =>
  items.find((item) => matches(item, pathname));

/**
 * Menu yang boleh dilihat pengguna ini. Hanya untuk tampilan: halaman tetap dijaga
 * `RequirePermission`, dan data tetap dijaga `requires()` di API.
 */
export function useNavigation(): NavigationItem[] {
  const can = useCan();
  return navigation.filter(
    ({ permission, scope, also }) =>
      (!permission || can(permission, scope)) && (!also || can(also, scope)),
  );
}

/** Bilah bawah di HP memuat empat menu. Bila lebih, sisanya dibuka lewat tombol Lainnya. */
export const BAR_ITEMS = 4;
