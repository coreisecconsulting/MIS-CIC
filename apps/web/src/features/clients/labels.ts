import type { ClientDetail, FollowUpChannel } from "@cic/contracts";
import type { StatusTone } from "@/components/atoms/Badge";

type Groups = ClientDetail["groups"];
type Status = NonNullable<Groups["origin"]>["status"];
type Qualification = NonNullable<Groups["system"]>["qualification"];

export const statusLabels: Record<Status, { label: string; tone: StatusTone }> = {
  prospect: { label: "Calon Klien", tone: "info" },
  client: { label: "Klien", tone: "info" },
  active: { label: "Klien Aktif", tone: "success" },
  completed: { label: "Klien Selesai", tone: "neutral" },
  lost: { label: "Tidak Lanjut", tone: "neutral" },
};

export const channelLabels: Record<FollowUpChannel, string> = {
  whatsapp: "WhatsApp",
  phone: "Telepon",
  video: "Rapat video",
  in_person: "Tatap muka",
  email: "Email",
};

const day = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });
/** Tanggal kalender YYYY-MM-DD. Bukan titik waktu, jadi tidak digeser zona waktu. */
export const formatDay = (date: string) => day.format(new Date(`${date}T00:00:00Z`));

export const qualificationLabels: Record<Qualification, string> = {
  needs_data: "Perlu data",
  qualified: "Layak",
  not_qualified: "Belum layak",
};
