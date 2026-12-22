import { Suspense } from "react";
import { Navigate, Outlet } from "react-router";
import { ErrorNotice } from "../components/ErrorNotice";
import { ApiError } from "../lib/api-client";
import { useMe } from "../session/session";
import { AccountMenu } from "./AccountMenu";
import { Brand } from "./Brand";
import { MainNav } from "./MainNav";
import { useNavigation } from "./navigation";

/** Kerangka aplikasi: menu samping (bilah bawah di HP), header dengan menu akun, dan isi halaman. */
export function AppLayout() {
  const me = useMe();
  const items = useNavigation();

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
    <div className="min-h-dvh desktop:grid desktop:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-40 focus:rounded-control focus:bg-surface focus:p-3"
      >
        Langsung ke isi
      </a>

      <div className="z-20 border-line bg-surface max-desktop:fixed max-desktop:inset-x-0 max-desktop:bottom-0 max-desktop:border-t max-desktop:bg-surface/95 max-desktop:px-1.5 max-desktop:pt-1.5 max-desktop:pb-safe max-desktop:backdrop-blur-md desktop:sticky desktop:top-0 desktop:flex desktop:h-dvh desktop:flex-col desktop:overflow-y-auto desktop:border-r desktop:px-3.5 desktop:py-5">
        <div className="px-2 pb-4.5 max-desktop:hidden">
          <Brand />
        </div>
        <MainNav items={items} />
      </div>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-3.5 py-2.5 desktop:justify-end desktop:px-8 desktop:py-3.5">
          <div className="desktop:hidden">
            <Brand compact />
          </div>
          <AccountMenu name={me.data.name} />
        </header>

        <main
          id="konten"
          tabIndex={-1}
          className="w-full max-w-page px-3.5 pt-4.5 pb-nav focus-visible:outline-none desktop:px-8 desktop:pt-7 desktop:pb-15"
        >
          <Suspense fallback={<p role="status">Memuat halaman…</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
