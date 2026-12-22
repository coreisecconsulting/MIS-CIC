import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardLayout } from "./DashboardLayout";

describe("DashboardLayout", () => {
  it("menempatkan setiap slot di landmark yang benar", () => {
    render(
      <DashboardLayout
        brand={<p>Merek lengkap</p>}
        compactBrand={<p>Merek singkat</p>}
        navigation={<nav aria-label="Menu utama">Menu</nav>}
        account={<button type="button">Akun</button>}
      >
        <h1>Isi</h1>
      </DashboardLayout>,
    );
    const main = screen.getByRole("main");
    expect(main.id).toBe("konten");
    expect(within(main).getByRole("heading", { name: "Isi" })).toBeTruthy();
    expect(main.className).toContain("max-w-page");
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("button", { name: "Akun" })).toBeTruthy();
    expect(within(header).getByText("Merek singkat")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Menu utama" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Langsung ke isi" }).getAttribute("href")).toBe(
      "#konten",
    );
  });
});
