# Sprint EOR-01

**Tujuan:** semua fitur [EOR](EARLY_OPERATIONAL_RELEASE.md) terpasang dan terverifikasi di development, untuk membuka gerbang A pada 7–8 Januari 2027. Aturan mainnya di [GIT_WORKFLOW bagian 9](../05-development/GIT_WORKFLOW.md#9-batch-uat-dan-pemasangan-development).

## Tugas

| Tugas | Status | Pull Request | Tinjauan independen |
|---|---|---|---|
| P4-08A Jumlah kartu per kolom | Integrated | #116 | Codex: GO, `26452f0` |
| TD-08 dan penutupan impor/ekspor massal | Integrated | #120 | Claude: GO, `bd8dac1`; dua temuan ringan di TD-22 |
| TD-18 Perpindahan yang menunggu | **Integrated, belum Verified** | #119, #121, #122 | **Tertunda.** Codex: NO-GO untuk #119; perbaikannya baru diperiksa penulisnya sendiri |
| [P4-09 Follow up](PHASE_4_PLAN.md#p4-09-follow-up--m) | Di Pull Request (`feature/p4-09-client-follow-up`), dengan migration `0010` | | **Tertunda**, di akhir sprint |

## Akhir sprint

Dimulai sesudah semua tugas Integrated. Berurutan:

- [ ] Tinjauan independen Codex untuk TD-18 (`git diff 2843c95..a77e21b -- apps/web/src/features/clients`) dan P4-09. Temuan sedang atau lebih diperbaiki dulu.
- [ ] `pnpm check` lulus di komputer sendiri pada commit yang akan dipasang, dan CI-nya hijau.
- [ ] Pemeriksaan sebelum memasang satu batch, termasuk titik pemulihan D1.
- [ ] **Sebelum migration `0010`**, pemilik akun menjalankan query baca ini di Console database tujuan. Lanjut hanya bila hasilnya `0, 0, 0`. Bila tidak, berhenti: jangan mengubah atau menghapus datanya, dan putuskan lebih dulu bersama pemilik proyek.

  ```sql
  SELECT (SELECT COUNT(*) FROM client_followups) AS semua,
    (SELECT COUNT(*) FROM (SELECT client_id FROM client_followups WHERE done_at IS NULL
       GROUP BY client_id HAVING COUNT(*) > 1)) AS klien_ganda,
    (SELECT COUNT(*) FROM client_followups f JOIN clients c ON c.id = f.client_id
      WHERE f.done_at IS NULL AND (c.archived_at IS NOT NULL
        OR c.crm_stage_id IN ('stage-completed', 'stage-lost'))) AS klien_berhenti;
  ```
- [ ] Satu pemasangan development atas persetujuan pemilik proyek, lalu smoke test.
- [ ] **Data acuan siap di development:** Super Admin memastikan Asal Kelas, Angkatan, dan Expertise masing-masing punya pilihan aktif, lewat **Kategori & Pilihan** dan [panduannya](../04-infrastructure/MASTER_DATA_SETUP.md). Tidak lewat kode, seed, atau Console. Daftar resminya ditentukan Super Admin; di production diisi sesudah data asli diizinkan (E13 di EOR).
- [ ] [Batch UAT M1](BATCH_UAT_M1.md), beserta CPU dan pemeriksaan keamanan (E5 sampai E9 di EOR).
- [ ] Perbaikan temuan dan uji ulang yang terdampak saja.
- [ ] Sisa risiko TD-18 lintas tab dan perangkat diputuskan pemilik proyek.

**Sprint Verified** bila semua skenario Batch UAT lulus dan tidak ada tinjauan yang tertunda. Itu belum mengizinkan rilis: gerbang EOR dan izin tertulis tetap berlaku.

**Sesudah sprint:** nilai apakah CI perlu dipisah menjadi pemeriksaan fitur dan regresi. Saat ini seluruh test selesai sekitar satu menit di CI, jadi tidak dipisah.
