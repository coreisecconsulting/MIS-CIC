import type { ServiceIcon } from "@cic/contracts";
import {
  BriefcaseBusiness,
  Building2,
  ClipboardCheck,
  FilePen,
  FileSearch,
  type LucideIcon,
  MapPinned,
  MessagesSquare,
  RefreshCw,
  Store,
  Workflow,
} from "lucide-react";

/** Gambar dan nama ikon layanan, dipakai halaman depan dan Master Layanan. */
export const serviceIcons: Record<ServiceIcon, { icon: LucideIcon; label: string }> = {
  briefcase: { icon: BriefcaseBusiness, label: "Tas kerja" },
  "clipboard-check": { icon: ClipboardCheck, label: "Daftar periksa" },
  building: { icon: Building2, label: "Gedung" },
  "file-search": { icon: FileSearch, label: "Periksa dokumen" },
  "map-pin": { icon: MapPinned, label: "Lokasi" },
  store: { icon: Store, label: "Toko" },
  workflow: { icon: Workflow, label: "Alur kerja" },
  refresh: { icon: RefreshCw, label: "Perubahan" },
  "file-pen": { icon: FilePen, label: "Tulis dokumen" },
  messages: { icon: MessagesSquare, label: "Percakapan" },
};
