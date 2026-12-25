import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { held } from "../../test/crm-board";
import { answerWhileLeaving } from "../../test/leave-screen";
import { denied, openApp, type Replies, signedIn } from "../../test/render-app";

/** Setiap pemakai `useIsOpen` selain papan CRM, yang diuji di crm-pending.test.tsx. */
const ok = (data: unknown) => Response.json({ data });
const client = {
  id: "k1",
  version: 3,
  groups: {
    summary: { businessName: "Usaha Contoh", sector: null },
    identity: {
      ownerName: "Pemilik Contoh",
      ownerPhoneE164: "+62000000001",
      ownerPosition: null,
    },
    origin: {
      code: "CIC-C-0001",
      stage: { key: "lead_in", label: "Lead masuk" },
      status: "prospect",
      createdBy: "Alya",
      createdAt: "2026-12-25T01:00:00.000Z",
      updatedAt: "2026-12-25T01:00:00.000Z",
      archivedAt: null,
    },
  },
};
const replies = (extra: Replies): Replies => ({
  ...signedIn(
    "clients.read",
    "clients.identity.read",
    "clients.manage",
    "clients.crm.manage",
    "clients.archive",
    "crm-stages.manage",
  ),
  "POST /api/v1/clients/search": () =>
    Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 }, stageCounts: [] }),
  "GET /api/v1/clients/filter-options": () =>
    ok({ stages: [], sectors: [], sources: [], pics: [] }),
  "GET /api/v1/clients/form-options": () => ok({ options: [], sources: [], pics: [] }),
  "GET /api/v1/regions/provinces": () => ok([]),
  "GET /api/v1/clients/k1": () => ok(client),
  "GET /api/v1/clients/k1/stages": () =>
    ok({
      version: 3,
      history: [],
      moves: [{ key: "qualification", label: "Kualifikasi", kind: "advance", needsReason: false }],
    }),
  "GET /api/v1/crm/settings": () =>
    ok({
      columns: [{ key: "new", label: "Klien Baru", version: 1 }],
      stages: [{ key: "lead_in", label: "Lead masuk", columnKey: "new", version: 1 }],
    }),
  ...extra,
});
const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));
async function enter(label: string, text: string) {
  const field = await screen.findByLabelText(label, { selector: "form *" });
  await userEvent.clear(field);
  await userEvent.click(field);
  await userEvent.paste(text);
}

const UNKNOWN = /^Belum pasti tersimpan\. Periksa data kliennya dulu/;
it.each([
  {
    form: "pindah tahap",
    path: "/app/klien/k1",
    write: "POST /api/v1/clients/k1/stage",
    message: UNKNOWN,
    send: async () => {
      await userEvent.selectOptions(await screen.findByLabelText("Pindahkan ke"), "qualification");
      await press("Pindahkan");
    },
  },
  {
    form: "arsipkan",
    path: "/app/klien/k1",
    write: "POST /api/v1/clients/k1/archive",
    message: UNKNOWN,
    send: async () => {
      await press("Arsipkan");
      const dialog = await screen.findByRole("dialog", { name: /^Arsipkan / });
      await userEvent.click(within(dialog).getByRole("button", { name: "Arsipkan" }));
    },
  },
  {
    form: "ubah klien",
    path: "/app/klien/k1",
    write: "PATCH /api/v1/clients/k1",
    message: UNKNOWN,
    send: async () => {
      await press("Ubah");
      await enter("Nama usaha", "Usaha Baru");
      await press("Simpan");
    },
  },
  {
    form: "klien baru",
    path: "/app/klien",
    write: "POST /api/v1/clients",
    message: UNKNOWN,
    send: async () => {
      await press("Klien");
      await enter("Nama usaha", "Usaha Contoh");
      await enter("Nama pemilik", "Pemilik Contoh");
      await enter("Nomor WA pemilik", "+62 000-000-001");
      await press("Simpan");
    },
  },
  {
    form: "nama tahap",
    path: "/app/tahap-klien",
    write: "PATCH /api/v1/crm/stages/lead_in",
    message: /^Perubahan "Lead masuk" belum pasti tersimpan/,
    send: async () => {
      await press("Ubah Lead masuk");
      await enter("Nama", "Lead");
      await press("Simpan");
    },
  },
])("$form gagal tepat saat layarnya ditinggalkan: tetap diberi tahu", async (example) => {
  const { reply, answer } = held();
  const router = openApp(example.path, replies({ [example.write]: reply }));
  await example.send();
  const [method, url] = example.write.split(" ");
  await waitFor(() =>
    expect(
      vi.mocked(fetch).mock.calls.filter(([to, init]) => to === url && init?.method === method),
    ).toHaveLength(1),
  );
  await answerWhileLeaving(router, () => answer(denied(500, "INTERNAL", "Gangguan.")));
  await waitFor(() => expect(screen.getAllByText(example.message)).toHaveLength(1));
});
