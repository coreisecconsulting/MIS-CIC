import type { Actor } from "../../../kernel/actor";
import { auditLog } from "../../../platform/database/audit-log";
import { normalizeEmail } from "../domain/email";

/**
 * Bagian identity dalam penyimpanan modul lain. Setiap fungsi mengembalikan pernyataan yang
 * dimasukkan pemanggil ke `UnitOfWork`-nya sendiri, sehingga akun dan profil tersimpan dalam satu
 * batch. Nama, email, WA, status, dan peran tetap hanya ditulis lewat sini.
 */

const CONSULTANT_ROLE_ID = "role-consultant";
/** Alasan nonaktif untuk akun yang dibuat bersama profil dan belum diaktifkan Super Admin. */
export const PENDING_ACTIVATION = "belum-diaktifkan";

export type NewAccount = {
  id: string;
  name: string;
  email: string;
  /** Sudah diperiksa `phoneE164Schema`. */
  phoneE164: string | null;
};

export type AccountForLinking = {
  id: string;
  realm: "internal" | "member";
  status: "active" | "disabled";
  version: number;
};

/**
 * Akun internal baru yang **nonaktif**, beserta peran Konsultan dan catatan audit. Bila email atau
 * WA sudah dipakai, batch gagal karena index unik; akun yang ada tidak pernah diubah.
 */
export function newConsultantAccount(
  db: D1Database,
  account: NewAccount,
  actor: Actor,
  at: number,
): D1PreparedStatement[] {
  return [
    db
      .prepare(
        `INSERT INTO users (id, realm, email, email_normalized, full_name, phone_e164, status,
           disabled_reason, created_at, updated_at, version)
         VALUES (?, 'internal', ?, ?, ?, ?, 'disabled', ?, ?, ?, 1)`,
      )
      .bind(
        account.id,
        account.email.trim(),
        normalizeEmail(account.email),
        account.name,
        account.phoneE164,
        PENDING_ACTIVATION,
        at,
        at,
      ),
    db
      .prepare(
        "INSERT INTO user_roles (user_id, role_id, granted_by, granted_at) VALUES (?, ?, ?, ?)",
      )
      .bind(account.id, CONSULTANT_ROLE_ID, actor.userId, at),
    auditLog(db, {
      actor,
      action: "user.created",
      entityType: "user",
      entityId: account.id,
      metadata: { roleIds: [CONSULTANT_ROLE_ID], status: "disabled" },
      at,
    }),
  ];
}

export async function findAccountForLinking(
  db: D1Database,
  userId: string,
): Promise<AccountForLinking | null> {
  return db
    .prepare("SELECT id, realm, status, version FROM users WHERE id = ? LIMIT 1")
    .bind(userId)
    .first<AccountForLinking>();
}

/**
 * Penautan eksplisit ke akun internal yang sudah ada. `versioned` dipasang lewat
 * `UnitOfWork.addVersioned`, supaya batch batal bila akun itu berubah sejak dipilih atau bukan
 * akun internal. Peran Konsultan ditambahkan bila belum ada; status dan kontak tidak diubah.
 */
export function linkConsultantAccount(
  db: D1Database,
  userId: string,
  expectedVersion: number,
  actor: Actor,
  at: number,
): { versioned: D1PreparedStatement; rest: D1PreparedStatement[] } {
  return {
    versioned: db
      .prepare(
        `UPDATE users SET version = version + 1, updated_at = ?
         WHERE id = ? AND version = ? AND realm = 'internal'`,
      )
      .bind(at, userId, expectedVersion),
    rest: [
      db
        .prepare(
          `INSERT INTO user_roles (user_id, role_id, granted_by, granted_at) VALUES (?, ?, ?, ?)
           ON CONFLICT (user_id, role_id) DO NOTHING`,
        )
        .bind(userId, CONSULTANT_ROLE_ID, actor.userId, at),
    ],
  };
}

/** Perubahan nama atau WA oleh pengelola atau pemilik profil. Nilai undefined tidak diubah. */
export function updateAccountContact(
  db: D1Database,
  userId: string,
  change: { name?: string; phoneE164?: string | null },
  at: number,
): D1PreparedStatement | null {
  const sets: string[] = [];
  const args: (string | number | null)[] = [];
  if (change.name !== undefined) {
    sets.push("full_name = ?");
    args.push(change.name);
  }
  if (change.phoneE164 !== undefined) {
    sets.push("phone_e164 = ?");
    args.push(change.phoneE164);
  }
  if (sets.length === 0) return null;
  return db
    .prepare(
      `UPDATE users SET ${sets.join(", ")}, updated_at = ?, version = version + 1
       WHERE id = ? AND realm = 'internal'`,
    )
    .bind(...args, at, userId);
}

/**
 * Menerjemahkan bentrokan index unik identity menjadi pesan per isian. Pesannya tidak menyebut
 * akun mana yang memakai data itu.
 */
export function accountConflictFields(error: unknown): Record<string, string> | null {
  for (let current = error; current instanceof Error; current = current.cause) {
    const message = current.message;
    if (!message.includes("UNIQUE constraint failed")) continue;
    if (message.includes("users.email_normalized"))
      return { email: "Email ini sudah dipakai akun lain." };
    if (message.includes("users.phone_e164"))
      return { phoneE164: "Nomor WA ini sudah dipakai akun lain." };
  }
  return null;
}
