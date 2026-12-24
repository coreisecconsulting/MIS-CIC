import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";

describe("LoadingSkeleton", () => {
  it("mengumumkan sedang memuat, dan menyembunyikan kerangkanya", () => {
    const { container } = render(<LoadingSkeleton rows={4} />);
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-busy")).toBe("true");
    expect(status.textContent).toBe("Memuat data…");
    const shapes = container.querySelector('[aria-hidden="true"]');
    expect(shapes?.children).toHaveLength(4);
    // Animasi hanya bila pengguna tidak membatasi gerak.
    expect(shapes?.firstElementChild?.className).toContain("motion-safe:animate-pulse");
  });

  it("punya bentuk papan, satu kerangka per kolom dan satu pengumuman", () => {
    const { container } = render(
      <LoadingSkeleton variant="board" rows={3} label="Memuat papan…" />,
    );
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(container.querySelector('[aria-hidden="true"]')?.children).toHaveLength(3);
  });

  it("punya bentuk tabel", () => {
    render(<LoadingSkeleton variant="table" rows={2} label="Memuat pengguna…" />);
    expect(screen.getByRole("status").textContent).toBe("Memuat pengguna…");
  });
});
