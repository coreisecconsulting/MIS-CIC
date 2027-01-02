/**
 * Rincian yang boleh ditampilkan di Riwayat Aktivitas, dipilih per jenis kejadian.
 *
 * `metadata_json` tidak pernah dikirim apa adanya: hanya kunci yang tercantum di sini yang dibaca,
 * dan hanya nilai yang dikenal yang diterjemahkan. Kejadian baru tanpa aturan di sini tampil tanpa
 * rincian, sehingga data yang belum diperiksa tidak ikut terkirim.
 */

export type Detail = { label: string; value: string };

const LOGIN_DENIED: Record<string, string> = {
  "belum-terdaftar": "Email belum terdaftar",
  "akun-nonaktif": "Akun nonaktif",
  "akun-google-berbeda": "Akun Google berbeda",
  "email-tidak-dijamin": "Email terdaftar, tetapi kepemilikannya tidak dijamin Google",
  "identitas-bertabrakan": "Akun Google dan emailnya cocok dengan dua akun berbeda",
};

const USER_STATUS: Record<string, string> = { active: "Aktif", disabled: "Nonaktif" };

const OPTION_SETS: Record<string, string> = {
  expertise: "Expertise",
  business_sector: "Bidang usaha",
  batch: "Angkatan",
  class_origin: "Asal kelas",
  business_ownership: "Kepemilikan usaha",
  legal_form: "Bentuk usaha",
  business_age: "Masa usaha",
  pay_scheme: "Skema imbalan karyawan",
  duty_clarity: "Kejelasan tugas",
  daily_manager: "Pengelola harian",
  operating_phase: "Fase usaha",
  revenue_range: "Rentang omzet per bulan",
  capital_source: "Sumber modal",
};

const CONSULTANT_FIELDS: Record<string, string> = {
  name: "Nama",
  phoneE164: "WA",
  nickname: "Panggilan",
  gender: "Jenis kelamin",
  cityCode: "Domisili",
  classOriginOptionId: "Asal kelas",
  cohortOptionId: "Angkatan",
  joinedOn: "Tanggal bergabung",
  expertiseIds: "Expertise",
  businessSectorIds: "Bidang keahlian",
  serviceProvinceCodes: "Wilayah tugas",
  currentActivity: "Aktivitas",
  isAvailable: "Ketersediaan",
  personalMeetingUrl: "Link rapat",
  internalNotes: "Catatan internal",
  isHiddenOnLanding: "Landing page",
};

/** Nama bawaan. Super Admin bisa menggantinya di layar, tetapi catatan lama tidak ikut berubah. */
const CLIENT_STAGES: Record<string, string> = {
  lead_in: "Lead masuk",
  qualification: "Kualifikasi",
  follow_up: "Follow up",
  initial_consultation: "Konsultasi awal",
  assessment: "IBC / Pre-Assessment",
  result_presentation: "Presentasi hasil",
  agreement: "Akad proyek",
  engagement: "Pendampingan",
  extended_engagement: "Pendampingan lanjutan",
  completed: "Selesai",
  lost: "Tidak lanjut",
};

const CLIENT_FIELDS: Record<string, string> = {
  businessName: "Nama usaha",
  sectorOptionId: "Bidang usaha",
  ownerName: "Nama pemilik",
  ownerPhoneE164: "WA pemilik",
  ownerPosition: "Jabatan pemilik",
  ownershipOptionId: "Kepemilikan",
  legalFormOptionId: "Bentuk usaha",
  businessAgeOptionId: "Masa usaha",
  cityCode: "Lokasi",
  employeeCount: "Jumlah karyawan",
  branchCount: "Jumlah cabang",
  paySchemeOptionId: "Skema imbalan",
  dutyClarityOptionId: "Kejelasan tugas",
  dailyManagerOptionId: "Pengelola harian",
  revenueRangeOptionId: "Rentang omzet",
  capitalSourceOptionId: "Sumber modal",
  businessModel: "Model bisnis",
  operatingPhaseOptionId: "Fase usaha",
  qualification: "Kelayakan",
  intakeSourceId: "Sumber",
  picUserId: "PIC",
};

const PROGRAMS: Record<string, string> = {
  initial_consultation: "Konsultasi Awal",
  ibc: "Initial Business Check",
  pre_assessment: "Pre-Assessment",
};

const PROJECT_TYPES: Record<string, string> = {
  assessment: "Pra-assessment",
  engagement: "Pendampingan",
};
const PROJECT_STATUS: Record<string, string> = {
  preparation: "Persiapan",
  running: "Berjalan",
  on_hold: "Ditunda",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};
const PROJECT_ROLES: Record<string, string> = { lead: "Ketua", consultant: "Konsultan", qa: "QA" };
const DELEGATED_GROUPS: Record<string, string> = {
  identity: "Identitas pemilik",
  business: "Profil usaha",
  staffing: "SDM",
  operations: "Operasional",
  performance: "Kinerja",
};
const PROJECT_FIELDS: Record<string, string> = {
  name: "Nama proyek",
  startsOn: "Tanggal mulai",
  targetEndsOn: "Target selesai",
};

const EXPORT_SORTS: Record<string, string> = {
  "code:asc": "Kode",
  "name:asc": "Nama A\u2013Z",
  "name:desc": "Nama Z\u2013A",
  "cohort:asc": "Angkatan",
  "province:asc": "Provinsi",
  "createdAt:desc": "Terbaru ditambahkan",
};
const EXPORT_AVAILABILITY: Record<string, string> = {
  available: "Bersedia",
  unavailable: "Tidak bersedia",
  all: "Semua ketersediaan",
};
const EXPORT_STATUS: Record<string, string> = { active: "Aktif", archived: "Terarsip" };

/** Filter yang dipakai, tanpa isi pencarian: isinya tidak pernah dicatat. */
function exportFilters(metadata: Record<string, unknown>): string {
  const filters = (metadata.filters ?? {}) as Record<string, unknown>;
  return [
    known(EXPORT_STATUS, filters.status),
    known(EXPORT_AVAILABILITY, filters.availability),
    typeof filters.province === "string" ? "satu provinsi" : undefined,
    typeof filters.classOrigin === "string" ? "satu asal kelas" : undefined,
    typeof filters.expertise === "string" ? "satu expertise" : undefined,
    metadata.hasSearch === true ? "dengan pencarian" : undefined,
  ]
    .filter(Boolean)
    .join(", ");
}

function readObject(json: string | null): Record<string, unknown> {
  if (!json) return {};
  try {
    const value: unknown = JSON.parse(json);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function known(map: Record<string, string>, value: unknown): string | undefined {
  return typeof value === "string" && Object.hasOwn(map, value) ? map[value] : undefined;
}

/** Teks bebas yang aman: nama pilihan. Dipotong supaya catatan rusak tidak membesarkan response. */
function shortText(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value.slice(0, 120) : undefined;
}

/** Hanya nama kolom yang dikenal; nilainya tidak pernah dicatat. */
const PROGRAM_FIELDS: Record<string, string> = {
  name: "Nama",
  summary: "Keterangan",
  icon: "Ikon",
  isPublic: "Tampil di halaman depan",
  isRequestable: "Bisa diajukan member",
  isActive: "Status",
};

function fieldNames(names: Record<string, string>, fields: unknown): string | undefined {
  const shown = Array.isArray(fields) ? fields.flatMap((field) => known(names, field) ?? []) : [];
  return shown.length > 0 ? shown.join(", ") : undefined;
}

export function auditDetails(
  action: string,
  metadataJson: string | null,
  roleNames: ReadonlyMap<string, string>,
): Detail[] {
  const metadata = readObject(metadataJson);
  const details: Detail[] = [];
  const add = (label: string, value: string | undefined) => {
    if (value !== undefined) details.push({ label, value });
  };

  switch (action) {
    case "session.denied":
      add("Alasan", known(LOGIN_DENIED, metadata.reason));
      break;
    case "user.created":
    case "user.updated": {
      const roles = Array.isArray(metadata.roleIds)
        ? metadata.roleIds.flatMap((id) => {
            const name = typeof id === "string" ? roleNames.get(id) : undefined;
            return name ? [name] : [];
          })
        : [];
      if (roles.length > 0) add("Peran", roles.join(", "));
      add("Status", known(USER_STATUS, metadata.status));
      break;
    }
    case "client.created":
      add("Diisi", fieldNames(CLIENT_FIELDS, metadata.fields));
      break;
    case "client.stage-changed":
      add("Dari", known(CLIENT_STAGES, metadata.from));
      add("Ke", known(CLIENT_STAGES, metadata.to));
      break;
    case "client.followup-completed":
      if (typeof metadata.hasNext === "boolean")
        add("Jadwal berikutnya", metadata.hasNext ? "Ada" : "Tidak ada");
      break;
    case "project.created":
      add("Jenis", known(PROJECT_TYPES, metadata.type));
      break;
    case "project.updated":
      add("Diubah", fieldNames(PROJECT_FIELDS, metadata.fields));
      break;
    case "project.status-changed":
      add("Dari", known(PROJECT_STATUS, metadata.from));
      add("Ke", known(PROJECT_STATUS, metadata.to));
      break;
    case "consultation-request.created":
      add("Layanan", known(PROGRAMS, metadata.program));
      break;
    case "client.data-opened":
      add("Data", known(DELEGATED_GROUPS, metadata.group));
      break;
    case "project.delegation-changed":
      add("Sebelumnya", fieldNames(DELEGATED_GROUPS, metadata.from) ?? "Tanpa akses");
      add("Sekarang", fieldNames(DELEGATED_GROUPS, metadata.to) ?? "Tanpa akses");
      break;
    case "project.member-added":
    case "project.member-removed":
      add("Peran", known(PROJECT_ROLES, metadata.role));
      break;
    case "crm-stage.updated":
      add("Nama", shortText(metadata.label));
      add("Diubah", fieldNames({ label: "Nama", columnKey: "Kolom papan" }, metadata.fields));
      break;
    case "crm-column.updated":
      add("Nama", shortText(metadata.label));
      break;
    case "client.updated":
      add("Diubah", fieldNames(CLIENT_FIELDS, metadata.fields));
      break;
    case "member.profile-updated":
      add(
        "Diubah",
        fieldNames(
          {
            name: "Nama lengkap",
            phoneE164: "WhatsApp",
            cityCode: "Domisili",
            districtName: "Kecamatan",
            businessName: "Nama usaha",
            businessAddress: "Alamat usaha",
          },
          metadata.fields,
        ),
      );
      break;
    case "consultant.updated": {
      add("Diubah", fieldNames(CONSULTANT_FIELDS, metadata.fields));
      if (typeof metadata.isAvailable === "boolean")
        add("Ketersediaan", metadata.isAvailable ? "Bersedia" : "Tidak bersedia");
      break;
    }
    case "member.import-checked":
    case "user.import-checked":
      if (typeof metadata.rows === "number") add("Baris diperiksa", String(metadata.rows));
      if (typeof metadata.inUse === "number") add("Email sudah dipakai", String(metadata.inUse));
      break;
    case "member.imported":
    case "user.imported":
      if (typeof metadata.created === "number") add("Akun dibuat", String(metadata.created));
      break;
    case "client.import-checked":
      if (typeof metadata.rows === "number") add("Baris diperiksa", String(metadata.rows));
      if (typeof metadata.inUse === "number") add("WA sudah dipakai", String(metadata.inUse));
      break;
    case "client.imported":
      if (typeof metadata.created === "number") add("Klien dibuat", String(metadata.created));
      break;
    case "consultant.import-checked":
      if (typeof metadata.rows === "number") add("Baris diperiksa", String(metadata.rows));
      if (typeof metadata.inUse === "number")
        add("Email atau WA sudah dipakai", String(metadata.inUse));
      break;
    case "consultant.imported":
      if (typeof metadata.created === "number") add("Profil dibuat", String(metadata.created));
      break;
    case "consultant.exported":
      if (typeof metadata.includesContacts === "boolean")
        add("Email dan WA", metadata.includesContacts ? "Ikut" : "Tidak ikut");
      if (typeof metadata.matchedRows === "number")
        add("Profil yang cocok saat dimulai", String(metadata.matchedRows));
      add("Filter", exportFilters(metadata) || undefined);
      add("Urutan", known(EXPORT_SORTS, metadata.sort));
      if (typeof metadata.singlePage === "boolean")
        add("Pengiriman", metadata.singlePage ? "Satu halaman" : "Beberapa halaman");
      break;
    case "service-case.opened":
      add("Pipeline", shortText(metadata.pipeline));
      break;
    case "service-case.stage-changed":
      add("Dari", shortText(metadata.from));
      add("Ke", shortText(metadata.to));
      break;
    case "program.created":
      add("Nama", shortText(metadata.name));
      break;
    case "program.updated":
      add("Nama", shortText(metadata.name));
      add("Diubah", fieldNames(PROGRAM_FIELDS, metadata.fields));
      if (typeof metadata.isActive === "boolean")
        add("Status", metadata.isActive ? "Aktif" : "Nonaktif");
      break;
    case "master-option.import-checked":
      if (typeof metadata.rows === "number") add("Baris diperiksa", String(metadata.rows));
      if (typeof metadata.inUse === "number") add("Sudah ada", String(metadata.inUse));
      break;
    case "master-option.imported":
      if (typeof metadata.created === "number") add("Pilihan dibuat", String(metadata.created));
      break;
    case "master-option.created":
      add("Kelompok", known(OPTION_SETS, metadata.set));
      add("Nama", shortText(metadata.label));
      break;
    case "master-option.updated":
      add("Nama", shortText(metadata.label));
      if (typeof metadata.isActive === "boolean")
        add("Status", metadata.isActive ? "Aktif" : "Nonaktif");
      break;
  }
  return details;
}
