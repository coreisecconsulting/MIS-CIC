import { type LoginFailure, loginFailureSchema, loginOptionsSchema } from "@cic/contracts";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { Brand } from "@/components/atoms/Brand";
import { Button } from "@/components/atoms/Button";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { authGet, authPost } from "@/lib/api-client";

const failures: Record<LoginFailure, string> = {
  "belum-terdaftar":
    "Email Google ini belum terdaftar. Minta Super Admin mendaftarkannya, atau pakai akun lain.",
  "akun-nonaktif": "Akun Anda sedang dinonaktifkan. Hubungi Super Admin.",
  "akun-google-berbeda":
    "Email ini sudah tertaut ke akun Google lain. Minta Super Admin memeriksanya.",
  dibatalkan: "Login dibatalkan. Anda bisa mencobanya lagi.",
  gangguan: "Login belum berhasil. Coba sekali lagi.",
  "belum-disiapkan": "Login Google belum disiapkan di server ini.",
};

export default function LoginPage() {
  const [search] = useSearchParams();
  const failure = loginFailureSchema.safeParse(search.get("gagal"));
  const options = useQuery({
    queryKey: ["login-options"],
    queryFn: () => authGet("/options", loginOptionsSchema),
    select: (response) => response.data,
  });
  const localLogin = useMutation({
    mutationFn: (userId: string) => authPost("/local", { userId }),
    onSuccess: () => window.location.assign("/app"),
  });

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 py-10">
      <div>
        <Brand />
        <h1 className="mt-5 text-2xl font-semibold">Masuk ke dashboard</h1>
      </div>
      {failure.success && (
        <p role="alert" className="rounded-lg border border-danger/40 bg-surface p-4 text-danger">
          {failures[failure.data]}
        </p>
      )}
      {options.isError && <ErrorNotice error={options.error} onRetry={() => options.refetch()} />}
      {options.data?.google && (
        <a
          href="/auth/google/start"
          className="inline-flex min-h-12 items-center justify-center rounded-md bg-brand px-4 font-medium text-surface hover:bg-brand-strong"
        >
          Masuk dengan Google
        </a>
      )}
      {options.data && !options.data.google && options.data.localUsers.length === 0 && (
        <p>{failures["belum-disiapkan"]}</p>
      )}
      {options.data && options.data.localUsers.length > 0 && (
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="font-semibold">Akun contoh</h2>
          <p className="mt-1 mb-3 text-sm text-ink-soft">
            Hanya ada di komputer pengembangan. Ganti akun untuk mencoba tampilan setiap peran.
          </p>
          <div className="grid gap-2">
            {options.data.localUsers.map(({ id, name }) => (
              <Button
                key={id}
                variant="secondary"
                disabled={localLogin.isPending}
                onClick={() => localLogin.mutate(id)}
              >
                {name}
              </Button>
            ))}
          </div>
          {localLogin.isError && <ErrorNotice error={localLogin.error} />}
        </section>
      )}
    </main>
  );
}
