import type { OwnRequests, RequestProgramKey, RequestSection } from "@cic/contracts";

/** Keadaan yang menentukan bagaimana, dan boleh tidaknya, sebuah pengajuan disimpan. */
export type RequestContext = {
  /** Pengajuan dari kiriman yang sama, bila sudah tersimpan. */
  savedId: string | null;
  /** Klien milik member ini; null sebelum pengajuan pertamanya. */
  clientId: string | null;
  /** Null bila layanannya tidak bisa diajukan. */
  programId: string | null;
  hasConsent: boolean;
  hasCity: boolean;
};

export type NewRequest = {
  id: string;
  memberId: string;
  userId: string;
  idempotencyKey: string;
  program: { id: string; key: RequestProgramKey };
  formVersion: string;
  /** Satu JSON per bagian yang terisi. */
  sections: Partial<Record<RequestSection, string>>;
  at: number;
};
/** Satu-satunya isian yang disalin ke data klien. */
export type FirstClient = {
  id: string;
  entryId: string;
  businessName: string;
  ownerName: string;
  ownerPhoneE164: string;
  cityCode: string | null;
};

export interface ConsultationRequests {
  load(query: {
    memberId: string;
    idempotencyKey: string;
    programKey: RequestProgramKey;
    cityCode: string | null;
  }): Promise<RequestContext>;
  /**
   * Menyimpan semuanya atau tidak sama sekali, beserta kliennya bila ini pengajuan pertama.
   * `ConflictError` bila kiriman lain dari member yang sama lebih dulu tersimpan.
   */
  save(request: NewRequest, client: { id: string } | { first: FirstClient }): Promise<void>;
  /** Selalu menurut akun yang masuk. */
  listOwn(userId: string): Promise<Omit<OwnRequests, "formVersion">>;
}
