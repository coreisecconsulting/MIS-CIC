import {
  type CreateUser,
  createUserSchema,
  type MeResponse,
  type Page,
  type Role,
  type UpdateUser,
  type User,
  type UserListQuery,
  updateUserSchema,
  userListQuerySchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { validate } from "../../../platform/http/validate";
import { clearSessionToken } from "./session-cookie";

export type IdentityServices = {
  logoutEverywhere: (actor: Actor) => Promise<void>;
  listUsers: (query: UserListQuery) => Promise<Page<User>>;
  listRoles: () => Promise<Role[]>;
  createUser: (actor: Actor, input: CreateUser) => Promise<User>;
  updateUser: (actor: Actor, id: string, input: UpdateUser) => Promise<User>;
};

export function createIdentityRoutes(services: (env: Env) => IdentityServices): Hono<HttpEnv> {
  const canManage = requires("users.manage");

  return new Hono<HttpEnv>()
    .get("/me", (c) => {
      const { userId, name, permissions } = c.get("actor");
      const body: MeResponse = { data: { id: userId, name, permissions: [...permissions.keys()] } };
      return c.json(body);
    })
    .delete("/me/sessions", async (c) => {
      await services(c.env).logoutEverywhere(c.get("actor"));
      clearSessionToken(c);
      return c.body(null, 204);
    })
    .get("/admin/roles", canManage, async (c) =>
      c.json({ data: await services(c.env).listRoles() }),
    )
    .get("/admin/users", canManage, validate("query", userListQuerySchema), async (c) =>
      c.json(await services(c.env).listUsers(c.req.valid("query"))),
    )
    .post("/admin/users", canManage, validate("json", createUserSchema), async (c) => {
      const data = await services(c.env).createUser(c.get("actor"), c.req.valid("json"));
      return c.json({ data }, 201);
    })
    .patch("/admin/users/:id", canManage, validate("json", updateUserSchema), async (c) => {
      const { id } = c.req.param();
      const data = await services(c.env).updateUser(c.get("actor"), id, c.req.valid("json"));
      return c.json({ data });
    });
}
