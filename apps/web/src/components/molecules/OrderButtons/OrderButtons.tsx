import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/atoms/Button";

type Props = {
  /** Nama baris, untuk pembaca layar. */
  label: string;
  isFirst: boolean;
  isLast: boolean;
  disabled: boolean;
  onMove: (direction: "up" | "down") => void;
};

/** Sepasang tombol untuk menaikkan dan menurunkan satu baris. */
export function OrderButtons({ label, isFirst, isLast, disabled, onMove }: Props) {
  const button = (direction: "up" | "down", verb: string, isEdge: boolean) => {
    const Icon = direction === "up" ? ArrowUp : ArrowDown;
    return (
      <Button
        variant="secondary"
        size="sm"
        className="min-w-11 desktop:min-w-8"
        aria-label={`${verb} ${label}`}
        title={verb}
        disabled={disabled || isEdge}
        onClick={() => onMove(direction)}
      >
        <Icon aria-hidden="true" className="size-4" />
      </Button>
    );
  };
  return (
    <span className="inline-flex gap-1">
      {button("up", "Naikkan", isFirst)}
      {button("down", "Turunkan", isLast)}
    </span>
  );
}
