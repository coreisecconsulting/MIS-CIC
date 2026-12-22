import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar, initials } from "@/components/atoms/Avatar";

describe("Avatar", () => {
  it("membuat inisial dari kata pertama dan terakhir", () => {
    expect(initials("Alya Putri Rahma")).toBe("AR");
    expect(initials("sinta")).toBe("S");
    expect(initials("  ")).toBe("?");
  });

  it("mengabaikan tanda baca di awal kata", () => {
    expect(initials("Bagas (Manajemen)")).toBe("BM");
    expect(initials("Dimas (QA)")).toBe("DQ");
    expect(initials("( )")).toBe("?");
  });

  it("memakai inisial dengan nama untuk pembaca layar bila tidak ada foto", () => {
    render(<Avatar name="Alya Rahma" />);
    expect(screen.getByRole("img", { name: "Alya Rahma" }).textContent).toBe("AR");
  });

  it("kembali ke inisial bila foto gagal dimuat", () => {
    render(<Avatar name="Alya Rahma" src="/foto/contoh.webp" />);
    const photo = screen.getByRole("img", { name: "Alya Rahma" });
    expect(photo.tagName).toBe("IMG");
    fireEvent.error(photo);
    const fallback = screen.getByRole("img", { name: "Alya Rahma" });
    expect(fallback.tagName).toBe("SPAN");
    expect(fallback.textContent).toBe("AR");
  });

  it("disembunyikan dari pembaca layar bila nama sudah tertulis di sebelahnya", () => {
    const { container } = render(<Avatar name="Alya Rahma" decorative tone="accent" />);
    expect(screen.queryByRole("img")).toBeNull();
    const avatar = container.firstElementChild;
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");
    // V-04 pilihan b: angka atau huruf gelap di latar oranye.
    expect(avatar?.className).toContain("text-ink");
  });
});
