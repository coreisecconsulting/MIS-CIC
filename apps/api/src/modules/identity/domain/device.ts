// Simpan hanya nama yang dikenali. User-Agent dapat dipalsukan.
const browsers = [
  ["Edge", /Edg(?:e|A|iOS)?\//i],
  ["Opera", /OPR\//i],
  ["Samsung Internet", /SamsungBrowser\//i],
  ["Firefox", /(?:Firefox|FxiOS)\//i],
  ["Chrome", /(?:Chrome|CriOS)\//i],
  ["Safari", /Version\/.*Safari\//i],
] as const;
const systems = [
  ["Android", /Android/i],
  ["iOS", /iPhone|iPod/i],
  ["iPadOS", /iPad/i],
  ["Windows", /Windows NT/i],
  ["ChromeOS", /CrOS/i],
  ["macOS", /Macintosh|Mac OS X/i],
  ["Linux", /Linux/i],
] as const;

function identify(text: string, choices: readonly (readonly [string, RegExp])[]) {
  return choices.find(([name, pattern]) => text === name || pattern.test(text))?.[0] ?? null;
}

export function describeDevice(value: string | null) {
  const text = value?.slice(0, 512) ?? "";
  const [browser, os] = text.startsWith("cic:") ? text.slice(4).split("|") : [text, text];
  return { browser: identify(browser ?? "", browsers), os: identify(os ?? "", systems) };
}

export function deviceSummary(raw: string | null) {
  const { browser, os } = describeDevice(raw);
  return browser || os ? `cic:${browser ?? ""}|${os ?? ""}` : null;
}
