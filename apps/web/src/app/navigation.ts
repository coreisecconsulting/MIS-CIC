import { Activity, House, type LucideIcon } from "lucide-react";

export type NavigationItem = { to: string; label: string; icon: LucideIcon };

/** Menu ditambahkan bersama fiturnya, supaya tidak ada menu yang mengarah ke halaman kosong. */
export const navigation: NavigationItem[] = [
  { to: "/app", label: "Beranda", icon: House },
  { to: "/app/status", label: "Status sistem", icon: Activity },
];
