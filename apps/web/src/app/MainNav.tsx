import { Ellipsis } from "lucide-react";
import { useId, useState } from "react";
import { matchPath, NavLink, useLocation } from "react-router";
import { Dialog } from "@/components/organisms/Dialog";
import { BAR_ITEMS, type NavigationItem } from "./navigation";

const isEnd = (to: string) => to === "/app";

/** Selain warna, menu aktif ditandai latar dan huruf tebal, serta `aria-current` dari NavLink. */
const itemClass = ({ isActive }: { isActive: boolean }) =>
  [
    "flex items-center",
    "max-desktop:min-h-14 max-desktop:flex-col max-desktop:justify-center max-desktop:gap-1 max-desktop:rounded-xl max-desktop:px-0.5 max-desktop:text-xs",
    "desktop:min-h-10.5 desktop:gap-3 desktop:rounded-control desktop:px-3 desktop:py-2",
    isActive
      ? "bg-brand-soft font-semibold text-brand"
      : "font-medium text-ink-soft hover:bg-canvas hover:text-ink",
  ].join(" ");

function ItemContent({ item }: { item: NavigationItem }) {
  const Icon = item.icon;
  return (
    <>
      <Icon aria-hidden="true" className="size-5.5 shrink-0 desktop:size-4.5" />
      <span className="max-desktop:max-w-full max-desktop:truncate desktop:min-w-0 desktop:break-words">
        {item.label}
      </span>
    </>
  );
}

/**
 * Satu daftar menu: menu samping di desktop, bilah bawah di layar 860 px ke bawah.
 * Di bilah bawah hanya empat menu pertama yang tampil; sisanya lewat tombol Lainnya.
 */
export function MainNav({ items }: { items: NavigationItem[] }) {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const extra = items.length > BAR_ITEMS ? items.slice(BAR_ITEMS) : [];
  const activeExtra = extra.find(({ to }) => matchPath({ path: to, end: isEnd(to) }, pathname));
  const extraActive = Boolean(activeExtra);
  const moreHintId = useId();

  return (
    <nav aria-label="Menu utama">
      <ul className="max-desktop:grid max-desktop:auto-cols-fr max-desktop:grid-flow-col max-desktop:gap-0.5 desktop:flex desktop:flex-col desktop:gap-1">
        {items.map((item, index) => (
          <li key={item.to} className={index >= BAR_ITEMS ? "max-desktop:hidden" : undefined}>
            <NavLink to={item.to} end={isEnd(item.to)} className={itemClass}>
              <ItemContent item={item} />
            </NavLink>
          </li>
        ))}
        {extra.length > 0 && (
          <li className="desktop:hidden">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              // Tanda menu aktif di dalam Lainnya hanya terlihat (latar dan huruf tebal); keterangan
              // ini menyampaikannya ke pembaca layar. aria-current tetap milik link di dalam lembar.
              aria-describedby={activeExtra ? moreHintId : undefined}
              className={`w-full cursor-pointer ${itemClass({ isActive: extraActive })}`}
              onClick={() => setMoreOpen(true)}
            >
              <Ellipsis aria-hidden="true" className="size-5.5 shrink-0" />
              <span className="max-w-full truncate">Lainnya</span>
            </button>
            {/* Di luar tombol supaya nama tombol tetap "Lainnya". */}
            {activeExtra && (
              <span id={moreHintId} className="sr-only">
                {`Halaman saat ini: ${activeExtra.label}`}
              </span>
            )}
          </li>
        )}
      </ul>
      {moreOpen && (
        <Dialog title="Menu lainnya" onClose={() => setMoreOpen(false)}>
          <ul className="grid grid-cols-3 gap-2">
            {extra.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={isEnd(item.to)}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-11 flex-col items-center gap-1.5 rounded-card border px-1.5 py-3.5 text-center text-small font-semibold break-words ${
                      isActive
                        ? "border-brand-strong bg-brand-soft text-brand"
                        : "border-line text-ink hover:bg-canvas"
                    }`
                  }
                >
                  <item.icon aria-hidden="true" className="size-5.5 text-brand-strong" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </nav>
  );
}
