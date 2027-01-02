import { CalendarClock } from "lucide-react";
import { useState } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { ApiError } from "@/lib/api-client";
import { useAuthorizationKey } from "@/session/private-data";
import { useMyAvailability } from "./api";
import { DateExceptions } from "./components/DateExceptions";
import { WeeklySchedule } from "./components/WeeklySchedule";

/** Jadwal Saya. Sesi yang menunggu jawaban menyusul bersama T3 dan T7. */
export default function MyAvailabilityPage() {
  const authorization = useAuthorizationKey();
  return (
    <>
      <PageHeader
        title="Jadwal Saya"
        description="Waktu Anda bisa menerima sesi konsultasi. Jadwal ini berulang setiap minggu sampai Anda mengubahnya."
      />
      {/* Isian dan pesan ikut dibuang saat pengguna atau izinnya berganti. */}
      <MyAvailability key={authorization} />
    </>
  );
}

function MyAvailability() {
  const availability = useMyAvailability();
  // Disimpan di sini, karena kisinya dibuat ulang saat versi terbaru dimuat.
  const [conflict, setConflict] = useState(false);

  if (availability.isPending) return <LoadingSkeleton label="Memuat jadwal Anda…" rows={8} />;
  if (availability.error instanceof ApiError && availability.error.status === 404)
    return (
      <EmptyState
        icon={CalendarClock}
        title="Anda belum punya profil konsultan yang aktif"
        description="Jadwal bisa diisi sesudah Tim Pusat membuat atau memulihkan profil Anda."
      />
    );
  if (availability.isError)
    return <ErrorNotice error={availability.error} onRetry={() => availability.refetch()} />;

  const { version, timeZone } = availability.data;
  return (
    <div className="grid gap-4">
      <p className="text-sm text-ink-soft">
        Hari dan tanggal mengikuti WIB.
        {timeZone !== "WIB" &&
          ` Jam ditulis dalam ${timeZone} sesuai domisili Anda, beserta WIB-nya.`}
      </p>
      {conflict && (
        <p role="alert" className="rounded-card border border-accent bg-accent-soft px-4 py-3">
          Jadwal Anda baru saja diubah di tempat lain, jadi perubahan terakhir tidak disimpan. Data
          terbaru sudah dimuat; periksa, lalu simpan lagi.
        </p>
      )}
      <WeeklySchedule key={version} availability={availability.data} onConflict={setConflict} />
      <DateExceptions availability={availability.data} />
    </div>
  );
}
