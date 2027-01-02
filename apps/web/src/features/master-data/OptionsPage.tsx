import { type Option, type OptionSet, optionSetSchema } from "@cic/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { SearchInput } from "@/components/molecules/SearchField";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { Toolbar } from "@/components/organisms/Toolbar";
import { useBulkOperation } from "@/lib/import/use-bulk-operation";
import { useListParams } from "@/lib/list-params";
import {
  ACTOR_MISMATCH_MESSAGE,
  isActorMismatch,
  useAuthorizationKey,
} from "@/session/private-data";
import { useCan } from "@/session/session";
import { useMoveOption, useOptions, useUpdateOption } from "./api";
import { OptionForm } from "./components/OptionForm";
import { OptionImport } from "./components/OptionImport";
import { OptionTable } from "./components/OptionTable";
import { setLabels } from "./set-labels";

/** Sebutan sehari-hari di samping nama resminya, supaya kelompoknya mudah ditemukan. */
const alsoKnownAs: Partial<Record<OptionSet, string>> = {
  expertise: "keahlian",
  class_origin: "lulusan",
};
const sets = optionSetSchema.options.map((value) => {
  const other = alsoKnownAs[value];
  return { value, label: other ? `${setLabels[value]} (${other})` : setLabels[value] };
});

const statuses = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
];

export default function OptionsPage() {
  const { params, query, update } = useListParams({ set: "expertise", status: "all" });
  const set = optionSetSchema.catch("expertise").parse(params.set);
  const options = useOptions(query);
  const move = useMoveOption();
  const filtered = params.q.trim() !== "" || params.status !== "all";
  const toggle = useUpdateOption();
  const toast = useToast();
  const authorization = useAuthorizationKey();
  const can = useCan();
  const importIsOpen = useBulkOperation("import");
  const canImport = importIsOpen && can("master-data.manage", "all");
  const [editing, setEditing] = useState<Option | "new" | null>(null);
  const [disabling, setDisabling] = useState<Option | null>(null);

  /** Galat selain pergantian akun tampil di atas tabel. */
  async function announce(write: Promise<unknown>, message: string) {
    try {
      await write;
      toast(message);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
    }
  }

  async function setActive(option: Option, isActive: boolean) {
    await announce(
      toggle.mutateAsync({ id: option.id, isActive, version: option.version }),
      isActive ? "Pilihan diaktifkan." : "Pilihan dinonaktifkan.",
    );
    setDisabling(null);
  }

  return (
    <>
      <PageHeader
        title="Kategori & Pilihan"
        description="Daftar pilihan yang muncul di formulir. Pilihan lama dinonaktifkan, tidak dihapus."
        actions={
          <>
            {canImport && authorization && <OptionImport key={authorization} />}
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              Tambah pilihan
            </Button>
          </>
        }
      />
      <Toolbar>
        <SearchInput label="Cari nama" value={params.q} onChange={(q) => update({ q })} />
        <FilterSelect
          label="Kelompok"
          value={set}
          choices={sets}
          onChange={(value) => update({ set: value })}
        />
        <FilterSelect
          label="Status"
          value={params.status}
          choices={statuses}
          onChange={(status) => update({ status })}
        />
      </Toolbar>
      {toggle.error && <ErrorNotice error={toggle.error} />}
      {move.error && <ErrorNotice error={move.error} />}
      {filtered && (
        <p className="text-sm text-ink-soft">
          Kosongkan pencarian dan pilih Semua status untuk mengubah urutan.
        </p>
      )}
      <OptionTable
        moveDisabled={filtered || move.isPending || toggle.isPending}
        onMove={(option, direction, neighbor) =>
          announce(
            move.mutateAsync({
              id: option.id,
              version: option.version,
              direction,
              ...(neighbor ? { neighbor: { id: neighbor.id, version: neighbor.version } } : {}),
            }),
            "Urutan pilihan disimpan.",
          )
        }
        setLabel={setLabels[set]}
        query={options}
        onEdit={setEditing}
        onToggle={(option) => (option.isActive ? setDisabling(option) : setActive(option, true))}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
      {editing && (
        <OptionForm
          set={set}
          setLabel={setLabels[set]}
          option={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {disabling && (
        <ConfirmDialog
          title={`Nonaktifkan ${disabling.label}?`}
          message="Pilihan ini tidak muncul lagi di formulir baru. Data lama tetap menampilkannya, dan Anda bisa mengaktifkannya kembali."
          confirmLabel="Nonaktifkan"
          busy={toggle.isPending}
          onConfirm={() => setActive(disabling, false)}
          onClose={() => setDisabling(null)}
        />
      )}
    </>
  );
}
