import {
  type CreateUser,
  createUserSchema,
  deviceIdSchema,
  type MeResponse,
  type Page,
  type Role,
  type SessionQuery,
  type SignedInDevice,
  sessionQuerySchema,
  type UpdateUser,
  type User,
  type UserDetail,
  type UserListQuery,
  updateUserSchema,
  userListQuerySchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor, SessionActor } from "../../../kernel/actor";
import { NotFoundError } from "../../../kernel/app-error";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";
import { clearSessionToken, readSessionToken } from "./session-cookie";

export type IdentityServices = {
  listSessions: (
    actor: SessionActor,
    token: string | undefined,
    query: SessionQuery,
  ) => Promise<Page<SignedInDevice>>;
  revokeSession: (actor: SessionActor, token: string | undefined, id: string) => Promise<void>;
  logoutEverywhere: (actor: Actor) => Promise<void>;
  listUsers: (query: UserListQuery) => Promise<Page<User>>;
  getUser: (id: string) => Promise<UserDetail>;
  listRoles: () => Promise<Role[]>;
  createUser: (actor: Actor, input: CreateUser) => Promise<User>;
  updateUser: (actor: Actor, id: string, input: UpdateUser) => Promise<User>;
};

export function createIdentityRoutes(services: (env: Env) => IdentityServices): Hono<HttpEnv> {
  const canManage = requires("users.manage");

  return new Hono<HttpEnv>()
    .get("/me", (c) => {
      const { userId, name, realm, roles = [], permissions, ownPermissions = [] } = c.get("actor");
      const body: MeResponse = {
        data: {
          id: userId,
          name,
          realm,
          roles: [...roles],
          permissions: [...permissions.keys()],
          scopes: Object.fromEntries(permissions),
          ownPermissions: [...ownPermissions],
        },
      };
      return c.json(body);
    })
    .get("/me/sessions", sameActor, validate("query", sessionQuerySchema), async (c) =>
      c.json(
        await services(c.env).listSessions(
          c.get("actor"),
          readSessionToken(c),
          c.req.valid("query"),
        ),
      ),
    )
    .delete("/me/sessions/:id", sameActor, async (c) => {
      const id = deviceIdSchema.safeParse(c.req.param("id"));
      if (!id.success) throw new NotFoundError("Sesi tidak ditemukan atau sudah berakhir.");
      await services(c.env).revokeSession(c.get("actor"), readSessionToken(c), id.data);
      return c.body(null, 204);
    })
    .delete("/me/sessions", sameActor, async (c) => {
      await services(c.env).logoutEverywhere(c.get("actor"));
      clearSessionToken(c);
      return c.body(null, 204);
    })
    .get("/admin/roles", canManage, sameActor, async (c) =>
      c.json({ data: await services(c.env).listRoles() }),
    )
    .get("/admin/users", canManage, sameActor, validate("query", userListQuerySchema), async (c) =>
      c.json(await services(c.env).listUsers(c.req.valid("query"))),
    )
    .get("/admin/users/:id", canManage, sameActor, async (c) =>
      c.json({ data: await services(c.env).getUser(c.req.param("id")) }),
    )
    .post("/admin/users", canManage, sameActor, validate("json", createUserSchema), async (c) => {
      const data = await services(c.env).createUser(c.get("actor"), c.req.valid("json"));
      return c.json({ data }, 201);
    })
    .patch(
      "/admin/users/:id",
      canManage,
      sameActor,
      validate("json", updateUserSchema),
      async (c) => {
        const { id } = c.req.param();
        const data = await services(c.env).updateUser(c.get("actor"), id, c.req.valid("json"));
        return c.json({ data });
      },
    );
}
