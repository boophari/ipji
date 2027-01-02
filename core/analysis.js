/* 검토 결과 계산. 입력을 받아 결과만 돌려주는 순수 함수라 화면이나 저장 방식이 바뀌어도 그대로 쓸 수 있습니다. */
import { REGULATIONS, ZONE_PATTERN, ZONE_BROAD } from '../config/regulations.config.js';
import { PERMITS } from '../config/permits.config.js';
import { area, convexPieces, piecesArea, overlapArea } from './geometry.js';

export const STATUS = {
  hit: { label: '해당', tone: 'warn', rank: 0 },
  touch: { label: '맞닿음', tone: 'mid', rank: 1 },
  ask: { label: '정보 필요', tone: 'mid', rank: 2 },
  fail: { label: '조회 실패', tone: 'bad', rank: 3 },
  manual: { label: '직접 확인', tone: 'info', rank: 4 },
  none: { label: '지정 없음', tone: 'ok', rank: 5 },
};

/* 필지별 면적과 토지 정보를 한 줄로 정리 */
export function buildRows(parcels, info, boundary) {
  return parcels.map((p) => {
    const full = area(p.xy); let pieces, geomIn;
    try { pieces = convexPieces(p.xy, boundary); geomIn = boundary ? Math.min(full, piecesArea(pieces)) : full; }
    catch { pieces = []; geomIn = boundary ? 0 : full; }
    let ratio = full ? geomIn / full : 0; if (ratio > 0.995) ratio = 1;
    const i = info.get(p.pnu) || {}, led = i.ledger?.data || null, price = i.price?.data || null;
    const ledgerArea = led?.area || null, base = ledgerArea ?? full, taken = ratio >= 1 ? base : Math.round(base * ratio * 10) / 10; /* 조서에 적히는 자리수로 맞춰 합계가 어긋나지 않게 합니다 */
    return { p, pnu: p.pnu, label: p.label, pieces, full, geomIn, ratio, ledgerArea, base, taken, left: base - taken,
      jimok: led?.jimok || p.jimok || '', owner: led?.owner || null, ownerName: led?.ownerName || '', price: price?.value ?? null, priceYear: price?.year || '',
      zones: zoneOf(i.landuse?.data), uses: i.landuse?.data || null, info: i };
  });
}

function zoneOf(uses) {
  if (!uses) return [];
  const on = uses.filter((u) => u.rel !== 'touch').map((u) => u.name.replace(/\s/g, ''));
  const exact = [...new Set(on.map((x) => x.match(ZONE_PATTERN)?.[0]).filter(Boolean))];
  return exact.length ? exact : [...new Set(on.filter((x) => ZONE_BROAD.test(x)))];
}

const DRAWN = '도면에서 겹침';
function evalRegulation(reg, rows, layers, answer) {
  const found = [], why = new Set(); let missing = 0, overlap = 0, hasOverlap = false;
  const drawn = layers.get(reg.id) || null;
  for (const r of rows) {
    let rel = null; const names = new Set();
    if (reg.match) for (const u of r.uses || []) {
      if (!reg.match.test(u.name) || (reg.not && reg.not.test(u.name))) continue;
      names.add(u.name); if (u.rel !== 'touch') rel = 'hit'; else rel ??= 'touch';
    }
    if (reg.jimok?.includes(r.jimok)) { rel = 'hit'; names.add('지목 ' + r.jimok); }
    if (reg.owner?.includes(r.owner)) { rel = 'hit'; names.add(r.ownerName); }
    let a = 0;
    if (drawn?.ok) {
      hasOverlap = true;
      for (const g of drawn.features) a += overlapArea(r.pieces, g);
      a = Math.min(a, r.geomIn);
      if (a > Math.max(1, r.geomIn * 0.01)) { overlap += a; if (rel !== 'hit') { rel = 'hit'; names.add(DRAWN); } } else a = 0;
    }
    if (rel) { found.push({ pnu: r.pnu, label: r.label, rel, names: [...names], area: a }); names.forEach((x) => why.add(x)); }
    const src = reg.info === 'ledger' ? (r.owner ? true : false) : !!r.uses?.length && !(reg.jimok && !r.jimok);
    if (!src) missing++;
  }
  let status;
  if (found.some((f) => f.rel === 'hit')) status = 'hit';
  else if (!reg.auto) status = drawn?.ok ? 'none' : { yes: 'hit', no: 'none' }[answer] || 'manual';
  else if (missing) status = 'fail';
  else if (found.length) status = 'touch';
  else status = 'none';
  const told = !reg.auto && !drawn?.ok && !found.some((f) => f.rel === 'hit') && (answer === 'yes' || answer === 'no') ? answer : null, onlyJimok = status === 'hit' && reg.jimokName && [...why].every((x) => x.startsWith('지목 '));
  const names = [...why].sort((a, b) => (a === DRAWN) - (b === DRAWN));
  const reason = {
    hit: told ? '직접 확인한 결과 해당합니다.' : names.join(', ') + (onlyJimok && reg.jimokNote ? '. ' + reg.jimokNote : ''),
    touch: [...why].join(', ') + '과 경계가 맞닿아 있습니다.',
    fail: `${missing}필지의 자료를 받지 못해 판단하지 않았습니다.`,
    manual: reg.manualNote || '자동으로 확인할 수 없는 항목입니다.',
    none: told ? '직접 확인한 결과 해당하지 않습니다.' : drawn?.imported && !reg.auto ? '넣은 자료와 겹치지 않습니다.' : (reg.noneNote || (reg.owner ? '토지대장에 국공유지가 없습니다.' : '토지이용계획에 지정이 없습니다.')),
  }[status];
  return { ...reg, name: onlyJimok ? reg.jimokName : reg.name, kind: 'reg', told, status, reason, found, missing, overlap: hasOverlap && overlap > 0 ? overlap : null, source: drawn?.imported ? drawn.source : null };
}

export function analyze({ parcels, info, layers, boundary, conditions, answers = {} }) {
  const rows = buildRows(parcels, info, boundary);
  const taken = rows.reduce((s, r) => s + r.taken, 0), siteArea = Number(conditions.siteArea) || taken;
  const regs = REGULATIONS.map((r) => evalRegulation(r, rows, layers, answers[r.id]));
  const zones = {}; let zoneMissing = 0;
  for (const r of rows) { if (!r.zones.length) zoneMissing++; for (const z of r.zones) zones[z] = (zones[z] || 0) + r.taken; }
  const hit = new Set(regs.filter((r) => r.status === 'hit').map((r) => r.id));
  const dig = conditions.dig === '' || conditions.dig == null ? null : Number(conditions.dig);
  const known = (v) => (v && v !== 'unknown' ? v : ''), scale = taken ? siteArea / taken : 1, regOf = (id) => regs.find((r) => r.id === id);
  const ctx = {
    area: siteArea, length: Number(conditions.length) || 0, works: new Set(conditions.works), dig, has: (id) => hit.has(id), nameOf: (id) => regOf(id)?.name || id,
    law: known(conditions.law), exec: known(conditions.exec), facility: known(conditions.facility),
    zones: zoneMissing ? {} : Object.fromEntries(Object.entries(zones).map(([z, a]) => [z, a * scale])),
    statusOf: (id) => regOf(id)?.status,
    farm: (() => { const kinds = REGULATIONS.find((r) => r.id === 'farm').jimok, on = rows.filter((r) => kinds.includes(r.jimok)); return { area: on.reduce((s, r) => s + r.taken, 0) * scale, kinds: [...new Set(on.map((r) => r.jimok))], count: on.length, missing: rows.filter((r) => !r.jimok).length, zoned: regOf('farm').found.some((f) => f.rel === 'hit' && f.names.some((x) => !x.startsWith('지목 '))) }; })(),
    forest: rows.filter((r) => r.jimok === '임야').reduce((s, r) => s + r.taken, 0) * scale,
    areaOf: (id) => { const r = regOf(id), on = new Set(r.found.filter((f) => f.rel === 'hit').map((f) => f.pnu)); return (r.overlap ?? rows.filter((x) => on.has(x.pnu)).reduce((s, x) => s + x.taken, 0)) * scale; },
  };
  const permits = PERMITS.map((p) => ({ ...p, kind: 'permit', found: [], overlap: null, ...p.check(ctx) }));
  /* 규제 목록에 없는 지정도 숨기지 않고 따로 모읍니다 */
  const other = new Map();
  for (const r of rows) for (const u of r.uses || []) {
    if (ZONE_PATTERN.test(u.name) || ZONE_BROAD.test(u.name) || REGULATIONS.some((g) => g.match?.test(u.name) && !g.not?.test(u.name))) continue;
    if (!other.has(u.name)) other.set(u.name, new Set()); other.get(u.name).add(r.label);
  }
  const priced = rows.filter((r) => r.price != null);
  const items = rows.length ? [...regs, ...permits] : [];
  const count = (s) => items.filter((i) => i.status === s).length;
  return { rows, items, zones, zoneMissing, other: [...other].map(([name, s]) => ({ name, parcels: [...s] })),
    total: { count: rows.length, taken, siteArea, base: rows.reduce((s, r) => s + r.base, 0), left: rows.reduce((s, r) => s + r.left, 0), priced: priced.length, money: priced.reduce((s, r) => s + r.taken * r.price, 0) },
    counts: Object.fromEntries(Object.keys(STATUS).map((s) => [s, count(s)])) };
}
