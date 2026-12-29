/* 좌표 변환. 화면과 무관한 순수 계산입니다. */
const R = 6378137, RAD = Math.PI / 180;

/* 경위도 → EPSG:5179 (미터). 면적 계산용 */
export function toTM([lon, lat]) {
  const e2 = 0.0066943800229, ep = e2 / (1 - e2), k = 0.9996;
  const f = lat * RAD, l = (lon - 127.5) * RAD, s = Math.sin(f), c = Math.cos(f), t = Math.tan(f) ** 2, C = ep * c * c, A = c * l, N = R / Math.sqrt(1 - e2 * s * s);
  const M = (q) => R * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * q - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * q) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * q) - 35 * e2 ** 3 / 3072 * Math.sin(6 * q));
  return [
    1000000 + k * N * (A + (1 - t + C) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * C - 58 * ep) * A ** 5 / 120),
    2000000 + k * (M(f) - M(38 * RAD) + N * Math.tan(f) * (A * A / 2 + (5 - t + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * t + t * t + 600 * C - 330 * ep) * A ** 6 / 720)),
  ];
}

/* EPSG:5179 → 경위도 */
export function fromTM([x, y]) {
  let lon = 127.5 + (x - 1000000) / 90000, lat = 38 + (y - 2000000) / 111000;
  for (let i = 0; i < 6; i++) {
    const a = toTM([lon, lat]), dx = x - a[0], dy = y - a[1];
    if (Math.abs(dx) + Math.abs(dy) < 1e-4) break;
    const q = toTM([lon + 1e-5, lat]), r = toTM([lon, lat + 1e-5]);
    const j00 = (q[0] - a[0]) * 1e5, j10 = (q[1] - a[1]) * 1e5, j01 = (r[0] - a[0]) * 1e5, j11 = (r[1] - a[1]) * 1e5, det = j00 * j11 - j01 * j10;
    lon += (dx * j11 - dy * j01) / det; lat += (dy * j00 - dx * j10) / det;
  }
  return [lon, lat];
}

/* 경위도 ↔ 웹 메르카토르 (지도 그리기용) */
export const HALF = Math.PI * R;
export const toMerc = ([lon, lat]) => [R * lon * RAD, R * Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2))];
export const fromMerc = ([x, y]) => [x / R / RAD, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / RAD];
export const mapGeom = (g, fn) => g.map((poly) => poly.map((ring) => ring.map(fn)));
