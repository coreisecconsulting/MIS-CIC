import { z } from "zod";

/**
 * Katalog izin, ditulis `resource.action`. Izin baru ditambahkan bersama fiturnya, dan dibagikan
 * ke peran lewat migration. Pembagiannya mengikuti docs/03-security/AUTHORIZATION_MATRIX.md.
 */
export const permissionSchema = z.enum([
  "users.manage",
  "master-data.manage",
  "audit-logs.read",
  "consultants.read",
  "consultants.manage",
  "consultants.export",
  "consultants.private.read",
  "clients.read",
  "clients.manage",
  "clients.identity.read",
  "clients.notes.read",
  "clients.notes.manage",
  "clients.staffing.read",
  "clients.staffing.manage",
  "clients.operations.read",
  "clients.operations.manage",
  "clients.financial.read",
  "clients.financial.manage",
  "clients.performance.read",
  "clients.performance.manage",
  "clients.crm.manage",
  "clients.engagement.manage",
  "clients.reopen",
  "clients.archive",
  "clients.export",
  "crm-stages.manage",
  "members.read",
  "members.contact.read",
  "members.manage",
  "registration.manage",
  "portal.profile",
  "portal.requests",
  "projects.read",
  "projects.manage",
  "clients.delegate",
]);
export type Permission = z.infer<typeof permissionSchema>;

/** Cakupan data, dari yang terluas. */
export const scopeSchema = z.enum(["all", "province", "assigned", "own"]);
export type Scope = z.infer<typeof scopeSchema>;
