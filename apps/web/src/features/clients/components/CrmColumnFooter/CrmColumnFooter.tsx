import { CRM_COLUMN_LIMIT, type CrmColumn } from "@cic/contracts";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/atoms/Button";
import { problemOf } from "../../write-problems";

type Props = {
  column: CrmColumn;
  /** Papan sedang dibaca ulang, atau ada perpindahan yang menunggu. */
  isBlocked: boolean;
  /** Selesai sesudah kartunya tampil. Gagal bila tidak bisa dibaca. */
  onMore: (column: CrmColumn) => Promise<void>;
};

/** Bagian bawah satu kolom: memuat kartu berikutnya, atau membuka daftar lengkapnya. */
export function CrmColumnFooter({ column, isBlocked, onMore }: Props) {
  const { title, total, cards, kept, stages } = column;
  const [isLoading, setIsLoading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const area = useRef<HTMLFieldSetElement>(null);
  const hadFocus = useRef(false);
  const hasMore = cards.length < CRM_COLUMN_LIMIT && cards.length + kept.length < total;

  // Tombol yang nonaktif atau hilang melepas fokusnya ke awal halaman. Kembalikan ke sini.
  useLayoutEffect(() => {
    if (!hadFocus.current || isLoading || isBlocked) return;
    if (document.activeElement !== document.body) return;
    (area.current?.querySelector("button") ?? area.current)?.focus({ preventScroll: true });
  });

  async function load() {
    if (isLoading || isBlocked) return;
    setIsLoading(true);
    setProblem(null);
    try {
      await onMore(column);
    } catch (error) {
      setProblem(problemOf(error));
    }
    setIsLoading(false);
  }

  return (
    <fieldset
      ref={area}
      aria-label={`Kartu ${title} lainnya`}
      tabIndex={-1}
      onFocus={() => {
        hadFocus.current = true;
      }}
      onBlur={({ target }) => {
        // Chrome juga mengirim blur saat tombolnya dinonaktifkan. Pengguna belum pergi.
        if (!target.matches(":disabled")) hadFocus.current = false;
      }}
      className="mt-2.5 grid min-w-0 justify-items-start gap-1.5 text-sm"
    >
      {problem && (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      )}
      {hasMore && (
        <Button
          variant="secondary"
          size="sm"
          disabled={isLoading || isBlocked}
          aria-busy={isLoading}
          aria-label={`Muat lagi kartu ${title}`}
          onClick={load}
        >
          {isLoading ? "Memuat…" : "Muat lagi"}
        </Button>
      )}
      {total > CRM_COLUMN_LIMIT &&
        stages
          .filter((stage) => stage.total > 0)
          .map(({ key, label, total: count }) => (
            <Link
              key={key}
              to={{ pathname: "/app/klien", search: `?stage=${key}` }}
              className="link inline-flex min-h-11 items-center desktop:min-h-8"
            >
              Lihat {label} ({count}) di Data Klien
            </Link>
          ))}
    </fieldset>
  );
}
