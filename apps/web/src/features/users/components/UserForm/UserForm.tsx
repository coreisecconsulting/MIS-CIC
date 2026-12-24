import { createUserSchema, type User, updateUserSchema } from "@cic/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { CheckboxGroup, SelectField, TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { applyServerErrors } from "@/lib/form-errors";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useRoles, useSaveUser } from "../../api";

type Props = { user: User | null; onClose: () => void };
type Values = { name: string; email: string; roleIds: string[]; status: User["status"] };

const createForm = createUserSchema.extend({ status: updateUserSchema.shape.status });

/** Dipasang di layar yang ber-`key` pengguna dan izinnya, supaya isiannya tidak terbawa ke akun lain. */
export function UserForm({ user, onClose }: Props) {
  const roles = useRoles();
  const save = useSaveUser(user?.id ?? null);
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(createForm),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      roleIds: user?.roles.map((role) => role.id) ?? [],
      status: user?.status ?? "active",
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async ({ name, email, roleIds, status }) => {
    setProblem(null);
    try {
      await save.mutateAsync(
        user ? { name, roleIds, status, version: user.version } : { name, email, roleIds },
      );
      if (!save.isCurrent()) return;
      toast(user ? "Perubahan disimpan." : "Pengguna ditambahkan.");
      onClose();
    } catch (error) {
      // Formulirnya ikut dibuang saat akun berganti, jadi alasannya disampaikan lewat toast.
      if (isActorMismatch(error)) {
        toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
        return;
      }
      setProblem(applyServerErrors(form, error));
    }
  });

  return (
    <Dialog title={user ? "Ubah pengguna" : "Tambah pengguna"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <TextField
          label="Nama lengkap"
          autoComplete="off"
          error={errors.name?.message}
          {...form.register("name")}
        />
        <TextField
          label="Email Google"
          type="email"
          autoComplete="off"
          readOnly={user !== null}
          hint={user ? "Email tidak bisa diubah." : "Orang ini masuk memakai akun Google tersebut."}
          error={errors.email?.message}
          {...form.register("email")}
        />
        {roles.isError && <ErrorNotice error={roles.error} onRetry={() => roles.refetch()} />}
        {roles.data && (
          <CheckboxGroup
            label="Peran"
            choices={roles.data.map(({ id, name }) => ({ value: id, label: name }))}
            error={errors.roleIds?.message}
            {...form.register("roleIds")}
          />
        )}
        {user && (
          <SelectField
            label="Status"
            hint="Pengguna nonaktif langsung keluar dan tidak bisa masuk lagi."
            choices={[
              { value: "active", label: "Aktif" },
              { value: "disabled", label: "Nonaktif" },
            ]}
            error={errors.status?.message}
            {...form.register("status")}
          />
        )}
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={save.isPending} disabled={!roles.data}>
            Simpan
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
