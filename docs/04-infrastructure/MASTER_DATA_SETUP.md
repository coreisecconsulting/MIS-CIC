# Pengaturan Awal Data Acuan Konsultan

**Kapan:** sebelum konsultan pertama didaftarkan atau diimpor. **Jangan dikerjakan di production selama rilis terbatas**; dashboard-nya harus tetap kosong.

**Siapa:** Super Admin, atau peran lain yang boleh mengubah **Kategori & Pilihan**.

Tanpa pilihan ini, formulir konsultan menampilkan daftar kosong. Itu pengaturan yang belum diisi, bukan kerusakan (CONSULT-OPTIONS-01, ditemukan saat UAT dan ditutup 26 Desember 2026).

- [ ] Di **Kategori & Pilihan**, isi minimal satu pilihan aktif pada **Asal Kelas**, **Angkatan**, dan **Expertise**, sesuai daftar yang disetujui.
- [ ] Isi **Bidang usaha** bila tim akan memakai **Bidang keahlian** di profil konsultan.
- [ ] Catat kode setiap pilihan. Berkas CSV memakai kode, bukan nama, di kolom kelas, angkatan, dan expertise.
- [ ] Buka **Konsultan → Konsultan baru**. Pastikan semua daftar menampilkan pilihan aktif. Bila ada yang kosong, lengkapi kelompok yang disebut.
- [ ] **Di development saja:** periksa satu baris fiktif lewat pratinjau CSV. Bereskan kode yang salah, nonaktif, atau belum ada sebelum mengimpor.
- [ ] Sesudah mengubah pilihan, buka ulang formulirnya. Muat ulang halaman bila daftarnya masih yang lama.

**Jangan menyalin pilihan atau data uji dari development ke production.**
