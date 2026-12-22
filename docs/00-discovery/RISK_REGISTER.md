# Risk Register

**Status:** proposed · **Tanggal:** 22 Desember 2026
Kemungkinan dan dampak: R (rendah), S (sedang), T (tinggi).

| ID | Risiko | K | D | Mitigasi | Pemicu tindakan |
|---|---|---|---|---|---|
| R-01 | Request melewati CPU 10 ms pada Free Plan | S | T | Tidak ada parsing Excel, PDF, atau SSR di Worker; ukur CPU sejak Phase 1 | p95 CPU di atas 7 ms selama seminggu: siapkan Workers Paid |
| R-02 | Kuota harian D1 habis. Sejak 1 September 2026 query ditolak sampai 00.00 UTC (07.00 WIB) | S | T | Index, pagination server, batas ekspor, pantau `rows_read` | 60% kuota pada hari kerja |
| R-03 | Data klien bocor ke konsultan yang tidak berhak | S | T | Deny by default, query dibatasi kelompok kolom, test hak akses wajib di CI | Setiap kegagalan test akses menahan rilis |
| R-04 | Akses folder Drive tertinggal setelah proyek selesai | S | T | Akses lewat dashboard sebagai bawaan; `drive_permissions` dicocokkan ulang harian | Izin berstatus pending_revoke lebih dari 24 jam |
| R-05 | Token Google pusat mati (ganti kata sandi, dicabut, tidak dipakai 6 bulan) | S | T | Pakai service account dengan Shared Drive; kesehatan integrasi tampil di Pengaturan | Kegagalan autentikasi pertama |
| R-06 | Zoom Basic berhenti di 40 menit di tengah sesi 2 jam | T | S | Putuskan Q-09 sebelum Phase 8; form memberi peringatan durasi | Keputusan Q-09 |
| R-07 | Biaya langganan luar Cloudflare tidak dianggarkan | S | S | Rincian di FREE_TIER_ANALYSIS; tidak ada langganan tanpa persetujuan | Sebelum Phase 5 dan 8 |
| R-08 | Batch D1 tidak berhenti saat optimistic lock gagal, karena UPDATE nol baris bukan error | S | T | Pola guard di dalam batch, dibuktikan dengan spike di Phase 1 | Spike gagal: ubah pola menjadi satu statement bersyarat |
| R-09 | Database melewati 500 MB | R | T | Retensi audit, arsip, pantau ukuran | 350 MB |
| R-10 | Perubahan versi besar pada dependency yang baru rilis (Hono 5, Drizzle menuju 1.0) | S | S | Versi dikunci, pembaruan lewat PR tersendiri | Rilis mayor |
| R-11 | Ruang lingkup melebar karena 25 modul dikerjakan bersamaan | T | T | Batas MVP yang jelas, satu fase aktif, gerbang persetujuan | Permintaan di luar fase |
| R-12 | Kewajiban UU PDP tidak terpenuhi | S | T | Persetujuan tercatat, retensi, prosedur insiden, tinjauan hukum sebelum go-live | Q-12 belum dijawab saat Phase R |
| R-13 | Data pribadi disimpan di luar Indonesia. D1 tidak menyediakan jurisdiction Indonesia | T | S | Cantumkan di kebijakan privasi, minta pendapat hukum | Sebelum go-live |
| R-14 | Hanya satu orang memegang akun Cloudflare dan Google | S | T | Dua admin, 2FA, kode pemulihan disimpan lembaga | Sebelum go-live |
| R-15 | Notifikasi atau email ganda akibat retry | S | S | `dedupe_key` unik di notifications dan integration_jobs. Email tetap punya celah kecil bila Gmail menerima tetapi respons hilang | Laporan pengguna |
| R-16 | Non-developer mengubah kode tanpa memahami batas modul | S | S | CLAUDE.md, pemeriksaan dependency otomatis, PR wajib lulus CI | Pelanggaran batas modul di CI |

## Blocker

Tidak ada blocker untuk Phase 1. Blocker untuk fase berikutnya: Q-01 (Phase 2), Q-03 dan Q-05 sampai Q-07 (Phase 4), Q-10 (Phase 5), Q-08 (Phase 6), Q-09 (Phase 8).
