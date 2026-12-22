/** Halaman sementara. Isi lengkapnya dibangun di Phase 9. */
export function LandingPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-3xl font-semibold text-balance text-brand">CORe ISEC Consulting</h1>
      <p className="max-w-prose text-lg text-ink-soft">
        Halaman depan sedang disiapkan. Dashboard untuk tim dan konsultan sedang dibangun bertahap.
      </p>
      <p>
        <a className="link inline-flex min-h-11 items-center" href="/app">
          Buka dashboard
        </a>
      </p>
    </main>
  );
}
