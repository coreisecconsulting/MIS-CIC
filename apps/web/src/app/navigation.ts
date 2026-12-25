import type { Permission, Scope } from "@cic/contracts";
import {
  Activity,
  Building2,
  History,
  House,
  ListChecks,
  type LucideIcon,
  Milestone,
  SquareKanban,
  UserRound,
  Users,
  UsersRound,
} from "lucide-react";
import { useCan } from "@/session/session";

export type NavigationItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Menu hanya tampil untuk yang punya izin ini. Pasang izin yang sama di routes.tsx. */
  permission?: Permission;
  /** Bila diisi, izinnya harus dimiliki dengan cakupan ini. Lihat `useCan`. */
  scope?: Scope;
};

/** Menu ditambahkan bersama fiturnya, supaya tidak ada menu yang mengarah ke halaman kosong. */
export const navigation: NavigationItem[] = [
  { to: "/app", label: "Beranda", icon: House },
  {
    to: "/app/konsultan",
    label: "Konsultan",
    icon: UsersRound,
    permission: "consultants.read",
    scope: "all",
  },
  {
    to: "/app/klien",
    label: "Klien",
    icon: Building2,
    permission: "clients.read",
    scope: "all",
  },
  {
    to: "/app/crm",
    label: "CRM",
    icon: SquareKanban,
    permission: "clients.read",
    scope: "all",
  },
  { to: "/app/pengguna", label: "Pengguna", icon: Users, permission: "users.manage" },
  {
    to: "/app/kategori",
    label: "Kategori",
    icon: ListChecks,
    permission: "master-data.manage",
  },
  {
    to: "/app/tahap-klien",
    label: "Tahap Klien",
    icon: Milestone,
    permission: "crm-stages.manage",
    scope: "all",
  },
  {
    to: "/app/riwayat-aktivitas",
    label: "Riwayat Aktivitas",
    icon: History,
    permission: "audit-logs.read",
  },
  { to: "/app/status", label: "Status", icon: Activity },
  {
    to: "/app/profil",
    label: "Profil",
    icon: UserRound,
    permission: "consultants.manage",
    scope: "own",
  },
];

/**
 * Menu yang boleh dilihat pengguna ini. Hanya untuk tampilan: halaman tetap dijaga
 * `RequirePermission`, dan data tetap dijaga `requires()` di API.
 */
export function useNavigation(): NavigationItem[] {
  const can = useCan();
  return navigation.filter(({ permission, scope }) => !permission || can(permission, scope));
}

/** Bilah bawah di HP memuat empat menu. Bila lebih, sisanya dibuka lewat tombol Lainnya. */
export const BAR_ITEMS = 4;
