import type { Permission } from "@cic/contracts";
import { Activity, House, ListChecks, type LucideIcon, Users } from "lucide-react";

export type NavigationItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Menu hanya tampil untuk yang punya izin ini. Pasang izin yang sama di routes.tsx. */
  permission?: Permission;
};

/** Menu ditambahkan bersama fiturnya, supaya tidak ada menu yang mengarah ke halaman kosong. */
export const navigation: NavigationItem[] = [
  { to: "/app", label: "Beranda", icon: House },
  { to: "/app/pengguna", label: "Pengguna", icon: Users, permission: "users.manage" },
  {
    to: "/app/kategori",
    label: "Kategori",
    icon: ListChecks,
    permission: "master-data.manage",
  },
  { to: "/app/status", label: "Status", icon: Activity },
];
