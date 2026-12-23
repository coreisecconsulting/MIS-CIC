import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-client";
import { denied, openApp, signedIn } from "../../test/render-app";
import { shouldRetry } from "./query-client";

const health = (status: "ok" | "degraded", database: "ok" | "failed", http: number) => () =>
  Response.json(
    { data: { status, environment: "local", version: "dev", checks: { database } } },
    { status: http },
  );

describe("aplikasi", () => {
  it("menandai menu halaman yang sedang dibuka", async () => {
    openApp("/app", signedIn());
    expect(await screen.findByRole("heading", { name: "Selamat datang, Alya" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Beranda" }).getAttribute("aria-current")).toBe("page");
  });

  it("mengarahkan ke halaman login bila belum masuk", async () => {
    openApp("/app", {
      "GET /api/v1/me": () => denied(401, "UNAUTHENTICATED", "Silakan masuk"),
      "GET /auth/options": () => Response.json({ data: { google: true, localUsers: [] } }),
    });
    expect(await screen.findByRole("link", { name: "Masuk dengan Google" })).toBeTruthy();
    // Merek dengan logo resmi di atas judul halaman masuk.
    expect(screen.getByRole("heading", { level: 1, name: "Masuk ke dashboard" })).toBeTruthy();
    expect(screen.getByText("CORe ISEC")).toBeTruthy();
    expect(document.querySelector("main img")?.getAttribute("src")).toBe(
      "/images/logo/logo-mark-128.webp",
    );
  });

  it("menjelaskan alasan login ditolak", async () => {
    openApp("/app/masuk?gagal=belum-terdaftar", {
      "GET /auth/options": () => Response.json({ data: { google: true, localUsers: [] } }),
    });
    expect((await screen.findByRole("alert")).textContent).toContain("belum terdaftar");
  });

  it("menyembunyikan menu dan halaman tanpa izin", async () => {
    openApp("/app/pengguna", signedIn("master-data.manage"));
    expect(await screen.findByRole("heading", { name: "Tidak punya akses" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kategori" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Pengguna" })).toBeNull();
  });

  it("menampilkan status sistem", async () => {
    openApp("/app/status", { ...signedIn(), "GET /api/v1/health": health("ok", "ok", 200) });
    expect(await screen.findByText("Terhubung")).toBeTruthy();
  });

  it("menampilkan database yang gagal, walaupun server menjawab 503", async () => {
    openApp("/app/status", {
      ...signedIn(),
      "GET /api/v1/health": health("degraded", "failed", 503),
    });
    expect(await screen.findByText("Tidak bisa dibaca")).toBeTruthy();
  });

  it("menampilkan pesan dan tombol ulang bila server tidak terjangkau", async () => {
    openApp("/app", {});
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  });

  it("menampilkan halaman tidak ditemukan", async () => {
    openApp("/app/tidak-ada", signedIn());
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
