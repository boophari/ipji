/* 예시 자료: 인터넷이나 인증키 없이 앱을 둘러볼 때 씁니다. 모두 지어낸 땅입니다. */
import { newProject } from './project.js';
import { makeParcel } from './parsers.js';
import { area } from '../core/geometry.js';
import { fromTM, toTM } from '../core/projection.js';

const O = toTM([128.6005, 36.4005]);
const at = (x, y) => fromTM([O[0] + x, O[1] + y]);
const KINDS = ['전', '답', '대', '임야', '도로', '답', '대', '전'];
const PRICE = { 전: 41200, 답: 38500, 대: 126000, 임야: 9800, 도로: 21400 };
let parcels = null, facts = null;

function build() {
  parcels = []; facts = new Map();
  const cols = 9, rows = 7, X = [0], Y = [0];
  for (let i = 0; i < cols; i++) X.push(X[i] + [46, 38, 52, 41, 12, 48, 36, 55, 43][i]);
  for (let j = 0; j < rows; j++) Y.push(Y[j] + [34, 41, 10, 37, 44, 32, 39][j]);
  const w = (i, j) => [X[i] + Math.sin(i * 1.7 + j) * 3 + j * 1.6, Y[j] + Math.cos(i + j * 1.3) * 2.6];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const road = i === 4 || j === 2, n = j * cols + i, kind = road ? '도로' : (i > 6 && j > 3 ? '임야' : KINDS[(i * 3 + j * 5) % 8 === 4 ? 0 : (i * 3 + j * 5) % 8]);
    const ring = [w(i, j), w(i + 1, j), w(i + 1, j + 1), w(i, j + 1)].map(([x, y]) => at(x, y));
    const pnu = '4799925021' + '1' + String(100 + n).padStart(4, '0') + String(n % 4).padStart(4, '0');
    const bun = `${100 + n}${n % 4 ? '-' + (n % 4) : ''}`;
    const p = makeParcel(pnu, `예시군 예시면 예시리 ${bun}`, kind, [[ring]]); parcels.push(p);
    const uses = [];
    const add = (name, rel = 'in') => uses.push({ name, rel, date: '예시' });
    add(kind === '임야' ? '보전관리지역' : i < 3 ? '농림지역' : i < 6 ? '계획관리지역' : '생산관리지역');
    if (i < 3 && !road && kind !== '대') add('농업진흥구역'); else if (i === 3) add('농업진흥구역', 'touch');
    if (kind === '임야') add('준보전산지');
    if (j >= 5 && i >= 2 && i <= 5) add('상대보호구역');
    if (j === 0) add('소하천구역', i % 2 ? 'conflict' : 'touch');
    if (i === 4) add('중로2류(폭 15m~20m)', 'conflict');
    if (j < 4) add('가축사육제한구역');
    const own = road ? ['public', '군유지'] : n % 11 === 3 ? ['national', '국유지'] : n % 13 === 6 ? ['private', '법인'] : ['private', '개인'];
    facts.set(pnu, { landuse: uses, ledger: { jimok: kind, area: Math.round(area(p.xy)), owner: own[0], ownerName: own[1], date: '예시' }, price: { value: PRICE[kind] + (n * 370) % 5200, year: '예시' } });
  }
}
const ready = () => { if (!parcels) build(); };
const wait = (v) => new Promise((r) => setTimeout(() => r(v), 60));
const rect = (x0, y0, x1, y1) => [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [O[0] + x, O[1] + y])]];
const LAYERS = { LT_C_AGRIXUE101: [rect(-20, -10, 139, 260)], LT_C_UO101: [rect(88, 164, 236, 260)] };

export const demoSource = {
  id: 'demo', label: '예시', hasTiles: false, minZoom: 0,
  home: () => { const c = at(190, 118); return [c[0], c[1], 18.1]; },
  async search(q) { ready(); const s = q.replace(/\s/g, ''); return wait(parcels.filter((p) => p.label.replace(/\s/g, '').includes(s)).slice(0, 20).map((p) => ({ label: p.label, lon: p.ll[0][0][0][0], lat: p.ll[0][0][0][1], pnu: p.pnu }))); },
  async parcelsInBox() { ready(); return { parcels, skipped: 0 }; },
  async parcelByPnu(pnu) { ready(); const p = parcels.find((x) => x.pnu === pnu); if (!p) throw new Error('예시 필지가 아닙니다.'); return p; },
  async layer(id) { return wait(LAYERS[id] || []); },
  landuse: async (pnu) => { ready(); return wait(facts.get(pnu).landuse); },
  ledger: async (pnu) => { ready(); return wait(facts.get(pnu).ledger); },
  price: async (pnu) => { ready(); return wait(facts.get(pnu).price); },
};

/* 예시 사업. 인증키를 쓸 수 없는 체험 화면과 시험에서만 씁니다 */
export const demoProject = () => newProject({ mode: 'demo', name: '예시면 기초생활거점조성사업', selected: [47, 48, 38].map((n) => ({ pnu: '47999250211' + String(100 + n).padStart(4, '0') + String(n % 4).padStart(4, '0'), label: '예시리' })), conditions: { works: ['build', 'road'], floorArea: '980', siteArea: '', length: '', memo: '', laws: ['balance', 'life', 'rural'], exec: 'local', facility: 'no', buildArea: '620', floors: '2', uses: ['5', '11'], use: '' } });
