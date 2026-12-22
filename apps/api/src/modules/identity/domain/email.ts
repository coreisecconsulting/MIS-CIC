/** Bentuk email untuk dibandingkan. Titik dan `+` di Gmail sengaja tidak dihapus. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();
