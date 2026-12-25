/** Karakter kendali dan karakter tak terlihat, termasuk pembalik arah tulisan. */
export const HIDDEN = /[\p{Cc}\p{Cf}]/u;
/** Hanya karakter kendali; baris baru dan tab boleh. */
export const HIDDEN_IN_PARAGRAPH = /[^\P{Cc}\n\r\t]/u;
export const HIDDEN_MESSAGE = "Ada karakter yang tidak terlihat. Ketik ulang isiannya.";
