/** Huruf kosong: tampil sebagai spasi, tetapi tidak dihitung sebagai spasi. */
const FILLERS = "\\u115F\\u1160\\u2800\\u3164\\uFFA0";
/** Karakter kendali dan karakter tak terlihat, termasuk pembalik arah tulisan. */
export const HIDDEN = new RegExp(`[\\p{Cc}\\p{Cf}${FILLERS}]`, "u");
/**
 * Untuk paragraf: baris baru, tab, dan penyambung emoji boleh. Karakter kendali, pembalik arah
 * tulisan, dan huruf kosong tidak.
 */
export const HIDDEN_IN_PARAGRAPH = new RegExp(
  `(?![\\n\\r\\t])[\\p{Cc}\\u202A-\\u202E\\u2066-\\u2069${FILLERS}]`,
  "u",
);
export const HIDDEN_MESSAGE = "Ada karakter yang tidak terlihat. Ketik ulang isiannya.";
/** Benar bila tidak ada huruf, angka, tanda baca, atau simbol yang terlihat. */
export const looksBlank = (value: string): boolean => !/[\p{L}\p{N}\p{P}\p{S}]/u.test(value);
