# Utang Teknis

Hal yang diketahui, tidak menahan rilis, dan belum dikerjakan. Pindahkan ke PROGRESS saat selesai.

| ID | Tingkat | Hal | Dampak | Usulan | Asal |
|---|---|---|---|---|---|
| TD-01 | Rendah | Isi penulisan konsultan yang ditolak, termasuk WA dan catatan internal, tertinggal di memori browser (`MutationCache`) sampai lima menit | Tidak ditampilkan, tidak bisa dibuka lagi dari layar, dan tidak dikirim ulang. Hanya terbaca lewat alat pengembang di komputer yang sama | `gcTime: 0` pada `useMutation` di `useConsultantWrite`, dengan test | [Tinjauan PR #43](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822) |
| TD-02 | Rendah | Formulir tambah, tautkan, ubah, dan konfirmasi arsip tertutup tanpa penjelasan bila pengguna yang masuk berganti | Pengguna tidak tahu isiannya tidak disimpan. Profil Saya sudah menampilkan pesan | Tampilkan pesan yang sama dari hook bersama, lalu hapus versi khusus Profil Saya | [Tinjauan PR #43](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822) |
