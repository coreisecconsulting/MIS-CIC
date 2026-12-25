import type { SimilarClient } from "@cic/contracts";
import { Button } from "@/components/atoms/Button";

type Props = { matches: readonly SimilarClient[]; busy: boolean; onConfirm: () => void };

/** Peringatan, bukan penolakan: satu pemilik bisa punya beberapa usaha. */
export function SamePhoneNotice({ matches, busy, onConfirm }: Props) {
  return (
    <div role="alert" className="min-w-0 rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
      <p>Belum disimpan: nomor WA ini sudah dipakai klien lain.</p>
      <ul className="my-1 list-disc pl-5">
        {matches.map(({ code, businessName, isArchived }) => (
          <li key={code} className="break-words">
            {businessName} ({code}){isArchived && ", terarsip"}
          </li>
        ))}
      </ul>
      <p>Bila ini usaha lain milik orang yang sama, Anda boleh tetap menyimpannya.</p>
      <Button variant="secondary" className="mt-2" busy={busy} onClick={onConfirm}>
        Tetap simpan
      </Button>
    </div>
  );
}
