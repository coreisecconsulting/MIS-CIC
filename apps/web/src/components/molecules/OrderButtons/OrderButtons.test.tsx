import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { OrderButtons } from "@/components/molecules/OrderButtons";

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

it("menyebut barisnya dan arah yang ditekan", async () => {
  const onMove = vi.fn();
  render(
    <OrderButtons label="Akad" isFirst={false} isLast={false} disabled={false} onMove={onMove} />,
  );
  await userEvent.click(button("Naikkan Akad"));
  await userEvent.click(button("Turunkan Akad"));
  expect(onMove.mock.calls).toEqual([["up"], ["down"]]);
});

it("mati di ujung daftar, dan keduanya mati saat menyimpan", () => {
  const props = { label: "Akad", onMove: vi.fn() };
  const { rerender } = render(<OrderButtons {...props} isFirst isLast={false} disabled={false} />);
  expect([button("Naikkan Akad").disabled, button("Turunkan Akad").disabled]).toEqual([
    true,
    false,
  ]);
  rerender(<OrderButtons {...props} isFirst={false} isLast disabled={false} />);
  expect([button("Naikkan Akad").disabled, button("Turunkan Akad").disabled]).toEqual([
    false,
    true,
  ]);
  rerender(<OrderButtons {...props} isFirst={false} isLast={false} disabled />);
  expect([button("Naikkan Akad").disabled, button("Turunkan Akad").disabled]).toEqual([true, true]);
});
