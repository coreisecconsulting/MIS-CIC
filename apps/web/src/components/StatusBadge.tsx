export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ${
        active ? "bg-brand-soft text-success" : "bg-canvas text-ink-soft"
      }`}
    >
      {active ? "Aktif" : "Nonaktif"}
    </span>
  );
}
