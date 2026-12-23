import { Switch } from "@/components/atoms/Switch";
import { useToast } from "@/components/molecules/Toast";
import {
  isActorMismatch,
  MISMATCH_MESSAGE,
  ownProblem,
  useOwnProfile,
  useOwnProfileWrite,
} from "./api";

/** Sakelar Bersedia di header (K-02). Tidak tampil tanpa profil atau bila profilnya terarsip. */
export default function AvailabilitySwitch() {
  const profile = useOwnProfile();
  const toast = useToast();
  const write = useOwnProfileWrite(() => toast(MISMATCH_MESSAGE));
  if (!profile.isSuccess || !profile.data || profile.data.archivedAt) return null;
  const { version, isAvailable } = profile.data;

  async function change(next: boolean) {
    try {
      await write.mutateAsync({ kind: "availability", input: { version, isAvailable: next } });
      if (!write.isCurrent()) return;
      toast(
        next ? "Anda bersedia menerima proyek baru." : "Anda tidak muncul di pilihan proyek baru.",
      );
    } catch (error) {
      if (!isActorMismatch(error) && write.isCurrent()) toast(ownProblem(error));
    }
  }

  return (
    <Switch
      label="Bersedia menerima proyek baru"
      text={isAvailable ? "Bersedia" : "Tidak bersedia"}
      checked={isAvailable}
      disabled={write.isPending}
      onChange={change}
    />
  );
}
