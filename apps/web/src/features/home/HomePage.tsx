import { Link } from "react-router";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useCan, useMe } from "@/session/session";

export default function HomePage() {
  const { data: me } = useMe();
  const can = useCan();
  return (
    <>
      <PageHeader
        title={`Selamat datang, ${me?.name ?? ""}`}
        description="Pilih menu untuk mulai bekerja. Menu yang tampil mengikuti peran Anda."
      />
      <Link className="link inline-flex min-h-11 items-center" to="/app/status">
        Periksa status sistem
      </Link>
      {/* Jalan sementara untuk mencoba T2 di komputer lokal. Diganti menu Konsultan di T3. */}
      {import.meta.env.DEV && can("consultants.manage") && can("consultants.private.read") && (
        <p>
          <Link className="link inline-flex min-h-11 items-center" to="/app/konsultan">
            Coba tambah konsultan (hanya di komputer lokal)
          </Link>
        </p>
      )}
    </>
  );
}
