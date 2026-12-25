import { act, render, screen } from "@testing-library/react";
import { StrictMode, useLayoutEffect, useState } from "react";
import { expect, it } from "vitest";
import { useIsOpen } from "./use-is-open";

/** Yang terbaca di saat layarnya baru berganti, sebelum `useEffect` mana pun sempat berjalan. */
const seen: { closed?: boolean } = {};
let isOpen: { current: boolean };
function Form() {
  isOpen = useIsOpen();
  return null;
}
function Next() {
  useLayoutEffect(() => {
    seen.closed = !isOpen.current;
  }, []);
  return <p>Berikutnya</p>;
}
let close: () => void;
function Screen() {
  const [open, setOpen] = useState(true);
  close = () => setOpen(false);
  return open ? <Form /> : <Next />;
}

it("sudah false begitu layar penggantinya tampil", () => {
  render(<Screen />);
  expect(isOpen.current).toBe(true);
  act(() => close());
  expect(screen.getByText("Berikutnya")).toBeTruthy();
  expect(seen.closed).toBe(true);
});

it("tetap true di StrictMode, yang memasang efeknya dua kali", () => {
  render(
    <StrictMode>
      <Form />
    </StrictMode>,
  );
  expect(isOpen.current).toBe(true);
});
