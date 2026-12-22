import type { Permission } from "@cic/contracts";
import { Outlet } from "react-router";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useCan } from "./session";

export function RequirePermission({ permission }: { permission: Permission }) {
  const can = useCan();
  if (can(permission)) return <Outlet />;
  return (
    <PageHeader
      title="Tidak punya akses"
      description="Peran Anda tidak mencakup halaman ini. Hubungi Super Admin bila Anda membutuhkannya."
    />
  );
}
