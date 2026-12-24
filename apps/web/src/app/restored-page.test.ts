import { expect, it, vi } from "vitest";
import { discardRestoredPage } from "./restored-page";

const fire = (type: string, persisted: boolean) =>
  window.dispatchEvent(Object.assign(new Event(type), { persisted }));

it("halaman yang dipulihkan browser disembunyikan sejak ditinggalkan, lalu dimuat ulang", () => {
  const root = document.createElement("div");
  const reload = vi.fn();
  discardRestoredPage(root, reload);

  fire("pageshow", false);
  fire("pagehide", false);
  expect(root.hidden).toBe(false);
  expect(reload).not.toHaveBeenCalled();

  fire("pagehide", true);
  expect(root.hidden).toBe(true);
  fire("pageshow", true);
  expect(reload).toHaveBeenCalledOnce();
});
