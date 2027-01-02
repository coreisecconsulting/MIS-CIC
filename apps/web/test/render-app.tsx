import { render } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { vi } from "vitest";
import { App } from "@/app/App";
import { createQueryClient } from "@/app/query-client";
import { routes } from "@/app/routes";

// Halaman dimuat lazy. Tanpa ini, test pertama di setiap berkas ikut menanggung waktu memuat kodenya,
// dan pernah melewati batas 5 detik saat komputer sibuk. AuditLogsPage tidak ikut, karena
// app/account-navigation.test.tsx perlu menahannya di tengah pemuatan.
await Promise.all([
  import("@/features/availability/MyAvailabilityPage"),
  import("@/features/clients/ClientsPage"),
  import("@/features/clients/CrmPage"),
  import("@/features/clients/RequestsPage"),
  import("@/features/crm-settings/CrmSettingsPage"),
  import("@/features/consultants/ConsultantsPage"),
  import("@/features/consultants/own-profile/OwnProfilePage"),
  import("@/features/devices/DevicesPage"),
  import("@/features/master-data/OptionsPage"),
  import("@/features/projects/MyProjectsPage"),
  import("@/features/projects/ProjectsPage"),
  import("@/features/scheduling-setup/ClosedDatesPage"),
  import("@/features/scheduling-setup/SchedulingSetupPage"),
  import("@/features/users/UsersPage"),
]);

/** Jawaban palsu per `METHOD /alamat`, tanpa bagian setelah tanda tanya. */
export type Replies = Record<string, () => Response | Promise<Response>>;

/**
 * Izin ditulis `nama` untuk cakupan all, `nama:assigned`, atau `nama:own`. Beberapa peran digabung seperti di server:
 * cakupan terluas yang berlaku, dan `own` tetap tercatat.
 */
export const meData = (
  id: string,
  name: string,
  grants: readonly string[],
  roles: readonly string[] = [],
  realm: "internal" | "member" = "internal",
) => {
  const only = (scope: string) =>
    grants.filter((grant) => grant.endsWith(`:${scope}`)).map((grant) => grant.split(":")[0] ?? "");
  const own = only("own");
  const all = grants.filter((grant) => !grant.includes(":"));
  const scopes = Object.fromEntries([
    ...own.map((permission) => [permission, "own"]),
    ...only("assigned").map((permission) => [permission, "assigned"]),
    ...all.map((permission) => [permission, "all"]),
  ]);
  return { id, name, realm, roles, permissions: Object.keys(scopes), scopes, ownPermissions: own };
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
  render(<App client={client} router={router} />);
  return router;
}

export const denied = (status: number, code: string, message: string, fields = {}) =>
  Response.json({ error: { code, message, requestId: "r1", fields } }, { status });
