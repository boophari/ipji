/* 도형 계산. 도형은 [폴리곤[고리[[x,y]]]] 모양이고 첫 고리가 바깥, 나머지는 구멍입니다. */
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

export function signedArea(r) {
  if (r.length < 3) return 0;
  const [ox, oy] = r[0]; let s = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += (p[0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[1] - oy); }
  return s / 2;
}

export function cleanRing(r) {
  const out = [];
  for (const p of r) if (!out.length || Math.hypot(p[0] - out.at(-1)[0], p[1] - out.at(-1)[1]) > 1e-9) out.push(p);
  if (out.length > 2 && Math.hypot(out[0][0] - out.at(-1)[0], out[0][1] - out.at(-1)[1]) < 1e-9) out.pop();
  return out;
}

export const area = (g) => g.reduce((s, poly) => s + poly.reduce((a, r, i) => a + (i ? -1 : 1) * Math.abs(signedArea(r)), 0), 0);

export function bounds(g) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of g) for (const r of poly) for (const [x, y] of r) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  return b;
}
export const unionBounds = (list) => list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
const apart = (a, b) => a[0] >= b[2] || a[2] <= b[0] || a[1] >= b[3] || a[3] <= b[1];

/* 귀 자르기 방식의 삼각분할 */
export function triangulate(ring) {
  const r = cleanRing(ring); if (r.length < 3) return [];
  if (signedArea(r) < 0) r.reverse();
  const ids = r.map((_, i) => i), out = [];
  const [x0, y0, x1, y1] = bounds([[r]]), eps = Math.max(x1 - x0, y1 - y0) ** 2 * 1e-13;
  let guard = r.length * r.length;
  while (ids.length > 3 && guard-- > 0) {
    let cut = false;
    for (let i = 0; i < ids.length; i++) {
      const L = ids.length, ia = ids[(i + L - 1) % L], ib = ids[i], ic = ids[(i + 1) % L], a = r[ia], b = r[ib], c = r[ic], z = cross(a, b, c);
      if (Math.abs(z) <= eps) { ids.splice(i, 1); cut = true; break; }
      if (z < 0) continue;
      if (ids.some((id) => id !== ia && id !== ib && id !== ic && cross(a, b, r[id]) > eps && cross(b, c, r[id]) > eps && cross(c, a, r[id]) > eps)) continue;
      if (ids.some((id) => id !== ia && id !== ib && id !== ic && cross(a, b, r[id]) >= -eps && cross(b, c, r[id]) >= -eps && cross(c, a, r[id]) >= -eps && ![a, b, c].some((q) => q[0] === r[id][0] && q[1] === r[id][1]))) continue;
      out.push([a, b, c]); ids.splice(i, 1); cut = true; break;
    }
    if (!cut) throw new Error('선이 서로 엇갈린 도형이에요.');
  }
  if (ids.length === 3) out.push(ids.map((i) => r[i]));
  return out;
}

/* 볼록한 도형으로 고리를 잘라냅니다 (Sutherland–Hodgman) */
function clipByConvex(ring, convex) {
  let out = ring;
  for (let i = 0; i < convex.length && out.length; i++) {
    const a = convex[i], b = convex[(i + 1) % convex.length], inp = out; out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], dp = cross(a, b, p), dq = cross(a, b, q);
      if (dp >= 0) out.push(p);
      if ((dp >= 0) !== (dq >= 0)) { const f = dp / (dp - dq); out.push([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])]); }
    }
  }
  return out;
}

/* 도형을 부호가 있는 볼록 조각으로 나눕니다. within이 있으면 그 안쪽만 남깁니다. */
export function convexPieces(g, within = null) {
  const cut = (geom) => geom.flatMap((poly) => poly.flatMap((r, i) => triangulate(r).map((t) => ({ t, s: i ? -1 : 1 }))));
  const base = cut(g); if (!within) return base;
  const out = [], w = cut(within);
  for (const a of base) for (const b of w) { const t = cleanRing(clipByConvex(a.t, b.t)); if (t.length > 2 && Math.abs(signedArea(t)) > 1e-9) out.push({ t, s: a.s * b.s }); }
  return out;
}

export const piecesArea = (ps) => Math.max(0, ps.reduce((s, p) => s + p.s * Math.abs(signedArea(p.t)), 0));

/* 조각들과 (아주 복잡할 수도 있는) 도형이 겹치는 면적 */
export function overlapArea(pieces, g) {
  if (!pieces.length) return 0;
  const gb = bounds(g); let sum = 0;
  for (const { t, s } of pieces) {
    if (apart(bounds([[t]]), gb)) continue;
    const conv = signedArea(t) < 0 ? [...t].reverse() : t;
    for (const poly of g) poly.forEach((r, i) => { sum += s * (i ? -1 : 1) * Math.abs(signedArea(clipByConvex(r, conv))); });
  }
  return Math.max(0, sum);
}

export function pointInGeom(p, g) {
  const inRing = (r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  return g.some((poly) => inRing(poly[0]) && !poly.slice(1).some(inRing));
}

export function isSimpleRing(r) {
  for (let i = 0; i < r.length; i++) for (let j = i + 2; j < r.length; j++) {
    if (i === 0 && j === r.length - 1) continue;
    const a = r[i], b = r[i + 1], c = r[j], d = r[(j + 1) % r.length];
    if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return false;
  }
  return true;
}
