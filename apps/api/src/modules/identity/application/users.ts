import type { CreateUser, UpdateUser, User, UserDetail } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, NotFoundError, ValidationError } from "../../../kernel/app-error";
import { normalizeEmail } from "../domain/email";
import type { UserRepository } from "./ports";

type Dependencies = { users: UserRepository; newId: () => string; now: () => number };

async function pickRoles(users: UserRepository, roleIds: string[]) {
  const wanted = new Set(roleIds);
  const roles = (await users.listRoles()).filter((role) => wanted.has(role.id));
  if (roles.length !== wanted.size) throw new ValidationError({ roleIds: "Peran tidak dikenal." });
  return roles;
}

const sameRoles = (user: User, roleIds: string[]) =>
  user.roles.length === roleIds.length && user.roles.every((role) => roleIds.includes(role.id));

export function createCreateUser({ users, newId, now }: Dependencies) {
  return async (actor: Actor, input: CreateUser): Promise<User> => {
    const roles = await pickRoles(users, input.roleIds);
    const user = {
      id: newId(),
      name: input.name,
      email: input.email,
      status: "active" as const,
      version: 1,
    };
    await users.insert(
      {
        ...user,
        emailNormalized: normalizeEmail(input.email),
        roleIds: roles.map((role) => role.id),
      },
      actor,
      now(),
    );
    return { ...user, roles, lastLoginAt: null };
  };
}

export function createGetUser({ users }: Pick<Dependencies, "users">) {
  return async (id: string): Promise<UserDetail> => {
    const user = await users.findDetail(id);
    if (!user) throw new NotFoundError("Pengguna ini tidak ditemukan.");
    return user;
  };
}

export function createUpdateUser({ users, now }: Omit<Dependencies, "newId">) {
  return async (actor: Actor, id: string, input: UpdateUser): Promise<User> => {
    const current = await users.findById(id);
    if (!current) throw new NotFoundError("Pengguna ini tidak ditemukan.");
    const roles = await pickRoles(users, input.roleIds);
    const roleIds = roles.map((role) => role.id);

    // Dengan begini selalu ada satu orang yang masih bisa mengatur pengguna.
    if (id === actor.userId && (input.status !== "active" || !sameRoles(current, roleIds))) {
      throw new BusinessRuleError(
        "Anda tidak bisa mengubah peran atau menonaktifkan akun sendiri. Minta Super Admin lain.",
      );
    }

    const user = {
      id,
      name: input.name,
      email: current.email,
      status: input.status,
      version: input.version + 1,
    };
    await users.update(
      { ...user, emailNormalized: normalizeEmail(current.email), roleIds },
      input.version,
      actor,
      now(),
    );
    return { ...user, roles, lastLoginAt: current.lastLoginAt };
  };
}
