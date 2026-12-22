import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "@/components/atoms/Badge";

describe("StatusBadge", () => {
  it("tetap mendukung prop active", () => {
    render(
      <>
        <StatusBadge active />
        <StatusBadge active={false} />
      </>,
    );
    expect(screen.getByText("Aktif")).toBeTruthy();
    expect(screen.getByText("Nonaktif")).toBeTruthy();
  });

  it("menampilkan teks status, bukan warna saja", () => {
    render(<StatusBadge tone="attention">Terlambat</StatusBadge>);
    const chip = screen.getByText("Terlambat");
    expect(chip.className).toContain("text-accent-ink");
  });
});
