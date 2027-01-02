import {
  type ConsultationForm,
  checkRequestAnswers,
  consultationForms,
  createConsultationRequestSchema,
  currentConsultationForm,
  ownRequestsResponseSchema,
  type RequestAnswers,
  requestSectionSchema,
  visibleQuestions,
} from "@cic/contracts";
import { describe, expect, it } from "vitest";

const options = [
  { value: "yes", label: "Ya" },
  { value: "no", label: "Tidak" },
];
/** Contoh untuk test saja, bukan pertanyaan dari stakeholder. */
const form: ConsultationForm = {
  version: "contoh",
  questions: [
    { number: 1, key: "nama", section: "applicant", label: "Nama", kind: "text", isRequired: true },
    {
      number: 1,
      key: "jumlah",
      section: "business",
      label: "Jumlah",
      kind: "count",
      isRequired: false,
    },
    {
      number: 1,
      key: "ada",
      section: "finance",
      label: "Ada?",
      kind: "single",
      options,
      isRequired: true,
    },
    {
      number: 1,
      key: "jenis",
      section: "finance",
      label: "Jenis",
      kind: "multiple",
      options,
      isRequired: true,
      showWhen: [{ question: "ada", isAnyOf: ["yes"] }],
    },
    {
      number: 1,
      key: "rincian",
      section: "finance",
      label: "Rincian",
      kind: "paragraph",
      isRequired: false,
      showWhen: [{ question: "jenis", isAnyOf: ["no"] }],
    },
    {
      number: 1,
      key: "tanggal",
      section: "preferences",
      label: "Tanggal",
      kind: "date",
      isRequired: false,
    },
    {
      number: 1,
      key: "setuju",
      section: "consent",
      label: "Setuju",
      kind: "agreement",
      isRequired: true,
    },
  ],
};
const valid: RequestAnswers = { nama: "Contoh", ada: "no", setuju: true };
const problems = (answers: RequestAnswers) => Object.keys(checkRequestAnswers(form, answers));

describe("jawaban formulir", () => {
  it("menerima jawaban lengkap, dan menyebut setiap yang wajib tetapi kosong", () => {
    expect(problems(valid)).toEqual([]);
    expect(problems({})).toEqual(["nama", "ada", "setuju"]);
    expect(problems({ ...valid, nama: "  " })).toEqual(["nama"]);
  });

  it("pertanyaan bersyarat wajib hanya saat tampil", () => {
    expect(problems({ ...valid, ada: "yes" })).toEqual(["jenis"]);
    expect(problems({ ...valid, ada: "yes", jenis: [] })).toEqual(["jenis"]);
    expect(problems({ ...valid, ada: "yes", jenis: ["yes"] })).toEqual([]);
  });

  it("menolak jawaban yang tersembunyi atau tidak dikenal, bukan mengabaikannya", () => {
    expect(problems({ ...valid, jenis: ["yes"] })).toEqual(["jenis"]);
    expect(problems({ ...valid, lain: "x" })).toEqual(["lain"]);
    // Induknya tersembunyi, jadi cucunya juga, walau jawabannya cocok.
    const hidden = { ...valid, jenis: ["no"], rincian: "x" };
    expect(problems(hidden)).toEqual(["jenis", "rincian"]);
    expect(visibleQuestions(form, hidden).map(({ key }) => key)).not.toContain("rincian");
  });

  it.each([
    ["nama", 5],
    ["jumlah", "5"],
    ["jumlah", -1],
    ["jumlah", 1.5],
    ["ada", "mungkin"],
    ["ada", ["no"]],
    ["tanggal", "2026-02-30"],
    ["setuju", "ya"],
  ] as const)("%s menolak %j", (key, answer) => {
    expect(problems({ ...valid, [key]: answer as never })).toEqual([key]);
  });

  it("pilihan ganda harus berupa daftar", () => {
    expect(problems({ ...valid, ada: "yes", jenis: "yes" })).toEqual(["jenis"]);
  });
});

describe("isian pengajuan", () => {
  const input = {
    requestId: "0197A000-0000-7000-8000-000000000001",
    programKey: "ibc",
    formVersion: "contoh",
    answers: valid,
  };
  const accepts = (extra: object) =>
    createConsultationRequestSchema.safeParse({ ...input, ...extra }).success;

  it("ID kiriman disamakan hurufnya", () => {
    expect(createConsultationRequestSchema.parse(input).requestId).toBe(
      input.requestId.toLowerCase(),
    );
  });

  it.each(["memberId", "clientId", "status", "createdBy", "createdAt"])(
    "menolak %s dari luar",
    (field) => expect(accepts({ [field]: "x" })).toBe(false),
  );

  it("menolak layanan, kunci, dan isi yang tidak wajar", () => {
    expect(accepts({ programKey: "Bukan Kunci" })).toBe(false);
    expect(accepts({ answers: { "kunci aneh": "x" } })).toBe(false);
    expect(accepts({ answers: { nama: "x".repeat(2001) } })).toBe(false);
    for (const hidden of ["a\u202Eb", "\u3164"])
      expect(accepts({ answers: { nama: hidden } })).toBe(false);
    expect(accepts({ answers: { jenis: ["yes", "yes"] } })).toBe(false);
    expect(accepts({ answers: { setuju: false } })).toBe(false);
  });

  it("jawaban untuk member menolak data internal", () => {
    const data = { programs: [], formVersion: null, step: null, requests: [] };
    expect(ownRequestsResponseSchema.safeParse({ data }).success).toBe(true);
    for (const extra of [{ clientId: "x" }, { qualification: "qualified" }, { pic: "x" }])
      expect(ownRequestsResponseSchema.safeParse({ data: { ...data, ...extra } }).success).toBe(
        false,
      );
  });
});

/** Berlaku untuk setiap versi yang ditambahkan nanti. */
describe("daftar formulir", () => {
  it("versinya unik", () => {
    const versions = consultationForms.map(({ version }) => version);
    expect(new Set(versions).size).toBe(versions.length);
  });

  it("kuncinya unik, bagiannya berurutan, dan syaratnya menunjuk pertanyaan sebelumnya", () => {
    for (const { questions } of [form, ...consultationForms]) {
      const keys = questions.map(({ key }) => key);
      expect(new Set(keys).size).toBe(keys.length);
      const order = questions.map((item) => requestSectionSchema.options.indexOf(item.section));
      expect(order).toEqual([...order].sort((a, b) => a - b));
      questions.forEach(({ showWhen }, index) => {
        for (const { question, isAnyOf } of showWhen ?? []) {
          const parent = questions.slice(0, index).find((item) => item.key === question);
          // Syarat yang menyebut pilihan yang sudah tidak ada tidak akan pernah terpenuhi.
          const values = parent && "options" in parent ? parent.options.map((o) => o.value) : [];
          expect(values).toEqual(expect.arrayContaining([...isAnyOf]));
        }
      });
    }
  });
});

describe("formulir stakeholder", () => {
  const current = currentConsultationForm() as ConsultationForm;
  const questions = current.questions;
  const least: RequestAnswers = {
    ownerName: "Pemilik Contoh",
    whatsapp: "+62 812 0000 0001",
    businessName: "Usaha Contoh",
    understandsInitialSession: true,
  };
  const wrong = (answers: RequestAnswers) => Object.keys(checkRequestAnswers(current, answers));
  const shows = (answers: RequestAnswers) =>
    visibleQuestions(current, { ...least, ...answers }).map(({ key }) => key);

  it("memuat ke-37 nomor secara berurutan, di sembilan bagian", () => {
    const numbers = questions.map(({ number }) => number);
    expect([...new Set(numbers)]).toEqual(Array.from({ length: 37 }, (_, index) => index + 1));
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    expect(new Set(questions.map(({ section }) => section)).size).toBe(9);
  });

  it("yang wajib hanya isian untuk membuat klien dan pernyataan nomor 37", () => {
    expect(wrong(least)).toEqual([]);
    expect(wrong({})).toEqual(Object.keys(least));
  });

  it("utang, investor, akad, dan sengketa hanya ada di bagian yang ditutup", () => {
    const closed = questions.filter(({ section }) => section === "finance" || section === "sharia");
    expect(closed.map(({ number }) => number)).toEqual([
      21, 22, 23, 24, 25, 26, 26, 27, 28, 29, 30,
    ]);
  });

  it("isian kepemilikan, investor, utang, dan referral tampil menurut jawabannya", () => {
    const extra = ["investorAgreements", "coOwners", "debtRemaining", "debtInstallment"];
    const people = ["referrerName", "referrerWhatsapp"];
    const found = (answers: RequestAnswers) =>
      shows(answers).filter((key) => [...extra, ...people].includes(key));
    expect(found({})).toEqual([]);
    expect(found({ ownership: "own", hasDebt: "no", isRecommended: "no" })).toEqual([]);
    expect(found({ ownership: "shared" })).toEqual(["investorAgreements", "coOwners"]);
    expect(found({ mainCapitalSource: "investor" })).toEqual(["investorAgreements"]);
    expect(found({ hasDebt: "yes" })).toEqual(["debtRemaining", "debtInstallment"]);
    expect(found({ isRecommended: "yes" })).toEqual(people);
    expect(wrong({ ...least, hasDebt: "no", debtRemaining: 5 })).toEqual(["debtRemaining"]);
  });

  it.each([
    // Batasnya sama dengan data klien, yang menerima salinannya.
    ["ownerName", "A"],
    ["ownerName", "a".repeat(121)],
    ["businessName", "A"],
    ["businessName", "a".repeat(161)],
    ["whatsapp", "081200000001"],
    ["email", "bukan email"],
    ["city", "Bogor"],
    ["employeeCount", 100_001],
    ["legalForm", "firma"],
  ] as const)("%s menolak %j", (key, answer) => {
    expect(wrong({ ...least, [key]: answer })).toEqual([key]);
  });
});
