import type { LinkableUser } from "@cic/contracts";
import { useEffect, useId, useRef, useState } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SearchInput } from "@/components/molecules/SearchField";
import { useLinkableUsers } from "../../api";

type Props = {
  selected: LinkableUser | null;
  error: string | undefined;
  /** Null melepas pilihan. */
  onSelect: (user: LinkableUser | null) => void;
};

/**
 * Akun internal tanpa profil. Pengelola memilih sendiri; tidak ada yang dipilihkan dari email.
 *
 * Akun terpilih selalu ada di daftar yang sedang terlihat. Pilihan dilepas begitu pencarian
 * diubah, atau bila daftar terbaru tidak lagi memuat akun itu dengan versi yang sama, supaya
 * akun yang tidak terlihat tidak pernah ikut tersimpan.
 */
export function AccountPicker({ selected, error, onSelect }: Props) {
  const [q, setQ] = useState("");
  const users = useLinkableUsers(q);
  const errorId = useId();
  const select = useRef(onSelect);
  select.current = onSelect;

  const listed =
    !selected ||
    users.data === undefined ||
    users.data.some((user) => user.id === selected.id && user.version === selected.version);
  useEffect(() => {
    if (!listed) select.current(null);
  }, [listed]);

  function search(text: string) {
    select.current(null);
    setQ(text);
  }

  return (
    <fieldset>
      <legend className="mb-1 font-medium">Akun yang ditautkan</legend>
      {/* Enter di pencarian tidak boleh ikut mengirim formulir. */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: hanya mencegat Enter dari isian di dalamnya */}
      <div
        className="mb-2 flex"
        // Langsung saat mengetik, sebelum jeda pencarian selesai.
        onInput={() => onSelect(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      >
        <SearchInput label="Cari nama atau email akun" value={q} onChange={search} />
      </div>
      {users.isPending && <LoadingSkeleton label="Memuat akun…" />}
      {users.isError && <ErrorNotice error={users.error} onRetry={() => users.refetch()} />}
      {users.data?.length === 0 && (
        <p className="text-sm text-ink-soft">
          Tidak ada akun internal tanpa profil yang cocok. Untuk orang baru, pilih Buat akun baru.
        </p>
      )}
      {users.data && users.data.length > 0 && (
        <div className="max-h-52 divide-y divide-line overflow-y-auto rounded-control border border-line-strong px-3">
          {users.data.map((user) => (
            <label key={user.id} className="flex min-h-11 items-center gap-3 py-1.5">
              <input
                type="radio"
                name="linked-account"
                className="size-5 shrink-0 accent-brand"
                checked={user.id === selected?.id}
                // Daftar lama selama pencarian baru dimuat tidak bisa dipilih.
                disabled={users.isPlaceholderData}
                onChange={() => onSelect(user)}
                aria-invalid={Boolean(error)}
                {...(error ? { "aria-describedby": errorId } : {})}
              />
              <span className="min-w-0 break-words">
                {user.name}
                <span className="block text-sm text-ink-soft">
                  {[user.email, user.status === "disabled" && "akun nonaktif"]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </label>
          ))}
        </div>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
