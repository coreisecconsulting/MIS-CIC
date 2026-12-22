import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/atoms/Button";
import { Panel } from "@/components/molecules/Panel";

describe("Panel", () => {
  it("menjadi bagian berjudul bila diberi judul", () => {
    render(
      <Panel title="Ringkasan" actions={<Button>Buka</Button>} footer={<p>Catatan</p>}>
        <p>Isi</p>
      </Panel>,
    );
    expect(screen.getByRole("region", { name: "Ringkasan" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Ringkasan" })).toBeTruthy();
    expect(screen.getByText("Catatan")).toBeTruthy();
  });

  it("hanya menjadi kotak tanpa judul", () => {
    render(
      <Panel>
        <p>Isi</p>
      </Panel>,
    );
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
