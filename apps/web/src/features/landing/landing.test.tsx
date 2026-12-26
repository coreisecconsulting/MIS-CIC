import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LandingPage } from "./LandingPage";

function page() {
  render(<LandingPage />);
  return document.body;
}

describe("landing page publik", () => {
  it("tersusun dari bilah atas, tiga bagian utama, dan footer, dengan satu judul utama", () => {
    const body = page();
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByRole("contentinfo")).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Tata bisnis Anda bersama konsultan syariah",
    ]);
    const sections = [...body.querySelectorAll("main > section")].map(
      (section) => section.querySelector("h1, h2")?.textContent,
    );
    expect(sections).toEqual([
      "Tata bisnis Anda bersama konsultan syariah",
      "Tentang CORe ISEC",
      "Siap menata bisnis Anda?",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Tentang CORe ISEC",
      "Siap menata bisnis Anda?",
    ]);
  });

  it("menampilkan alur lima langkah dan tiga layanan", () => {
    page();
    const steps = within(screen.getByRole("list", { name: "Alur layanan" })).getAllByRole(
      "listitem",
    );
    expect(steps.map((step) => step.textContent)).toEqual([
      "1Gabung member",
      "2Konsultasi awal",
      "3Assessment",
      "4Presentasi hasil",
      "5Pendampingan",
    ]);
    expect(
      within(screen.getByRole("list", { name: "Layanan" }))
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(["Initial Business Check", "Pre-Assessment", "Pendampingan"]);
  });

  it("setiap link menuju bagian yang ada di halaman atau halaman masuk yang sudah ada", () => {
    const body = page();
    const links = screen.getAllByRole("link");
    const targets = links.map((link) => [link.textContent, link.getAttribute("href")]);
    expect(targets).toEqual([
      ["CORe ISECCONSULTING", "#top"],
      ["Profil", "#profil"],
      ["Kontak", "#kontak"],
      ["Masuk", "/app/masuk"],
      ["Kenali layanan kami", "#profil"],
    ]);
    for (const [, href] of targets) {
      if (href?.startsWith("#")) expect(body.querySelector(href)).not.toBeNull();
    }
    expect(
      within(screen.getByRole("navigation", { name: "Menu halaman depan" })).getAllByRole("link"),
    ).toHaveLength(3);
  });

  it("tidak menawarkan pendaftaran atau formulir yang belum ada, dan tidak memuat data palsu", () => {
    page();
    expect(document.querySelector("form, input, textarea")).toBeNull();
    expect(screen.queryByRole("link", { name: /gabung member/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /konsultasi/i })).toBeNull();
    expect(
      screen.getByText(
        "Layanan digital CORe ISEC sedang dipersiapkan. Pendaftaran member dan pengajuan konsultasi lewat website ini belum dibuka.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText("Pendaftaran member dan pengajuan konsultasi lewat website belum dibuka."),
    ).toBeTruthy();
    expect(screen.getByRole("contentinfo").textContent).toMatch(/^© \d{4} CORe ISEC Consulting$/);
    // Angka dampak, profil konsultan, dan kontak menunggu Phase 9 serta persetujuan pemilik proyek.
    expect(screen.queryByText(/WhatsApp|@|\+62/)).toBeNull();
    expect(screen.queryByRole("heading", { name: /Dampak|Konsultan di seluruh/ })).toBeNull();
  });

  it("terbuka tanpa login dan tanpa permintaan ke server", () => {
    page();
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it("merek dan lingkaran hiasan tidak dibacakan dua kali", () => {
    page();
    const brandLink = screen.getByRole("link", { name: "CORe ISEC Consulting, ke atas halaman" });
    expect(brandLink.getAttribute("href")).toBe("#top");
    const decorative = document.querySelectorAll("main [aria-hidden='true']");
    expect(decorative.length).toBeGreaterThan(0);
    for (const element of decorative) expect(element.querySelector("a, button")).toBeNull();
  });

  it("memakai logo resmi di bilah atas dan lingkaran hero sebagai hiasan", () => {
    page();
    const sources = [...document.querySelectorAll("img")].map((image) => [
      image.getAttribute("src"),
      image.getAttribute("alt"),
    ]);
    expect(sources).toEqual([
      ["/images/logo/logo-mark-128.webp", ""],
      ["/images/logo/logo-mark-512.webp", ""],
    ]);
  });
});
