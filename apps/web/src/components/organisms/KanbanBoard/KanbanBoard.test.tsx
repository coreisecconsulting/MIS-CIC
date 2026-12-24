import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { KanbanBoard, type KanbanColumnData } from "@/components/organisms/KanbanBoard";

type Card = { id: string; name: string };
const columns: KanbanColumnData<Card>[] = [
  {
    key: "a",
    title: "Kolom A",
    items: [
      { id: "1", name: "Usaha Contoh 1" },
      { id: "2", name: "Usaha Contoh 2" },
    ],
  },
  { key: "b", title: "Kolom B", items: [] },
  { key: "c", title: "Kolom C", items: [{ id: "3", name: "Usaha Contoh 3" }], total: 41 },
];
const show = (onMove: (id: string) => void = () => {}) =>
  render(
    <KanbanBoard
      label="Papan contoh"
      columns={columns}
      itemKey={(card) => card.id}
      renderCard={(card) => (
        <>
          {card.name}
          <button type="button" onClick={() => onMove(card.id)}>
            Majukan {card.name}
          </button>
        </>
      )}
    />,
  );
const column = (name: RegExp) => within(screen.getByRole("region", { name }));

describe("KanbanBoard", () => {
  it("menampilkan kartu di kolomnya, sesuai urutan, dengan hitungan", () => {
    show();
    expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "Kolom A2 kartu",
      "Kolom B0 kartu",
      "Kolom C41 kartu",
    ]);
    const cards = column(/^Kolom A/).getAllByRole("listitem");
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringMatching(/^Usaha Contoh 1/),
      expect.stringMatching(/^Usaha Contoh 2/),
    ]);
  });

  it("kolom kosong menyebutkan keadaannya", () => {
    show();
    expect(column(/^Kolom B/).getByText("Kosong")).toBeTruthy();
    expect(column(/^Kolom B/).queryByRole("list")).toBeNull();
  });

  it("daftar yang terpotong menyebutkan jumlah sebenarnya, yang lengkap tidak", () => {
    show();
    expect(column(/^Kolom C/).getByText("Menampilkan 1 dari 41.")).toBeTruthy();
    expect(column(/^Kolom A/).queryByText(/Menampilkan/)).toBeNull();
  });

  it("bisa dipakai dengan papan ketik: papan difokus, lalu tombol di kartu", async () => {
    const onMove = vi.fn();
    show(onMove);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Papan contoh" }));
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onMove).toHaveBeenCalledExactlyOnceWith("1");
  });

  it("selama pemuatan pertama mengumumkan namanya, tanpa kolom", () => {
    render(
      <KanbanBoard
        label="Papan contoh"
        columns={columns}
        itemKey={(card) => card.id}
        renderCard={(card) => card.name}
        loading
      />,
    );
    expect(screen.getByRole("status").textContent).toBe("Memuat Papan contoh…");
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByText("Usaha Contoh 1")).toBeNull();
  });
});

describe("fokus saat kartu pindah", () => {
  const card = { id: "1", name: "Usaha Contoh 1" };
  const board = (a: Card[], b: Card[]) => (
    <KanbanBoard
      label="Papan contoh"
      columns={[
        { key: "a", title: "Kolom A", items: a },
        { key: "b", title: "Kolom B", items: b },
      ]}
      itemKey={({ id }) => id}
      renderCard={({ name }) => <button type="button">Majukan {name}</button>}
    />
  );
  const button = () => screen.getByRole("button", { name: "Majukan Usaha Contoh 1" });

  it("mengikuti kartunya ke kolom baru", () => {
    const { rerender } = render(board([card], []));
    button().focus();
    rerender(board([], [card]));
    const moved = column(/^Kolom B/).getByRole("listitem");
    expect(document.activeElement).toBe(moved);
  });

  it("tetap mengikuti walau tombolnya nonaktif selama menyimpan", () => {
    const { rerender } = render(board([card], []));
    button().focus();
    // Chrome mengirim blur dan memindahkan fokus ke body; jsdom tidak, jadi ditiru di sini.
    button().setAttribute("disabled", "");
    button().blur();
    rerender(board([], [card]));
    expect(document.activeElement).toBe(column(/^Kolom B/).getByRole("listitem"));
  });

  it("kembali ke papan bila kartunya sudah tidak ada", () => {
    const { rerender } = render(board([card], []));
    button().focus();
    rerender(board([], []));
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Papan contoh" }));
  });

  it("tidak merebut fokus bila pengguna sudah berada di tempat lain", () => {
    const { rerender } = render(board([card], []));
    rerender(board([], [card]));
    expect(document.activeElement).toBe(document.body);
    button().focus();
    button().blur();
    rerender(board([card], []));
    expect(document.activeElement).toBe(document.body);
  });
});
