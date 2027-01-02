import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LandingPage } from "./LandingPage";

const service = (key: string, name: string, summary: string | null = null) => ({
  key,
  name,
  summary,
  icon: "store",
});
const answer = (...replies: (() => Response)[]) => {
  for (const reply of replies) vi.mocked(fetch).mockImplementationOnce(async () => reply());
  render(<LandingPage />);
};
const cards = async () =>
  within(await screen.findByRole("list", { name: "Layanan" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("layanan di halaman depan", () => {
  it("berasal dari Master Layanan menurut urutannya, dengan keterangan bila ada", async () => {
    answer(() =>
      Response.json({
        data: [service("b", "Layanan B", "Keterangan B."), service("a", "Layanan A")],
      }),
    );
    expect(await cards()).toEqual(["Layanan BKeterangan B.", "Layanan A"]);
  });

  it("yang gagal dimuat disebutkan tanpa daftar cadangan, dan bisa dicoba lagi", async () => {
    answer(
      () => new Response(null, { status: 429 }),
      () => Response.json({ data: [service("a", "Layanan A")] }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Daftar layanan belum bisa dimuat.",
    );
    expect(screen.queryByRole("list", { name: "Layanan" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(await cards()).toEqual(["Layanan A"]);
  });

  it("jawaban yang membawa kolom lain ditolak", async () => {
    answer(() => Response.json({ data: [{ ...service("a", "Layanan A"), version: 3 }] }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText("Layanan A")).toBeNull();
  });

  it("daftar kosong diberi keterangan", async () => {
    answer(() => Response.json({ data: [] }));
    expect(await screen.findByText("Daftar layanan sedang disiapkan.")).toBeTruthy();
  });
});
