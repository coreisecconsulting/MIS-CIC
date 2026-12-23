import { describe, expect, it } from "vitest";
import { auditDetails } from "./audit-details";

const roles = new Map([["role-super-admin", "Super Admin"]]);

describe("auditDetails", () => {
  it("menerjemahkan alasan login ditolak", () => {
    expect(auditDetails("session.denied", '{"reason":"akun-nonaktif"}', roles)).toEqual([
      { label: "Alasan", value: "Akun nonaktif" },
    ]);
  });

  it("menampilkan nama peran dan status pengguna, tanpa ID peran yang tidak dikenal", () => {
    const json = '{"roleIds":["role-super-admin","role-hilang"],"status":"active"}';
    expect(auditDetails("user.updated", json, roles)).toEqual([
      { label: "Peran", value: "Super Admin" },
      { label: "Status", value: "Aktif" },
    ]);
  });

  it("menampilkan kelompok dan nama pilihan", () => {
    expect(
      auditDetails("master-option.created", '{"set":"batch","label":"Angkatan 1"}', roles),
    ).toEqual([
      { label: "Kelompok", value: "Angkatan" },
      { label: "Nama", value: "Angkatan 1" },
    ]);
    expect(auditDetails("master-option.updated", '{"label":"A","isActive":false}', roles)).toEqual([
      { label: "Nama", value: "A" },
      { label: "Status", value: "Nonaktif" },
    ]);
  });

  it("tidak meneruskan kunci yang tidak terdaftar", () => {
    const json = '{"reason":"akun-nonaktif","email":"orang@contoh.test","token":"rahasia"}';
    const text = JSON.stringify(auditDetails("session.denied", json, roles));
    expect(text).not.toContain("contoh.test");
    expect(text).not.toContain("rahasia");
  });

  it("tidak menampilkan rincian untuk kejadian yang belum punya aturan", () => {
    expect(auditDetails("client.viewed", '{"phone":"+620000"}', roles)).toEqual([]);
  });

  it("mengabaikan nilai yang tidak dikenal dan JSON yang rusak", () => {
    expect(auditDetails("session.denied", '{"reason":"isi-bebas"}', roles)).toEqual([]);
    expect(auditDetails("user.updated", "{rusak", roles)).toEqual([]);
    expect(auditDetails("user.updated", "[1,2]", roles)).toEqual([]);
    expect(auditDetails("user.updated", null, roles)).toEqual([]);
  });

  it("memotong teks yang terlalu panjang", () => {
    const json = JSON.stringify({ label: "x".repeat(500) });
    expect(auditDetails("master-option.updated", json, roles)[0]?.value).toHaveLength(120);
  });
});

describe("perubahan profil konsultan", () => {
  it("menampilkan nama kolom yang dikenal dan ketersediaan, tanpa nilai lain", () => {
    const metadata = JSON.stringify({
      fields: ["phoneE164", "internalNotes", "tidakDikenal"],
      isAvailable: false,
      internalNotes: "Rahasia",
    });
    expect(auditDetails("consultant.updated", metadata, new Map())).toEqual([
      { label: "Diubah", value: "WA, Catatan internal" },
      { label: "Ketersediaan", value: "Tidak bersedia" },
    ]);
  });
});
