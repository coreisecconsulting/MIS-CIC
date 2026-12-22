import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { createQueryClient } from "../src/app/query-client";
import { routes } from "../src/app/routes";
import { ToastProvider } from "../src/components/toast";

/** Jawaban palsu per `METHOD /alamat`, tanpa bagian setelah tanda tanya. */
export type Replies = Record<string, () => Response>;

export const signedIn = (...permissions: string[]): Replies => ({
  "GET /api/v1/me": () => Response.json({ data: { id: "u1", name: "Alya", permissions } }),
});

export function openApp(path: string, replies: Replies) {
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const reply = replies[`${init?.method ?? "GET"} ${String(input).split("?")[0]}`];
    if (!reply) throw new Error(`Belum ada jawaban palsu untuk ${init?.method} ${input}`);
    return reply();
  });
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return router;
}

export const denied = (status: number, code: string, message: string, fields = {}) =>
  Response.json({ error: { code, message, requestId: "r1", fields } }, { status });
