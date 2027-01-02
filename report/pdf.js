/* PDF 조서. 한글 글꼴을 넣지 않아도 깨지지 않도록 A4 종이를 그림으로 그려 담습니다. */
import { COLORS } from '../config/app.config.js';
import { bounds, unionBounds } from '../core/geometry.js';
import { relLabel } from './model.js';
import { mapGeom, toTM } from '../core/projection.js';

const W = 1240, H = 1754, L = 84, R = W - 84, F = 'Pretendard, "Noto Sans KR", "Noto Sans CJK KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const n = (v, d = 1) => typeof v === 'number' ? v.toLocaleString('ko-KR', { maximumFractionDigits: d }) : String(v);

/* 그린 종이(canvas) 목록을 돌려줍니다. 화면 미리보기와 PDF가 같은 그림을 씁니다. */
export function drawPages(m, { project, parcels, overlays }) {
  const pages = []; let x, y;
  const text = (s, px, py, { size = 22, bold = 400, color = '#191f28', align = 'left' } = {}) => { x.font = `${bold} ${size}px ${F}`; x.fillStyle = color; x.textAlign = align; x.fillText(String(s), px, py); };
  const wrap = (s, w, size = 22, bold = 400) => { x.font = `${bold} ${size}px ${F}`; const out = []; for (const line of String(s).split('\n')) { let cur = ''; for (const word of line.split(/(?<= )/)) { if (x.measureText(cur + word).width <= w) { cur += word; continue; } if (cur) { out.push(cur.trimEnd()); cur = ''; } for (const ch of word) { if (x.measureText(cur + ch).width > w && cur) { out.push(cur); cur = ''; } cur += ch; } } out.push(cur.trimEnd()); } return out; };
  const add = (title) => { const c = document.createElement('canvas'); c.width = W; c.height = H; x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); pages.push(c); text(m.title, L, 78, { size: 19, color: '#6b7684' }); if (m.demo) text('예시 자료', R, 78, { size: 19, bold: 700, color: '#d9480f', align: 'right' }); x.fillStyle = '#191f28'; x.fillRect(L, 96, R - L, 2); y = 156; if (title) { text(title, L, y, { size: 34, bold: 700 }); y += 42; } };
  const table = (title, cols, rows, size = 19) => {
    const sum = cols.reduce((s, c) => s + c.w, 0), ws = cols.map((c) => c.w / sum * (R - L));
    const headRow = () => { x.fillStyle = '#f2f4f6'; x.fillRect(L, y, R - L, 44); let px = L; cols.forEach((c, i) => { text(c.t, c.a === 'right' ? px + ws[i] - 10 : px + 10, y + 29, { size, bold: 700, align: c.a || 'left' }); px += ws[i]; }); y += 44; };
    headRow();
    for (const r of rows) {
      const cells = r.map((v, i) => wrap(n(v), ws[i] - 20, size, i === 0 ? 600 : 400)), h = Math.max(...cells.map((c) => c.length)) * (size + 8) + 20;
      if (y + h > H - 130) { add(title + ' (이어서)'); headRow(); }
      let px = L; cells.forEach((lines, i) => { const v = r[i], hot = ['해당', '검토 대상'].includes(v); lines.forEach((s, k) => text(s, cols[i].a === 'right' ? px + ws[i] - 10 : px + 10, y + 10 + (k + 1) * (size + 8) - 7, { size, bold: hot || i === 0 ? 600 : 400, color: hot ? '#c2410c' : '#191f28', align: cols[i].a || 'left' })); px += ws[i]; });
      y += h; x.fillStyle = '#e1e4e8'; x.fillRect(L, y, R - L, 1);
    }
    y += 40;
  };
  const para = (title, body) => { const lines = wrap(body, R - L, 21); if (y + 40 + Math.min(lines.length, 3) * 31 > H - 130) add(''); text(title, L, y, { size: 24, bold: 700 }); y += 36; for (const s of lines) { if (y > H - 130) add(''); text(s, L, y, { size: 21, color: '#333d4b' }); y += 31; } y += 22; };

  /* 1쪽: 결론과 위치도 */
  add(''); y = 170; for (const s of wrap(m.title, R - L, 44, 700).slice(0, 2)) { text(s, L, y, { size: 44, bold: 700 }); y += 58; }
  text(`입지규제·인허가 사전검토 조서   ${m.today}   ${[m.author.team, m.author.name].filter(Boolean).join(' ')}`, L, y, { size: 21, color: '#4e5968' }); y += 50;
  const hot = m.items.filter((i) => i.raw === 'hit'), kpi = [['선택 필지', n(m.total.count) + '필지'], ['편입면적', n(m.total.taken, 0) + '㎡'], ['검토할 항목', hot.length + '건'], ['공시지가 참고금액', m.total.priced ? n(Math.round(m.total.money), 0) + '원' : '확인 안 됨']];
  kpi.forEach(([a, b], i) => { const px = L + i * (R - L) / 4; text(a, px, y, { size: 19, color: '#6b7684' }); text(b, px, y + 40, { size: b.length > 13 ? 23 : 29, bold: 700 }); }); y += 84;
  const mh = 640, sel = new Set(project.selected.map((s) => s.pnu)), chosen = parcels.filter((p) => sel.has(p.pnu)); x.save(); x.beginPath(); x.rect(L, y, R - L, mh); x.clip(); x.fillStyle = '#f1f3ee'; x.fillRect(L, y, R - L, mh);
  if (chosen.length) {
    const b = unionBounds(chosen.map((p) => bounds(p.xy))), s = Math.min((R - L - 160) / (b[2] - b[0] || 1), (mh - 140) / (b[3] - b[1] || 1), 9), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, my = y + mh / 2, q = ([a, c]) => [W / 2 + (a - cx) * s, my - (c - cy) * s];
    const path = (g) => { x.beginPath(); for (const poly of g) for (const r of poly) { r.forEach((p, i) => (i ? x.lineTo(...q(p)) : x.moveTo(...q(p)))); x.closePath(); } };
    for (const p of parcels) { path(p.xy); x.fillStyle = '#fbfbf7'; x.fill('evenodd'); x.strokeStyle = '#b3bbad'; x.lineWidth = 1.2; x.stroke(); }
    for (const o of overlays) for (const g of o.features) { path(g); x.globalAlpha = 0.16; x.fillStyle = o.color; x.fill('evenodd'); x.globalAlpha = 1; x.strokeStyle = o.color; x.lineWidth = 2.5; x.setLineDash([12, 8]); x.stroke(); x.setLineDash([]); }
    for (const p of chosen) { path(p.xy); x.fillStyle = COLORS.select + '4d'; x.fill('evenodd'); x.strokeStyle = COLORS.selectLine; x.lineWidth = 3; x.stroke(); }
    if (project.boundary) { path(mapGeom([[project.boundary]], toTM)); x.strokeStyle = COLORS.boundary; x.lineWidth = 4; x.setLineDash([16, 9]); x.stroke(); x.setLineDash([]); }
    if (chosen.length <= 60) for (const p of chosen) { const g = bounds(p.xy), c = q([(g[0] + g[2]) / 2, (g[1] + g[3]) / 2]), t = p.label.split(' ').at(-1); if ((g[2] - g[0]) * s < 34) continue; x.font = `700 17px ${F}`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#ffffffe0'; x.strokeText(t, c[0], c[1] + 6); x.fillStyle = COLORS.selectText; x.fillText(t, c[0], c[1] + 6); }
    const step = [5, 10, 20, 50, 100, 200, 500, 1000].find((v) => v * s > 80) || 1000; x.fillStyle = '#191f28'; x.fillRect(L + 24, y + mh - 28, step * s, 4); text(step + 'm', L + 24, y + mh - 38, { size: 17, bold: 600 }); text('북 ↑', R - 24, y + 38, { size: 19, bold: 700, align: 'right' });
  }
  x.restore(); y += mh + 32; let kx = L; for (const [c, t] of [[COLORS.select, '선택 필지'], ...(project.boundary ? [[COLORS.boundary, '사업 경계']] : []), ...overlays.map((o) => [o.color, o.name])]) { x.font = `400 18px ${F}`; const w = x.measureText(t).width + 56; if (kx + w > R) { kx = L; y += 30; } x.fillStyle = c; x.fillRect(kx, y - 13, 16, 16); text(t, kx + 24, y, { size: 18 }); kx += w; } y += 52;
  para('검토할 항목', hot.length ? hot.map((i) => i.name).join(', ') : '자동으로 확인된 해당 항목이 없습니다. 직접 확인할 항목은 뒷장에 있습니다.');

  add('사업 개요'); table('사업 개요', [{ t: '항목', w: 24 }, { t: '내용', w: 76 }], m.overview, 20);
  if (y + 60 + m.building.length * 48 > H - 130) add('건축개요'); else { text('건축개요', L, y + 8, { size: 28, bold: 700 }); y += 34; } table('건축개요', [{ t: '항목', w: 24 }, { t: '내용', w: 76 }], m.building, 20);
  if (y > H * 0.5) add('입지규제·인허가 검토'); else { text('입지규제·인허가 검토', L, y + 8, { size: 28, bold: 700 }); y += 34; } table('입지규제·인허가 검토', [{ t: '항목', w: 19 }, { t: '결과', w: 11 }, { t: '판단 근거', w: 28 }, { t: '할 일과 협의 기관', w: 42 }], m.items.map((i) => [i.name, i.status, i.reason + (typeof i.area === 'number' ? ` (겹침 ${n(i.area)}㎡)` : ''), `${i.todo === '-' ? '-' : `${i.todo} [${i.agency}]`}${i.done ? ' · 확인함' : ''}${i.memo ? ' · 메모: ' + i.memo : ''}`]), 17);
  add('토지조서'); table('토지조서', [{ t: '소재지·지번', w: 27 }, { t: '지목', w: 9 }, { t: '용도지역', w: 15 }, { t: '대장(㎡)', w: 11, a: 'right' }, { t: '편입(㎡)', w: 11, a: 'right' }, { t: '소유', w: 9 }, { t: '공시지가', w: 11, a: 'right' }, { t: '참고금액', w: 14, a: 'right' }], [...m.parcels.map((p) => [p.label, p.jimok, p.zone, p.ledger, p.taken, p.owner, p.price, p.money]), [`합계 ${m.total.count}필지`, '', '', m.parcels.every((p) => typeof p.ledger === 'number') ? Math.round(m.total.base * 10) / 10 : '-', Math.round(m.total.taken * 10) / 10, '', '', m.total.priced ? Math.round(m.total.money) : '-']], 17);
  const more = m.items.filter((i) => i.raw !== 'none' && (i.trace !== '-' || i.tasks !== '-')); if (more.length) { add('인허가 판단 과정과 확인 목록'); table('인허가 판단 과정과 확인 목록', [{ t: '항목', w: 18 }, { t: '판단 과정', w: 36 }, { t: '확인 목록', w: 46 }], more.map((i) => [i.name, i.trace, i.tasks]), 17); }
  const uses = new Map(); for (const u of m.uses) uses.set(u.label, [...(uses.get(u.label) || []), u.rel === relLabel.in ? u.name : `${u.name}(${u.rel})`]); if (uses.size) { add('필지별 토지이용계획'); table('필지별 토지이용계획', [{ t: '소재지·지번', w: 30 }, { t: '지역·지구', w: 70 }], [...uses].map(([a, b]) => [a, b.join(', ')]), 17); }
  if (m.siteMemo) para('현장 메모', m.siteMemo);
  para('유의사항', m.notices.map((s) => '· ' + s).join('\n'));
  pages.forEach((c, i) => { x = c.getContext('2d'); x.fillStyle = '#e1e4e8'; x.fillRect(L, H - 84, R - L, 1); text(`${m.app} · 사전검토용이며 공식 판정이 아닙니다`, L, H - 50, { size: 17, color: '#6b7684' }); text(`${i + 1} / ${pages.length}`, R, H - 50, { size: 17, color: '#6b7684', align: 'right' }); });
  return pages;
}

const B = (s) => new TextEncoder().encode(s);
export async function buildPdf(pages) {
  const objs = [], kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  objs.push([B('<< /Type /Catalog /Pages 2 0 R >>')], [B(`<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`)]);
  for (const [i, c] of pages.entries()) {
    const jpg = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9))).arrayBuffer()), id = 3 + i * 3, s = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
    objs.push([B(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`)], [B(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`), jpg, B('\nendstream')], [B(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`)]);
  }
  const parts = [B('%PDF-1.4\n%\u00e2\u00e3\n')], off = []; let pos = parts[0].length; const push = (a) => { parts.push(a); pos += a.length; };
  objs.forEach((o, i) => { off.push(pos); push(B(`${i + 1} 0 obj\n`)); o.forEach(push); push(B('\nendobj\n')); });
  const start = pos; push(B(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`));
  const out = new Uint8Array(pos); let p = 0; for (const a of parts) { out.set(a, p); p += a.length; } return out;
}
