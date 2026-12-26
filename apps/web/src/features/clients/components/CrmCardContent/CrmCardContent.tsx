import type { CrmCard } from "@cic/contracts";
import { ArrowRight } from "lucide-react";
import { Link, type To } from "react-router";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { FollowUpBadge } from "../FollowUpBadge";

type Props = {
  card: CrmCard;
  detail: To;
  /** Sedang menyimpan kartu ini. */
  isMoving: boolean;
  /** Kartu lain sedang disimpan. */
  isBlocked: boolean;
  problem: string | null;
  /** Tampil di luar batas kolomnya, karena baru dipindahkan atau diperingatkan. */
  isKept: boolean;
  onAdvance: (card: CrmCard) => void;
};

/** Isi satu kartu papan. Tombol Maju hanya ada bila server memberi tujuannya. */
export function CrmCardContent(props: Props) {
  const { card, detail, isMoving, isBlocked, problem, isKept, onAdvance } = props;
  const { businessName, code, stage, pic, next, followUp } = card;
  return (
    <>
      <Link to={detail} className="block font-semibold hover:text-brand-strong">
        {businessName}
      </Link>
      <p className="text-small text-ink-soft">{code}</p>
      <p className="mt-1.5 flex flex-wrap gap-1">
        <StatusBadge tone="info">{stage.label}</StatusBadge>
        {followUp && <FollowUpBadge marker={followUp} />}
      </p>
      <p className="mt-1.5 text-small text-ink-soft">PIC: {pic ?? "belum ada"}</p>
      {isKept && (
        <p className="mt-1.5 text-small text-ink-soft">
          Tetap ditampilkan karena baru dipindahkan atau perlu diperiksa.
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-2 text-small text-danger">
          {problem}
        </p>
      )}
      {next && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-2.5"
          busy={isMoving}
          disabled={isBlocked}
          aria-label={`Majukan ${businessName} ke ${next.label}`}
          onClick={() => onAdvance(card)}
        >
          Maju
          <ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      )}
    </>
  );
}
