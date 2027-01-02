/* 입지규제 검토서. 앱이 아는 칸은 채우고, 사람이 정해야 하는 칸은 비워 둡니다.
 * formModel은 화면 미리보기와 한글 파일이 함께 쓰는 내용이고, buildHwp가 양식에 옮겨 적습니다. */
import { REGIONS } from '../config/app.config.js';
import { REGULATIONS, ZONE_PATTERN, ZONE_BROAD } from '../config/regulations.config.js';

const n = (v) => (Math.round(v * 10) / 10).toLocaleString('ko-KR'), uniq = (a) => [...new Set(a.filter(Boolean))];
/* 「국토계획법」 칸에 적을 지역·지구. 나머지는 '다른 법령' 칸으로 갑니다 */
const PLAN = /^(도시지역|관리지역)|(주거|상업|공업|녹지)지역|광로|대로|중로|소로|계획시설|근린공원|소공원|어린이공원|공공공지|주차장|광장|지구단위계획|개발행위허가제한|(경관|고도|방화|방재|보호|취락|개발진흥|특정용도제한|복합용도)지구|시가화조정구역|수산자원보호구역|성장관리/;
/* 띄어 쓴 법령 이름 */
const LAW = Object.fromEntries(['백두대간 보호에 관한 법률', '낙동강수계 물관리 및 주민지원 등에 관한 법률', '문화유산의 보존 및 활용에 관한 법률', '매장유산 보호 및 조사에 관한 법률', '교육환경 보호에 관한 법률', '개발제한구역의 지정 및 관리에 관한 특별조치법', '군사기지 및 군사시설 보호법', '야생생물 보호 및 관리에 관한 법률', '급경사지 재해예방에 관한 법률'].map((s) => [s.replace(/\s/g, ''), s]));
const OWNER = (r) => r.owner === 'private' ? '사유지' : r.ownerName || '';
const yes = (items, id) => ({ hit: 'yes', none: 'no' }[items.find((i) => i.id === id)?.status] || null);

export function formModel(project, result) {
  const rows = [...result.rows].sort((a, b) => a.label.localeCompare(b.label, 'ko', { numeric: true })), demo = project.mode === 'demo', words = (r) => r.label.trim().split(/\s+/), jibun = (r) => words(r).at(-1), region = REGIONS.find((x) => x.id === project.region)?.name || '';
  const places = uniq(rows.map((r) => words(r).slice(0, -1).join(' '))), full = places.map((p) => (demo || REGIONS.some((g) => g.match.test(p)) ? p : `${region} ${p}`)), short = places.map((p) => p.split(' ').filter((w) => !/^(경상북도|경북)$/.test(w)).join(' '));
  const uses = new Map(); for (const r of rows) for (const u of r.uses || []) { if (!uses.has(u.name)) uses.set(u.name, new Set()); uses.get(u.name).add(u.rel); }
  const isPlan = (x) => PLAN.test(x) || ZONE_PATTERN.test(x) || ZONE_BROAD.test(x), rel = (s) => { const t = [s.has('conflict') && '저촉', s.has('touch') && '접합'].filter(Boolean); return t.length && !s.has('in') ? `(${t.join(', ')})` : ''; };
  const plan = [], other = []; for (const [name, s] of uses) { const g = REGULATIONS.find((r) => r.match?.test(name) && !r.not?.test(name)); isPlan(name) ? plan.push(name + rel(s)) : other.push(name + rel(s) + (g ? `<${LAW[g.law] || g.law}>` : '')); }
  const item = (id) => result.items.find((i) => i.id === id), farm = uniq(rows.map((r) => (REGULATIONS.find((g) => g.id === 'farm').jimok.includes(r.jimok) ? r.jimok : '')));
  if (farm.length) other.push(`농지전용 대상(${farm.join(', ')})<농지법>`);
  if (item('buried')?.told === 'yes') other.push('매장유산 유존지역<매장유산 보호 및 조사에 관한 법률>');
  const miss = rows.filter((r) => !r.uses).length, warn = miss ? `※ ${miss}필지 조회 실패, 확인 필요` : '', total = result.total.taken;
  return {
    name: project.name + (demo ? ' (예시 자료)' : ''), place: full.length ? full.join(', ') + ' 일원' : '',
    parcels: rows.map((r) => ({ jibun: places.length > 1 ? words(r).slice(-2).join(' ') : jibun(r), area: n(r.taken), owner: OWNER(r) })), total: n(total),
    site: rows.length ? `${short[0]}\n${jibun(rows[0])}${rows.length > 1 ? `외 ${rows.length - 1}필지` : ''} 일원` : '', jimok: uniq(rows.map((r) => r.jimok)).join(', '), area: `${n(total)}㎡`,
    plan: [plan.join(', '), warn].filter(Boolean).join('\n'), other: [...other, warn].filter(Boolean).join('\n') || '해당 없음',
    checks: { facility: yes(result.items, 'p_facility'), eia: yes(result.items, 'p_eia'), disasterPlan: yes(result.items, 'p_disasterplan'), disaster: yes(result.items, 'p_disaster'), water: yes(result.items, 'waterquality') },
    file: `${project.name.replace(/[^가-힣a-zA-Z0-9_-]+/g, '_').slice(0, 50)}_입지규제_검토서${demo ? '_예시' : ''}`,
  };
}

/* 양식의 칸 순서대로 [묶음, 항목, 값]. 값이 null이면 직접 적을 칸입니다. 화면 미리보기가 씁니다. */
const YN = { yes: '해당', no: '미해당' };
export const formRows = (m) => [
  ['사업 개요', '사업명', m.name], ['사업 개요', '위치', m.place], ['사업 개요', '사업기간', null], ['사업 개요', '사업비', null], ['사업 개요', '거점지구 설정기준', null],
  ['부지 확보 여부', '필지', m.parcels.map((p) => `${p.jibun} · ${p.area}㎡${p.owner ? ` · ${p.owner}` : ''}`).join('\n')], ['부지 확보 여부', '합계 면적', `${m.total}㎡`], ['부지 확보 여부', '시설 구분, 확보면적, 협의여부, 비고', null], ['부지 확보 여부', '시설계획', null],
  ['토지 용도 규제 정보', '소재지', m.site.replace('\n', ' ')], ['토지 용도 규제 정보', '지목', m.jimok || null], ['토지 용도 규제 정보', '면적', m.area], ['토지 용도 규제 정보', '국토계획법 지역·지구', m.plan || null], ['토지 용도 규제 정보', '다른 법령 지역·지구', m.other],
  ['해당 여부', '용도지역 변경', null], ['해당 여부', '도시계획시설 결정', YN[m.checks.facility] || null], ['해당 여부', '지구단위계획 변경', null], ['해당 여부', '생태자연도 등급', null], ['해당 여부', '수질오염총량제', YN[m.checks.water] || null], ['해당 여부', '전략환경영향평가', null], ['해당 여부', '(소규모) 환경영향평가', YN[m.checks.eia] || null], ['해당 여부', '재해영향성검토', YN[m.checks.disasterPlan] || null], ['해당 여부', '(소규모) 재해영향평가', YN[m.checks.disaster] || null],
];

export const ON = '\uf0fe', OFF = '□'; const PARCEL = 6, SHOWN = 3, PITCH = 1432, BODY = 65000;
/* 양식의 표에 내용을 채웁니다. 한글 파일과 인쇄 모양이 함께 씁니다 */
export async function fillForm(m) {
  const [H, { FORM }] = await Promise.all([import('./hwp.js'), import('./form.template.js')]);
  const bin = (k) => Uint8Array.from(atob(FORM[k]), (c) => c.charCodeAt(0)); const recs = H.parseRecords(bin('section'));
  const tb = H.openTable(recs, 1), at = (r, c) => tb.cells.find((x) => x.row === r && x.col === c), heights = [...FORM.heights], need = {}, count = Math.max(1, m.parcels.length), add = count - SHOWN;
  const put = (r, c, v) => { const cell = at(r, c); H.setCell(cell, v); if (cell.rs === 1) { const per = Math.floor((cell.w - 1020) / 1000), lines = String(v).split('\n').reduce((s, t) => s + Math.max(1, Math.ceil([...t].reduce((a, ch) => a + (ch.charCodeAt(0) < 256 ? 0.55 : 1), 0) / per)), 0); need[r] = lines * PITCH + 520; heights[r] = Math.max(heights[r], need[r]); } };
  const mark = (r, v) => H.setCell(at(r, 11), `${v === 'yes' ? ON : OFF} 해당   ${v === 'no' ? ON : OFF} 미해당`);
  put(0, 2, m.name); put(1, 2, m.place); put(5, 3, m.total); put(11, 2, m.site); put(11, 9, m.jimok); put(11, 14, m.area); put(12, 2, m.plan); put(13, 2, m.other);
  mark(15, m.checks.facility); mark(18, m.checks.water); mark(20, m.checks.eia); mark(21, m.checks.disasterPlan); mark(22, m.checks.disaster);
  /* 필지 수만큼 줄을 늘리거나 줄입니다 */
  const line = tb.cells.filter((c) => c.row === PARCEL + 1).map(H.copyCell); tb.cells = tb.cells.filter((c) => c.row <= PARCEL || c.row >= PARCEL + SHOWN); for (const c of tb.cells) if (c.row >= PARCEL + SHOWN) c.row += add;
  for (let i = 1; i < count; i++) tb.cells.push(...line.map((c) => ({ ...H.copyCell(c), row: PARCEL + i })));
  at(4, 0).rs += add; at(5, 13).rs += add; at(PARCEL, 1).rs += add;
  const h = count > SHOWN ? Math.max(1500, Math.min(heights[PARCEL], Math.floor((SHOWN * heights[PARCEL] + 3500) / count))) : count === 1 ? heights[PARCEL] * 2 : heights[PARCEL]; heights.splice(PARCEL, SHOWN, ...Array(count).fill(h));
  m.parcels.forEach((p, i) => { put(PARCEL + i, 2, p.jibun); put(PARCEL + i, 3, p.area); put(PARCEL + i, 8, p.owner); });
  /* 한 쪽을 조금 넘으면 내용보다 높은 칸을 줄여 맞춥니다 */
  let over = heights.reduce((s, v) => s + v, 0) - BODY; const low = [[12 + add, need[12] ?? 2000], [13 + add, need[13] ?? 2000], [3, 2400], [10 + add, 1948]], spare = low.reduce((s, [r, v]) => s + Math.max(0, heights[r] - Math.max(1948, v)), 0);
  if (over > 0 && over <= spare) for (const [r, v] of low) { const cut = Math.min(over, Math.max(0, heights[r] - Math.max(1948, v))); heights[r] -= cut; over -= cut; }
  return { H, bin, recs, tb, heights };
}
export async function buildHwp(m) {
  const { H, bin, recs: blank, tb, heights } = await fillForm(m), recs = H.closeTable(blank, tb, heights, BODY);
  const preview = ['농촌중심지활성화(기초생활거점조성) 입지규제 검토서', m.name, m.place, m.site.replace('\n', ' '), m.area].map((s) => `<${s}>`).join('\r\n');
  return H.buildCfb({ FileHeader: bin('header'), DocInfo: bin('docinfo'), 'BodyText/Section0': H.deflateStored(H.buildRecords(recs)), '\x05HwpSummaryInformation': bin('summary'), PrvImage: bin('image'), PrvText: H.utf16(preview.slice(0, 1000)), 'DocOptions/_LinkDoc': new Uint8Array(524), 'Scripts/DefaultJScript': bin('script'), 'Scripts/JScriptVersion': bin('scriptver') });
}
