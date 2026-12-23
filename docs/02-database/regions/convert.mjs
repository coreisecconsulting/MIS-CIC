// Membuat ulang database/migrations/0004_regions.sql dari berkas wilayah.sql (cahyadsn/wilayah).
// Tanpa dependency. Pakai: node convert.mjs <wilayah.sql> <keluaran.sql>
// Sumber, versi, lisensi, dan langkah pemeriksaan: REGION_DATA.md di folder ini.
import fs from "node:fs";

const [source, target] = process.argv.slice(2);
if (!source || !target) throw new Error("Pakai: node convert.mjs <wilayah.sql> <keluaran.sql>");

const text = fs.readFileSync(source, "utf8");
const rows = [...text.matchAll(/\('([0-9.]+)',\s*'((?:[^']|'')*)'\)/g)].map(([, code, name]) => ({
  code,
  // Nama dirapikan: spasi ganda dan spasi di ujung dibuang. Ejaan dan huruf besar tidak diubah.
  name: name.replaceAll("''", "'").replace(/\s+/g, " ").trim(),
}));

// Kode Kemendagri "32" dan "32.01" disimpan tanpa titik: "32" dan "3201" (DATA_DICTIONARY).
const provinces = rows.filter((row) => /^\d{2}$/.test(row.code));
const cities = rows
  .filter((row) => /^\d{2}\.\d{2}$/.test(row.code))
  .map((row) => ({ ...row, code: row.code.replace(".", ""), province: row.code.slice(0, 2) }));

const fail = (message) => {
  throw new Error(`Data tidak sesuai: ${message}`);
};
if (provinces.length !== 38) fail(`${provinces.length} provinsi, seharusnya 38`);
if (cities.length !== 514) fail(`${cities.length} kabupaten/kota, seharusnya 514`);
const known = new Set(provinces.map((row) => row.code));
for (const city of cities) if (!known.has(city.province)) fail(`induk ${city.code} tidak ada`);
const names = new Set();
for (const city of cities) {
  const key = `${city.province}|${city.name.toLowerCase()}`;
  if (names.has(key)) fail(`nama ganda ${city.name} di ${city.province}`);
  names.add(key);
}

const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const lines = [
  "-- Wilayah administrasi pemerintahan: 38 provinsi serta 514 kabupaten dan kota (416 + 98).",
  "-- Sumber resmi: Kepmendagri No. 300.2.2-2138 Tahun 2025 (ditetapkan 25 April 2025).",
  "-- Salinan terbaca mesin: github.com/cahyadsn/wilayah, berkas db/wilayah.sql, commit",
  "-- d68e8d5516f969d1905d0b2940f20034becb0db7, lisensi MIT. Rincian dan cara membuat ulang:",
  "-- docs/02-database/regions/REGION_DATA.md. Jangan disunting manual.",
  "-- Kode ditulis tanpa titik: provinsi 32, kabupaten atau kota 3201 (Kemendagri: 32.01).",
  "CREATE TABLE provinces (",
  "  code TEXT PRIMARY KEY CHECK (code GLOB '[0-9][0-9]'),",
  "  name TEXT NOT NULL UNIQUE,",
  "  sort_order INTEGER NOT NULL DEFAULT 0",
  ");",
  "CREATE INDEX ix_provinces_order ON provinces (sort_order, code);",
  "",
  "CREATE TABLE cities (",
  "  code TEXT PRIMARY KEY CHECK (code GLOB '[0-9][0-9][0-9][0-9]'),",
  "  province_code TEXT NOT NULL REFERENCES provinces (code),",
  "  name TEXT NOT NULL,",
  "  UNIQUE (province_code, name),",
  "  CHECK (substr(code, 1, 2) = province_code)",
  ");",
  "",
  "-- Urutan provinsi mengikuti urutan kode resmi.",
  "INSERT INTO provinces (code, name, sort_order) VALUES",
  provinces
    .map((row, index) => `  (${quote(row.code)}, ${quote(row.name)}, ${(index + 1) * 10})`)
    .join(",\n"),
  "ON CONFLICT DO NOTHING;",
];
// Satu pernyataan per provinsi, supaya setiap pernyataan jauh di bawah batas 100 KB D1.
for (const province of provinces) {
  const own = cities.filter((city) => city.province === province.code);
  lines.push(
    "",
    `-- ${province.name}: ${own.length}`,
    "INSERT INTO cities (code, province_code, name) VALUES",
    own.map((row) => `  (${quote(row.code)}, ${quote(row.province)}, ${quote(row.name)})`).join(",\n"),
    "ON CONFLICT DO NOTHING;",
  );
}
fs.writeFileSync(target, `${lines.join("\n")}\n`);
console.log(`${provinces.length} provinsi, ${cities.length} kabupaten/kota -> ${target}`);
