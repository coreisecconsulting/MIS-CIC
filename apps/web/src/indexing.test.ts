import { describe, expect, it } from "vitest";
import notFoundPage from "../404.html?raw";
import appPage from "../app.html?raw";
import landingPage from "../index.html?raw";
import headersFile from "../public/_headers?raw";
import robotsFile from "../public/robots.txt?raw";

/** Aturan di `_headers`: baris tanpa indentasi adalah alamat, baris berindentasi adalah header. */
const rules = headersFile
  .split("\n")
  .filter((line) => line.trim() && !line.startsWith("#"))
  .reduce<{ pattern: string; headers: string[] }[]>((list, line) => {
    if (/^\s/.test(line)) list.at(-1)?.headers.push(line.trim());
    else list.push({ pattern: line.trim(), headers: [] });
    return list;
  }, []);
const hidden = rules.filter(({ headers }) =>
  headers.some((header) => /^x-robots-tag/i.test(header)),
);

/** Ditutup sementara, selama rilis terbatas. Pengaturannya `indexed` di scripts/deploy-config.mjs. */
const PRODUCTION = "coreisecconsulting.my.id";
/** Alamat development. Alamat Worker tetap ditutup walau yang dipakai domain sendiri. */
const DOMAIN = "dev.coreisecconsulting.my.id";
const HOST = "core-isec-dashboard-dev.coreisec-consulting.workers.dev";

describe("mesin pencari", () => {
  it("alamat production, development, dan pratinjaunya bertanda noindex", () => {
    expect(hidden).toEqual([
      { pattern: `https://${PRODUCTION}/*`, headers: ["X-Robots-Tag: noindex"] },
      { pattern: `https://${DOMAIN}/*`, headers: ["X-Robots-Tag: noindex"] },
      { pattern: `https://${HOST}/*`, headers: ["X-Robots-Tag: noindex"] },
      { pattern: `https://:version-${HOST}/*`, headers: ["X-Robots-Tag: noindex"] },
    ]);
  });

  it("pengindeksan hanya diatur per alamat, jadi production bisa dibuka lagi tersendiri", () => {
    const everywhere = rules.filter(({ pattern }) => pattern.startsWith("/"));
    expect(everywhere.length).toBeGreaterThan(0);
    expect(everywhere.flatMap(({ headers }) => headers).join()).not.toMatch(/robots/i);
    expect(landingPage).not.toMatch(/noindex/i);
  });

  it("robots.txt tidak memblokir apa pun, supaya noindex bisa dibaca", () => {
    expect(robotsFile).toBe("User-agent: *\nDisallow:\n");
  });

  it("dashboard dan halaman tidak ditemukan tetap noindex di semua lingkungan", () => {
    for (const page of [appPage, notFoundPage])
      expect(page).toContain('<meta name="robots" content="noindex" />');
  });
});
