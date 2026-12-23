// Membuat ulang apps/web/src/features/landing/assets/indonesia-provinces.svg dari geoBoundaries.
// Tanpa dependency. Pakai: node convert.mjs <geoBoundaries-IDN-ADM1_simplified.geojson> <keluaran.svg>
// Langkah dan sumber data: INDONESIA_MAP.md di folder ini.
import fs from "node:fs";

const [source, target] = process.argv.slice(2);
if (!source || !target) throw new Error("Pakai: node convert.mjs <geojson> <svg>");

// Kotak gambar sama dengan peta prototipe (992 x 376); proyeksi ekuirektangular, disetel agar
// siluetnya berimpit dengan prototipe.
const WIDTH = 992;
const HEIGHT = 376;
const X0 = -2041.497;
const Y0 = 135.902;
const SX = 21.49;
const SY = 21.5;
// Penyederhanaan Douglas–Peucker dalam piksel, dan pulau lebih kecil dari ini (piksel persegi) dibuang.
const TOLERANCE = 0.6;
const MIN_AREA = 1.5;

// ISO 3166-2 -> kode wilayah dua digit Kemendagri (kolom provinces.code) dan nama Indonesia.
// Batas data tahun 2017 (34 provinsi). Provinsi hasil pemekaran 2022 memakai bentuk induknya.
const PROVINCES = {
  "ID-AC": ["11", "Aceh"],
  "ID-SU": ["12", "Sumatera Utara"],
  "ID-SB": ["13", "Sumatera Barat"],
  "ID-RI": ["14", "Riau"],
  "ID-JA": ["15", "Jambi"],
  "ID-SS": ["16", "Sumatera Selatan"],
  "ID-BE": ["17", "Bengkulu"],
  "ID-LA": ["18", "Lampung"],
  "ID-BB": ["19", "Kepulauan Bangka Belitung"],
  "ID-KR": ["21", "Kepulauan Riau"],
  "ID-JK": ["31", "DKI Jakarta"],
  "ID-JB": ["32", "Jawa Barat"],
  "ID-JT": ["33", "Jawa Tengah"],
  "ID-YO": ["34", "DI Yogyakarta"],
  "ID-JI": ["35", "Jawa Timur"],
  "ID-BT": ["36", "Banten"],
  "ID-BA": ["51", "Bali"],
  "ID-NB": ["52", "Nusa Tenggara Barat"],
  "ID-NT": ["53", "Nusa Tenggara Timur"],
  "ID-KB": ["61", "Kalimantan Barat"],
  "ID-KT": ["62", "Kalimantan Tengah"],
  "ID-KS": ["63", "Kalimantan Selatan"],
  "ID-KI": ["64", "Kalimantan Timur"],
  "ID-KU": ["65", "Kalimantan Utara"],
  "ID-SA": ["71", "Sulawesi Utara"],
  "ID-ST": ["72", "Sulawesi Tengah"],
  "ID-SN": ["73", "Sulawesi Selatan"],
  "ID-SG": ["74", "Sulawesi Tenggara"],
  "ID-GO": ["75", "Gorontalo"],
  "ID-SR": ["76", "Sulawesi Barat"],
  "ID-MA": ["81", "Maluku"],
  "ID-MU": ["82", "Maluku Utara"],
  "ID-PA": ["91", "Papua"],
  "ID-PB": ["92", "Papua Barat"],
};
// Kode provinsi 2022 yang wilayahnya ada di dalam bentuk 2017.
const ALSO = {
  91: "93 94 95", // Papua Selatan, Papua Tengah, Papua Pegunungan
  92: "96", // Papua Barat Daya
};

const project = ([lon, lat]) => [X0 + lon * SX, Y0 - lat * SY];

function area(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(sum / 2);
}

function centroid(ring) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += f;
    cx += (ring[j][0] + ring[i][0]) * f;
    cy += (ring[j][1] + ring[i][1]) * f;
  }
  return [cx / (3 * a), cy / (3 * a)];
}

function simplify(points) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy) || 1e-9;
    let far = 0;
    let index = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * points[i][0] - dx * points[i][1] + bx * ay - by * ax) / length;
      if (d > far) {
        far = d;
        index = i;
      }
    }
    if (far > TOLERANCE && index > 0) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// Cincin tertutup dipotong di titik terjauh dari awal, lalu kedua bagiannya disederhanakan.
function simplifyRing(ring) {
  let split = 0;
  let far = -1;
  for (let i = 1; i < ring.length - 1; i++) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > far) {
      far = d;
      split = i;
    }
  }
  return [...simplify(ring.slice(0, split + 1)).slice(0, -1), ...simplify(ring.slice(split))];
}

const round = (n) => String(Math.round(n * 10) / 10);
const data = JSON.parse(fs.readFileSync(source, "utf8"));
const shapes = data.features.map((feature) => {
  const entry = PROVINCES[feature.properties.shapeISO];
  if (!entry) throw new Error(`Kode tidak dikenal: ${feature.properties.shapeISO}`);
  const polygons =
    feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  let d = "";
  let largest = [];
  let largestArea = 0;
  for (const polygon of polygons) {
    // Hanya cincin luar; lubang tidak terlihat di ukuran ini.
    const ring = polygon[0].map(project);
    const size = area(ring);
    if (size > largestArea) {
      largestArea = size;
      largest = ring;
    }
    if (size < MIN_AREA) continue;
    const points = simplifyRing(ring);
    if (points.length < 4) continue;
    d += `M${points
      .slice(0, -1)
      .map(([x, y]) => `${round(x)},${round(y)}`)
      .join("L")}Z`;
  }
  const [code, name] = entry;
  const label = centroid(largest).map((n) => Math.round(n));
  return { code, name, d, label };
});
shapes.sort((a, b) => a.code.localeCompare(b.code));

const lines = shapes.map(({ code, name, d, label }) => {
  const also = ALSO[code] ? ` data-also="${ALSO[code]}"` : "";
  return `<path data-code="${code}"${also} data-name="${name}" data-label="${label.join(",")}" d="${d}"/>`;
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<!-- Batas provinsi Indonesia 2017 (34 provinsi). Data: geoBoundaries gbOpen IDN ADM1, ID IDN-ADM1-65028918, dari OpenStreetMap. (c) OpenStreetMap contributors. Berkas ini adalah turunan basis data berlisensi Open Database License 1.0, https://opendatacommons.org/licenses/odbl/1-0/ . Cara membuat ulang: docs/07-prototype/indonesia-map/INDONESIA_MAP.md -->
<title>Provinsi Indonesia</title>
${lines.join("\n")}
</svg>
`;
fs.writeFileSync(target, svg);
console.log(`${shapes.length} provinsi, ${Buffer.byteLength(svg)} byte`);
