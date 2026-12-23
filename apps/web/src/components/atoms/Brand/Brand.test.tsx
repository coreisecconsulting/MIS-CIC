import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Brand } from "@/components/atoms/Brand";

describe("Brand", () => {
  it("full: logo hiasan 38 px dengan nama dan CONSULTING dalam ukuran prototipe", () => {
    render(<Brand />);
    expect(screen.getByText("CORe ISEC").className).toContain("text-[17px]");
    expect(screen.getByText("CONSULTING").className).toContain("text-[10px]");
    const logo = document.querySelector("img");
    expect(logo?.getAttribute("src")).toBe("/images/logo/logo-mark-128.webp");
    expect(logo?.getAttribute("alt")).toBe("");
    // Lebar dan tinggi sama: logo persegi tidak diregangkan.
    expect(logo?.getAttribute("width")).toBe(logo?.getAttribute("height"));
    expect(logo?.className).toContain("size-9.5");
  });

  it("collapse menyembunyikan nama di 860 px ke bawah (landing page saja)", () => {
    const { rerender } = render(<Brand />);
    expect(screen.getByText("CORe ISEC").parentElement?.className).not.toContain(
      "max-desktop:hidden",
    );
    rerender(<Brand collapse />);
    expect(screen.getByText("CORe ISEC").parentElement?.className).toContain("max-desktop:hidden");
  });

  it("mark: logo 32 px saja yang membawa nama merek", () => {
    render(<Brand variant="mark" />);
    const logo = screen.getByRole("img", { name: "CORe ISEC Consulting" });
    expect(logo.getAttribute("src")).toBe("/images/logo/logo-mark-128.webp");
    expect(logo.getAttribute("width")).toBe("32");
    expect(logo.getAttribute("height")).toBe("32");
    expect(screen.queryByText("CORe ISEC")).toBeNull();
  });
});
