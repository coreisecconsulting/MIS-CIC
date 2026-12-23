import { ChevronDown, LogOut, MonitorSmartphone } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Avatar } from "@/components/atoms/Avatar";

type Props = {
  name: string;
  devicesHref?: string;
  onLogout: () => void;
  /** Keluar sedang diproses: tombol Keluar dinonaktifkan. */
  pending: boolean;
};

/**
 * Tombol akun di header beserta isinya. Hanya tampilan: sesi dan proses keluar diurus pemakainya.
 * Peran belum ditampilkan karena `/me` belum mengirimnya.
 */
export function AccountMenu({ devicesHref, name, onLogout, pending }: Props) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector("button")?.focus();
    // Tertutup bila diklik di luar, fokus pindah ke luar, atau Esc (fokus kembali ke tombol).
    const closeOutside = (event: Event) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={`Menu akun ${name}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2.5 rounded-full p-1 hover:bg-canvas desktop:pr-2.5"
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar name={name} size="sm" decorative />
        <span className="max-w-50 truncate text-sm font-semibold max-desktop:sr-only">{name}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 text-ink-soft max-desktop:hidden ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id={panelId}
          ref={panel}
          className="absolute top-full right-0 z-20 mt-2 grid w-70 gap-2.5 rounded-card border border-line bg-surface p-3 shadow-float max-desktop:fixed max-desktop:inset-x-3 max-desktop:top-16 max-desktop:w-auto"
        >
          <div className="flex items-center gap-2.5 border-b border-line pb-2.5">
            <Avatar name={name} size="sm" decorative />
            <p className="min-w-0 font-semibold break-words">{name}</p>
          </div>
          {devicesHref && (
            <a
              href={devicesHref}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center gap-2 rounded-control px-3 font-medium hover:bg-canvas desktop:min-h-10"
            >
              <MonitorSmartphone aria-hidden="true" className="size-4.5" />
              Perangkat masuk
            </a>
          )}
          <button
            type="button"
            className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-control px-3 text-left font-medium text-danger-strong hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60 desktop:min-h-10"
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={onLogout}
          >
            <LogOut aria-hidden="true" className="size-4.5" />
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}
