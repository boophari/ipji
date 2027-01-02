/* 사업 자료의 모양과 버전 올리기.
 * 모양을 바꿀 때는 SCHEMA를 1 올리고 UPGRADES에 한 단계를 추가해주세요. 예전에 저장한 사업도 그대로 열립니다. */
import { fromTM } from '../core/projection.js';
import { LAWS, EXECUTORS, FACILITY } from '../config/laws.config.js';
import { BUILDING_USES } from '../config/building.config.js';
import { PROJECT_TYPES, REGIONS, PHASES, WORKS } from '../config/app.config.js';

export const SCHEMA = 4;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const newProject = (o = {}) => ({
  schema: SCHEMA, id: uid(), mode: 'live', name: '', type: PROJECT_TYPES[0].id, region: REGIONS[0].id, phase: PHASES[0],
  createdAt: Date.now(), updatedAt: Date.now(), selected: [], boundary: null, view: null,
  conditions: { works: [], floorArea: '', siteArea: '', length: '', memo: '', laws: [], exec: '', facility: '', buildArea: '', floors: '', uses: [], use: '' },
  checks: {}, imports: {}, siteMemo: '', summary: null, ...o,
});

const UPGRADES = {
  /* v0.2 → 지금 모양 */
  2: (p) => {
    const old = ['shape', 'cut', 'build', 'road', 'river', 'sewage', 'dig', 'reuse'];
    return newProject({
      name: p.name || '이름 없는 사업', type: (PROJECT_TYPES.find((t) => t.name === p.type) || PROJECT_TYPES[0]).id, region: (REGIONS.find((r) => r.name === p.region) || REGIONS[0]).id, phase: p.phase || PHASES[0],
      selected: (p.selected || []).filter((x) => /^\d{19}$/.test(x)).map((pnu) => ({ pnu, label: pnu })),
      boundary: p.boundary?.[0]?.[0] ? p.boundary[0][0].map(fromTM) : null, view: Array.isArray(p.liveView) ? p.liveView : null,
      conditions: { works: (p.works || []).map((i) => old[i]).filter(Boolean), floorArea: p.floorArea || '', siteArea: '', memo: p.conditions || '' }, siteMemo: p.objectNotes || '',
    });
  },
  /* 3 → 4: 근거 법령을 여러 개 고를 수 있게 바꾸고 굴착 깊이 입력을 없앰. 10m 이상이던 사업은 '굴착' 공사로 남깁니다 */
  3: (p) => { const { law, dig, ...c } = p.conditions || {}, works = Array.isArray(c.works) ? c.works : []; return { ...p, schema: 4, conditions: { ...c, laws: law ? [law] : [], works: Number(dig) >= 10 && !works.includes('dig') ? [...works, 'dig'] : works } }; },
};
export function upgrade(p) {
  if (!p || typeof p !== 'object') throw new Error('사업 자료가 아닙니다.');
  let v = p.schema || 2; if (v > SCHEMA) throw new Error('더 최신 버전의 앱에서 만든 자료입니다. 앱을 업데이트해주세요.');
  while (v < SCHEMA) { p = UPGRADES[v](p); v = p.schema; }
  const base = newProject(), ids = new Set(WORKS.map((w) => w.id));
  const out = { ...base, ...p, conditions: { ...base.conditions, ...p.conditions } };
  out.conditions.works = (Array.isArray(out.conditions.works) ? out.conditions.works : []).filter((w) => ids.has(w));
  for (const [k, ok] of [['laws', LAWS], ['uses', BUILDING_USES]]) out.conditions[k] = (Array.isArray(out.conditions[k]) ? out.conditions[k] : []).filter((x) => ok.some((o) => o.id === x));
  for (const [k, list] of [['exec', EXECUTORS], ['facility', FACILITY]]) if (!list.some((x) => x.id === out.conditions[k])) out.conditions[k] = '';
  out.selected = (Array.isArray(out.selected) ? out.selected : []).filter((s) => /^\d{19}$/.test(s?.pnu)).map((s) => ({ pnu: s.pnu, label: String(s.label || s.pnu) }));
  if (!PROJECT_TYPES.some((t) => t.id === out.type)) out.type = base.type;
  if (!REGIONS.some((t) => t.id === out.region)) out.region = base.region;
  out.id = String(out.id).replace(/[^\w-]/g, '') || uid(); out.name = String(out.name || '이름 없는 사업').slice(0, 80);
  if (!(Array.isArray(out.boundary) && out.boundary.length > 2 && out.boundary.every((p) => Array.isArray(p) && p.every(Number.isFinite)))) out.boundary = null;
  return out;
}

/* v0.2에서 저장한 실제 사업을 한 번만 옮겨옵니다. 예시 자료는 옮기지 않습니다. */
export function readV02() {
  try {
    if (localStorage.getItem('rr3-migrated')) return [];
    const items = JSON.parse(localStorage.getItem('rural-projects-v1') || '[]').filter((p) => p?.data?.mode === 'live');
    const cur = JSON.parse(localStorage.getItem('rural-current-v1') || 'null');
    if (cur?.data?.mode === 'live' && cur.selected?.length && !items.some((p) => p.name === cur.name)) items.push(cur); /* 저장 버튼을 누르지 않은 작업 */
    return items.map(upgrade);
  } catch { return []; }
}
export const markV02 = () => { try { localStorage.setItem('rr3-migrated', '1'); } catch { /* 저장이 막힌 환경 */ } };
