import type { Actor } from "../../kernel/actor";

export type HttpEnv = {
  Bindings: Env;
  Variables: { requestId: string; actor: Actor };
};
