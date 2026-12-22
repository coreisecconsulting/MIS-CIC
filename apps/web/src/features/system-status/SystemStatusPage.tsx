import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useSystemHealth } from "./api";

const environmentLabels = {
  local: "Lokal",
  development: "Development",
  production: "Produksi",
} as const;

export default function SystemStatusPage() {
  const health = useSystemHealth();
  return (
    <>
      <PageHeader title="Status sistem" description="Hasil pemeriksaan server dan database." />
      {health.isPending && <p role="status">Memeriksa…</p>}
      {health.isError && <ErrorNotice error={health.error} onRetry={() => health.refetch()} />}
      {health.data && (
        <dl className="max-w-md divide-y divide-line rounded-lg border border-line bg-surface">
          <Row label="Server" value="Berjalan" tone="success" />
          <Row
            label="Database"
            value={health.data.checks.database === "ok" ? "Terhubung" : "Tidak bisa dibaca"}
            tone={health.data.checks.database === "ok" ? "success" : "danger"}
          />
          <Row label="Lingkungan" value={environmentLabels[health.data.environment]} />
          <Row label="Versi" value={health.data.version} />
        </dl>
      )}
    </>
  );
}

function Row(props: { label: string; value: string; tone?: "success" | "danger" }) {
  const tone = { success: "text-success", danger: "text-danger", none: "" }[props.tone ?? "none"];
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-ink-soft">{props.label}</dt>
      <dd className={`font-medium break-all ${tone}`}>{props.value}</dd>
    </div>
  );
}
