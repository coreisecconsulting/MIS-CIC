import {
  CONSULTANT_EXPORT_PAGE_SIZE,
  type ConsultantExportPage,
  type ConsultantExportQuery,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ForbiddenError, ValidationError } from "../../../kernel/app-error";
import { assertReadsAll, readsPrivate } from "./access";

export interface ConsultantExportReader {
  page(
    query: ConsultantExportQuery,
    includesContacts: boolean,
  ): Promise<ConsultantExportPage["data"]>;
  audit(actor: Actor, at: number): Promise<number>;
  canContinue(actor: Actor, auditId: number): Promise<boolean>;
}

export function createExportConsultants(reader: ConsultantExportReader, now: () => number) {
  return async (actor: Actor, query: ConsultantExportQuery): Promise<ConsultantExportPage> => {
    if (actor.permissions.get("consultants.export") !== "all")
      throw new ForbiddenError("Anda tidak punya izin mengekspor konsultan.");
    assertReadsAll(actor);
    const includesContacts = readsPrivate(actor);
    if (query.cursor && !(await reader.canContinue(actor, query.cursor.auditId))) {
      throw new ValidationError({ cursor: "Mulai ekspor kembali." });
    }
    const rows = await reader.page(query, includesContacts);
    const auditId = query.cursor?.auditId ?? (await reader.audit(actor, now()));
    const data = rows.slice(0, CONSULTANT_EXPORT_PAGE_SIZE);
    const last = data.at(-1);
    const nextCursor = last && rows.length > data.length ? { auditId, code: last.code } : null;
    // Proyeksi dilakukan di SQL dan dibatasi lagi oleh tipe respons.
    return { data, includesContacts, nextCursor } as ConsultantExportPage;
  };
}
