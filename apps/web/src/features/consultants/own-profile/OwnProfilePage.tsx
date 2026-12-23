import type { OwnConsultant, UpdateOwnConsultant } from "@cic/contracts";
import { UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Panel } from "@/components/molecules/Panel";
import { useToast } from "@/components/molecules/Toast";
import { useAuthorizationKey } from "../api";
import { ConsultantCard } from "../components/ConsultantCard";
import { MISMATCH_MESSAGE, useOwnProfile, useOwnProfileWrite } from "./api";
import { OwnProfileForm } from "./OwnProfileForm";

/** Profil Saya (K-07). Foto (Phase 5) dan rekap imbalan (Phase 10) menyusul bersama fiturnya. */
export default function OwnProfilePage() {
  const authorization = useAuthorizationKey();
  return (
    <>
      <PageHeader
        title="Profil Saya"
        description="Data Anda sebagai konsultan. Kolom yang tidak bisa Anda ubah diurus Tim Pusat."
      />
      {/* Isian dan pesan ikut dibuang saat pengguna atau izinnya berganti. */}
      <OwnProfile key={authorization} />
    </>
  );
}

function OwnProfile() {
  const profile = useOwnProfile();
  const toast = useToast();
  const [editing, setEditing] = useState<OwnConsultant | null>(null);
  // Dipegang halaman, bukan formulir: formulir ditutup seketika, dan tombol Ubah baru bisa dipakai
  // lagi setelah pengguna yang masuk diperiksa ulang.
  const write = useOwnProfileWrite(() => {
    setEditing(null);
    toast(MISMATCH_MESSAGE);
  });

  async function save(input: UpdateOwnConsultant) {
    await write.mutateAsync({ kind: "profile", input });
    if (!write.isCurrent()) return;
    setEditing(null);
    toast("Profil disimpan.");
  }

  async function reload() {
    const { data, isSuccess } = await profile.refetch();
    setEditing(isSuccess && data && !data.archivedAt ? data : null);
  }

  if (profile.isPending) return <LoadingSkeleton label="Memuat profil Anda…" rows={8} />;
  if (profile.isError)
    return <ErrorNotice error={profile.error} onRetry={() => profile.refetch()} />;
  if (!profile.data)
    return (
      <EmptyState
        icon={UserRound}
        title="Anda belum punya profil konsultan"
        description="Profil dibuat oleh Tim Pusat. Hubungi mereka bila Anda sudah terdaftar sebagai konsultan."
      />
    );

  const { archivedAt, isAvailable } = profile.data;
  return (
    <div className="grid max-w-2xl gap-4">
      {archivedAt ? (
        <p className="rounded-card border border-accent bg-accent-soft px-4 py-3 text-accent-ink">
          <strong>Profil Anda diarsipkan.</strong> Anda masih bisa melihatnya, tetapi perubahan
          hanya bisa dilakukan setelah Tim Pusat memulihkannya.
        </p>
      ) : (
        !isAvailable && (
          <p className="rounded-card border border-accent bg-surface px-4 py-3">
            <strong>Anda sedang tidak bersedia.</strong>{" "}
            <span className="text-ink-soft">
              Nama Anda tidak muncul saat Tim Pusat memilih konsultan untuk proyek, penugasan, atau
              jadwal baru. Pekerjaan yang sudah berjalan tetap tampil.
            </span>
          </p>
        )
      )}
      <Panel>
        <ConsultantCard consultant={profile.data} tone="accent">
          {!archivedAt && (
            <Button
              className="mt-5"
              disabled={write.isPending}
              onClick={() => setEditing(profile.data)}
            >
              Ubah profil
            </Button>
          )}
        </ConsultantCard>
      </Panel>
      {editing && (
        <OwnProfileForm
          key={editing.version}
          profile={editing}
          saving={write.isPending}
          onSave={save}
          onReload={reload}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
