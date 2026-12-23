import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Brand } from "@/components/atoms/Brand";

describe("Brand", () => {
  it("menampilkan merek berbentuk teks, dan versi ringkas tanpa CONSULTING", () => {
    const { rerender } = render(<Brand />);
    expect(screen.getByText("CORe ISEC")).toBeTruthy();
    expect(screen.getByText("CONSULTING")).toBeTruthy();
    rerender(<Brand compact />);
    expect(screen.queryByText("CONSULTING")).toBeNull();
  });

  it("ukuran sm memakai ukuran prototipe untuk landing page", () => {
    render(<Brand size="sm" />);
    expect(screen.getByText("CORe ISEC").className).toContain("text-[17px]");
    expect(screen.getByText("CONSULTING").className).toContain("text-[10px]");
    const logo = document.querySelector("img");
    expect(logo?.getAttribute("src")).toBe("/images/logo/logo-mark-128.webp");
    expect(logo?.getAttribute("alt")).toBe("");
  });

  it("ukuran md (dashboard) tetap merek teks tanpa gambar", () => {
    render(<Brand />);
    expect(document.querySelector("img")).toBeNull();
  });
});
