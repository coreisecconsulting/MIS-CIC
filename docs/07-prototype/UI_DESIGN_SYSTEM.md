# UI Design System

**Status:** approved untuk Phase 2B (22 Desember 2026), kecuali bagian yang ditandai lain · Mode gelap ditunda

Design system ini diambil dari prototipe HTML, lalu dipetakan ke Tailwind CSS yang sudah dipakai proyek. Identitas visual prototipe dipertahankan: putih bersih, biru tua sebagai warna utama, oranye sebagai aksen, judul Montserrat, dan isi Inter. Perubahan dari prototipe hanya diusulkan karena alasan aksesibilitas atau tampilan HP, dan dicatat terpisah di bagian 7 untuk disetujui.

Tidak ada yang diubah di kode pada Phase 2A. Token diterapkan di Phase 2B.1 sesuai [UI_FOUNDATION_PLAN](UI_FOUNDATION_PLAN.md).

## 1. Tailwind CSS yang ada (terbukti)

| Hal | Keadaan |
|---|---|
| Versi | `tailwindcss` 4.3.5 dan `@tailwindcss/vite` 4.3.5 (`apps/web/package.json`) |
| Konfigurasi | Gaya CSS-first: blok `@theme` di `apps/web/src/styles/global.css`. Tidak ada `tailwind.config.*` |
| Token yang ada | `font-sans`, warna `brand`, `brand-strong`, `brand-soft`, `ink`, `ink-soft`, `line`, `surface`, `canvas`, `success`, `danger`, breakpoint `desktop` (861 px) |
| Catatan di kode | "Warna masih sementara sampai pedoman merek tersedia." Warna sementara itu hijau (`#17433f`), berbeda dengan prototipe yang biru |
| Utility tambahan | `link` |
| Pola responsif | `max-desktop:` untuk HP dan `desktop:` untuk layar lebar, sesuai batas 860 px di spesifikasi 4.21 |

Kesimpulan: **nama token yang ada dipertahankan**, nilainya diganti dengan warna prototipe, dan token yang kurang ditambahkan. Komponen yang sudah memakai `bg-brand` atau `text-ink-soft` langsung mengikuti tanpa diubah.

## 2. Tipografi

| Unsur | Prototipe (terbukti) | Token Tailwind yang diusulkan |
|---|---|---|
| Font isi | Inter 400/500/600, 15 px, tinggi baris 1,5 | `--font-sans: "Inter", system-ui, sans-serif` |
| Font judul | Montserrat 600/700/800, jarak huruf -0,01em | `--font-display: "Montserrat", "Inter", sans-serif` |
| H1 halaman | `clamp(24px, 3vw, 32px)`, 800, tinggi baris 1,1; 24 px di HP | Utility `heading-page` |
| H2 kotak | 18 px, 700 | `text-lg font-bold font-display` |
| H3 | 14 px, 700 | `text-sm font-bold font-display` |
| Teks kecil | 13 px | `--text-small: 0.8125rem` |
| Label chip, kepala tabel | 12 px, 500–600 | `text-xs` |
| Isi | 15 px | `--text-body: 0.9375rem`, dipasang di `body` |
| Isian form | 16 px (mencegah zoom otomatis di iPhone) | `text-base` pada input |
| Angka KPI | Montserrat 800, 30–32 px; 22 px di HP | Utility `figure-value` |
| Judul landing | `clamp(34px, 5.4vw, 58px)`; sub `clamp(24px, 3.2vw, 36px)` | Utility `heading-hero`, `heading-section` |

**Pemuatan font (disetujui, V-09):** prototipe memuat font dari Google Fonts. Aplikasi menyimpan file `woff2` Inter dan Montserrat dari sumber resmi, beserta `OFL.txt`, di `apps/web/public/fonts`, lalu mendaftarkannya dengan `@font-face` dan `font-display: swap`. Cara ini tidak menambah dependency, tidak mengirim alamat IP pengunjung ke Google, dan tetap bekerja di Static Assets.

## 3. Warna

### 3.1 Palet prototipe (terbukti, baris 12)

| Variabel prototipe | Terang | Gelap | Peran |
|---|---|---|---|
| `--bg` | `#ffffff` | `#0c1220` | Permukaan |
| `--ink` | `#0f1b33` | `#e8edf6` | Teks utama |
| `--mut` | `#66708a` | `#97a2b8` | Teks sekunder |
| `--line` | `#e8ecf3` | `#222c40` | Garis |
| `--soft` | `#f5f7fb` | `#131b2d` | Latar lembut, kolom kanban |
| `--b1` | `#0b3f9a` | `#5b9dff` | Biru utama |
| `--b2` | `#0a78e8` | `#3d8cf5` | Biru terang |
| `--bt` | `#eaf2fe` | `#16264a` | Biru muda |
| `--or` | `#ff6a00` | `#ff8a33` | Oranye aksen |
| `--ot` | `#fff1e6` | `#3a2312` | Oranye muda |
| `--on` | `#ffffff` | `#0c1220` | Teks di atas biru utama |
| Merah | `#d92d20`, `#b42318` | - | Galat, keluar, siaran langsung |
| Hijau | `#14a37f` | - | Penanda agenda follow up |
| Palet grafik | `#0b3f9a`, `#0a78e8`, `#5aa9ff`, `#ff6a00`, `#ffa21a`, `#9db7e0`, `#ffd1a8` | - | Donat expertise |

### 3.2 Pemeriksaan kontras (terbukti, dihitung dengan rumus WCAG)

| Pasangan | Rasio | Syarat AA | Hasil |
|---|---|---|---|
| Teks utama di putih | 17,14 | 4,5 | Lulus |
| Teks sekunder di putih / di latar lembut | 4,94 / 4,61 | 4,5 | Lulus |
| Biru utama di putih, putih di biru utama | 9,58 | 4,5 | Lulus |
| **Biru terang di putih** (link, tombol ghost, teks kecil) | 4,32 | 4,5 | **Gagal** |
| **Putih di biru terang** (tombol utama saat hover) | 4,32 | 4,5 | **Gagal** |
| **Oranye di putih** (teks "terlambat", chip oranye) | 2,87 | 4,5 | **Gagal** |
| **Oranye di oranye muda** (chip oranye) | 2,59 | 4,5 | **Gagal** |
| **Putih di oranye** (angka lonceng, langkah aktif) | 2,87 | 4,5 | **Gagal** |
| Merah `#d92d20` di putih | 4,83 | 4,5 | Lulus |
| **Hijau `#14a37f` di putih** | 3,19 | 4,5 (teks) / 3 (ikon) | Gagal untuk teks, lulus untuk penanda |
| **Garis `#e8ecf3` sebagai batas isian form** | 1,18 | 3 (komponen UI) | **Gagal** |
| Mode gelap: teks sekunder, biru, oranye | 7,28 / 6,87 / 7,96 | 4,5 | Lulus |

Oranye `#ff6a00` dan biru terang `#0a78e8` tetap dipakai untuk unsur non-teks yang besar (garis bawah tab aktif, titik, batang grafik, cincin fokus), karena syaratnya 3:1 dan biru terang lulus (4,32). Untuk teks dan latar teks diusulkan varian yang lebih gelap (bagian 7).

### 3.3 Token warna yang diusulkan

Nama mengikuti token yang ada, ditambah token baru. Mode gelap **ditunda** (keputusan pemilik proyek, 22 Desember 2026). Kolom "Gelap" hanya catatan untuk nanti dan tidak dimasukkan ke `global.css` pada Phase 2B.

| Token Tailwind | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `surface` | `#ffffff` | `#0c1220` | Kotak, tabel, panel |
| `canvas` | `#f5f7fb` | `#131b2d` | Latar lembut, kolom kanban, hover baris |
| `ink` | `#0f1b33` | `#e8edf6` | Teks utama; juga angka di lencana oranye (V-04 pilihan b, 5,97:1) |
| `ink-soft` | `#66708a` | `#97a2b8` | Teks sekunder |
| `line` | `#e8ecf3` | `#222c40` | Garis pemisah dan batas kotak |
| `line-strong` (baru) | `#7d879b` | `#5c6880` | Batas isian form dan kotak centang (3,61:1) |
| `brand` | `#0b3f9a` | `#5b9dff` | Tombol utama, menu aktif, judul bagian |
| `brand-strong` | `#0a5fc0` | `#3d8cf5` | Hover tombol utama, link (6,16:1) |
| `brand-bright` (baru) | `#0a78e8` | `#3d8cf5` | Cincin fokus, progres, batang grafik, ikon |
| `brand-soft` | `#eaf2fe` | `#16264a` | Chip biru, menu aktif, sesi di jadwal |
| `on-brand` (baru) | `#ffffff` | `#0c1220` | Teks di atas `brand` |
| `accent` (baru) | `#ff6a00` | `#ff8a33` | Unsur non-teks: garis tab, titik belum dibaca, batang oranye |
| `accent-ink` (baru) | `#c2410c` | `#ff8a33` | Teks oranye (5,18:1 di putih), sesuai V-03 |
| `accent-soft` (baru) | `#fff1e6` | `#3a2312` | Chip oranye, kartu "perlu perhatian" |
| `danger` | `#d92d20` | `#f97066` | Galat, siaran langsung |
| `danger-strong` (baru) | `#b42318` | `#fda29b` | Tombol Keluar, tindakan hapus |
| `success` | `#0e7a5f` | `#3ccb9f` | Teks berhasil (5,29:1) |
| `chart-1` … `chart-7` (baru) | Palet grafik prototipe | Sama | Grafik dan peta |

Nilai gelap untuk `line-strong`, `danger`, `danger-strong`, dan `success` adalah **usulan** kami, karena prototipe tidak mendefinisikannya.

## 4. Ukuran, jarak, sudut, dan bayangan

| Unsur | Prototipe | Token atau kelas Tailwind |
|---|---|---|
| Skala jarak | 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28 px | Skala bawaan `--spacing: 0.25rem`: `1`, `1.5`, `2`, `2.5`, `3`, `3.5`, `4`, `5`, `6`, `7`. Nilai 18 dan 22 px dibulatkan ke 16 atau 20 px. Periksa di dokumentasi resmi Tailwind 4 apakah nilai seperti `4.5` diterima sebelum memakainya |
| Padding halaman | `28px clamp(16px,3vw,36px) 60px`; HP `18px 14px` | Utility `page-padding` |
| Lebar isi maksimum | 1280 px | `--container-page: 80rem` (sekarang `max-w-5xl`, 1024 px) |
| Lebar menu samping | 240 px | `15rem`, sama dengan kode sekarang |
| Tombol | Tinggi 40 px, mini 32 px, sudut 10 px, 14 px 500 | Komponen `Button`, ukuran `md` dan `sm` |
| Isian | Tinggi 42 px, sudut 10 px, 16 px | Kelas bersama `controlClass` di `styles/control.ts`, dipakai `Input` dan `Select` |
| Item menu | Tinggi 42 px, sudut 10 px; bilah bawah HP 54 px | `AppLayout` |
| Sudut | 8 (mini), 10 (kontrol), 12 (kartu kanban), 14 (kotak, KPI), 16 (modal), 20 (bottom sheet), 99 (chip) | `--radius-control: 10px`, `--radius-card: 14px`, `--radius-panel: 16px`, `--radius-sheet: 20px`; bawaan `rounded-lg` (8), `rounded-xl` (12), `rounded-full` |
| Bayangan panel | `0 20px 60px rgb(8 16 36 / .25)` | `--shadow-panel` |
| Bayangan kartu saat hover | `0 10px 28px rgb(11 63 154 / .08)` | `--shadow-hover` |
| Bayangan kartu melayang (landing) | `0 14px 40px rgb(11 63 154 / .14)` | `--shadow-float` |
| Bayangan bilah simpan | `0 8px 24px rgb(8 16 36 / .08)` | `--shadow-bar` |
| Latar gelap di belakang panel | `rgb(8 16 36 / .35)` | `backdrop:bg-ink/35` |

## 5. Tata letak dan breakpoint

| Breakpoint prototipe | Perilaku | Token yang diusulkan |
|---|---|---|
| 960 px | Grid dua kolom (`2.2fr 1fr`) menjadi satu kolom | `--breakpoint-wide: 961px` (baru) |
| 860 px | Menu samping menjadi bilah bawah; panel samping menjadi bottom sheet; header ringkas | `--breakpoint-desktop: 861px` (sudah ada) |
| 820 px | Hero landing menjadi satu kolom | Disatukan dengan `desktop` (V-07) |
| 600 px | Tabel menumpuk menjadi kartu | `DataTable` sekarang menumpuk di 860 px. Usulan: tetap 860 px agar satu batas saja (V-06) |

Grid yang berulang:

| Nama prototipe | Bentuk | Kelas Tailwind |
|---|---|---|
| `.grid` | `auto-fit, minmax(260px, 1fr)`, jarak 16 | `grid grid-cols-[repeat(auto-fit,minmax(16.25rem,1fr))] gap-4`, dibungkus utility `grid-cards` |
| `.figs` | `minmax(170px, 1fr)`; HP dua kolom | Utility `grid-figures` |
| `.g2` | `2.2fr 1fr`, satu kolom di 960 px | `wide:grid-cols-[2.2fr_1fr]` |
| `.kb` | Kolom kanban `minmax(220px, 1fr)`, gulir mendatar | Komponen `KanbanBoard` |

## 6. Pola komponen (ringkasan)

Rincian per komponen ada di [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md).

| Pola | Gaya prototipe |
|---|---|
| Kotak | Batas 1 px `line`, sudut 14, padding 18 (16 di HP) |
| Kartu KPI | Kotak dengan label kecil, ikon dalam kotak biru 10%, angka Montserrat 800, sparkline; hover naik 1 px dengan bayangan |
| Tombol | Putih bergaris (bawaan), `pri` biru penuh, `ghost` tanpa garis, `mini` |
| Chip | Pil 12 px: abu (netral), biru (berjalan atau baik), oranye (perlu perhatian) |
| Tab | Teks abu; aktif biru dengan garis bawah oranye 2 px |
| Tabel | Kepala 12 px abu, baris 12 px padding, garis bawah, hover latar lembut, bisa diklik |
| Panel samping | Dari kanan, lebar maksimum 520 px, animasi geser 0,2 detik bila gerak tidak dibatasi |
| Modal | Tengah, lebar maksimum 560 px, sudut 16 |
| Toast | Gelap di bawah tengah, sudut 12 |
| Sakelar Bersedia | Pil dengan tombol bulat 38 × 24 px |
| Status langsung | Titik merah berdenyut, berhenti bila `prefers-reduced-motion` |

## 7. Penyesuaian visual

**Status:** V-01 sampai V-10 **disetujui** pemilik proyek pada 22 Desember 2026; V-04 memakai pilihan b. Semua penyesuaian kecil dan beralasan aksesibilitas (target WCAG 2.2 AA, NFR-08) atau konsistensi tampilan HP. Rasio kontras dihitung dengan rumus WCAG pada 22 Desember 2026, dan dihitung ulang saat implementasi (bagian 7.1).

| ID | Desain prototipe sekarang | Usulan | Alasan | Dampak aksesibilitas | Dampak visual | Rekomendasi |
|---|---|---|---|---|---|---|
| V-01 | Tombol utama saat hover berlatar `#0a78e8` dengan teks putih (`.pri:hover`) | Latar hover `#0a5fc0` (token `brand-strong`) | Putih di `#0a78e8` hanya 4,32:1, di bawah 4,5:1 untuk teks 14 px | Naik menjadi 6,16:1, lulus SC 1.4.3 | Hanya terlihat saat kursor di atas tombol; warna dasar `#0b3f9a` tidak berubah | **Disetujui** |
| V-02 | Link, tombol ghost, dan tulisan "Buka" di kartu KPI berwarna `#0a78e8` | `#0a5fc0` (token `brand-strong`) | `#0a78e8` di putih 4,32:1 | Naik menjadi 6,16:1, lulus SC 1.4.3 | Biru link sedikit lebih gelap, tetap jelas berbeda dari biru tua utama | **Disetujui.** `#0a78e8` tetap dipakai untuk unsur non-teks |
| V-03 | Teks oranye `#ff6a00`: "terlambat", chip oranye, angka KPI "hot", label "Lewat tenggat" | Teks oranye `#c2410c` (token `accent-ink`); latar chip tetap `#fff1e6` | 2,87:1 di putih dan 2,59:1 di latar chip; angka KPI 32 px pun di bawah 3:1 | Naik menjadi 5,18:1 di putih dan 4,68:1 di latar chip | Perubahan paling terlihat: oranye teks menjadi lebih tua. Oranye cerah tetap dipakai untuk garis tab aktif, titik belum dibaca, batang grafik, dan latar lembut | **Disetujui.** Contoh berdampingan di Pull Request 2B |
| V-04 | Teks putih di latar `#ff6a00`: angka di lonceng, nomor langkah aktif, avatar oranye | Pilihan a: latar `#c2410c` dengan teks putih (5,18:1). Pilihan b: latar tetap `#ff6a00` dengan teks `#0f1b33` (5,97:1) | Putih di `#ff6a00` 2,87:1 | Kedua pilihan lulus SC 1.4.3 | Pilihan a menggelapkan lencana. Pilihan b mempertahankan oranye cerah prototipe, tetapi angka menjadi gelap | **Disetujui: pilihan b** (latar `#ff6a00`, angka `#0f1b33`) |
| V-05 | Batas isian form, pilihan, dan kotak centang `#e8ecf3` | Batas kontrol `#7d879b` (token `line-strong`); batas kotak dan garis tabel tetap `#e8ecf3` | Batas isian 1,18:1; komponen form butuh 3:1 agar terlihat | 3,61:1 di putih dan 3,37:1 di latar lembut, lulus SC 1.4.11 | Isian form tampak lebih tegas; kotak dan kartu tetap ringan | **Disetujui** |
| V-06 | Tabel menumpuk menjadi kartu di 600 px ke bawah; di 601–860 px tabel bergulir mendatar | Tabel menumpuk di 860 px ke bawah, sama dengan `DataTable` sekarang | Satu batas HP saja (spesifikasi 4.21); tidak perlu menggulir mendatar di tablet | Lebih baik untuk SC 1.4.10 (reflow) | Di tablet tegak, daftar tampil sebagai kartu, bukan tabel | **Disetujui.** Tidak ada kolom atau tindakan yang hilang saat menumpuk (bagian 7.1) |
| V-07 | Hero landing satu kolom di 820 px ke bawah | Satu kolom di 860 px ke bawah | Satu batas HP saja | Tidak berubah | Hanya layar 821–860 px yang berubah | **Disetujui** |
| V-08 | Tombol 40 px, mini 32 px, isian 42 px, item menu 42 px; bilah bawah HP 54 px | Desktop mengikuti prototipe. Di 860 px ke bawah, tombol dan isian minimal 44 px | Kode sekarang memakai 44 px di semua ukuran. 44 px lebih mudah disentuh jari | Semua ukuran lulus SC 2.5.8 AA (24 px). 44 px di HP juga memenuhi SC 2.5.5 (AAA) | Desktop menjadi sedikit lebih rapat daripada aplikasi sekarang dan sama dengan prototipe; di HP tombol sedikit lebih tinggi daripada prototipe | **Disetujui** |
| V-09 | Inter dan Montserrat dimuat dari Google Fonts | File `woff2` disimpan di `apps/web/public/fonts` dengan `@font-face` dan `font-display: swap`. Hanya bobot yang dipakai: Inter 400, 500, 600; Montserrat 600, 700, 800 | Alamat IP pengunjung tidak terkirim ke Google; tidak ada koneksi ke server pihak ketiga; tetap jalan tanpa internet saat pengembangan | Tidak berubah | Identik bila file dan bobotnya sama | **Disetujui.** File dari sumber resmi beserta lisensinya (bagian 7.1) |
| V-10 | Lebar isi maksimum 1280 px (prototipe); aplikasi sekarang 1024 px | 1280 px; paragraf panjang tetap dibatasi `max-w-prose` | Mengikuti prototipe; tabel dan kanban butuh ruang | Panjang baris teks tetap nyaman (SC 1.4.8, AAA) | Halaman yang ada menjadi lebih lebar di layar besar | **Disetujui** |

### 7.1 Ketentuan implementasi dari pemilik proyek

1. Identitas visual prototipe dipertahankan, terutama biru tua `#0b3f9a` dan oranye `#ff6a00`.
2. Tabel yang menumpuk menjadi kartu tetap menampilkan **semua** kolom dan **semua** tindakan baris. Tidak ada informasi atau fungsi yang disembunyikan di HP.
3. Font Inter dan Montserrat diunduh dari sumber resminya, yaitu rilis resmi proyek Inter dan Montserrat atau Google Fonts. File lisensi SIL Open Font License (`OFL.txt`) disimpan bersama file font. Sumber dan versinya dicatat di Pull Request 2B.1.
4. Kontras dihitung ulang untuk setiap pasangan warna teks dan latar yang **benar-benar** dipakai komponen, bukan hanya pasangan di tabel 3.2. Hasilnya dilampirkan di Pull Request.
5. Mode gelap tetap ditunda.

Unsur non-teks yang **tidak** diubah: garis bawah tab aktif `#ff6a00`, cincin fokus `#0a78e8` (4,32:1, cukup untuk syarat 3:1), progres, batang grafik, titik penanda, dan semua warna latar lembut.

## 8. CSS khusus yang tidak efektif ditulis sebagai utility

| Kebutuhan | Penanganan |
|---|---|
| Palet terang dan gelap | Hanya palet terang di `@theme`. Mode gelap ditunda |
| Animasi titik "sedang berlangsung" | `@keyframes` di `@theme` sebagai `--animate-live` |
| Animasi panel masuk | `--animate-slide-in`, hanya dengan `motion-safe:` |
| Peta SVG 38 provinsi | Data path disimpan sebagai aset JSON terpisah; gaya `stroke` dan hover ditulis sekali di komponen `IndonesiaMap` |
| Donat dan batang dengan nilai dinamis | `style` inline hanya untuk nilai yang dihitung (`conic-gradient`, lebar persen). Diizinkan oleh standar di bagian 9 |
| Jarak aman di HP (`env(safe-area-inset-bottom)`) | Satu utility `pb-safe`, dipakai bilah bawah dan bottom sheet |
| Label kolom saat tabel menumpuk | Prototipe memakai `::before` dengan `attr(data-l)` dan `MutationObserver`. Tidak dibutuhkan: `DataTable` sudah menulis label dari React |
| `color-mix()` untuk warna transparan | Diganti modifier opasitas Tailwind, misalnya `bg-brand-bright/10` |

## 9. Standar implementasi UI dengan Tailwind CSS

Disusun dari instruksi pemilik proyek (22 Desember 2026). Berlaku mulai fase implementasi UI berikutnya.

1. Tailwind CSS adalah satu-satunya framework styling. Tidak ada framework UI atau CSS lain tanpa persetujuan.
2. Pakai token semantik (`bg-surface`, `text-ink-soft`, `border-line`), bukan warna langsung seperti `bg-[#0b3f9a]` atau `text-blue-800`.
3. Nilai arbitrary (`[...]`) boleh dipakai sekali. Bila berulang, jadikan token di `@theme` atau utility di `global.css`.
4. Tidak ada `style` inline kecuali untuk nilai dinamis hasil hitungan (persen, warna grafik dari data).
5. Pola yang berulang menjadi komponen di `components/`, bukan kumpulan kelas yang disalin. Variasi diatur lewat prop, misalnya `variant="secondary"`.
6. Komponen yang ada dipakai dan dilengkapi, tidak diganti.
7. Desain mulai dari HP: kelas tanpa awalan untuk semua layar, `desktop:` dan `wide:` untuk layar lebar, `max-desktop:` hanya bila lebih ringkas.
8. Setiap kontrol punya label, fokus terlihat, kontras sesuai bagian 3, dan area sentuh sesuai V-08.
9. Animasi memakai `motion-safe:`.
10. Komponen tampilan tidak memanggil API. Data, mutasi, dan cache berada di `features/<fitur>/api.ts` dengan TanStack Query; state URL lewat `useListParams`.
11. `biome.json` sekarang belum mengurutkan kelas Tailwind. Mengaktifkan aturan pengurutan kelas Biome adalah perubahan konfigurasi yang perlu persetujuan; sampai saat itu, urutan kelas mengikuti contoh di komponen yang ada.

## 10. Implementasi Phase 2B.1 (22 Desember 2026)

Bagian ini mencatat cara token diterapkan. Keputusan visual di bagian 3–7 tidak berubah.

### 10.1 Token di `apps/web/src/styles/global.css`

| Kelompok | Token |
|---|---|
| Warna dasar | `surface`, `canvas`, `ink`, `ink-soft`, `line`, `line-strong` |
| Warna utama | `brand`, `brand-strong`, `brand-bright`, `brand-soft`, `on-brand` |
| Aksen | `accent`, `accent-ink`, `accent-soft` |
| Status | `success`, `danger`, `danger-strong` |
| Grafik | `chart-1` sampai `chart-7` |
| Huruf | `font-sans` (Inter), `font-display` (Montserrat), `text-body` (15 px, tinggi baris 1,5), `text-small` (13 px) |
| Sudut | `rounded-control` (10), `rounded-card` (14), `rounded-panel` (16), `rounded-sheet` (20) |
| Bayangan | `shadow-panel`, `shadow-hover`, `shadow-float`, `shadow-bar` |
| Breakpoint | `desktop` (861 px, tetap), `wide` (961 px, baru) |
| Lebar | `max-w-page` (1280 px) |
| Animasi | `animate-live`, `animate-slide-in` (dipakai dengan `motion-safe:`) |
| Utility | `link`, `heading-page`, `figure-value`, `grid-cards`, `grid-figures`, `pb-safe` |

Ketentuan lain:

- Jarak, bobot huruf, dan tinggi baris memakai skala bawaan Tailwind (`--spacing: 0.25rem`, `font-normal` sampai `font-extrabold`, `leading-*`). Tidak ada token baru, karena skala bawaan sudah mencakup nilai prototipe.
- **Peringatan dan informasi** tidak punya token sendiri, karena prototipe tidak membedakannya. Peringatan memakai keluarga oranye: `accent-ink` untuk teks, `accent-soft` untuk latar, `accent` untuk penanda. Informasi memakai keluarga biru: `brand-strong` untuk teks dan `brand-soft` untuk latar. Token semantik peringatan dan informasi dari keluarga warna yang sudah disetujui dievaluasi di 2B.2. Palet baru perlu persetujuan.
- Status tidak boleh ditandai dengan warna saja. Selalu sertakan teks, seperti yang sudah dilakukan `StatusBadge` ("Aktif" atau "Nonaktif").
- **Fokus:** `:focus-visible` memakai garis 2 px `brand-bright` dengan jarak 2 px.
- **Judul:** `h1`, `h2`, dan `h3` memakai `font-display` dengan jarak huruf -0,01em.
- **Latar halaman** tetap `canvas` untuk sementara (keputusan pemilik proyek, 22 Desember 2026). Prototipe memakai putih. Finalisasi dilakukan di 2B.3 berdasarkan perbandingan visual dengan prototipe.
- **Ditunda:** penggantian favicon (2B.3), lebar 1280 px di tata letak atau V-10 (2B.3), strategi cache font sebagai perbaikan performa terpisah, dan mode gelap.
- `theme-color` di `index.html`, `app.html`, dan `404.html` diganti menjadi `#0b3f9a`.

### 10.2 Font

| File | Sumber | Versi | Ukuran | SHA-256 |
|---|---|---|---|---|
| `public/fonts/inter-latin.woff2` | Google Fonts API (`fonts.gstatic.com/s/inter/v21`), subset `latin` | Inter 4.001 | 48.368 B | `7607354f…caa90` |
| `public/fonts/inter-latin-ext.woff2` | Sama, subset `latin-ext` | Inter 4.001 | 85.164 B | `8bfb0259…0b110` |
| `public/fonts/montserrat-latin.woff2` | Google Fonts API (`fonts.gstatic.com/s/montserrat/v31`), subset `latin` | Montserrat 9.000 | 37.956 B | `06b16db7…e4879` |
| `public/fonts/montserrat-latin-ext.woff2` | Sama, subset `latin-ext` | Montserrat 9.000 | 70.688 B | `54d9a78b…ee504` |
| `public/fonts/OFL-Inter.txt`, `OFL-Montserrat.txt` | Repository resmi `google/fonts` (`ofl/inter`, `ofl/montserrat`) | - | - | - |

- **Lisensi:** SIL Open Font License 1.1. Lisensi ini mengizinkan font disebarkan bersama aplikasi, asalkan teks lisensinya ikut disertakan. Kolom lisensi di dalam file font juga merujuk ke openfontlicense.org.
- **Bentuk file:** variable font dengan sumbu bobot 100–900, jadi satu file mencakup semua bobot yang disetujui (Inter 400–600, Montserrat 600–800). Hasilnya lebih kecil daripada enam file statis.
- **Pemuatan:** `font-display: swap`. File `latin` dimuat lebih dulu lewat `<link rel="preload">`. File `latin-ext` hanya diunduh browser bila halaman memuat hurufnya, misalnya transliterasi Arab seperti ḍ atau ā.
- **Privasi dan CSP:** tidak ada permintaan ke Google saat aplikasi berjalan. CSP `default-src 'self'` tidak perlu diubah.

### 10.3 Kontras pasangan warna yang benar-benar dipakai

Dihitung dengan rumus WCAG dari nilai token di kode. "Sebelum" adalah palet hijau sementara.

| Pasangan | Dipakai di | Sebelum | Sesudah | Syarat | Hasil |
|---|---|---|---|---|---|
| Teks utama di kotak | Dialog, tabel, isian | 15,52 | 17,14 | 4,5 | Lulus |
| Teks utama di latar halaman | body | 14,31 | 15,98 | 4,5 | Lulus |
| Teks sekunder di kotak | DataTable, fields, ErrorNotice | 6,19 | 4,94 | 4,5 | Lulus |
| Teks sekunder di latar halaman | PageHeader, StatusBadge nonaktif, menu | 5,70 | 4,61 | 4,5 | Lulus |
| Biru utama di kotak | Merek di menu, judul login | 10,99 | 9,58 | 4,5 | Lulus |
| Biru utama di latar halaman | Judul landing | 10,13 | 8,93 | 4,5 | Lulus |
| Menu aktif: biru di biru muda | AppLayout item aktif | 9,27 | 8,50 | 4,5 | Lulus |
| Putih di tombol utama | Button primary, tombol login | 10,99 | 9,58 | 4,5 | Lulus |
| Putih di tombol utama saat hover (V-01) | Button primary hover | 14,18 | 6,16 | 4,5 | Lulus |
| Link di kotak (V-02) | utility link | 14,18 | 6,16 | 4,5 | Lulus |
| Link di latar halaman (V-02) | utility link (Keluar di menu) | 13,07 | 5,74 | 4,5 | Lulus |
| Putih di tombol bahaya | Button danger | 6,97 | 4,83 | 4,5 | Lulus |
| Teks galat di kotak | ErrorNotice, fields, form | 6,97 | 4,83 | 4,5 | Lulus |
| Teks berhasil di biru muda | StatusBadge aktif | 5,47 | 4,70 | 4,5 | Lulus |
| Teks berhasil di kotak | teks berhasil | 6,48 | 5,29 | 4,5 | Lulus |
| Putih di toast gelap | toast | 15,52 | 17,14 | 4,5 | Lulus |
| Cincin fokus di latar halaman | semua kontrol (:focus-visible) | 10,13 | 4,02 | 3 | Lulus |
| Cincin fokus di kotak | kontrol di dalam kotak/dialog | 10,99 | 4,32 | 3 | Lulus |
| Batas isian form (V-05 belum diterapkan) | fields, Toolbar: masih border-line | 1,35 | 1,18 | 3 | **Gagal** |
| Batas tombol sekunder | Button secondary: masih border-line | 1,35 | 1,18 | 3 | **Gagal** |
| Token baru: batas kontrol (V-05) | belum dipakai, 2B.2 | - | 3,61 | 3 | Lulus |
| Token baru: batas kontrol di latar halaman | belum dipakai, 2B.2 | - | 3,37 | 3 | Lulus |
| Token baru: teks oranye (V-03) | belum dipakai | - | 5,18 | 4,5 | Lulus |
| Token baru: teks oranye di chip (V-03) | belum dipakai | - | 4,68 | 4,5 | Lulus |
| Token baru: angka di lencana oranye (V-04 b) | belum dipakai | - | 5,97 | 4,5 | Lulus |
| Token baru: bahaya kuat di kotak | belum dipakai | - | 6,57 | 4,5 | Lulus |
| Token baru: putih di bahaya kuat | belum dipakai | - | 6,57 | 4,5 | Lulus |
| Token baru: oranye non-teks di kotak | belum dipakai (garis tab, titik) | - | 2,87 | 3 | **Gagal** |
| Token baru: biru terang non-teks | cincin fokus, progres | - | 4,32 | 3 | Lulus |
| Putih di tombol bahaya saat hover | Button danger (`hover:bg-danger-strong`) | 5,71 | 6,57 | 4,5 | Lulus |

**Temuan (belum semua selesai; verifikasi aksesibilitas Phase 2B belum lulus seluruhnya):**

1. **Batas isian form dan tombol sekunder** (`border-line`) gagal 3:1, sebelum dan sesudah perubahan. Perbaikannya adalah V-05, yaitu mengganti ke `border-line-strong` (3,61:1) di `fields.tsx`, `Toolbar.tsx`, dan varian `secondary` `Button`. Dijadwalkan di 2B.2.
2. **`accent` (`#ff6a00`) sebagai unsur non-teks hanya 2,87:1.** Garis tab aktif dan titik penanda oranye tidak boleh menjadi satu-satunya penanda keadaan. Tab aktif juga harus dibedakan dengan warna teks atau bobot huruf, dan titik "belum dibaca" harus punya teks untuk pembaca layar. Ini dicatat untuk 2B.2 dan fase fitur; keputusan V-03 tidak berubah.
3. **Tombol bahaya saat hover sempat turun ke 4,28:1.** Penyebabnya `hover:opacity-90` di atas warna `danger` yang baru. Ini diperbaiki di 2B.1 dengan mengganti ke `hover:bg-danger-strong` (6,57:1), satu kelas di `Button.tsx`.

### 10.4 Token peringatan dan informasi (evaluasi 2B.2)

**Keputusan implementasi:** tidak ada token warna baru. Nada semantik diatur sekali di `StatusBadge` dan memakai token yang sudah ada, jadi tidak ada nilai warna ganda.

| Nada | Teks | Latar | Rasio | Dipakai untuk |
|---|---|---|---|---|
| `info` (informasi) | `brand` | `brand-soft` | 8,50 | Berjalan, informasi |
| `success` | `success` | `brand-soft` | 4,70 | Aktif, selesai |
| `attention` (peringatan) | `accent-ink` | `accent-soft` | 4,68 | Perlu perhatian, terlambat |
| `danger` | `danger` | `surface` dengan batas `danger/40` | 4,83 | Gagal, ditolak |
| `neutral` | `ink-soft` | `canvas` | 4,61 | Nonaktif, belum mulai |

Bila nanti nada yang sama dibutuhkan di luar chip, misalnya kotak peringatan, token alias `warning` dan `info` bisa ditambahkan di `@theme` dengan merujuk token di atas.

### 10.5 Kontras keadaan komponen (2B.2)

Dihitung dengan rumus WCAG dari nilai token, pada pasangan yang benar-benar dirender. Kontrol nonaktif (`opacity-60`) dikecualikan WCAG 1.4.3. Kerangka memuat bersifat hiasan dan disembunyikan.

| Komponen | Keadaan | Unsur | Warna | Latar | Rasio | Syarat | Hasil |
|---|---|---|---|---|---|---|---|
| Button primary | normal | teks | `on-brand` | `brand` | 9,58 | 4,5 | Lulus |
| Button primary | hover | teks | `on-brand` | `brand-strong` | 6,16 | 4,5 | Lulus |
| Button secondary | normal | teks | `ink` | `surface` | 17,14 | 4,5 | Lulus |
| Button secondary | normal | batas vs latar halaman | `line-strong` | `canvas` | 3,37 | 3 | Lulus |
| Button secondary | normal | batas vs kotak/dialog | `line-strong` | `surface` | 3,61 | 3 | Lulus |
| Button secondary | hover | teks | `ink` | `canvas` | 15,98 | 4,5 | Lulus |
| Button secondary | hover | batas vs latar halaman | `ink` | `canvas` | 15,98 | 3 | Lulus |
| Button ghost (baru) | normal | teks di kotak | `brand-strong` | `surface` | 6,16 | 4,5 | Lulus |
| Button ghost (baru) | normal | teks di latar halaman | `brand-strong` | `canvas` | 5,74 | 4,5 | Lulus |
| Button ghost (baru) | hover | teks | `brand-strong` | `brand-soft` | 5,46 | 4,5 | Lulus |
| Button danger | normal | teks | `on-brand` | `danger` | 4,83 | 4,5 | Lulus |
| Button danger | hover | teks | `on-brand` | `danger-strong` | 6,57 | 4,5 | Lulus |
| Semua kontrol | fokus | cincin vs latar halaman | `brand-bright` | `canvas` | 4,02 | 3 | Lulus |
| Semua kontrol | fokus | cincin vs kotak/dialog | `brand-bright` | `surface` | 4,32 | 3 | Lulus |
| Nomor halaman | aktif (aria-current) | teks | `on-brand` | `brand` | 9,58 | 4,5 | Lulus |
| Isian, pilihan, pencarian | normal | batas vs latar halaman (Toolbar) | `line-strong` | `canvas` | 3,37 | 3 | Lulus |
| Isian, pilihan, pencarian | normal | batas vs kotak/dialog (form) | `line-strong` | `surface` | 3,61 | 3 | Lulus |
| Isian, pilihan, pencarian | normal | teks | `ink` | `surface` | 17,14 | 4,5 | Lulus |
| Isian, pilihan, pencarian | nonaktif | teks | `ink-soft` | `canvas` | 4,61 | 4,5 | Lulus |
| Isian | galat | batas 2 px | `danger` | `surface` | 4,83 | 3 | Lulus |
| Isian | galat | teks galat | `danger` | `surface` | 4,83 | 4,5 | Lulus |
| Isian | petunjuk | teks | `ink-soft` | `surface` | 4,94 | 4,5 | Lulus |
| StatusBadge neutral / Nonaktif | - | teks | `ink-soft` | `canvas` | 4,61 | 4,5 | Lulus |
| StatusBadge info (baru) | - | teks | `brand` | `brand-soft` | 8,50 | 4,5 | Lulus |
| StatusBadge success / Aktif | - | teks | `success` | `brand-soft` | 4,70 | 4,5 | Lulus |
| StatusBadge attention (baru) | - | teks | `accent-ink` | `accent-soft` | 4,68 | 4,5 | Lulus |
| StatusBadge danger (baru) | - | teks | `danger` | `surface` | 4,83 | 4,5 | Lulus |
| Avatar brand (baru) | - | inisial | `on-brand` | `brand` | 9,58 | 4,5 | Lulus |
| Avatar accent (baru, V-04 b) | - | inisial | `ink` | `accent` | 5,97 | 4,5 | Lulus |
| EmptyState (baru) | - | keterangan | `ink-soft` | `surface` | 4,94 | 4,5 | Lulus |
| EmptyState (baru) | - | ikon | `ink-soft` | `surface` | 4,94 | 3 | Lulus |
| DataTable | - | kepala kolom | `ink-soft` | `surface` | 4,94 | 4,5 | Lulus |
| ErrorNotice | - | pesan | `danger` | `surface` | 4,83 | 4,5 | Lulus |
| toast | - | teks | `surface` | `ink` | 17,14 | 4,5 | Lulus |

**Status temuan 2B.1:**

1. Batas isian dan tombol sekunder: **selesai.** `line-strong` 3,61:1 di kotak dan 3,37:1 di latar halaman. Di browser, warna batas terbaca `rgb(125, 135, 155)`.
2. Oranye `accent`: hanya dipakai sebagai latar `Avatar` (huruf gelap 5,97:1) dan tidak menjadi penanda tunggal. Chip oranye memakai `accent-ink` dan selalu berteks. Garis tab oranye baru dibuat bersama `Tabs` (Phase 6), dan tab aktif wajib dibedakan juga dengan warna teks dan bobot huruf.
3. Hover tombol bahaya: selesai di 2B.1.

**Yang tidak dapat dibuktikan dengan perhitungan:** batas kotak centang dan warna placeholder memakai bawaan browser (`accent-brand` hanya mewarnai keadaan tercentang). Di Chrome, batas bawaannya dikenal sekitar `#767676` (4,54:1), tetapi ini **asumsi** yang belum diukur. Verifikasi kotak centang dan pengujian aksesibilitas yang lebih luas dijadwalkan di **Phase 2B.5**; axe direncanakan di Phase R. Tidak ada kotak centang buatan sendiri tanpa kebutuhan yang jelas. Kontras yang lulus juga tidak berarti seluruh WCAG terpenuhi, jadi **kepatuhan WCAG penuh belum dapat diklaim**.

## 11. Tata letak aplikasi (Phase 2B.3, 22 Desember 2026)

### 11.1 Susunan

| Bagian | Desktop (861 px ke atas) | HP dan tablet (860 px ke bawah) |
|---|---|---|
| Menu utama | Menu samping 240 px, menempel di atas dan bergulir sendiri bila tinggi layar kurang. Merek teks "CORe ISEC" (`brand`, Montserrat 800, 18 px) dan "CONSULTING" (`accent-ink`, 12 px tebal). Item 42 px, ikon 18 px | Bilah bawah tetap, latar `surface` 95% dengan blur, ruang aman bawah (`pb-safe`). Item 56 px, ikon 22 px, label dipotong dengan elipsis bila panjang. Empat menu pertama; sisanya lewat **Lainnya** |
| Header | Menempel di atas; menu akun di kanan (avatar, nama, panah) | Merek singkat "CORe ISEC" di kiri; menu akun hanya avatar (44 × 44 px) |
| Isi | Padding 28 px atas dan 32 px samping; lebar maksimum `max-w-page` (1280 px, V-10), rata kiri seperti prototipe | Padding 18 px atas dan 14 px samping; ruang bawah `pb-nav` (76 px ditambah ruang aman) agar tidak tertutup bilah bawah |

Menu aktif ditandai latar `brand-soft`, teks `brand`, **huruf tebal**, dan `aria-current="page"`. Tidak ada penanda yang hanya berupa warna, dan oranye tidak dipakai untuk menu aktif.

Menu **Lainnya** memakai `Dialog` dari 2B.2, yang di HP sudah menjadi bottom sheet. Isinya kisi tiga kolom. Fokus kembali ke tombol Lainnya setelah ditutup.

Menu akun memakai pola tombol pembuka (disclosure), bukan `role="menu"`, karena isinya hanya Keluar:
- terbuka dengan Enter atau Spasi, dan fokus langsung ke Keluar;
- tertutup dengan Esc (fokus kembali ke tombol), dengan klik di luar, atau saat fokus pindah ke luar.

Peran **tidak** ditampilkan, karena `/me` belum mengirimnya. Label peran juga tidak ditulis langsung di kode.

Prototipe tidak punya kelompok menu (menunya satu daftar), jadi kelompok menu tidak dibuat. Menu juga tidak bisa diciutkan, karena itu tidak ada di prototipe maupun rencana.

### 11.2 Kontras tata letak (dihitung dari warna yang dirender)

| Pasangan | Rasio | Hasil |
|---|---|---|
| Menu tidak aktif (ink-soft) di menu samping putih | 4,94 | Lulus (4,5:1) |
| Menu tidak aktif di bilah bawah HP (surface 95% di atas canvas) | 4,94 | Lulus (4,5:1) |
| Menu saat hover (ink di canvas) | 15,98 | Lulus (4,5:1) |
| Menu aktif (brand di brand-soft) | 8,50 | Lulus (4,5:1) |
| Merek CORe ISEC (brand di putih) | 9,58 | Lulus (4,5:1) |
| CONSULTING 12 px tebal (accent-ink di putih) | 5,18 | Lulus (4,5:1) |
| Nama akun (ink di putih) | 17,14 | Lulus (4,5:1) |
| Panah menu akun, ikon (ink-soft di putih) | 4,94 | Lulus (3:1) |
| Keluar (danger-strong di putih) | 6,57 | Lulus (4,5:1) |
| Keluar saat hover (danger-strong di canvas) | 6,13 | Lulus (4,5:1) |
| Lainnya: item (ink di putih) | 17,14 | Lulus (4,5:1) |
| Lainnya: ikon (brand-strong di putih) | 6,16 | Lulus (3:1) |
| Lainnya: batas item aktif (brand-strong di putih) | 6,16 | Lulus (3:1) |
| Cincin fokus di putih | 4,32 | Lulus (3:1) |
| Cincin fokus di menu aktif (brand-soft) | 3,83 | Lulus (3:1) |
| Cincin fokus di canvas | 4,02 | Lulus (3:1) |
| Avatar inisial (on-brand di brand) | 9,58 | Lulus (4,5:1) |
| Garis line di putih (pemisah, hiasan) | 1,18 | tidak diwajibkan |
| Garis line di canvas (pemisah, hiasan) | 1,10 | tidak diwajibkan |
| Canvas vs surface (pemisahan panel, hiasan) | 1,07 | tidak diwajibkan |

Warna diambil dari `getComputedStyle` di Chrome headless lokal, lalu dihitung dengan rumus WCAG 2.x.

### 11.3 Perbandingan latar halaman

Kedua pilihan dirender di halaman Pengguna serta Kategori & Pilihan, di 1280 dan 375 px. Pilihan A dibuat dengan mengganti latar `body` lewat browser, tanpa perubahan kode. Tangkapan layarnya disimpan lokal di luar repository.

| Aspek | A: kanvas putih (prototipe) | B: kanvas abu muda `canvas` (sekarang) |
|---|---|---|
| Kesesuaian dengan prototipe | Sama | Berbeda dari prototipe |
| Hierarki dan pemisahan panel | Panel dan tabel hanya dibatasi garis `line` (1,18:1); header, menu samping, dan isi menyatu | Isi terpisah jelas dari header dan menu samping (putih); kartu tabel terlihat sebagai panel |
| Isian form | Sama, karena batas isian `line-strong` 3,61:1 di putih | Batas isian 3,37:1 di kanvas |
| Keterbacaan tabel | Sama | Sama |
| Kontras teks | `ink-soft` 4,94:1 | `ink-soft` 4,61:1 di kanvas; teks di kartu tetap putih |

**Keputusan (disetujui pemilik proyek, 22 Desember 2026): pilihan B.** Kanvas abu muda (`canvas`) dengan permukaan putih (`surface`) untuk menu samping, header, panel, kartu, dan form. Tidak ada palet baru dan tidak ada pengalih tema. Mode gelap tetap ditunda.
