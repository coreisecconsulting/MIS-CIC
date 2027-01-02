import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import html from "../../../index.html?raw";
import { landingContent } from "./content";
import { LandingPage } from "./LandingPage";
import { heroFigures, landingFigures, publicStatistics } from "./statistics";

function page() {
  render(<LandingPage />);
  return document.body;
}

describe("landing page publik", () => {
  it("tersusun dari bilah atas, empat bagian utama, dan footer, dengan satu judul utama", () => {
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
      "Layanan kami",
      "Siap menata bisnis Anda?",
    ]);
    expect(
      within(screen.getByRole("main"))
        .getAllByRole("heading", { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(["Tentang CORe ISEC", "Layanan kami", "Siap menata bisnis Anda?"]);
  });

  it("menampilkan alur lima langkah", () => {
    page();
    const steps = within(screen.getByRole("list", { name: "Alur layanan" })).getAllByRole(
      "listitem",
    );
    expect(steps.map((step) => step.textContent)).toEqual([
      "01Gabung member",
      "02Konsultasi awal",
      "03Assessment",
      "04Presentasi hasil",
      "05Pendampingan",
    ]);
  });

  it("setiap link menuju bagian yang ada di halaman atau halaman masuk yang sudah ada", () => {
    const body = page();
    const links = screen.getAllByRole("link");
    const targets = links.map((link) => [link.textContent, link.getAttribute("href")]);
    expect(targets).toEqual([
      ["CORe ISECCONSULTING", "#top"],
      ["Profil", "#profil"],
      ["Alur", "#alur"],
      ["Layanan", "#layanan"],
      ["Kontak", "#kontak"],
      ["Masuk", "/portal/masuk"],
      ["Kenali layanan kami", "#layanan"],
      ["+62 852-8483-7710", "https://wa.me/6285284837710"],
      ["coreisec.consulting@gmail.com", "mailto:coreisec.consulting@gmail.com"],
      ["coreisecconsulting.my.id", "https://coreisecconsulting.my.id/"],
      ["@coreisec.consulting", "https://www.instagram.com/coreisec.consulting"],
      ["@COReISECTV", "https://www.youtube.com/@COReISECTV"],
      ["", "https://www.instagram.com/coreisec.consulting"],
      ["", "https://www.youtube.com/@COReISECTV"],
      ["Profil", "#profil"],
      ["Alur", "#alur"],
      ["Layanan", "#layanan"],
      ["Kontak", "#kontak"],
      ["Masuk portal", "/portal/masuk"],
      ["+62 852-8483-7710", "https://wa.me/6285284837710"],
      ["coreisec.consulting@gmail.com", "mailto:coreisec.consulting@gmail.com"],
      ["coreisecconsulting.my.id", "https://coreisecconsulting.my.id/"],
    ]);
    for (const [, href] of targets) {
      if (href?.startsWith("#")) expect(body.querySelector(href)).not.toBeNull();
    }
    expect(
      within(screen.getByRole("navigation", { name: "Menu halaman depan" })).getAllByRole("link"),
    ).toHaveLength(6);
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
    expect(screen.getByRole("contentinfo").textContent).toMatch(/© \d{4} CORe ISEC Consulting$/);
    // Hanya kontak yang dikonfirmasi pemilik CORe ISEC, tanpa status yang tidak bisa dibuktikan.
    const contact = screen.getByRole("list", { name: "Kontak resmi" });
    expect(
      within(contact)
        .getAllByRole("listitem")
        .map((item) => [...item.querySelectorAll("p")].map((line) => line.textContent)),
    ).toEqual([
      ["WhatsApp", "+62 852-8483-7710"],
      ["Email", "coreisec.consulting@gmail.com"],
      ["Website", "coreisecconsulting.my.id"],
      ["Menara Rajawali, Level 7-1", "Kawasan Mega Kuningan, Jakarta Selatan 12950"],
    ]);
    expect(screen.queryByText(/^Aktif$|Jam layanan|Facebook/i)).toBeNull();
    // Angka dampak dan profil konsultan menunggu Phase 9 serta persetujuan pemilik proyek.
    expect(screen.queryByRole("heading", { name: /Dampak|Jaringan Konsultan/i })).toBeNull();
    // Klaim dan mitra pada gambar acuan belum disetujui.
    expect(screen.queryByText(/terakreditasi|dipercaya|100%|paling diminati|contoh/i)).toBeNull();
    expect(screen.queryByRole("list", { name: "Angka ringkas" })).toBeNull();
  });

  it("deskripsi untuk mesin pencari sama dengan kalimat pembuka", () => {
    const head = new DOMParser().parseFromString(html, "text/html");
    expect(head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      landingContent.hero.lead,
    );
  });

  it("terbuka tanpa login, dan hanya meminta daftar layanan", () => {
    page();
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/public/landing/services",
    ]);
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
      ["/images/logo/logo-mark-128.webp", ""],
    ]);
  });

  it("menu bagian terbuka lewat tombol, tertutup dengan Escape, dan sesudah memilih", () => {
    page();
    const nav = within(screen.getByRole("navigation", { name: "Menu halaman depan" }));
    const open = () => fireEvent.click(nav.getByRole("button", { name: "Buka menu" }));
    open();
    expect(nav.getByRole("button", { name: "Tutup menu" }).getAttribute("aria-expanded")).toBe(
      "true",
    );
    expect(nav.getAllByRole("link", { name: "Layanan" })).toHaveLength(2);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(nav.getAllByRole("link", { name: "Layanan" })).toHaveLength(1);
    expect(document.activeElement).toBe(nav.getByRole("button", { name: "Buka menu" }));
    open();
    fireEvent.click(nav.getAllByRole("link", { name: "Layanan" })[1] as HTMLElement);
    expect(nav.getByRole("button", { name: "Buka menu" }).getAttribute("aria-expanded")).toBe(
      "false",
    );
  });
});

describe("angka publik", () => {
  it("masih kosong di halaman biasa", () => {
    expect(Object.values(publicStatistics)).toEqual([null, null, null, null]);
    expect(landingFigures(publicStatistics, heroFigures)).toEqual([]);
  });

  it("hanya menampilkan angka yang ada, menurut urutan yang diminta, dan tidak mengarang nol", () => {
    const statistics = { ...publicStatistics, provinces: 13, consultants: 0 };
    expect(landingFigures(statistics, heroFigures).map(({ key, value }) => [key, value])).toEqual([
      ["consultants", 0],
      ["provinces", 13],
    ]);
  });
});
