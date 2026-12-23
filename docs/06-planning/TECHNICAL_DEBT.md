# Utang Teknis

Hal yang diketahui, tidak menahan rilis, dan belum dikerjakan. Pindahkan ke PROGRESS saat selesai.

| ID | Tingkat | Hal | Dampak | Usulan | Asal |
|---|---|---|---|---|---|
| TD-01 | Rendah | Isi penulisan konsultan yang ditolak, termasuk WA dan catatan internal, tertinggal di memori browser (`MutationCache`) sampai lima menit | Tidak ditampilkan, tidak bisa dibuka lagi dari layar, dan tidak dikirim ulang. Hanya terbaca lewat alat pengembang di komputer yang sama | `gcTime: 0` pada `useMutation` di `useConsultantWrite`, dengan test | [Tinjauan PR #43](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822) |
| TD-02 | Rendah | Formulir tambah, tautkan, ubah, dan konfirmasi arsip tertutup tanpa penjelasan bila pengguna yang masuk berganti | Pengguna tidak tahu isiannya tidak disimpan. Profil Saya sudah menampilkan pesan | Tampilkan pesan yang sama dari hook bersama, lalu hapus versi khusus Profil Saya | [Tinjauan PR #43](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822) |
| TD-03 | Rendah | Catatan "halaman terakhir terkirim" berarti server mengirim semua halaman ekspor itu, tetapi tidak membuktikan berkasnya diunduh atau disimpan | Super Admin bisa memastikan data terkirim, bukan apa yang terjadi sesudahnya | Batas yang wajar; server tidak bisa mengetahuinya | Perbaikan T6 |
| TD-04 | Rendah | Ekspor beberapa halaman tidak memakai satu keadaan database. Profil yang diganti namanya di tengah ekspor bisa terlewat atau muncul dua kali | Hanya terjadi bila ada perubahan dalam hitungan detik saat ekspor berjalan | Urut kode saat ketepatan penting, atau ulangi ekspor | Tinjauan PR #47 |
| TD-07 | Rendah | Perlindungan rumus belum dicoba di Excel, Google Sheets, atau LibreOffice sungguhan | Dibuktikan dengan tiruan pembaca CSV untuk pemisah koma, titik koma, dan tab | Buka satu ekspor contoh berisi `Mengajar;=1+1;x` di Excel dengan pengaturan Indonesia | [Tinjauan PR #50](https://github.com/coreisecconsulting/MIS-CIC/pull/50#issuecomment-8000239746) |
