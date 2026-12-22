declare namespace Cloudflare {
  interface Env {
    /** Hanya ada di test, diisi vitest.config.ts. */
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
  }
}
