// Membuat Super Admin pertama. Pemakaian: node scripts/create-super-admin.mjs email@contoh.com "Nama Lengkap"
// Skrip ini hanya mencetak SQL. Tempel hasilnya di konsol D1 milik lingkungan yang dituju.
import { randomUUID } from "node:crypto";

const [email = "", name = ""] = process.argv.slice(2).map((value) => value.trim());
if (!/^[^\s@]+@[^\s@]+$/.test(email) || name.length < 2) {
  console.error('Pemakaian: node scripts/create-super-admin.mjs email@contoh.com "Nama Lengkap"');
  process.exit(1);
}

const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const id = quote(randomUUID());
const now = Date.now();
console.log(`INSERT INTO users (id, realm, email, email_normalized, full_name, created_at, updated_at)
VALUES (${id}, 'internal', ${quote(email)}, ${quote(email.toLowerCase())}, ${quote(name)}, ${now}, ${now});
INSERT INTO user_roles (user_id, role_id, granted_at) VALUES (${id}, 'role-super-admin', ${now});`);
