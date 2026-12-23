import type { Permission, Scope } from "@cic/contracts";
import { Outlet } from "react-router";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useCan } from "./session";

export function RequirePermission({
  permission,
  scope,
}: {
  permission: Permission;
  scope?: Scope;
}) {
  const can = useCan();
  if (can(permission, scope)) return <Outlet />;
  return (
    <PageHeader
      title="Tidak punya akses"
      description="Peran Anda tidak mencakup halaman ini. Hubungi Super Admin bila Anda membutuhkannya."
    />
  );
}
