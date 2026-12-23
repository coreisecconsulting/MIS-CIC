/**
 * Mencegah aplikasi spreadsheet menjalankan isi sel sebagai rumus, dengan awalan apostrof.
 *
 * Berkas ekspor memakai koma dan semua selnya dikutip. Excel dengan pengaturan Indonesia memisahkan
 * kolom dengan titik koma, sehingga kutipnya tidak berlaku: titik koma, tab, dan baris baru **di
 * dalam** sebuah sel memulai sel baru di sana. Karena itu tempat sesudah pemisah juga diperiksa,
 * bukan hanya awal sel.
 */

/**
 * = + - @, bentuk lebar penuhnya, dan tanda minus U+2212. Ditulis sebagai nomor Unicode supaya tidak
 * rusak bila berkas ini tersimpan dengan encoding lain.
 */
const FORMULA = "\\u003D\\u002B\\u002D\\u0040\\uFF1D\\uFF0B\\uFF0D\\uFF20\\u2212";
const SEPARATORS = ";\\t\\r\\n";
/** Yang bisa mendahului rumus di awal sel baru: spasi, karakter kontrol, dan kutip. */
const SKIPPED = `(?:(?![${SEPARATORS}])[\\s"\\u0000-\\u001F\\u007F])*`;

const AT_START = `(?=[\\u0000-\\u001F\\u007F]|[\\s\\u0000-\\u001F\\u007F]*[${FORMULA}])`;
const AFTER_SEPARATOR = `(?<=[${SEPARATORS}])`;
const BEFORE_FORMULA = `(?=${SKIPPED}[${FORMULA}])`;

const UNSAFE = new RegExp(`^${AT_START}|${AFTER_SEPARATOR}${BEFORE_FORMULA}`, "gu");
const GUARDED = new RegExp(`^'${AT_START}|${AFTER_SEPARATOR}'${BEFORE_FORMULA}`, "gu");

export const guardFormulas = (text: string): string => text.replace(UNSAFE, "'");

/** Kebalikannya, supaya berkas ekspor yang diimpor lagi kembali ke isi aslinya. */
export const unguardFormulas = (text: string): string => text.replace(GUARDED, "");
