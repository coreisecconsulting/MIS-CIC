# Integration Strategy

**Status:** proposed · **Tanggal verifikasi:** 22 Desember 2026

## 1. Dua identitas Google yang terpisah

| Kegunaan | Identitas | Scope | Alasan |
|---|---|---|---|
| Login pengguna | OAuth client, user type External | `openid email profile` | Semua orang dengan akun Google bisa login |
| Drive, Calendar, Gmail milik lembaga | Service account dengan akses Shared Drive dan delegasi domain | Minimum per layanan | Tidak bergantung pada kata sandi atau sesi satu orang |

Keduanya memakai project Google Cloud terpisah, dan berbeda pula antara development dan production.

### Pilihan akun lembaga (Q-10)

| Aspek | Workspace Business Standard | Akun Gmail biasa |
|---|---|---|
| Biaya | Sekitar US$14 per pengguna per bulan (sumber sekunder) | Gratis |
| Shared Drive | Ada. Tidak ada di Business Starter | Tidak ada |
| Pemilik file | Lembaga | Pribadi pemilik akun |
| Service account | Bisa menulis ke Shared Drive | Tidak bisa memiliki file karena tidak punya kuota |
| Cara akses | Service account | Refresh token satu akun; mati bila dicabut, tidak dipakai 6 bulan, atau kata sandi diganti saat memakai scope Gmail |
| Verifikasi aplikasi Google | Tidak perlu untuk aplikasi internal | Aplikasi yang belum diverifikasi hanya cocok untuk kurang dari 100 pengguna; di sini hanya satu akun yang memberi izin |
| Batas email | 2.000 pesan per hari; 500 pada masa percobaan | Sekitar 500 per hari |

**Rekomendasi:** satu lisensi Business Standard untuk akun operasional. Alasan utamanya adalah kepemilikan file dan token yang stabil. Kode memakai adapter yang sama, sehingga pilihan gratis tetap bisa dipakai saat pengembangan.

Domain-wide delegation memberi service account kemampuan bertindak atas nama akun di domain. Karena itu scope dibatasi, dan aplikasi hanya bertindak atas nama satu akun operasional.

## 2. Outbox

```mermaid
stateDiagram-v2
  [*] --> pending: ditulis bersama data bisnis
  pending --> running: diklaim
  running --> succeeded
  running --> failed: error sementara
  failed --> running: next_attempt_at tercapai
  running --> dead: 8 kali gagal atau error permanen
  dead --> pending: diulang manual oleh Tim Pusat
  succeeded --> [*]
```

| Aturan | Nilai |
|---|---|
| Percobaan pertama | Segera setelah response, lewat `ctx.waitUntil()` (maksimum 30 detik setelah response) |
| Backoff | 1, 5, 15, 60 menit, lalu 4, 12, 24 jam, dengan jitter |
| Error sementara | 408, 429, 5xx, timeout, dan 403 karena kuota |
| Error permanen | 400, 401 setelah token diperbarui, 404 |
| Lease | 2 menit; job yang macet bisa diklaim ulang |
| Isi payload | ID saja. Data terbaru dibaca saat job berjalan |

## 3. Perilaku per layanan

| Layanan | Pekerjaan | Idempotensi | Bila gagal |
|---|---|---|---|
| Drive | Folder klien dan proyek, unggah, izin | ID dibuat dahulu lewat `files.generateIds`, atau ditandai `appProperties` lalu dicari sebelum membuat | Data tersimpan; tombol folder menunggu |
| Calendar | Buat, ubah, batalkan event | ID event ditentukan aplikasi dari ID rapat | Rapat tetap ada dengan label "undangan tertunda" |
| Gmail | Notifikasi penting dan pengingat | `dedupe_key` per kejadian dan penerima | Notifikasi lonceng tetap ada |
| Zoom | Buat dan batalkan meeting | ID tersimpan sebelum job selesai; sebelum mengulang, cari meeting dengan topik berisi kode rapat | Rapat tetap ada; bisa diisi link manual |

Email tidak bisa dijamin terkirim tepat satu kali. Bila Gmail menerima pesan tetapi jawabannya hilang, pengulangan bisa mengirim dua kali. Dampaknya kecil dan kami terima.

**Undangan ganda.** Google Calendar bisa mengirim undangannya sendiri. Email dari aplikasi tidak dikirim untuk peristiwa yang sudah diberi tahu Calendar.

## 4. Zoom dan Google Meet (Q-09)

| Aspek | Zoom Basic | Zoom Pro | Google Meet dari Workspace |
|---|---|---|---|
| Durasi | 40 menit | Cukup untuk 2 jam (lihat catatan) | Sampai 24 jam menurut halaman harga Workspace |
| Biaya | Gratis | Sekitar US$16,99 per bulan, atau US$13,33 bila tahunan (sumber sekunder) | Termasuk lisensi |
| Cocok untuk shift 2 jam | Tidak | Ya | Ya |
| Cara membuat link | Zoom API | Zoom API | Lewat event Calendar |

- Batas API Zoom: 100 permintaan buat atau ubah meeting per pengguna per hari, dan ini jauh di atas kebutuhan.
- Catatan: durasi pasti Zoom Pro dan jumlah meeting serentak per akun host **unverified**. Rancangan menganggap satu akun host hanya bisa menjalankan satu meeting pada satu waktu, lalu menguncinya lewat `booking_slots`. Artinya, konsultasi paralel butuh lebih dari satu akun host.

**Rekomendasi:** mulai dengan Google Meet bila Workspace jadi dipakai, dan pertahankan Zoom sebagai pilihan. Ini mengubah penekanan spesifikasi pada Zoom, jadi butuh persetujuan.

## 5. Pengingat

Cron berjalan tiap 10 menit dan membuat job untuk rapat yang masuk jendela H-1 atau 1 jam. `dedupe_key` seperti `reminder:1h:{meetingId}:{startsAt}:{userId}` mencegah pengiriman ganda dan tetap mengirim lagi bila jadwal berubah. Ketelitiannya sekitar 10 menit.

## 6. Pengujian

Semua adapter punya versi palsu. Lingkungan local dan test tidak memiliki kredensial asli, sehingga tidak bisa mengirim email atau membuat rapat sungguhan. Development memakai akun uji, dan semua email dialihkan ke satu alamat.

## 7. Sumber

- Kuota Drive: https://developers.google.com/workspace/drive/api/guides/quotas
- Kuota Gmail: https://developers.google.com/workspace/gmail/api/reference/quota
- Kuota Calendar: https://developers.google.com/workspace/calendar/api/guides/quotas
- Tingkat harga API Workspace: https://developers.google.com/workspace/guides/quota-pricing
- Shared Drive dan service account: https://developers.google.com/workspace/drive/api/guides/about-shareddrives
- Masa berlaku refresh token: https://developers.google.com/identity/protocols/oauth2
- Verifikasi aplikasi: https://support.google.com/cloud/answer/13464323
- Batas kirim Gmail: https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace
- Batas API Zoom: https://developers.zoom.us/docs/api/rate-limits/
- Zoom Basic: https://www.zoom.com/en/products/virtual-meetings/features/free-video-conferencing/
