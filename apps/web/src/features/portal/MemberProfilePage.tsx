import { type MemberProfileData, updateMemberProfileSchema } from "@cic/contracts";
import { ChevronRight, Laptop, ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SelectField, TextAreaField, TextField } from "@/components/molecules/FormField";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useAccountNavigate, useAuthorizationKey } from "@/session/private-data";
import { useMemberProfile, useMemberRegions, useSaveMemberProfile } from "./member-profile-api";

export default function MemberProfilePage() {
  const authorization = useAuthorizationKey();
  const profile = useMemberProfile();
  return (
    <>
      <PageHeader
        title="Profil Member"
        description="Lengkapi profil dasar untuk mengajukan konsultasi atau Pra-Assessment."
      />
      <div className="mt-4 grid min-w-0 gap-4 desktop:grid-cols-[minmax(0,1fr)_minmax(15rem,20rem)] desktop:items-start">
        <section aria-label="Data profil" className="min-w-0">
          {profile.isPending && (
            <p
              role="status"
              className="rounded-panel border border-line bg-surface p-4 text-ink-soft"
            >
              Memuat profil…
            </p>
          )}
          {profile.isError && (
            <ErrorNotice error={profile.error} onRetry={() => profile.refetch()} />
          )}
          {profile.isSuccess && (
            <ProfileForm key={`${authorization}:${profile.data.version}`} profile={profile.data} />
          )}
        </section>
        <section
          aria-labelledby="member-account-settings"
          className="order-first min-w-0 rounded-panel border border-line bg-surface p-4 desktop:order-none"
        >
          <h2
            id="member-account-settings"
            className="font-display text-lg font-semibold text-brand-strong"
          >
            Pengaturan akun
          </h2>
          <Link
            to="/portal/perangkat"
            className="mt-2 flex min-h-11 items-center gap-2 rounded-control text-sm font-semibold text-brand-strong hover:underline"
          >
            <Laptop aria-hidden="true" className="size-4 shrink-0" /> Kelola perangkat masuk{" "}
            <ChevronRight aria-hidden="true" className="ml-auto size-4 shrink-0" />
          </Link>
          <details className="group border-t border-line">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 text-sm font-semibold text-brand-strong">
              <ShieldCheck aria-hidden="true" className="size-4 shrink-0" /> Persetujuan dan data
              pribadi{" "}
              <ChevronRight
                aria-hidden="true"
                className="ml-auto size-4 shrink-0 group-open:rotate-90"
              />
            </summary>
            <div className="grid gap-2 rounded-control bg-canvas p-3 text-sm leading-relaxed text-ink-soft">
              <p>
                Untuk meminta penarikan persetujuan, hubungi pihak CORe ISEC Consulting yang
                mengundang Anda.
              </p>
              <p>
                Setelah diproses, akun dinonaktifkan dan Anda keluar dari semua perangkat. Akun
                hanya dapat diaktifkan kembali dengan persetujuan baru. Permintaan penghapusan data
                disampaikan secara terpisah.
              </p>
            </div>
          </details>
        </section>
      </div>
    </>
  );
}

function ProfileForm({ profile }: { profile: MemberProfileData }) {
  const [province, setProvince] = useState(profile.provinceCode ?? "");
  const [city, setCity] = useState(profile.cityCode ?? "");
  const [invalid, setInvalid] = useState("");
  const { provinces, cities } = useMemberRegions(province);
  const save = useSaveMemberProfile();
  const navigate = useAccountNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? "").trim();
    const businessName = field("businessName") || null;
    const businessAddress = field("businessAddress") || null;
    const result = updateMemberProfileSchema.safeParse({
      name: field("name"),
      phoneE164: field("phoneE164"),
      provinceCode: province,
      cityCode: city,
      districtName: field("districtName") || null,
      businessName:
        businessName === (profile.businessName?.trim() || null) ? undefined : businessName,
      businessAddress:
        businessAddress === (profile.businessAddress?.trim() || null) ? undefined : businessAddress,
      version: profile.version,
    });
    if (!result.success) {
      setInvalid(result.error.issues[0]?.message ?? "Periksa kembali isian profil.");
      return;
    }
    setInvalid("");
    try {
      await save.mutateAsync(result.data);
      // Beranda menunjukkan langkah berikutnya sesudah profilnya lengkap.
      if (save.isCurrent()) navigate("/portal");
    } catch {
      // Galatnya tampil di atas tombol lewat `save.error`, dan isiannya tetap ada.
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="grid min-w-0 gap-5 rounded-panel border border-line bg-surface p-4 sm:p-6"
    >
      <p role="status">
        <StatusBadge tone={profile.complete ? "success" : "attention"}>
          {profile.complete ? "Profil dasar lengkap." : "Profil dasar belum lengkap."}
        </StatusBadge>
      </p>
      <fieldset className="grid min-w-0 gap-3">
        <legend className="mb-2 font-display text-lg font-semibold text-brand-strong">
          Data akun
        </legend>
        <TextField
          label="Nama lengkap"
          name="name"
          required
          autoComplete="name"
          maxLength={120}
          defaultValue={profile.name}
        />
        <TextField label="Email Google" type="email" value={profile.email} readOnly />
        <TextField
          label="WhatsApp"
          name="phoneE164"
          type="tel"
          autoComplete="tel"
          placeholder="+62812…"
          required
          defaultValue={profile.phoneE164 ?? ""}
        />
      </fieldset>
      <fieldset className="grid min-w-0 gap-3 border-t border-line pt-3">
        <legend className="pr-2 font-display text-lg font-semibold text-brand-strong">
          Lokasi dan usaha
        </legend>
        <SelectField
          label="Provinsi"
          required
          value={province}
          choices={[
            { value: "", label: "Pilih provinsi" },
            ...(provinces.data ?? []).map(({ code, name }) => ({ value: code, label: name })),
          ]}
          onChange={(event) => {
            setProvince(event.target.value);
            setCity("");
          }}
        />
        {provinces.isError && (
          <ErrorNotice error={provinces.error} onRetry={() => provinces.refetch()} />
        )}
        <SelectField
          label="Kota atau kabupaten"
          required
          value={city}
          disabled={!province || cities.isPending}
          choices={[
            { value: "", label: "Pilih kota atau kabupaten" },
            ...(cities.data ?? []).map(({ code, name }) => ({ value: code, label: name })),
          ]}
          onChange={(event) => setCity(event.target.value)}
        />
        {cities.isError && <ErrorNotice error={cities.error} onRetry={() => cities.refetch()} />}
        <TextField
          label="Kecamatan (opsional)"
          name="districtName"
          maxLength={120}
          defaultValue={profile.districtName ?? ""}
        />
        <TextField
          label="Nama usaha (opsional)"
          name="businessName"
          maxLength={160}
          defaultValue={profile.businessName ?? ""}
        />
        <TextAreaField
          label="Alamat usaha (opsional)"
          name="businessAddress"
          maxLength={500}
          rows={3}
          defaultValue={profile.businessAddress ?? ""}
        />
      </fieldset>
      {invalid && (
        <p role="alert" className="text-danger-strong">
          {invalid}
        </p>
      )}
      {save.error && <ErrorNotice error={save.error} />}
      <Button type="submit" size="lg" busy={save.isPending}>
        Simpan profil
      </Button>
    </form>
  );
}
