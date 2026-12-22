import { ApiError } from "../lib/api-client";

type Props = { error: unknown; onRetry?: () => void };

export function ErrorNotice({ error, onRetry }: Props) {
  const message = error instanceof ApiError ? error.message : "Terjadi kesalahan. Coba lagi.";
  const requestId = error instanceof ApiError ? error.requestId : undefined;
  return (
    <div role="alert" className="rounded-card border border-danger/40 bg-surface p-4">
      <p className="font-medium text-danger">{message}</p>
      {requestId && <p className="mt-1 text-sm text-ink-soft">Kode bantuan: {requestId}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="link mt-3 min-h-11">
          Coba lagi
        </button>
      )}
    </div>
  );
}
