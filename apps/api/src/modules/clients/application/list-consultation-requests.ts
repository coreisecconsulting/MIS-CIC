import type {
  ConsultationRequestPage,
  ConsultationRequestSearch,
  RequestProgram,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ForbiddenError } from "../../../kernel/app-error";
import { assertReadsList } from "../domain/fields";
import type { ConsultationRequestListReader } from "./request-ports";

function assertReadsRequests(actor: Actor) {
  if (actor.permissions.get("consultation-requests.read") !== "all")
    throw new ForbiddenError("Anda tidak punya izin melihat daftar pengajuan.");
  assertReadsList(actor);
}

/**
 * Daftar pengajuan untuk Tim Pusat, tanpa jawabannya. Izinnya sendiri dan tidak pernah diturunkan
 * dari izin klien. `clients.read` tetap wajib, karena setiap baris memuat ringkasan kliennya.
 * Izin membaca jawaban dan mengubah status menunggu Q-63.
 */
export function createSearchConsultationRequests(deps: { list: ConsultationRequestListReader }) {
  return async (
    actor: Actor,
    search: ConsultationRequestSearch,
  ): Promise<ConsultationRequestPage> => {
    assertReadsRequests(actor);
    return deps.list.search(search);
  };
}

/** Nama layanan untuk saringannya, dari Master Layanan. Haknya sama dengan daftarnya. */
export function createListRequestPrograms(deps: { list: ConsultationRequestListReader }) {
  return async (actor: Actor): Promise<RequestProgram[]> => {
    assertReadsRequests(actor);
    return deps.list.listPrograms();
  };
}
