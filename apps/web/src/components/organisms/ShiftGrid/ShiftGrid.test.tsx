import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ShiftGrid } from "./ShiftGrid";

const shift = (id: string, startMinute: number, weekdays = [1, 2, 3, 4, 5, 6, 7]) => ({
  id,
  name: `Shift ${id}`,
  startMinute,
  endMinute: startMinute + 120,
  weekdays,
  isActive: true,
  version: 1,
});
const shifts = [shift("1", 420), shift("2", 540, [1, 2, 3, 4])];
const day = (name: string) => within(screen.getByRole("group", { name }));

describe("ShiftGrid", () => {
  it("menambah dan melepas satu kotak tanpa mengubah yang lain", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const value = [{ weekday: 2, shiftId: "1" }];
    render(<ShiftGrid shifts={shifts} timeZone="WIB" value={value} onChange={onChange} />);
    await user.click(day("Selasa").getByRole("checkbox", { name: /Shift 2/ }));
    expect(onChange).toHaveBeenLastCalledWith([...value, { weekday: 2, shiftId: "2" }]);
    await user.click(day("Selasa").getByRole("checkbox", { name: /Shift 1/ }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(day("Senin").getByRole<HTMLInputElement>("checkbox", { name: /Shift 1/ }).checked).toBe(
      false,
    );
  });

  it("shift yang tidak berlaku di hari itu tidak bisa dipilih", () => {
    render(<ShiftGrid shifts={shifts} timeZone="WIB" value={[]} onChange={vi.fn()} />);
    expect(day("Jumat").getAllByRole("checkbox")).toHaveLength(1);
    expect(day("Jumat").getByText("Tidak ada layanan")).toBeTruthy();
  });

  it("menulis jam setempat beserta WIB-nya", () => {
    render(<ShiftGrid shifts={shifts} timeZone="WIT" value={[]} onChange={vi.fn()} />);
    const name = "Shift 2 11.00–13.00 WIT (09.00–11.00 WIB)";
    expect(day("Senin").getByRole("checkbox", { name })).toBeTruthy();
  });
});
