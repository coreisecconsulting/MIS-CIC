import { Link } from "react-router";
import { PageHeader } from "../../components/PageHeader";

export default function HomePage() {
  return (
    <>
      <PageHeader
        title="Beranda"
        description="Kerangka aplikasi sudah berjalan. Fitur muncul di menu setelah selesai dibangun."
      />
      <Link className="link inline-flex min-h-11 items-center" to="/app/status">
        Periksa status sistem
      </Link>
    </>
  );
}
