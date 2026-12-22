# Panduan Pengembang Fitur

Panduan ini untuk Anda yang membuat fitur bersama Claude, tanpa perlu bisa memprogram. Anda menjelaskan kebutuhannya, Claude menulis kodenya, dan pemilik proyek memeriksa hasilnya.

## Persiapan, sekali saja

1. **Akun GitHub.** Minta pemilik proyek mengundang Anda ke repository MIS-CIC, lalu terima undangannya lewat email.
2. **Pasang aplikasi:** [Git](https://git-scm.com/downloads), [Node.js 24 LTS](https://nodejs.org/en/download), dan [Claude Code](https://code.claude.com/docs/en/setup).
3. **Pasang pnpm.** Buka Terminal (di Windows: PowerShell), lalu jalankan:

   ```sh
   npm install --global pnpm@12
   ```

4. **Ambil proyeknya:**

   ```sh
   git clone https://github.com/coreisecconsulting/MIS-CIC.git
   cd MIS-CIC
   git switch development
   pnpm install
   ```

   Bila browser meminta login GitHub, masuk dengan akun Anda.

5. **Buka Claude Code di folder `MIS-CIC`.** Bila ditanya apakah Anda memercayai folder ini, pilih ya.
6. Kirim pesan pertama: *"Periksa apakah komputer saya sudah siap untuk mengerjakan proyek ini, lalu jalankan aplikasinya."*

Aplikasi terbuka di <http://localhost:5173/app>. Pilih salah satu **akun contoh** untuk masuk. Semua data di sana fiktif dan hanya ada di komputer Anda, jadi bebas dicoba.

## Setiap kali membuat fitur

**1. Mulai.** Satu fitur, satu branch. Branch adalah salinan kerja, sehingga pekerjaan Anda tidak mengganggu orang lain.

> /mulai-fitur halaman daftar konsultan

Claude mengambil versi terbaru, menyiapkan branch, dan menuliskan rencana. Baca rencananya. Bila belum sesuai, katakan apa yang berbeda.

**2. Kerjakan dan coba.** Minta Claude menjalankan aplikasinya, lalu lihat sendiri hasilnya. Contoh permintaan:

- "Tambahkan filter provinsi di atas tabel."
- "Tombolnya terlalu jauh di HP. Lihat gambar ini."
- "Waktu saya simpan tanpa nama, tidak muncul peringatan."
- "Jelaskan apa yang baru saja kamu ubah, tanpa istilah teknis."

Coba juga masuk sebagai akun yang seharusnya **tidak** boleh melihat halaman itu, misalnya Farhan (Konsultan).

**3. Kirim.**

> /kirim-fitur

Claude memeriksa semuanya, meminta persetujuan Anda, lalu membuat **Pull Request**, yaitu permintaan agar pekerjaan Anda digabung. Pemilik proyek yang memeriksa dan menggabungkannya.

**4. Perbaiki bila diminta.** Salin masukan pemilik proyek ke Claude di branch yang sama, lalu jalankan `/kirim-fitur` lagi.

Bila satu fitur dikerjakan beberapa hari, jalankan `/perbarui-branch` di awal hari.

## Yang perlu ditanyakan ke pemilik proyek dulu

- Aturan bisnis yang tidak tertulis di spesifikasi. Claude tidak boleh menebaknya.
- Perubahan pada login, hak akses, atau siapa boleh melihat apa.
- Tabel yang berbeda dari rancangan database.
- Permintaan memasang library baru.

Claude akan meminta izin saat menyentuh bagian tersebut. Bila ragu, pilih tidak dan tanyakan.

## Yang tidak boleh

- Memasukkan data konsultan atau klien sungguhan, termasuk di tangkapan layar.
- Menulis password, token, atau kunci di chat dengan Claude maupun di kode.
- Mengubah atau push langsung ke `main` dan `development`. Sistem akan menolaknya.

## Bila ada masalah

| Yang terjadi | Yang dilakukan |
|---|---|
| Aplikasi tidak mau berjalan | Kirim ke Claude: "Aplikasi tidak jalan, ini pesannya:" lalu tempel pesannya |
| Claude bilang perintahnya ditolak | Itu pagar pengaman. Minta Claude menjelaskan, jangan mencari jalan lain |
| Ada tulisan *conflict* | Jalankan `/perbarui-branch` |
| Tanda merah di Pull Request | Kirim ke Claude: "Pemeriksaan di Pull Request gagal, ini isinya:" lalu tempel |
| Hasilnya makin berantakan | Berhenti. Katakan "jangan ubah apa pun lagi, jelaskan keadaannya", lalu hubungi pemilik proyek |

Pekerjaan yang sudah di-commit hampir selalu bisa dikembalikan, jadi jangan menghapus folder proyek.

## Istilah

| Istilah | Arti |
|---|---|
| Branch | Salinan kerja untuk satu fitur |
| Commit | Titik simpan pekerjaan |
| Push | Mengirim commit ke GitHub |
| Pull Request (PR) | Permintaan agar pekerjaan digabung ke `development` |
| CI | Pemeriksaan otomatis di GitHub |
| `development` | Versi gabungan yang sedang disiapkan |
| `main` | Versi resmi |
