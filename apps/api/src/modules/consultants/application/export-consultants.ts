import {
  CONSULTANT_EXPORT_PAGE_SIZE,
  type ConsultantExportPage,
  type ConsultantExportQuery,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ForbiddenError, ValidationError } from "../../../kernel/app-error";
import { assertReadsAll, readsPrivate } from "./access";
import { EXPORT_VALID_MS, exportFingerprint } from "./export-context";

/** Isi catatan audit saat ekspor dimulai. Tanpa isi pencarian, kontak, atau data baris. */
export type ExportStart = {
  context: string;
  includesContacts: boolean;
  /** Hanya apakah pencarian dipakai: isinya bisa berupa email atau nomor WA. */
  hasSearch: boolean;
  filters: Record<string, string>;
  sort: string;
  /** Jumlah profil yang cocok saat ekspor dimulai, bukan jumlah yang terunduh. */
  matchedRows: number;
  /** Benar bila semuanya muat di jawaban pertama, sehingga tidak ada catatan lanjutan. */
  singlePage: boolean;
};

export interface ConsultantExportReader {
  page(
    query: ConsultantExportQuery,
    includesContacts: boolean,
  ): Promise<ConsultantExportPage["data"]>;
  /** Halaman pertama beserta jumlah profil yang cocok, dari satu keadaan database. */
  firstPage(
    query: ConsultantExportQuery,
    includesContacts: boolean,
  ): Promise<{ rows: ConsultantExportPage["data"]; matchedRows: number }>;
  recordStart(exportId: string, start: ExportStart, actor: Actor, at: number): Promise<void>;
  findStart(exportId: string): Promise<{ actorId: string; at: number; context: string } | null>;
  /** Paling banyak satu catatan per ekspor, juga bila halaman terakhir diminta ulang. */
  recordLastPage(exportId: string, actor: Actor, at: number): Promise<void>;
}

type Dependencies = {
  reader: ConsultantExportReader;
  newId: () => string;
  newKey: () => string;
  now: () => number;
};

/** ID pilihan berasal dari klien, jadi teks yang bukan ID tidak ikut masuk ke catatan audit. */
const safeId = (value: string) => (/^[A-Za-z0-9-]{1,64}$/.test(value) ? value : "tidak-dikenal");

function filtersForAudit(query: ConsultantExportQuery): Record<string, string> {
  return {
    availability: query.availability,
    status: query.status,
    ...(query.province ? { province: query.province } : {}),
    ...(query.classOrigin ? { classOrigin: safeId(query.classOrigin) } : {}),
    ...(query.expertise ? { expertise: safeId(query.expertise) } : {}),
  };
}

/**
 * Ekspor bertahap. Izin diperiksa ulang di setiap halaman. Halaman lanjutan hanya diterima bila
 * konteksnya sama persis dengan yang tercatat saat ekspor dimulai, jadi satu catatan audit tidak
 * bisa dipakai untuk mengambil data lain.
 */
export function createExportConsultants({ reader, newId, newKey, now }: Dependencies) {
  return async (
    actor: Actor,
    session: string,
    query: ConsultantExportQuery,
  ): Promise<ConsultantExportPage> => {
    if (actor.permissions.get("consultants.export") !== "all")
      throw new ForbiddenError("Anda tidak punya izin mengekspor konsultan.");
    assertReadsAll(actor);
    const includesContacts = readsPrivate(actor);
    const exportId = query.cursor?.exportId ?? newId();
    const key = query.cursor?.key ?? newKey();
    const context = await exportFingerprint({
      exportId,
      key,
      userId: actor.userId,
      session,
      includesContacts,
      query,
    });

    const toPage = (rows: ConsultantExportPage["data"]) => {
      const data = rows.slice(0, CONSULTANT_EXPORT_PAGE_SIZE);
      const last = data.at(-1);
      const nextCursor =
        last && rows.length > data.length ? { exportId, key, code: last.code } : null;
      // Proyeksi dilakukan di SQL dan dibatasi lagi oleh tipe respons.
      return { data, includesContacts, nextCursor } as ConsultantExportPage;
    };

    if (query.cursor) {
      const start = await reader.findStart(exportId);
      const valid =
        start !== null &&
        start.actorId === actor.userId &&
        start.context === context &&
        now() - start.at <= EXPORT_VALID_MS;
      if (!valid)
        throw new ValidationError(
          { cursor: "Mulai ekspor kembali." },
          "Ekspor ini sudah kedaluwarsa atau tidak lagi sesuai. Mulai ekspor kembali.",
        );
      const page = toPage(await reader.page(query, includesContacts));
      if (!page.nextCursor) await reader.recordLastPage(exportId, actor, now());
      return page;
    }

    const { rows, matchedRows } = await reader.firstPage(query, includesContacts);
    const page = toPage(rows);
    // Data baru dikirim setelah catatannya tersimpan.
    await reader.recordStart(
      exportId,
      {
        context,
        includesContacts,
        hasSearch: query.q !== "",
        filters: filtersForAudit(query),
        sort: query.sort,
        matchedRows,
        singlePage: page.nextCursor === null,
      },
      actor,
      now(),
    );
    return page;
  };
}
