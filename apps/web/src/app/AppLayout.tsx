import { Suspense } from "react";
import { Navigate, NavLink, Outlet } from "react-router";
import { ErrorNotice } from "../components/ErrorNotice";
import { ApiError } from "../lib/api-client";
import { useCan, useLogout, useMe } from "../session/session";
import { navigation } from "./navigation";

const itemClass = ({ isActive }: { isActive: boolean }) =>
  [
    "flex items-center rounded-md text-sm",
    "max-desktop:min-h-14 max-desktop:flex-1 max-desktop:flex-col max-desktop:justify-center max-desktop:gap-1 max-desktop:text-xs",
    "desktop:min-h-11 desktop:gap-3 desktop:px-3",
    isActive ? "bg-brand-soft font-semibold text-brand" : "text-ink-soft hover:text-ink",
  ].join(" ");

/** Satu elemen navigasi: menu samping di desktop, bilah bawah di layar 860 px ke bawah. */
export function AppLayout() {
  const me = useMe();
  const can = useCan();
  const logout = useLogout();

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

  const items = navigation.filter(({ permission }) => !permission || can(permission));
  return (
    <div className="min-h-dvh desktop:grid desktop:grid-cols-[15rem_1fr]">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:bg-surface focus:p-3"
      >
        Langsung ke isi
      </a>

      <div className="border-line bg-surface max-desktop:border-b desktop:border-r">
        <div className="max-desktop:flex max-desktop:items-center max-desktop:justify-between desktop:sticky desktop:top-0 desktop:p-4">
          <p className="px-4 py-3 font-semibold text-brand desktop:px-3 desktop:pt-1 desktop:pb-5">
            CORe ISEC
          </p>
          <nav
            aria-label="Menu utama"
            className="gap-1 max-desktop:fixed max-desktop:inset-x-0 max-desktop:bottom-0 max-desktop:z-10 max-desktop:flex max-desktop:border-t max-desktop:border-line max-desktop:bg-surface max-desktop:p-1 max-desktop:pb-[max(0.25rem,env(safe-area-inset-bottom))] desktop:flex desktop:flex-col"
          >
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === "/app"} className={itemClass}>
                <Icon aria-hidden="true" className="size-5" />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="px-4 text-sm desktop:mt-6 desktop:border-t desktop:border-line desktop:px-3 desktop:pt-4">
            <p className="text-ink-soft max-desktop:sr-only">{me.data.name}</p>
            <button
              type="button"
              className="link min-h-11 cursor-pointer"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              Keluar
            </button>
          </div>
        </div>
      </div>

      <main id="konten" className="w-full max-w-5xl px-4 pt-6 pb-24 desktop:px-8 desktop:py-8">
        <Suspense fallback={<p role="status">Memuat halaman…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
