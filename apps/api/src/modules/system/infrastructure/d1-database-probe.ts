import type { DatabaseProbe } from "../application/ports";

export class D1DatabaseProbe implements DatabaseProbe {
  constructor(private readonly db: D1Database) {}

  async ping(): Promise<void> {
    await this.db.prepare("SELECT 1").first();
  }
}
