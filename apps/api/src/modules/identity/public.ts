/** Yang boleh dipakai modul lain dari identity. Tabel identity hanya ditulis lewat fungsi ini. */
export {
  type AccountForLinking,
  accountConflictFields,
  findAccountForLinking,
  linkConsultantAccount,
  type NewAccount,
  newConsultantAccount,
  PENDING_ACTIVATION,
  updateAccountContact,
} from "./infrastructure/account-statements";
