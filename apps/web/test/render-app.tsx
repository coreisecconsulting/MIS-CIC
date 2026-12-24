import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { AccountToasts } from "@/app/AccountBoundary";
import { createQueryClient } from "@/app/query-client";
import { routes } from "@/app/routes";

// Halaman dimuat lazy. Tanpa ini, test pertama di setiap berkas ikut menanggung waktu memuat kodenya,
// dan pernah melewati batas 5 detik saat komputer sibuk. AuditLogsPage tidak ikut, karena
// app/account-navigation.test.tsx perlu menahannya di tengah pemuatan.
await Promise.all([
  import("@/features/consultants/ConsultantsPage"),
  import("@/features/consultants/own-profile/OwnProfilePage"),
  import("@/features/devices/DevicesPage"),
  import("@/features/master-data/OptionsPage"),
  import("@/features/users/UsersPage"),
]);

/** Jawaban palsu per `METHOD /alamat`, tanpa bagian setelah tanda tanya. */
export type Replies = Record<string, () => Response | Promise<Response>>;

/**
 * Izin ditulis `nama` untuk cakupan all, atau `nama:own`. Beberapa peran digabung seperti di server:
 * cakupan terluas yang berlaku, dan `own` tetap tercatat.
 */
export const meData = (id: string, name: string, grants: readonly string[]) => {
  const own = grants.filter((grant) => grant.endsWith(":own")).map((grant) => grant.slice(0, -4));
  const all = grants.filter((grant) => !grant.endsWith(":own"));
  const scopes = Object.fromEntries([
    ...own.map((permission) => [permission, "own"]),
    ...all.map((permission) => [permission, "all"]),
  ]);
  return { id, name, permissions: Object.keys(scopes), scopes, ownPermissions: own };
};

export const signedIn = (...permissions: string[]): Replies => ({
  "GET /api/v1/me": () => Response.json({ data: meData("u1", "Alya", permissions) }),
});

/** `client` diisi bila test perlu memeriksa atau memuat ulang cache. */
export function openApp(path: string, replies: Replies, client = createQueryClient()) {
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const reply = replies[`${init?.method ?? "GET"} ${String(input).split("?")[0]}`];
    if (!reply) throw new Error(`Belum ada jawaban palsu untuk ${init?.method} ${input}`);
    return reply();
  });
  client.setDefaultOptions({ queries: { retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <AccountToasts>
        <RouterProvider router={router} />
      </AccountToasts>
    </QueryClientProvider>,
  );
  return router;
}

export const denied = (status: number, code: string, message: string, fields = {}) =>
  Response.json({ error: { code, message, requestId: "r1", fields } }, { status });
