import type { ClientDetails } from "./client";

export type ClientField = keyof ClientDetails;
export type ClientChanges = Partial<ClientDetails>;

/**
 * Hanya kolom yang dikirim **dan** nilainya berbeda. Kolom lain tidak pernah ikut ditulis, karena
 * pengubahnya mungkin tidak boleh melihat isinya.
 */
export function changedDetails(current: ClientChanges, sent: ClientChanges): ClientChanges {
  return Object.fromEntries(
    (Object.entries(sent) as [ClientField, unknown][]).filter(
      ([field, value]) => value !== undefined && value !== current[field],
    ),
  );
}
