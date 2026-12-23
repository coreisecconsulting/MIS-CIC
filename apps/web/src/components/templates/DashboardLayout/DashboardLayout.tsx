import type { ReactNode } from "react";

type Props = {
  /** Merek lengkap di menu samping desktop. */
  brand: ReactNode;
  /** Merek singkat di header HP (logo saja). */
  compactBrand: ReactNode;
  /** Menu utama: menu samping di desktop, bilah bawah di HP. */
  navigation: ReactNode;
  /** Menu akun di kanan header. */
  account: ReactNode;
  children: ReactNode;
};

/**
 * Kerangka dashboard: tautan "Langsung ke isi", menu, header, dan isi selebar paling banyak
 * 1280 px (V-10). Hanya tata letak; data pengguna, izin, dan routing diisi oleh `app/AppLayout`.
 */
export function DashboardLayout({ brand, compactBrand, navigation, account, children }: Props) {
  return (
    <div className="min-h-dvh desktop:grid desktop:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-40 focus:rounded-control focus:bg-surface focus:p-3"
      >
        Langsung ke isi
      </a>

      <div className="z-20 border-line bg-surface max-desktop:fixed max-desktop:inset-x-0 max-desktop:bottom-0 max-desktop:border-t max-desktop:bg-surface/95 max-desktop:px-1.5 max-desktop:pt-1.5 max-desktop:pb-safe max-desktop:backdrop-blur-md desktop:sticky desktop:top-0 desktop:flex desktop:h-dvh desktop:flex-col desktop:overflow-y-auto desktop:border-r desktop:px-3.5 desktop:py-5">
        <div className="px-2 pb-4.5 max-desktop:hidden">{brand}</div>
        {navigation}
      </div>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-3.5 py-2.5 desktop:justify-end desktop:px-8 desktop:py-3.5">
          <div className="desktop:hidden">{compactBrand}</div>
          {account}
        </header>

        <main
          id="konten"
          tabIndex={-1}
          className="w-full max-w-page px-3.5 pt-4.5 pb-nav focus-visible:outline-none desktop:px-8 desktop:pt-7 desktop:pb-15"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
