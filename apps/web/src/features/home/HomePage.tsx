import { Link } from "react-router";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useMe } from "@/session/session";

export default function HomePage() {
  const { data: me } = useMe();
  return (
    <>
      <PageHeader
        title={`Selamat datang, ${me?.name ?? ""}`}
        description="Pilih menu untuk mulai bekerja. Menu yang tampil mengikuti peran Anda."
      />
      <Link className="link inline-flex min-h-11 items-center" to="/app/status">
        Periksa status sistem
      </Link>
    </>
  );
}
