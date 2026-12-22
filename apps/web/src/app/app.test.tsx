import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../lib/api-client";
import { createQueryClient, shouldRetry } from "./query-client";
import { routes } from "./routes";

function open(path: string) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );
}

const health = (status: "ok" | "degraded", database: "ok" | "failed", http: number) =>
  Response.json(
    { data: { status, environment: "local", version: "dev", checks: { database } } },
    { status: http },
  );

describe("aplikasi", () => {
  it("menandai menu halaman yang sedang dibuka", async () => {
    open("/app");
    expect(await screen.findByRole("heading", { name: "Beranda" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Beranda" }).getAttribute("aria-current")).toBe("page");
  });

  it("menampilkan status sistem", async () => {
    vi.mocked(fetch).mockResolvedValue(health("ok", "ok", 200));
    open("/app/status");
    expect(await screen.findByText("Terhubung")).toBeTruthy();
  });

  it("menampilkan database yang gagal, walaupun server menjawab 503", async () => {
    vi.mocked(fetch).mockResolvedValue(health("degraded", "failed", 503));
    open("/app/status");
    expect(await screen.findByText("Tidak bisa dibaca")).toBeTruthy();
  });

  it("menampilkan pesan dan tombol ulang bila server tidak terjangkau", async () => {
    open("/app/status");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  });

  it("menampilkan halaman tidak ditemukan", async () => {
    open("/app/tidak-ada");
    expect(await screen.findByRole("heading", { name: "Halaman tidak ditemukan" })).toBeTruthy();
  });
});

describe("shouldRetry", () => {
  it("mencoba ulang gangguan sementara, bukan penolakan", () => {
    expect(shouldRetry(0, new ApiError("", 0, "NETWORK"))).toBe(true);
    expect(shouldRetry(0, new ApiError("", 503, "INTERNAL"))).toBe(true);
    expect(shouldRetry(2, new ApiError("", 503, "INTERNAL"))).toBe(false);
    expect(shouldRetry(0, new ApiError("", 403, "FORBIDDEN"))).toBe(false);
  });
});
