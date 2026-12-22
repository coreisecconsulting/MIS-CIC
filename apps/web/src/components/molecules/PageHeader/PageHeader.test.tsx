import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/atoms/Button";
import { PageHeader } from "@/components/molecules/PageHeader";

describe("PageHeader", () => {
  it("menampilkan satu h1 dan tombol di kanan bila ada", () => {
    render(
      <PageHeader title="Pengguna" description="Daftar akun" actions={<Button>Tambah</Button>} />,
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Tambah" })).toBeTruthy();
  });

  it("tetap tampil tanpa keterangan dan tombol", () => {
    render(<PageHeader title="Status" />);
    expect(screen.getByRole("heading", { name: "Status" })).toBeTruthy();
  });
});
