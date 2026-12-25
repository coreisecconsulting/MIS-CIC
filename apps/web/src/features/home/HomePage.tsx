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
      {/* Sementara, sampai menu Klien ada bersama daftarnya di P4-05. */}
      {can("clients.manage", "all") && (
        <p>
          <Link className="link inline-flex min-h-11 items-center" to="/app/klien">
            Tambah klien
          </Link>
        </p>
      )}
      <Link className="link inline-flex min-h-11 items-center" to="/app/status">
        Periksa status sistem
      </Link>
    </>
  );
}
