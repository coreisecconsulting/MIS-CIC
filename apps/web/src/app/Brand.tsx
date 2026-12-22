/** Merek berbentuk teks. Logo resmi belum boleh masuk repository (K-15). */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <p className="font-display leading-none">
      <span className="block text-lg font-extrabold text-brand">CORe ISEC</span>
      {!compact && (
        <span className="mt-1 block text-xs font-bold tracking-widest text-accent-ink">
          CONSULTING
        </span>
      )}
    </p>
  );
}
