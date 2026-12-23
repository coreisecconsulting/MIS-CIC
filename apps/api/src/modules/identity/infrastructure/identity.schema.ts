import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Cerminan tabel di database/migrations. Index dan constraint hanya ditulis di SQL. */
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  realm: text("realm", { enum: ["member", "internal"] }).notNull(),
  email: text("email").notNull(),
  emailNormalized: text("email_normalized").notNull(),
  googleSub: text("google_sub"),
  fullName: text("full_name").notNull(),
  /** E.164 dengan tanda +, diperiksa phoneE164Schema. Unik untuk akun internal. */
  phoneE164: text("phone_e164"),
  status: text("status", { enum: ["active", "disabled"] }).notNull(),
  disabledReason: text("disabled_reason"),
  lastLoginAt: integer("last_login_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  version: integer("version").notNull(),
});

export const roles = sqliteTable("roles", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  isCentral: integer("is_central", { mode: "boolean" }).notNull(),
});

export const userRoles = sqliteTable(
  "user_roles",
  {
    userId: text("user_id").notNull(),
    roleId: text("role_id").notNull(),
    grantedBy: text("granted_by"),
    grantedAt: integer("granted_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.roleId] })],
);

export const sessions = sqliteTable("sessions", {
  userAgent: text("user_agent"),
  idHash: text("id_hash").primaryKey(),
  userId: text("user_id").notNull(),
  createdAt: integer("created_at").notNull(),
  lastSeenAt: integer("last_seen_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  revokedAt: integer("revoked_at"),
});
