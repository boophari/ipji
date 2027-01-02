/* 입지규제 검토서를 종이 모양으로 그리기. 한글 파일에 넣는 표(fillForm)를 그대로 읽어 그리므로 내용이 서로 어긋나지 않습니다.
 * 아래 모양 값은 한글 양식에서 옮긴 것입니다. (글자 모양 번호 → 크기·굵기, 문단 모양 번호 → 정렬, 테두리 번호 → 선과 바탕) */
import { fillForm, ON, OFF } from './form.js';
const CHAR = { 7: [1300, 700], 8: [1600, 400], 11: [1100, 700], 12: [300, 700], 14: [300, 400], 15: [800, 700], 21: [1000, 400] };
const ALIGN = { 11: 'left', 20: 'center', 21: 'left', 22: 'center', 23: 'left', 25: 'center', 26: 'right' };
/* [왼쪽, 오른쪽, 위, 아래] 1은 굵은 선, 0은 가는 선, null은 없음 */
const EDGE = { 6: [1, 0, 1, 0], 7: [0, 0, 1, 0], 8: [0, 1, 1, 0], 9: [0, 0, 0, 0], 10: [0, 1, 0, 0], 11: [0, 0, 0, 0], 12: [1, 0, 0, 0], 13: [1, 0, 0, 1], 14: [0, 1, 0, 0], 15: [0, 1, 0, 1], 16: [0, 0, 0, 1], 17: [0, 0, 0, 1], 18: [null, null, 1, 1] }, GRAY = new Set([6, 7, 9, 12, 13, 14, 16]);
const W = 1240, PAGE = [59528, 84186], K = W / PAGE[0], H = Math.round(PAGE[1] * K), TOP = 7085, LEFT = 5669, FONT = '"Malgun Gothic", Pretendard, "Noto Sans KR", "Noto Sans CJK KR", "Apple SD Gothic Neo", sans-serif';

export async function drawForm(m) {
  const { H: hwp, recs, tb, heights } = await fillForm(m), { u16, u32, TAG } = hwp, pages = []; let x;
  const page = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); pages.push(c); };
  const font = ([s, b]) => { x.font = `${b} ${s * K}px ${FONT}`; };
  const lines = (cell) => {
    const out = []; let p = null;
    for (const r of cell.recs) { if (r.t === TAG.para) out.push(p = { align: ALIGN[u16(r.b, 8)] || 'left', look: CHAR[21], s: '' }); else if (r.t === TAG.shape) p.look = CHAR[u32(r.b, 4)] || [1100, 400]; else if (r.t === TAG.text) for (let i = 0; i + 1 < r.b.length; i += 2) { const k = u16(r.b, i); if (k >= 32) p.s += String.fromCharCode(k); } }
    const w = (cell.w - 1020) * K;
    /* 띄어쓰기 없는 짧은 제목이 조금 넘치면 줄을 바꾸지 않고 글자를 줄여 맞춥니다 */
    return out.flatMap((p) => { font(p.look); const full = x.measureText(p.s.trim()).width, room = (cell.w - 400) * K; if (!p.s.trim().includes(' ') && full > w && full < w * 1.6) { const fit = Math.min(1, room / full); return [{ ...p, s: p.s.trim(), align: 'center', look: [p.look[0] * fit, p.look[1]] }]; } font(p.look); const ls = []; let cur = ''; for (const word of p.s.split(/(?<= )/)) { if (x.measureText((cur + word).trimEnd()).width <= w) { cur += word; continue; } if (cur) { ls.push(cur); cur = ''; } for (const ch of word) { if (cur && x.measureText(cur + ch).width > w) { ls.push(cur); cur = ''; } cur += ch; } } ls.push(cur); return ls.map((s) => ({ ...p, s })); });
  };
  const pitch = (l) => l.look[0] * 1.35 * K;
  const cellAt = (cell, px, py, h, withText) => {
    const id = u16(cell.recs[0].b, 32), w = cell.w * K, e = EDGE[id] || [0, 0, 0, 0]; if (GRAY.has(id)) { x.fillStyle = '#e5e5e5'; x.fillRect(px, py, w, h); }
    x.strokeStyle = '#191f28'; [[px, py, px, py + h], [px + w, py, px + w, py + h], [px, py, px + w, py], [px, py + h, px + w, py + h]].forEach((q, i) => { if (e[i] == null) return; x.lineWidth = e[i] ? 2.6 : 1; x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q[2], q[3]); x.stroke(); });
    if (!withText) return; const ls = lines(cell), total = ls.reduce((s, l) => s + pitch(l), 0); let y = py + (h - total) / 2;
    for (const l of ls) {
      font(l.look); const s = l.s.trimEnd(), size = l.look[0] * K, tw = x.measureText(s.replaceAll(ON, OFF)).width; let qx = l.align === 'center' ? px + (w - tw) / 2 : l.align === 'right' ? px + w - 510 * K - tw : px + 510 * K; const by = y + pitch(l) / 2 + size * 0.36; x.textAlign = 'left'; x.fillStyle = '#191f28';
      for (const part of s.split(new RegExp(`([${ON}${OFF}])`))) { if (part === ON || part === OFF) { const d = size * 0.78, bw = x.measureText(OFF).width, bx = qx + (bw - d) / 2, bt = by - d * 0.92; x.lineWidth = 1.6; x.strokeRect(bx, bt, d, d); if (part === ON) { x.lineWidth = 3; x.beginPath(); x.moveTo(bx + d * 0.2, bt + d * 0.5); x.lineTo(bx + d * 0.43, bt + d * 0.75); x.lineTo(bx + d * 0.84, bt + d * 0.22); x.stroke(); } qx += bw; } else { x.fillText(part, qx, by); qx += x.measureText(part).width; } }
      y += pitch(l);
    }
  };
  page(); const title = hwp.openTable(recs, 0).cells[0]; cellAt(title, (PAGE[0] - title.w) / 2 * K, TOP * K, title.h * K, true);
  /* 글이 칸보다 길면 줄을 키우고, 한 쪽을 넘으면 줄 단위로 다음 쪽에 이어 그립니다 */
  const hs = heights.map((h) => h * K); for (const c of tb.cells) if (c.rs === 1 && c.row !== FORMGAP(tb)) hs[c.row] = Math.max(hs[c.row], lines(c).reduce((s, l) => s + pitch(l), 0) + 282 * K);
  const xs = (cell) => LEFT * K + tb.cells.filter((c) => c.row <= cell.row && c.row + c.rs > cell.row && c.col < cell.col).reduce((s, c) => s + c.w, 0) * K;
  const bottom = H - TOP * K; let y = TOP * K + title.h * K + 700 * K;
  for (let from = 0; from < hs.length;) {
    let to = from, h = 0; while (to < hs.length && (to === from || y + h + hs[to] <= bottom)) h += hs[to++];
    const top = (r) => y + hs.slice(from, r).reduce((s, v) => s + v, 0);
    for (const c of tb.cells) { const a = Math.max(from, c.row), b = Math.min(to, c.row + c.rs); if (a < b) cellAt(c, xs(c), top(a), top(b) - top(a), c.row >= from); }
    from = to; if (from < hs.length) { page(); y = TOP * K; }
  }
  return pages;
}
/* 부지 표와 시설계획 사이의 좁은 빈 줄 */
const FORMGAP = (tb) => tb.cells.find((c) => c.col === 0 && c.cs === 2 && c.rs === 1)?.row - 1;
