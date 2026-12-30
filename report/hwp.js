/* 한글(.hwp 5.0) 파일 읽고 쓰기. 입지규제 검토서 양식의 칸을 채우는 데 필요한 만큼만 다룹니다. (외부 라이브러리 없음) */
const enc16 = (s) => { const o = new Uint8Array(s.length * 2), v = new DataView(o.buffer); for (let i = 0; i < s.length; i++) v.setUint16(i * 2, s.charCodeAt(i), true); return o; };
const join = (ps) => { const o = new Uint8Array(ps.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of ps) { o.set(p, i); i += p.length; } return o; };
const dv = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
export const u16 = (b, o, v) => v === undefined ? dv(b).getUint16(o, true) : dv(b).setUint16(o, v, true);
export const u32 = (b, o, v) => v === undefined ? dv(b).getUint32(o, true) : dv(b).setUint32(o, v >>> 0, true);
export const TAG = { para: 66, text: 67, shape: 68, line: 69, ctrl: 71, cell: 72, table: 77 };

/* 본문 기록: { t 종류, l 깊이, b 내용 } */
export function parseRecords(d) {
  const out = []; let i = 0;
  while (i < d.length) { const v = u32(d, i); i += 4; let n = v >>> 20; if (n === 4095) { n = u32(d, i); i += 4; } out.push({ t: v & 1023, l: (v >>> 10) & 1023, b: d.slice(i, i + n) }); i += n; }
  return out;
}
export const buildRecords = (rs) => join(rs.flatMap(({ t, l, b }) => { const big = b.length >= 4095, h = new Uint8Array(big ? 8 : 4); u32(h, 0, t | l << 10 | (big ? 4095 : b.length) << 20); if (big) u32(h, 4, b.length); return [h, b]; }));

/* 표 하나를 칸 단위로 나눔. 칸: { col, row, cs, rs, w, h, recs } */
export function openTable(recs, nth) {
  const at = recs.map((r, i) => (r.t === TAG.table ? i : -1)).filter((i) => i >= 0)[nth]; let ctrl = at; while (recs[ctrl].t !== TAG.ctrl) ctrl--;
  const cells = []; let i = at + 1;
  for (; i < recs.length && recs[i].l >= recs[at].l; i++) { const r = recs[i]; if (r.t === TAG.cell && r.l === recs[at].l) cells.push({ col: u16(r.b, 8), row: u16(r.b, 10), cs: u16(r.b, 12), rs: u16(r.b, 14), w: u32(r.b, 16), h: u32(r.b, 20), recs: [] }); cells.at(-1).recs.push(r); }
  return { ctrl, at, end: i, cells };
}
export const copyCell = (c) => ({ ...c, recs: c.recs.map((r) => ({ ...r, b: r.b.slice() })) });
export const cellText = (c) => c.recs.filter((r) => r.t === TAG.text).map((r) => { let s = ''; for (let i = 0; i + 1 < r.b.length; i += 2) { const k = u16(r.b, i); if (k !== 13) s += String.fromCharCode(k); } return s; }).join('\n');
/* 칸의 글을 바꿈. 글꼴과 문단 모양은 원래 칸의 것을 따르고, 줄 배치 정보는 지워 한글이 열 때 다시 계산하게 합니다 */
export function setCell(c, value) {
  const lines = String(value ?? '').replace(/[\x00-\x09\x0b-\x1f]/g, ' ').split('\n'), head = c.recs[0], para = c.recs.find((r) => r.t === TAG.para), shape = c.recs.find((r) => r.t === TAG.shape), out = [head];
  lines.forEach((s, i) => {
    const h = para.b.slice(); u32(h, 0, s.length + 1 + (i === lines.length - 1 ? 0x80000000 : 0)); u32(h, 4, 0); u16(h, 12, 1); u16(h, 14, 0); u16(h, 16, 0); out.push({ t: TAG.para, l: para.l, b: h });
    if (s) out.push({ t: TAG.text, l: para.l + 1, b: enc16(s + '\r') });
    out.push({ t: TAG.shape, l: para.l + 1, b: shape.b.slice(0, 8) });
  });
  u16(head.b, 0, lines.length); c.recs = out;
}
/* 바꾼 칸들로 표를 다시 씀. heights는 줄마다의 높이. */
export function closeTable(recs, tb, heights, bodyHeight) {
  const cells = [...tb.cells].sort((a, b) => a.row - b.row || a.col - b.col), rows = heights.length, sum = (a, n) => heights.slice(a, a + n).reduce((s, v) => s + v, 0);
  for (const c of cells) { const b = c.recs[0].b; u16(b, 8, c.col); u16(b, 10, c.row); u16(b, 12, c.cs); u16(b, 14, c.rs); u32(b, 16, c.w); u32(b, 20, sum(c.row, c.rs)); }
  const old = recs[tb.at].b, n = u16(old, 4), t = new Uint8Array(old.length + (rows - n) * 2); t.set(old.subarray(0, 18)); u16(t, 4, rows);
  for (let r = 0; r < rows; r++) u16(t, 18 + r * 2, cells.filter((c) => c.row === r).length);
  t.set(old.subarray(18 + n * 2), 18 + rows * 2);
  const ctrl = recs[tb.ctrl].b.slice(), total = sum(0, rows), same = u32(ctrl, 20) === total; u32(ctrl, 20, total);
  if (total > bodyHeight) u32(ctrl, 4, u32(ctrl, 4) & ~1); /* 한 쪽을 넘으면 '글자처럼 취급'을 풀어 다음 쪽으로 이어지게 함 */
  const before = recs.slice(0, tb.ctrl);
  if (!same) { let p = before.length - 1; while (before[p].t !== TAG.para) p--; const h = before[p].b.slice(); u16(h, 16, 0); before[p] = { ...before[p], b: h }; for (let i = before.length - 1; i > p; i--) if (before[i].t === TAG.line) before.splice(i, 1); }
  return [...before, { ...recs[tb.ctrl], b: ctrl }, ...recs.slice(tb.ctrl + 1, tb.at), { ...recs[tb.at], b: t }, ...cells.flatMap((c) => c.recs), ...recs.slice(tb.end)];
}

/* 압축하지 않은 덩어리로 담는 deflate. 한글은 압축된 본문만 읽으므로 형식만 맞춥니다 */
export function deflateStored(d) {
  const out = []; for (let i = 0; i < d.length || !i; i += 65535) { const p = d.subarray(i, i + 65535), h = new Uint8Array(5); h[0] = i + 65535 >= d.length ? 1 : 0; u16(h, 1, p.length); u16(h, 3, ~p.length & 65535); out.push(h, p); } return join(out);
}

/* 여러 자료를 담는 복합 파일(CFB) 쓰기. files: { '폴더/이름': 내용 } */
export function buildCfb(files) {
  const FREE = 0xffffffff, END = 0xfffffffe, S = 512, nodes = [{ name: 'Root Entry', type: 5, kids: [] }], dir = new Map();
  for (const [path, data] of Object.entries(files)) {
    const parts = path.split('/'), name = parts.pop(); let up = nodes[0];
    for (const p of parts) { let d = dir.get(p); if (!d) { d = { name: p, type: 1, kids: [] }; dir.set(p, d); nodes.push(d); up.kids.push(d); } up = d; }
    const f = { name, type: 2, kids: [], data }; nodes.push(f); up.kids.push(f);
  }
  const idx = new Map(nodes.map((n, i) => [n, i])), cmp = (a, b) => a.name.length - b.name.length || (a.name.toUpperCase() < b.name.toUpperCase() ? -1 : 1);
  /* 이름 순서의 균형 나무. 가장 깊은 줄만 빨강으로 칠해 규칙(검정 수가 같음)을 지킵니다 */
  const tree = (list, depth, full) => { if (!list.length) return FREE; const m = list.length >> 1, n = list[m]; n.red = depth === full; n.left = tree(list.slice(0, m), depth + 1, full); n.right = tree(list.slice(m + 1), depth + 1, full); return idx.get(n); };
  for (const n of nodes) { const k = n.kids.length; n.child = tree([...n.kids].sort(cmp), 0, k > 1 && Math.log2(k + 1) % 1 ? Math.floor(Math.log2(k)) : -1); }
  const sectors = [], fat = [], put = (b) => { if (!b.length) return END; const first = sectors.length, n = Math.ceil(b.length / S); for (let i = 0; i < n; i++) { const s = new Uint8Array(S); s.set(b.subarray(i * S, (i + 1) * S)); sectors.push(s); fat.push(i === n - 1 ? END : first + i + 1); } return first; };
  const mini = [], mfat = [];
  for (const n of nodes) if (n.type === 2) {
    if (n.data.length >= 4096) n.start = put(n.data);
    else if (!n.data.length) n.start = END;
    else { n.start = mini.length; const c = Math.ceil(n.data.length / 64); for (let i = 0; i < c; i++) { const s = new Uint8Array(64); s.set(n.data.subarray(i * 64, (i + 1) * 64)); mini.push(s); mfat.push(i === c - 1 ? END : mini.length); } }
  }
  const list = (a, pad) => { const n = Math.ceil(a.length / 128) * 128, b = new Uint8Array(n * 4); for (let i = 0; i < n; i++) u32(b, i * 4, i < a.length ? a[i] : pad); return b; };
  const mb = join(mini); nodes[0].start = put(mb); nodes[0].size = mb.length; const mf = list(mfat, FREE), mfStart = put(mf);
  const D = new Uint8Array(Math.ceil(nodes.length / 4) * S); for (let i = 0; i < D.length / 128; i++) { u32(D, i * 128 + 68, FREE); u32(D, i * 128 + 72, FREE); u32(D, i * 128 + 76, FREE); }
  nodes.forEach((n, i) => { const o = i * 128; D.set(enc16(n.name), o); u16(D, o + 64, n.name.length * 2 + 2); D[o + 66] = n.type; D[o + 67] = n.red ? 0 : 1; u32(D, o + 68, n.left ?? FREE); u32(D, o + 72, n.right ?? FREE); u32(D, o + 76, n.child); u32(D, o + 116, n.type === 1 ? 0 : n.start); u32(D, o + 120, n.size ?? n.data?.length ?? 0); });
  const dStart = put(D); let nf = 1; while (nf * 128 < sectors.length + nf) nf++; if (nf > 109) throw new Error('파일이 너무 큽니다.');
  const fStart = sectors.length; for (let i = 0; i < nf; i++) fat.push(0xfffffffd); put(new Uint8Array(0)); const F = list(fat, FREE);
  const H = new Uint8Array(S); H.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); u16(H, 24, 0x3e); u16(H, 26, 3); u16(H, 28, 0xfffe); u16(H, 30, 9); u16(H, 32, 6); u32(H, 44, nf); u32(H, 48, dStart); u32(H, 56, 4096); u32(H, 60, mfStart); u32(H, 64, mf.length / S); u32(H, 68, END);
  for (let i = 0; i < 109; i++) u32(H, 76 + i * 4, i < nf ? fStart + i : FREE);
  return join([H, ...sectors, F]);
}
export const utf16 = enc16;
