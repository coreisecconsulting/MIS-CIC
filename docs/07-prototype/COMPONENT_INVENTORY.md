# Component Inventory

**Status:** dasar Phase 2B.2, disetujui bersama rencana 2B (22 Desember 2026). Komponen bertanda Tunda dibuat di fase fiturnya. Keadaan implementasi 2B.2 ada di bagian 5

Daftar komponen frontend yang dibutuhkan untuk mewujudkan prototipe, dibandingkan dengan komponen yang **sudah ada** di `apps/web/src`. Prinsipnya: lengkapi yang ada, buat komponen baru hanya bila polanya dipakai di dua tempat atau lebih, dan jangan membuat abstraksi sebelum fiturnya datang.

**Status:** `Ada` (dipakai apa adanya), `Lengkapi` (ada, perlu variasi baru), `Baru`, `Tunda` (dibuat bersama fitur pertamanya), `Tidak dibuat` (diganti pola lain).

**Lokasi:** `components/atoms`, `molecules`, `organisms`, dan `templates` untuk komponen bersama (sejak 2B.3A, lihat bagian 7); `app/` untuk routing, menu, dan pengisian tata letak; `features/<fitur>/` untuk komponen satu fitur; `session/` untuk sesi dan izin. Kolom Lokasi di bagian 1 sampai 6 mencatat rencana dan keadaan saat bagian itu ditulis; letak sekarang ada di bagian 7.

Setiap komponen di bawah, kecuali yang tertulis lain, punya **test wajib**: tampil dengan props minimum, keadaan kosong atau nonaktif, dan bisa dipakai dengan papan ketik. Test ditulis dengan Vitest dan Testing Library, seperti `users.test.tsx`.

## 1. Primitif UI

| Komponen | Status | Tanggung jawab | Props utama | Aksesibilitas | Lokasi | Mulai |
|---|---|---|---|---|---|---|
| `Button` | Lengkapi | Semua tombol | `variant`: primary, secondary, danger, **ghost** (baru); `size`: **md, sm** (baru); `busy` | Fokus terlihat; `aria-busy`; 44 px di HP (V-08) | `components/Button.tsx` | 2B |
| `TextField`, `SelectField`, `CheckboxGroup` | Lengkapi | Isian form dengan label, petunjuk, galat | Sama seperti sekarang; tambah `TextAreaField` dan `FileField` | Label terhubung; galat lewat `aria-describedby`; batas `line-strong` (V-05) | `components/fields.tsx` | 2B |
| `SearchInput`, `FilterSelect`, `Toolbar` | Ada | Baris pencarian dan filter | Sama | Label lewat `aria-label` | `components/Toolbar.tsx` | Ada |
| `StatusBadge` | Lengkapi | Chip status | Sekarang hanya `active`. Usulan: `tone`: neutral, info (biru), attention (oranye), danger; `children` | Warna tidak menjadi satu-satunya penanda; teks selalu ada | `components/StatusBadge.tsx` | 2B |
| `Avatar` | Baru | Foto atau inisial | `name`, `photoUrl?`, `size`, `tone`: brand, accent | `alt` berisi nama; inisial `aria-hidden` bila nama tertulis di sebelahnya | `components/Avatar.tsx` | 2B |
| `Switch` | Dibuat di T5 (`atoms/Switch`) | Sakelar Bersedia, sakelar landing | `checked`, `onChange`, `label` | `role="switch"`, `aria-checked`, label terlihat di desktop | `components/Switch.tsx` | 3 |
| `Tabs` | Baru | Tab Ruang Proyek | `items`, `value`, `onChange` | Pola WAI-ARIA tabs, panah kiri dan kanan | `components/Tabs.tsx` | 6 |
| `ProgressBar` | Tunda | Batang progres | `value`, `max`, `label` | `role="progressbar"` | `components/` | 6 |
| `Icon` | Tidak dibuat | - | - | - | Pakai `lucide-react` yang sudah ada, dengan `aria-hidden` | - |

## 2. Komponen bersama

| Komponen | Status | Tanggung jawab | Props utama | Ketergantungan | Aksesibilitas | Lokasi | Mulai |
|---|---|---|---|---|---|---|---|
| `PageHeader` | Lengkapi | Judul halaman, keterangan, tombol kanan | Tambah `actions?: ReactNode`; judul pakai `heading-page` | - | Satu `h1` per halaman | `components/PageHeader.tsx` | 2B |
| `DataTable` | Lengkapi | Tabel dengan keadaan memuat, gagal, kosong, dan halaman; menumpuk di HP | Tambah `onRowClick?`, pemilih ukuran halaman 10/25/50, nomor halaman (5 tombol) seperti prototipe | TanStack Query, `Page<Row>` dari contracts | Baris yang bisa diklik bisa difokus dan dibuka dengan Enter; `caption` | `components/DataTable.tsx` | 2B |
| `Pagination` | Tidak dibuat | - | - | - | - | Tetap bagian dari `DataTable`; dipisah hanya bila dipakai di luar tabel | - |
| `FilterBar` | Tidak dibuat | - | - | - | - | `Toolbar`, `SearchInput`, dan `FilterSelect` sudah memenuhi | - |
| `Dialog`, `ConfirmDialog`, `DialogActions` | Ada | Modal tengah; bottom sheet di HP | Sama | `<dialog>` bawaan browser | Fokus terkunci oleh `showModal`; Esc menutup | `components/Dialog.tsx` | Ada |
| `DetailDrawer` | Dibuat di T2 sebagai `Dialog placement="side"`, supaya aturan fokus tidak ditulis dua kali | Panel samping dari kanan; bottom sheet di HP | `title`, `onClose`, `children`, `footer?` | Pola yang sama dengan `Dialog` (`<dialog>` dan `showModal`) | Sama dengan `Dialog`; animasi `motion-safe` | `components/DetailDrawer.tsx` | 3 |
| `toast` (`useToast`) | Lengkapi | Pesan singkat setelah tindakan | Sama | - | `role="status"`. Prototipe 2,8 detik; kode 5 detik. Usulan tetap 5 detik agar sempat terbaca | `components/toast.tsx` | Ada |
| `ErrorNotice` | Ada | Pesan gagal dengan Coba lagi | Sama | `ApiError` | `role="alert"` | `components/ErrorNotice.tsx` | Ada |
| `EmptyState` | Baru | Keadaan kosong dengan ajakan tindakan | `message`, `action?` | - | Teks biasa, tanpa ikon sebagai satu-satunya isi | `components/EmptyState.tsx` | 2B |
| `LoadingSkeleton` | Baru | Kerangka abu saat memuat kartu dan tabel | `lines?`, `variant`: table, lines, board | - | `aria-busy` di wadah; teks "Memuat…" untuk pembaca layar | `components/LoadingSkeleton.tsx` | 2B |
| `Panel` (kotak) | Baru | Kotak bergaris dengan judul `h2` opsional | `title?`, `actions?`, `children` | - | Judul sebagai `h2` | `components/Panel.tsx` | 2B |
| `StatCard` | Dibuat di P4-02; dipakai halaman CRM | Kartu angka ringkasan; bisa menjadi link. Susun dengan `grid-figures` | `label`, `value: number \| string`, `to?`, `tone?`: neutral, attention, `icon?`, `loading?` | `LoadingSkeleton`. `trend` menyusul bersama `Sparkline` (11) | Nama link memuat label dan angka; warna hanya penegas. Kartu angka di hero landing tetap terpisah karena landing tidak boleh memakai router | `components/molecules/StatCard/` | 4 (CRM, Beranda) |
| `Sparkline` | Tunda | Garis tren kecil SVG | `values` | - | `aria-hidden`; angka utama tetap di teks | `components/charts/` | 11 |
| `KanbanBoard` | Dibuat di P4-02; dipakai halaman CRM, di dalam `Panel` supaya batas kolomnya terlihat | Kolom bergulir mendatar dengan hitungan | `label`, `columns: {key, title, items, total?}[]`, `itemKey`, `renderCard`, `renderFooter?`, `loading?` | `LoadingSkeleton` `variant="board"`. `KanbanColumn` dan `KanbanCard` hanya untuk di dalam family | Setiap kolom `section` dengan judul. Pindah tahap lewat tombol di kartu, bukan tarik-lepas; fokus mengikuti kartunya ke kolom baru. Tombol nonaktif saat menyimpan memakai `Button` `busy`. Pesan hasil pindah diumumkan layarnya lewat toast. Kolom berasal dari pemakainya, jadi papan tidak mengenal nama tahap | `components/organisms/KanbanBoard/` | 4 (CRM), lalu 6 dan 7 |
| `OrderButtons` | Dibuat di P4-07; dipakai Kategori & Pilihan dan Tahap Klien | Tombol naik dan turun satu baris | `label`, `isFirst`, `isLast`, `disabled`, `onMove` | - | Label menyebut barisnya | `components/molecules/OrderButtons/` | 4 |
| `DescriptionList`, `DescriptionItem` | Dibuat di P4-04; dipakai kartu konsultan dan rincian klien | Pasangan label dan nilai (`dl`) di panel detail; yang kosong bertanda pisah | `DescriptionItem`: `label`, `children` | - | `dt` dan `dd` | `components/molecules/DescriptionList/` | 4 |
| `Timeline` (agenda) | Tunda | Agenda per hari dengan titik berwarna | `groups` | - | Daftar berurutan; warna bukan satu-satunya penanda | `components/` | 4 |
| `PeoplePicker` | Tunda | Pilih orang dengan pencarian, grup, Pilih semua | `groups`, `value`, `onChange` | - | `fieldset` per grup; jumlah terpilih diumumkan | `components/` | 6 |
| `ImportWizard` | Tunda | Unggah, pratinjau, kirim per 50 baris | `template`, `validateRow`, `onSubmit` | Membaca Excel di browser (library perlu persetujuan) | Galat per baris terbaca pembaca layar | `components/` | 3 |
| `NotificationBell` | Tunda | Lonceng, angka belum dibaca, panel | - | `features/notifications/api.ts`; polling 120 detik | Label "n notifikasi belum dibaca" | `app/` | 5 |
| `IndonesiaMap` | Tunda | Peta provinsi dengan warna bertingkat | `values: Record<provinceCode, number>`, `onSelect` | Data path SVG sebagai aset | Tabel angka sebagai alternatif teks | `components/charts/` | 11 |
| `MapChart`, `ChartContainer` | Tidak dibuat | - | - | - | - | Grafik prototipe sederhana (batang, donat, sparkline); cukup komponen kecil tanpa library grafik | - |
| `Breadcrumb` | Tidak dibuat | - | - | - | - | Prototipe hanya memakai tombol "‹ Semua proyek"; cukup link kembali | - |
| `DynamicForm` | Tunda | Kolom tambahan dari definisi | `definitions` | `custom_field_definitions` | Sama dengan field biasa | `components/` | 11 |
| `Calendar` | Tidak dibuat | - | - | - | - | Prototipe memakai grid shift mingguan, bukan kalender bulanan. Lihat `ShiftGrid` | - |

## 3. Tata letak

| Komponen | Status | Tanggung jawab | Catatan | Lokasi | Mulai |
|---|---|---|---|---|---|
| `AppLayout` | Lengkapi | Kerangka dashboard: menu samping, header, isi | Tambah header atas: lonceng (Phase 5), sakelar Bersedia (Phase 3), menu akun dengan Profil dan Keluar. Merek berbentuk teks di menu samping; logo belum diizinkan (K-15) | `app/AppLayout.tsx` | 2B |
| `Sidebar` dan `MobileNavigation` | Lengkapi; di 2B.3 menjadi `app/MainNav.tsx` | Menu samping di desktop, bilah bawah di HP | Tambah tombol **Lainnya** dengan bottom sheet bila menu lebih dari empat. Di 2B.3 dipisah dari `AppLayout` sesuai arahan pemilik proyek untuk memisahkan tanggung jawab tata letak (lihat bagian 6) | `app/` | 2B |
| `AccountMenu` | Baru | Nama, peran, Profil saya, Keluar | Tanpa "Lihat sebagai" (X-01) | `app/AccountMenu.tsx` | 2B |
| `PublicLayout` | Baru | Header landing (merek, link bagian, Masuk), footer | Entry `landing` terpisah sudah ada | `features/landing/` | 9 |
| `DashboardLayout` | Dibuat di 2B.3A | Kerangka tanpa data | Markup kerangka dipindah dari `AppLayout`; `AppLayout` mengisinya dengan merek, menu, menu akun, dan isi halaman | `components/templates/DashboardLayout/` | 2B.3A |
| `RequirePermission`, `useCan` | Ada | Menjaga route dan menyembunyikan menu | Sebagai `PermissionGuard`. UI bukan pengaman; server tetap memeriksa | `session/` | Ada |

## 4. Komponen khusus fitur (dibuat di fasenya)

| Komponen | Fitur | Fase | Dibangun dari |
|---|---|---|---|
| `ConsultantTable`, `ConsultantDetail`, `ConsultantForm`, `AvailabilitySwitch`, `ProfilePhotoUpload` | consultants | 3 | `DataTable`, `DetailDrawer`, `DescriptionList`, `Switch`, `Avatar` |
| `MemberTable`, `JoinMemberForm` | members | 4 | `DataTable`, fields |
| `ClientForm` (menambah dan mengubah), `ClientDetailPanel`, `ClientActions`, `FieldGroupSection` | clients | 4, dibuat di P4-04 dan P4-06 | `Dialog`, `ConfirmDialog`, `FormField`, `DescriptionList` |
| `ClientTable`, `ClientFilters` | clients | 4, dibuat di P4-05 | `DataTable`, `Toolbar`, `SearchInput`, `FilterSelect` |
| `ClientStagesSection`, `StageMover`, `StageHistory` | clients | 4, dibuat di P4-07 | `FormField`, `ConfirmDialog` |
| `SettingsList`, `LabelForm` | crm-settings | 4, dibuat di P4-07 | `Panel`, `OrderButtons`, `Dialog` |
| `CrmCardContent` | clients | 4, dibuat di P4-08 | `KanbanBoard`, `StatCard`, `Panel` |
| `CrmColumnFooter` | clients | 4, dibuat di P4-08A | `KanbanBoard`, `Button` |
| `FollowUpsSection`, `FollowUpForm`, `FollowUpBadge` | clients | 4, dibuat di P4-09 | `SelectField`, `TextAreaField`, `StatusBadge`; dipakai rincian klien, kartu papan, dan daftar |
| `DelegationPanel` | client-access | 6 | `CheckboxGroup`, `ConfirmDialog` |
| `ProjectCard`, `ProjectRoom`, `TaskBoard`, `MemberList` | projects | 6 | `Tabs`, `KanbanBoard`, `PeoplePicker` |
| `TodoList` | to-do | 6 | `Panel` |
| `VerificationBoard`, `QaReviewForm` | assignments | 7 | `KanbanBoard` |
| `ShiftGrid`, `MeetingDetail`, `MeetingForm`, `JoinButton`, `LiveBanner`, `MinutesForm` | scheduling | 8 | `PeoplePicker`, `DetailDrawer` |
| `JourneyTracker`, `ResultCard` | portal | 9 | `StatusBadge` |
| `LandingSections`, `LandingSettingsForm` | landing | 9 | `PublicLayout`, `Switch` |
| `CompensationTable`, `InstallmentList` | finance | 10 | `DataTable` |
| `RegionMap`, `ExpertiseDonut`, `JourneyFunnel` | reporting | 11 | `IndonesiaMap`, `Sparkline` |

## 5. Implementasi Phase 2B.2 (22 Desember 2026)

Semua prop yang ada tetap berlaku; tambahan bersifat opsional. Halaman yang memakai komponen ini tidak diubah.

| Komponen | Antarmuka sesudah 2B.2 | Perubahan | Test |
|---|---|---|---|
| `Button` | `variant`: primary, secondary, danger, **ghost**; `size`: **md** (bawaan), **sm**; `busy`; semua prop `<button>` | V-08: 44 px di HP, 40 px (md) atau 32 px (sm) di desktop; secondary berbatas `line-strong` (V-05); teks `on-brand`; sudut `rounded-control`; huruf 14 px | `controls.test.tsx` |
| `TextField`, `SelectField`, `CheckboxGroup` | Tidak berubah. Baru: ekspor `controlClass` | V-05 batas `line-strong`; V-08 tinggi 44 px di HP dan 42 px di desktop; galat dengan batas 2 px dan teks; keadaan nonaktif | `controls.test.tsx` |
| `SearchInput`, `FilterSelect`, `Toolbar` | Tidak berubah | Memakai `controlClass` yang sama dengan fields, jadi tidak ada gaya ganda | `controls.test.tsx` |
| `StatusBadge` | `{ active }` (tetap) **atau** `{ tone, children }`; `tone`: neutral, info, success, attention, danger | Nada dari keluarga warna yang disetujui; teks selalu ada | `controls.test.tsx` |
| `PageHeader` | `title`, `description?`, **`actions?`** | Judul `heading-page` (Montserrat 800) | `controls.test.tsx` |
| `DataTable` | Prop lama tetap; baru **`onPageSizeChange?`** | Kerangka `LoadingSkeleton` saat memuat; `EmptyState` saat kosong; nomor halaman (paling banyak 5, `aria-current="page"`); pilihan 10/25/50 hanya bila `onPageSizeChange` diisi | `display.test.tsx` |
| `Dialog`, `ConfirmDialog`, `DialogActions` | Tidak berubah | Sudut `rounded-panel` dan `rounded-t-sheet` di HP, bayangan `shadow-panel`, latar `ink/35`; **fokus kembali ke tombol pembuka setelah ditutup**, atau ke `main` bila tombol itu sudah hilang (sebelumnya fokus hilang, terbukti di browser) | `controls.test.tsx` (2 test) |
| `toast` | Tidak berubah | Sudut 12 px, teks 14 px, bayangan `shadow-float`; tetap 5 detik | Test halaman yang ada |
| `ErrorNotice` | Tidak berubah | Sudut `rounded-card` | `display.test.tsx`, `app.test.tsx` |
| `Avatar` (baru) | `name`, `src?`, `size`: sm, md, lg; `tone`: brand, accent; `decorative?` | Inisial dari kata pertama dan terakhir; kembali ke inisial bila foto gagal; `role="img"` dengan nama, atau disembunyikan bila `decorative`; oranye dengan huruf gelap (V-04 b) | `display.test.tsx` |
| `Panel` (baru) | `title?`, `actions?`, `footer?`, `children` | `section` berlabel `h2` bila berjudul, `div` bila tidak | `display.test.tsx` |
| `EmptyState` (baru) | `title`, `description?`, `icon?` (ikon lucide), `action?` | Ikon `aria-hidden`; pesan selalu berupa teks | `display.test.tsx` |
| `LoadingSkeleton` (baru) | `label?` (bawaan "Memuat data…"), `variant`: lines, table; `rows?` | `role="status"` dengan teks untuk pembaca layar; bentuk kerangka `aria-hidden`; animasi hanya `motion-safe:` | `display.test.tsx` |

**Ditunda dari rencana 2B.2** (disetujui pemilik proyek; belum ada pemakainya; dibuat bersama fitur pertama):

- `DataTable.onRowClick`: sudah dibuat di T3 bersama daftar konsultan, beserta `Toolbar manyFilters`. Utamakan link atau tombol yang jelas di dalam baris, misalnya nama sebagai link ke detail, daripada seluruh baris yang bisa diklik, karena barisnya berisi tombol lain.
- `TextAreaField`: dibuat di Phase 3 T2 untuk catatan internal konsultan.
- Pemilih ukuran halaman **di halaman** Pengguna serta Kategori & Pilihan: `DataTable` sudah mendukungnya lewat `onPageSizeChange`; menyambungkannya ke `useListParams` termasuk 2B.4. **Selesai di 2B.4A** (bagian 8).

**Test:** 31 test komponen baru di `components/controls.test.tsx` dan `components/display.test.tsx` (30 ditambah 1 test regresi untuk fokus cadangan `Dialog`), ditambah 20 test halaman yang ada.

## 6. Implementasi Phase 2B.3 (22 Desember 2026)

| Berkas | Tanggung jawab | Komponen bersama yang dipakai |
|---|---|---|
| `app/AppLayout.tsx` | Keadaan memuat dan gagal `/me`, kerangka kisi, tautan "Langsung ke isi", header, dan `main` | `ErrorNotice` |
| `app/MainNav.tsx` | Satu daftar menu: menu samping di desktop, bilah bawah di HP, serta tombol dan bottom sheet **Lainnya** | `Dialog` |
| `app/AccountMenu.tsx` | Tombol akun dan isinya (nama, Keluar); memanggil `useLogout` yang sudah ada | `Avatar` |
| `app/Brand.tsx` (sejak 2B.4B: atom `Brand`, bagian 9) | Merek berbentuk teks, versi lengkap dan singkat; sejak 2B.5A varian `full` (logo dan nama) dan `mark` (logo saja) | - |
| `app/navigation.ts` | Daftar menu (satu-satunya) dan `useNavigation()`, satu-satunya tempat menu disaring dengan `useCan` | - |

- **Aturan 500 baris** adalah penanda untuk meninjau ulang berkas, bukan syarat sebelum sebuah berkas boleh dipisah. Pemisahan diputuskan oleh tanggung jawab tunggal, kohesi, keterikatan, kemudahan perawatan, dan kemudahan pengujian, bukan oleh jumlah baris (klarifikasi pemilik proyek, 22 Desember 2026).
- Menu samping dan bilah bawah memakai **satu** elemen `nav` dan satu daftar, seperti prototipe. Tidak ada daftar menu ganda.
- Data pengguna diambil dari `useMe()` yang sudah ada. Tidak ada permintaan, polling, atau state global baru.
- **Test:** 12 test di `app/layout.test.tsx`, mencakup landmark, menu per izin, tanda menu aktif, satu permintaan `/me`, keyboard dan fokus menu akun, Keluar, Lainnya dengan enam menu contoh, serta Esc.
- **Belum dapat dibuktikan di browser:** Lainnya hanya muncul bila menu lebih dari empat, sedangkan menu terbanyak sekarang (Super Admin) berisi empat. Perilakunya dibuktikan lewat test.

## 7. Phase 2B.3A — susunan Atomic Design (disetujui 23 Desember 2026)

Perubahan struktur saja: tampilan, kelas Tailwind, prop, perilaku, dan permintaan jaringan tidak berubah. Keputusannya di [ADR-0013](../01-architecture/adr/ADR-0013-frontend-atomic-design-families.md); aturan impornya di [PROJECT_STRUCTURE](../01-architecture/PROJECT_STRUCTURE.md) bagian 6. Hanya ekspor di kolom "Ekspor publik" yang boleh dipakai dari luar family; bagian internal seperti `Pagination` dan `Field` tidak bisa diimpor dari luar (diperiksa `pnpm boundaries`).

| Level | Family | Ekspor publik | Asal | Dibangun dari |
|---|---|---|---|---|
| atom | `Button` | `Button` | `components/Button.tsx` | - |
| atom | `Input` (baru) | `Input` | `<input>` di `fields.tsx` dan `Toolbar.tsx` | `styles/control.ts` |
| atom | `Select` (baru) | `Select`, `FilterSelect`, `Choice` | `<select>` di `fields.tsx`; `FilterSelect` dari `Toolbar.tsx` | `styles/control.ts` |
| atom | `Badge` | `StatusBadge`, `StatusTone` | `components/StatusBadge.tsx` | - |
| atom | `Avatar` | `Avatar`, `initials` | `components/Avatar.tsx` | - |
| atom | `Skeleton` | `LoadingSkeleton` | `components/LoadingSkeleton.tsx` | - |
| molecule | `FormField` | `TextField`, `SelectField`, `CheckboxGroup` | `components/fields.tsx` | `Input`, `Select`; `Field` internal |
| molecule | `SearchField` | `SearchInput` | `Toolbar.tsx` | `Input` |
| molecule | `PageHeader` | `PageHeader` | `components/PageHeader.tsx` | - |
| molecule | `EmptyState` | `EmptyState` | `components/EmptyState.tsx` | - |
| molecule | `ErrorNotice` | `ErrorNotice` | `components/ErrorNotice.tsx` | - |
| molecule | `Panel` | `Panel` | `components/Panel.tsx` (belum dipakai halaman) | - |
| molecule | `Toast` | `ToastProvider`, `useToast` | `components/toast.tsx` | - |
| organism | `DataTable` | `DataTable`, `Column` | `components/DataTable.tsx` | `LoadingSkeleton`, `ErrorNotice`, `EmptyState`; `Pagination` internal dari `Button` dan `FilterSelect` |
| organism | `Dialog` | `Dialog`, `ConfirmDialog`, `DialogActions` | `components/Dialog.tsx` | `Button` |
| organism | `Toolbar` | `Toolbar` | `components/Toolbar.tsx` | wadah untuk `SearchInput`, `FilterSelect`, `Button` |
| organism | `AccountMenu` | `AccountMenu` (`name`, `onLogout`, `pending`) | `app/AccountMenu.tsx` | `Avatar` |
| template | `DashboardLayout` | `DashboardLayout` (`brand`, `compactBrand`, `navigation`, `account`, `children`) | markup kerangka `app/AppLayout.tsx` | - |

- **Tetap di `app/`:** `AppLayout` (memuat `/me`, keadaan memuat dan gagal, proses keluar, lalu mengisi `DashboardLayout`), `MainNav`, `navigation.ts`, dan routing. `Brand` pindah ke atom di 2B.4B karena kini dipakai landing page juga.
- **Proses keluar** dipegang komponen kecil `Account` di `AppLayout.tsx`, bukan `AppLayout` sendiri. Bila dipegang `AppLayout`, `/me` diminta sekali lagi saat keluar; ini terlihat di perbandingan jaringan dan dikunci oleh test di `app/layout.test.tsx`.
- **Gaya isian bersama** `controlClass` pindah dari `fields.tsx` ke `styles/control.ts`, sehingga `Select` tidak bergantung pada `Input`.
- **Test** dipindah ke samping komponennya (31 test yang sama, tanpa perubahan isi). Baru: `Input` (2), `Select` (2), `AccountMenu` (3), `DashboardLayout` (1), aturan impor, ekspor publik, dan alias (4), dan satu test regresi keluar di `app/layout.test.tsx`.

## 8. Phase 2B.4A — halaman Pengguna serta Kategori & Pilihan (disetujui 23 Desember 2026)

Halaman memakai komponen bersama yang sudah ada. **Tidak ada komponen bersama baru** dan tidak ada prop baru di komponen bersama.

| Komponen fitur | Letak | Dibangun dari | Tanggung jawab |
|---|---|---|---|
| `UserTable` | `features/users/components/UserTable/` | `DataTable`, `Avatar`, `StatusBadge`, `Button` | Kolom pengguna: avatar, nama, dan email dalam satu kolom; peran sebagai chip netral; status; login terakhir; tombol Ubah kecil |
| `UserForm` | `features/users/components/UserForm/` | `Dialog`, `TextField`, `CheckboxGroup`, `SelectField`, `ErrorNotice` | Dipindah tanpa perubahan isi |
| `OptionTable` | `features/master-data/components/OptionTable/` | `DataTable`, `StatusBadge`, `Button` | Kolom pilihan; tombol Ubah dan Nonaktifkan atau Aktifkan kecil; konfirmasi tetap di halaman |
| `OptionForm` | `features/master-data/components/OptionForm/` | `Dialog`, `TextField` | Dipindah; menampilkan kelompok pilihan sebagai petunjuk isian |

- **Halaman** (`UsersPage`, `OptionsPage`) memegang keadaan URL, dialog yang terbuka, dan mutasi; komponen fitur hanya menampilkan dan memanggil props.
- **Tidak dibuat:** komponen filter terpisah (`UserFilters`, `OptionFilters`). Isinya hanya dua atau tiga isian di `Toolbar`, jadi tetap di halaman.
- **Penyesuaian perilaku komponen bersama**, tanpa prop baru:
  - `DataTable`: halaman di luar jangkauan (misalnya `?page=9`, atau baris terakhir di halaman terakhir dinonaktifkan) pindah ke halaman terakhir yang ada, dengan kerangka memuat di antaranya. Sebelumnya tampil tabel kosong "halaman 9 dari 2".
  - `Avatar`: inisial mengabaikan tanda baca, sehingga "Bagas (Manajemen)" menjadi BM, bukan "B(".
  - `useListParams` (`lib/list-params.ts`): ikut menyimpan `pageSize` di URL (10, 25, atau 50; nilai lain kembali ke 25); mengganti ukuran halaman kembali ke halaman pertama.
- **Test:** `UserTable` (2), `OptionTable` (1), `DataTable` di luar jangkauan (5, termasuk tidak berpindah saat gagal), inisial (1), halaman Pengguna (3: ukuran halaman, pencarian, ukuran tidak dikenal), Kategori & Pilihan (3: filter dengan ukuran halaman, pindah halaman setelah menonaktifkan dengan mengganti entri riwayat, petunjuk kelompok sesuai kelompok terpilih).
- **Petunjuk kelompok** di `OptionForm` memakai nama kelompok yang sedang dipilih (dari `set` di URL, lewat daftar nama kelompok yang sama dengan filter Kelompok), bukan teks tetap; isi kiriman dan validasi tidak berubah.

## 9. Phase 2B.4B — landing page publik (23 Desember 2026, tampilan disetujui pemilik proyek)

Acuan visual terbaru: landing page yang diekstrak pemilik proyek dari prototipe HTML (disimpan privat di luar repository, tidak di-commit). Ekstraksi itu sama dengan `landing()` prototipe dalam keadaan semua bagian tampil dan pendaftaran terbuka.

### Dua mode

- **Halaman biasa** (build produksi, `pnpm dev`): hanya isi yang boleh tampil. Tanpa kartu angka hero, Dampak, Konsultan, daftar kontak, dan tombol Gabung member.
- **Mode pratinjau** (`vite --mode demo`, hanya lokal): semua bagian prototipe dengan data contoh dari `features/landing/fixtures/preview.ts`, dengan penanda "Pratinjau demo" di atas halaman dan catatan "contoh" di setiap bagian berdata. Data contoh dimuat lewat `import()` yang hanya ada bila `import.meta.env.MODE === "demo"`, jadi tidak ikut build produksi (diperiksa: tidak ada teks data contoh di `dist/`). Komponen Dampak dan Konsultan dimuat terpisah dan tidak pernah diminta halaman biasa.

### Pemetaan bagian prototipe

| Bagian prototipe | Komponen | Halaman biasa | Mode pratinjau |
|---|---|---|---|
| Bilah atas `.lnav`: logo dan merek, link bagian, Masuk, Gabung member | `LandingHeader`, `Brand` dengan `collapse` (sebelum 2B.5A: ukuran `sm`), `ButtonLink` | Link Profil dan Kontak, Masuk | Link Profil, Dampak, Konsultan, Kontak, Masuk, Gabung member (ke `#kontak`) |
| Hero `.hero`: label, judul, lead, dua tombol, logo dalam lingkaran, dua kartu angka `.fc` | `HeroSection`, `StatCard`, `Chip` | Tanpa kartu angka; satu tombol, "Kenali layanan kami" ke `#profil` (rilis terbatas) | Kartu angka contoh; "Ajukan konsultasi" ke `#kontak`; "Lihat konsultan" ke `#konsultan` |
| Profil `#lp-profil`: tentang, alur 5 langkah, 3 layanan | `ProfileSection` | Ditambah keterangan bahwa pendaftaran dan konsultasi belum dibuka (rilis terbatas) | Sama dengan prototipe |
| Dampak `#lp-dampak`: 4 angka dan catatan | `ImpactSection` | Tidak tampil (Phase 9) | Angka contoh, catatan "Angka contoh untuk demo" |
| Konsultan `#lp-konsultan`: peta, daerah terbanyak, filter expertise, 8 kartu | `ConsultantSection`, `ConsultantMap`, `Avatar` ukuran `xl`, `Button` ukuran `mini`, `Chip` | Tidak tampil (Phase 9, Q-04) | Nama "Konsultan Contoh A–AF"; filter bekerja pada data contoh |
| Kontak `#lp-kontak`: ajakan, tombol, daftar kontak | `ContactSection`, `ContactDetails` | Keterangan bahwa layanannya belum dibuka; tanpa tombol dan daftar kontak (rilis terbatas) | Teks prototipe, "Gabung member" ke `/app/masuk`, kontak bertanda "(contoh)" |
| Footer `.lfoot` | `LandingFooter` | Hanya hak cipta (rilis terbatas) | Sama dengan prototipe |

### Susunan

```text
features/landing/
├── LandingPage.tsx        # menyusun bagian; tanpa API, sesi, atau router; prop `preview` opsional
├── content.ts             # isi halaman biasa (belum disetujui sebagai teks resmi)
├── landing.types.ts       # bentuk data: LandingPreview, ConsultantDirectory, dll.
├── fixtures/preview.ts    # data contoh mode pratinjau
├── landing.test.tsx       # halaman biasa
├── preview.test.tsx       # mode pratinjau
└── components/
    ├── LandingHeader/  HeroSection/ (StatCard)  ProfileSection/  ImpactSection/
    ├── ConsultantSection/ (ConsultantMap)  ContactSection/ (ContactDetails)  LandingFooter/
    └── Chip/  PreviewNotice/
```

Komponen hanya menerima data lewat props; tidak ada data contoh di dalam komponen.

### Komponen bersama

- **Dipakai ulang:** `Button` dan `ButtonLink` (ukuran `base`, `mini`, `lg`), `Avatar` (inisial), `Brand`; utility `grid-cards`; token warna, sudut, dan font yang ada.
- **`Brand`** pindah dari `app/` ke `components/atoms/Brand/`. Ukuran `md` (bawaan) tetap merek teks dashboard; ukuran `sm` mengikuti prototipe `.brand`: logo 38 px, jarak 10 px, nama 17 px, sub 10 px, dan hanya logo di 860 px ke bawah.
- **`Avatar` ukuran `xl`:** 64 px dan huruf 21 px, untuk kartu konsultan.
- **Ukuran landing di `Button` dan `ButtonLink`:** `base` (40 px, jarak sisi 14 px), `mini` (32 px, teks 13 px, sudut 8 px), dan `lg` (50 px, jarak sisi 22 px, sudut 12 px), dengan garis 1 px seperti prototipe dan 44 px di HP (V-08). `md` dan `sm` dashboard tidak berubah.
- **Utility:** `container-landing` (prototipe `.lin`, 1200 px termasuk jarak sisi `max(5vw, 16px)`), `heading-hero`, dan `heading-section` (tinggi baris 1,5 seperti `h2` prototipe).
- **Khusus landing (tidak dipindah ke shared):** `Chip` (label `.chip` prototipe; belum ada pemakai lain), `PreviewNotice`, `StatCard`, `ConsultantMap`, `ContactDetails`.
- **Tidak dipakai:** `Panel`, `StatusBadge`, dan `PageHeader`, karena bentuknya berbeda dengan kotak dan judul landing.

### Logo

Disediakan pemilik proyek dan disetujui sebagai aset publik aplikasi (23 Desember 2026). Dari empat berkas, yang dipakai adalah tanda tanpa tulisan (`logo-without-text.png`, 2048 px, transparan) karena sama dengan logo di prototipe. Berkas asli 5,9 MB terlalu berat, jadi diturunkan tanpa mengubah perbandingan sisi: dipotong ke tepi tanda dengan bingkai yang sama seperti logo prototipe, lalu diperkecil.

| Berkas | Ukuran | Dipakai di |
|---|---|---|
| `public/images/logo/logo-mark-128.webp` | 128 px, 14,6 kB | Bilah atas (38 px) |
| `public/images/logo/logo-mark-512.webp` | 512 px, 23,2 kB | Lingkaran hero (52% lingkaran, paling besar sekitar 230 px) |

Logo bersifat hiasan (`alt=""`): nama dibacakan dari link merek. Footer prototipe tidak memakai logo. Logo di sidebar dashboard dan halaman masuk dikerjakan di 2B.5A (bagian 10), memakai `Brand` yang sama.

### Butir persetujuan (pemilik proyek)

| Butir | Status |
|---|---|
| Teks halaman (judul, lead "konsultan alumni AKBS", tentang, alur, layanan) | Dari prototipe; belum disetujui sebagai teks resmi |
| Teks kontak dan keterangan alur di halaman biasa (diganti untuk rilis terbatas) | Rancangannya disetujui 26 Desember 2026; menunggu persetujuan akhir isi |
| Kontak resmi (WhatsApp, email, alamat, jam layanan) | Belum ada; mode pratinjau memakai nilai contoh |
| Angka hero dan Dampak, profil konsultan | Phase 9 dan Q-04 |
| Tombol Gabung member dan teks "Buat akun member…" | Menunggu fitur pendaftaran; hanya di mode pratinjau |
| **Peta Indonesia** | geoBoundaries IDN ADM1 (OpenStreetMap, ODbL 1.0), 34 provinsi batas 2017, dengan atribusi di bawah legenda. Hanya di mode pratinjau. Rincian: [INDONESIA_MAP](indonesia-map/INDONESIA_MAP.md) |
| **Peta 38 bentuk provinsi** | Ditunda sampai ada sumber berlisensi dengan batas 2022; sementara 34 bentuk dengan pemetaan 38 kode (disetujui) |

### Perbedaan yang disengaja dari prototipe

- **Aksesibilitas:** warna link dan tombol ghost (V-02), teks oranye pada label, angka kartu kedua, dan CONSULTING (V-03), garis tombol sekunder (V-05), tombol 44 px di HP (V-08), hover tombol utama `brand-strong` (V-01).
- **Breakpoint landing mengikuti prototipe:** satu kolom dan link bagian tersembunyi di 820 px ke bawah; bilah atas 60 px dan hanya logo di 860 px ke bawah; Dampak dua kolom di 860 px ke bawah; peta dan daerah terbanyak satu kolom di 960 px ke bawah. V-07 (860 px) tetap berlaku untuk dashboard.
- **Hover:** prototipe hanya memberi hover pada tombol utama; tombol sekunder dan ghost di sini tetap punya hover dari komponen bersama (disetujui pemilik proyek).
- **Garis fokus** 3 px `brand-bright` seperti prototipe, hanya di landing; dashboard tetap 2 px.
- **Prototipe sendiri:** meminta Inter 700 tetapi hanya memuat 400–600 (V-09), jadi teks tebalnya ditampilkan 600. Prototipe memuat font dari Google; aplikasi memakai font sendiri.
- **Mode pratinjau:** penanda demo, catatan "contoh", nama dan kontak contoh, dan teks peta "Arahkan…" dihapus (ekstraksi prototipe juga mengosongkannya).

### Ukuran dan jaringan (build produksi lokal)

- **JS landing:** 0,82 kB sebelum 2B.4B, kini 8,96 kB (3,10 kB gzip). Dampak (1,04 kB) dan Konsultan (4,65 kB) jadi potongan terpisah yang tidak diminta halaman biasa. Potongan bersama runtime React sekitar 222 kB; `app` 247 kB (sebelumnya 249 kB).
- **CSS bersama:** 26,84 kB sebelum 2B.4B, kini 36,13 kB (6,06 menjadi 7,75 kB gzip), termasuk blur bilah atas dan kelas bagian pratinjau, karena Tailwind membuat kelas dari semua berkas sumber.
- **Permintaan:** muatan pertama 9 (dokumen, 2 font, 2 skrip, CSS, 2 logo, favicon). Tidak ada permintaan ke API, `/auth`, atau domain luar, dan tidak ada polling.
- **Test arsitektur** memastikan `entries/landing.tsx` tidak menjangkau `app/`, `session/`, `lib/api-client`, TanStack Query, atau router.

### Kesetiaan visual (mode pratinjau terhadap ekstraksi prototipe)

Chrome headless, DPR 1, zoom 100%, font selesai dimuat, posisi gulir di atas, penanda demo disingkirkan saat pengambilan gambar. Persentase piksel yang jelas berbeda (selisih lebih dari 24 dari 255), per bagian, dibandingkan dari tepi atas bagian masing-masing:

| Lebar | Bilah atas | Hero | Profil | Dampak | Konsultan | Kontak | Footer |
|---|---|---|---|---|---|---|---|
| 1920 | 1,92% | 0,40% | 0,02% | 0,21% | 0,74% | 1,13% | 1,91% |
| 1440 | 2,56% | 0,52% | 0,03% | 0,28% | 0,94% | 1,51% | 1,91% |
| 1024 | 3,64% | 0,65% | 0,04% | 0,44% | 1,42% | 2,39% | 5,51% |
| 820 | 2,45% | 0,66% | 0,00% | 0,50% | 5,10% | 1,03% | 14,49% |
| 375 | 5,33% | 0,90% | 0,06% | 1,08% | 8,25% | 7,79% | 7,77% |
| 320 | 6,27% | 0,77% | 0,04% | 1,21% | 9,67% | 8,03% | 8,94% |

Sebab sisa perbedaan: nama dan kontak contoh (isi), garis tombol V-05, tombol 44 px di HP (V-08, footer dan filter lebih tinggi), dan teks "(contoh)" pada daftar kontak yang membuat baris lebih banyak.

## 10. Phase 2B.5A — merek dashboard dan kualitas UI (23 Desember 2026, menunggu tinjauan)

| Bagian prototipe | Komponen | Catatan |
|---|---|---|
| `.brand` di menu samping (logo 38 px, nama 17 px, CONSULTING 10 px) | `Brand` varian `full` lewat slot `brand` di `DashboardLayout` | Sama dengan merek landing; menu bergeser naik 9 px karena tinggi merek baru |
| `.mbrand` di header HP (logo 32 px) | `Brand` varian `mark` lewat slot `compactBrand` | Logo membawa nama "CORe ISEC Consulting" karena tidak ada teks di sampingnya |
| Halaman masuk (prototipe memakai panel, tanpa logo) | `Brand` varian `full` di atas judul | Mengganti teks "CORe ISEC" |
| Lembar bawah `.side` (jarak bawah + area aman) | `Dialog` | Jarak bawah ditambah `env(safe-area-inset-bottom)` di HP |
| Tombol Lainnya di bilah bawah | `MainNav` | Keterangan "Halaman saat ini: …" untuk pembaca layar bila halaman aktif ada di dalam Lainnya; tampilan tidak berubah |

Tidak ada komponen baru; `Brand` dipakai ulang dengan varian. Rincian temuan aksesibilitas ada di UI_FOUNDATION_PLAN bagian 2B.5.

