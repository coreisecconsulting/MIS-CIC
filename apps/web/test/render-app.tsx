import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { routes } from "@/app/routes";
import { ToastProvider } from "@/components/molecules/Toast";

/** Jawaban palsu per `METHOD /alamat`, tanpa bagian setelah tanda tanya. */
export type Replies = Record<string, () => Response | Promise<Response>>;

export const signedIn = (...permissions: string[]): Replies => ({
  "GET /api/v1/me": () => Response.json({ data: { id: "u1", name: "Alya", permissions } }),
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
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return router;
}

export const denied = (status: number, code: string, message: string, fields = {}) =>
  Response.json({ error: { code, message, requestId: "r1", fields } }, { status });
