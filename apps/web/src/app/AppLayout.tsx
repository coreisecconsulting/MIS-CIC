import { lazy, Suspense } from "react";
import { Navigate, Outlet } from "react-router";
import { Brand } from "@/components/atoms/Brand";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { AccountMenu } from "@/components/organisms/AccountMenu";
import { DashboardLayout } from "@/components/templates/DashboardLayout";
import { ApiError } from "@/lib/api-client";
import { useCan, useLogout, useMe } from "@/session/session";
import { AccountBoundary } from "./AccountBoundary";
import { MainNav } from "./MainNav";
import { useNavigation } from "./navigation";

const AvailabilitySwitch = lazy(
  () => import("../features/consultants/own-profile/AvailabilitySwitch"),
);

/**
 * Proses keluar dipegang komponen kecil ini, bukan `AppLayout`. Bila dipegang `AppLayout`,
 * perubahan status keluar membuat `AppLayout` dirender ulang setelah cache dikosongkan, sehingga
 * `/me` diminta lagi sebelum pindah ke halaman masuk.
 */
function Account({ name }: { name: string }) {
  const logout = useLogout();
  return (
    <AccountMenu
      devicesHref="/app/perangkat"
      name={name}
      onLogout={() => logout.mutate()}
      pending={logout.isPending}
    />
  );
}

export function AppLayout() {
  return (
    <AccountBoundary>
      <Layout />
    </AccountBoundary>
  );
}

/** Mengisi `DashboardLayout` dengan data pengguna, menu sesuai izin, dan proses keluar. */
function Layout() {
  const me = useMe();
  const items = useNavigation();
  const can = useCan();

  if (me.isPending) {
    return (
      <p role="status" className="p-6">
        Memuat…
      </p>
    );
  }
  if (me.isError) {
    if (me.error instanceof ApiError && me.error.status === 401) {
      return <Navigate to="/app/masuk" replace />;
    }
    return (
      <main className="p-6">
        <ErrorNotice error={me.error} onRetry={() => me.refetch()} />
      </main>
    );
  }

  return (
    <DashboardLayout
      brand={<Brand />}
      compactBrand={<Brand variant="mark" />}
      navigation={<MainNav items={items} />}
      account={
        <div className="flex items-center gap-2.5">
          {can("consultants.manage", "own") && (
            <Suspense fallback={null}>
              <AvailabilitySwitch />
            </Suspense>
          )}
          <Account name={me.data.name} />
        </div>
      }
    >
      <Suspense fallback={<p role="status">Memuat halaman…</p>}>
        <Outlet />
      </Suspense>
    </DashboardLayout>
  );
}
