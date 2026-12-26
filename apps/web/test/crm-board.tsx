import { act, screen } from "@testing-library/react";
import { vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies } from "./render-app";

export const OPERATIONS = ["clients.read", "clients.crm.manage"];
export const ok = (data: unknown) => Response.json({ data });
export const NEXT = { key: "qualification", label: "Kualifikasi" };
export const card = (id: string, businessName: string, changes: Record<string, unknown> = {}) => ({
  id,
  code: `CIC-C-000${id.slice(1)}`,
  businessName,
  stage: { key: "lead_in", label: "Lead masuk" },
  pic: null,
  version: 3,
  next: NEXT,
  ...changes,
});
type Card = ReturnType<typeof card>;
type Column = {
  cards: Card[];
  total?: number;
  limit?: number;
  kept?: Card[];
  stages?: { key: string; label: string; total: number }[];
};
export const columnOf = (title: string, { cards, total, ...rest }: Column) => ({
  key: title,
  title,
  total: total ?? cards.length,
  limit: 5,
  cards,
  kept: [],
  stages: [],
  ...rest,
});
export const board = (columns: Record<string, Column>, figures = {}) => ({
  columns: Object.entries(columns).map(([title, column]) => columnOf(title, column)),
  figures: { newThisWeek: 3, agreement: { reached: 1, total: 3 }, ...figures },
});
export const START = board({
  "Klien Baru": { cards: [card("k1", "Kopi Satu"), card("k2", "Toko Dua")] },
  "Follow Up": { cards: [] },
});

export function open(extra: Replies = {}, permissions = OPERATIONS, path = "/app/crm") {
  const client = createQueryClient();
  let user = meData("u1", "Alya", permissions);
  const router = openApp(
    path,
    {
      "GET /api/v1/me": () => ok(user),
      "GET /api/v1/crm/board": () => ok(START),
      "POST /api/v1/clients/k1/stage": () => ok({ version: 4 }),
      "GET /api/v1/clients/k1": () => denied(404, "NOT_FOUND", "Klien ini tidak ditemukan."),
      ...extra,
    },
    client,
  );
  const become = async (id: string, next: string[]) => {
    user = meData(id, "Alya", next);
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["me"] });
    });
  };
  const cached = () =>
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map(({ state }) => state.data),
    );
  return { client, router, become, cached };
}
/** Bagian sesudah tanda tanya tidak ikut dibandingkan. */
export const calls = (part: string) =>
  vi.mocked(fetch).mock.calls.filter(([url]) => String(url).split("?")[0]?.endsWith(part));
export const writes = () =>
  calls("/stage").map(([url, init]) => ({
    url,
    body: JSON.parse(String(init?.body)),
    actor: new Headers(init?.headers).get("X-Expected-Actor"),
  }));
export const column = (name: string) =>
  screen.findByRole("region", { name: new RegExp(`^${name}`) });
export const advance = (name: string) =>
  screen.findByRole<HTMLButtonElement>("button", { name: `Majukan ${name} ke Kualifikasi` });
export function held() {
  let finish: (response: Response) => void = () => {};
  return {
    reply: () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
    answer: (response: Response) => act(async () => finish(response)),
  };
}
