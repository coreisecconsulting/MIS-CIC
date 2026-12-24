import { render, screen } from "@testing-library/react";
import { Users } from "lucide-react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { StatCard } from "@/components/molecules/StatCard";

describe("StatCard", () => {
  it("menampilkan label dan angka dengan pemisah ribuan Indonesia", () => {
    const { container } = render(<StatCard label="Data contoh" value={12345} />);
    expect(container.textContent).toBe("Data contoh12.345");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("nol tetap tampil, dan teks tidak diubah", () => {
    render(
      <>
        <StatCard label="Kosong" value={0} />
        <StatCard label="Persentase" value="37,5%" />
      </>,
    );
    expect(screen.getByText("0")).toBeTruthy();
    expect(screen.getByText("37,5%")).toBeTruthy();
  });

  it("sebagai link, namanya memuat label dan angka; ikonnya tidak dibacakan", () => {
    render(<StatCard label="Perlu dilihat" value={3} to="/app/contoh?saring=1" icon={Users} />, {
      wrapper: MemoryRouter,
    });
    const link = screen.getByRole("link", { name: /^Perlu dilihat\s*3$/ });
    expect(link.getAttribute("href")).toBe("/app/contoh?saring=1");
  });

  it("selama dimuat: diumumkan, tanpa angka lama, dan belum bisa dibuka", () => {
    render(<StatCard label="Data contoh" value={7} to="/app/contoh" loading />, {
      wrapper: MemoryRouter,
    });
    expect(screen.getByRole("status").textContent).toBe("Memuat Data contoh…");
    expect(screen.queryByText("7")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
