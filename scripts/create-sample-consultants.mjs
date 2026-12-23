// Membuat CSV konsultan fiktif untuk uji impor. Pemakaian: node scripts/create-sample-consultants.mjs [jumlah] > konsultan-uji.csv
// Hanya mencetak teks; tidak menyentuh database mana pun. Isinya sama setiap kali dijalankan.
const count = Number(process.argv[2] ?? 210);
if (!Number.isInteger(count) || count < 1 || count > 1000) {
  console.error("Jumlah harus bilangan bulat 1 sampai 1000.");
  process.exit(1);
}

// Kode dari pilihan yang dibuat di DEVELOPMENT_VERIFICATION_PLAN langkah 3.1.
const EXPERTISE = ["keuangan-syariah", "pemasaran", "sdm"];
const PLACES = [
  ["3201", "32"],
  ["3171", "31"],
  ["3273", "32;31"],
];
/** Contoh teks yang pernah bermasalah: rumus, tanda kutip, huruf beraksen, dan baris baru. */
const ACTIVITIES = ["Mengajar;=1+1;x", 'Pemilik "Toko Contoh", Bogor', "José", "Tugas\n- Pajak"];
const pick = (list, index) => list[index % list.length];
const cell = (value) => `"${value.replaceAll('"', '""')}"`;

const rows = Array.from({ length: count }, (_, index) => {
  const number = String(index + 1).padStart(4, "0");
  const [city, provinces] = pick(PLACES, index);
  return [
    `konsultan-uji-${number}@contoh.test`,
    `Konsultan Uji ${number}`,
    // Sesudah +62 tidak ada nomor sungguhan yang diawali 0, jadi tidak pernah menghubungi orang.
    `+6200000${number}`,
    `Uji ${number}`,
    index % 2 ? "perempuan" : "laki-laki",
    city,
    "akbs",
    "angkatan-uji-1",
    "2026-01-15",
    [...new Set([pick(EXPERTISE, index), pick(EXPERTISE, index + 1)])].join(";"),
    index % 3 ? "" : "perdagangan",
    provinces,
    ACTIVITIES[index] ?? "",
  ];
});
const header =
  "email,nama_lengkap,wa,panggilan,jenis_kelamin,kode_kota,kode_asal_kelas,kode_angkatan,tanggal_bergabung,kode_expertise,kode_bidang_keahlian,kode_provinsi_wilayah_tugas,aktivitas";
process.stdout.write(
  `\uFEFF${[header, ...rows.map((row) => row.map(cell).join(","))].join("\r\n")}\r\n`,
);
