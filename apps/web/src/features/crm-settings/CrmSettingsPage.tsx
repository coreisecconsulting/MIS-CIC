import type { CrmSettings } from "@cic/contracts";
import { useState } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { OrderButtons } from "@/components/molecules/OrderButtons";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Panel } from "@/components/molecules/Panel";
import { useToast } from "@/components/molecules/Toast";
import {
  ACTOR_MISMATCH_MESSAGE,
  isActorMismatch,
  useAuthorizationKey,
} from "@/session/private-data";
import { useChangeCrmSettings, useCrmSettings } from "./api";
import { type Editing, LabelForm } from "./components/LabelForm";
import { SettingsList } from "./components/SettingsList";

/** Nama tahap, nama dan urutan kolom papan, serta letak tahap di kolom. Hanya Super Admin. */
export default function CrmSettingsPage() {
  const authorization = useAuthorizationKey();
  return <CrmSettingsScreen key={authorization} />;
}

function CrmSettingsScreen() {
  const settings = useCrmSettings();
  const [editing, setEditing] = useState<Editing | null>(null);
  return (
    <>
      <PageHeader
        title="Tahap Klien"
        description="Nama tahap dan kolom papan CRM. Urutan tahap dan aturan perpindahannya tetap."
      />
      {settings.isPending && <LoadingSkeleton label="Memuat tahap klien…" rows={8} />}
      {settings.isError && (
        <ErrorNotice error={settings.error} onRetry={() => settings.refetch()} />
      )}
      {settings.isSuccess && (
        <div className="grid items-start gap-4 desktop:grid-cols-2">
          <Panel title="Tahap">
            <SettingsList
              items={settings.data.stages}
              describe={({ columnKey }) => {
                const column = settings.data.columns.find(({ key }) => key === columnKey);
                return column ? `Kolom ${column.label}` : "Tahap akhir, tidak tampil di papan";
              }}
              onEdit={(item) => setEditing({ kind: "stage", item })}
            />
          </Panel>
          <Columns
            settings={settings.data}
            onEdit={(item) => setEditing({ kind: "column", item })}
          />
        </div>
      )}
      {/* Tetap terbuka saat daftarnya gagal dimuat ulang, supaya isiannya tidak hilang. */}
      {editing && settings.data && (
        <LabelForm
          key={`${editing.kind} ${editing.item.key}`}
          editing={editing}
          columns={settings.data.columns}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

type Column = CrmSettings["columns"][number];

function Columns({ settings, onEdit }: { settings: CrmSettings; onEdit: (item: Column) => void }) {
  const change = useChangeCrmSettings();
  const toast = useToast();
  const { columns, stages } = settings;

  async function move(index: number, direction: "up" | "down") {
    const target = direction === "up" ? index - 1 : index + 1;
    const item = columns[index];
    const neighbor = columns[target];
    if (!item || !neighbor) return;
    const next = columns.with(index, neighbor).with(target, item);
    try {
      await change.mutateAsync({
        kind: "order",
        input: { columns: next.map(({ key, version }) => ({ key, version })) },
      });
      if (change.isCurrent()) toast("Urutan kolom disimpan.");
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
    }
  }

  return (
    <Panel title="Kolom papan">
      {change.error && <ErrorNotice error={change.error} />}
      <SettingsList
        items={columns}
        describe={({ key }) => {
          const count = stages.filter(({ columnKey }) => columnKey === key).length;
          return count === 0 ? "Belum berisi tahap" : `${count} tahap`;
        }}
        before={(item, index) => (
          <OrderButtons
            label={item.label}
            isFirst={index === 0}
            isLast={index === columns.length - 1}
            disabled={change.isPending}
            onMove={(direction) => move(index, direction)}
          />
        )}
        onEdit={onEdit}
      />
    </Panel>
  );
}
