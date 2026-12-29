/* 실제 자료: 브이월드. source.demo.js와 같은 함수들을 갖고 있어 화면은 둘을 구별하지 않습니다. */
import { REGIONS } from '../config/app.config.js';
import { TEAM_KEY } from '../config/team-key.js';
import { RUNTIME } from './runtime.js';
import { webCall, webTile } from './vworld.web.js';
import { parseSearch, parseParcels, parseLayer, parseLanduse, parseLedger, parsePrice, apiError } from './parsers.js';

const team = RUNTIME === 'web' ? TEAM_KEY.trim() : '';
let key = team;
export const setKey = (k) => { key = k || team; };
export const usesTeamKey = () => !!team && key === team;
export const hasKey = () => !!key;
export const canConnect = () => RUNTIME !== 'preview';

/* 한꺼번에 너무 많이 부르지 않도록 줄을 세웁니다 */
const lanes = { data: { n: 0, max: 4, q: [] }, tile: { n: 0, max: 6, q: [] } };
function queue(lane, job) {
  const L = lanes[lane];
  return new Promise((ok, no) => {
    const run = () => { L.n++; job().then(ok, no).finally(() => { L.n--; L.q.shift()?.(); }); };
    L.n < L.max ? run() : L.q.push(run);
  });
}

async function call(op, params, { useKey = key, blob = false, tries = 2 } = {}) {
  if (!canConnect()) throw new Error('이 화면에서는 실제 자료를 볼 수 없습니다. PC에서는 시작 파일로, 휴대폰에서는 설치한 앱으로 열어주세요.');
  const once = RUNTIME === 'web' ? () => (blob ? webTile(params, useKey) : webCall(op, params, useKey)) : async () => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Rural-App': '3' }, body: JSON.stringify({ op, key: useKey, params }), signal: ctl.signal, cache: 'no-store' });
      if (blob && r.ok) return await createImageBitmap(await r.blob());
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) { const e = apiError('', j?.message || '브이월드가 응답하지 않습니다.'); e.retry = r.status >= 500 || r.status === 429; throw e; }
      return j;
    } catch (e) {
      if (e.name === 'AbortError' || e instanceof TypeError) { const x = new Error('인터넷 연결을 확인해주세요.'); x.retry = true; throw x; }
      throw e;
    } finally { clearTimeout(t); }
  };
  return queue(blob ? 'tile' : 'data', async () => {
    for (let i = 1; ; i++) { try { return await once(); } catch (e) { if (!e.retry || i >= tries) throw e; await new Promise((r) => setTimeout(r, 700 * i)); } }
  });
}
const box = (b) => `BOX(${b.map((v) => v.toFixed(7)).join(',')})`;

async function pages(op, params, parse, limit = 5) {
  const first = parse(await call(op, { ...params, page: '1' })), all = [first];
  if (first.pages > limit) throw new Error('범위가 너무 넓습니다. 지도를 조금 더 확대해주세요.');
  for (let p = 2; p <= first.pages; p++) all.push(parse(await call(op, { ...params, page: String(p) })));
  return all;
}

export const vworldSource = {
  id: 'live', label: '브이월드', hasTiles: true, minZoom: 16.5,
  async test(candidate) { const items = parseSearch(await call('search', { query: '대구광역시 중구 동인동1가 2-1' }, { useKey: candidate, tries: 1 }), REGIONS); return items.length > 0 || true; },
  async search(q) { return parseSearch(await call('search', { query: q }), REGIONS); },
  async parcelsInBox(b) {
    const got = await pages('parcelsInBox', { geomFilter: box(b) }, parseParcels, 3);
    return { parcels: got.flatMap((g) => g.parcels).filter((p) => REGIONS.some((r) => p.pnu.startsWith(r.id))), skipped: got.reduce((s, g) => s + g.skipped, 0) };
  },
  async parcelByPnu(pnu) { const r = parseParcels(await call('parcelByPnu', { attrFilter: 'pnu:=:' + pnu })); const p = r.parcels.find((x) => x.pnu === pnu); if (!p) throw new Error('지적도에서 이 필지를 찾지 못했습니다.'); return p; },
  async layer(id, b) { return (await pages('layer', { data: id, geomFilter: box(b) }, parseLayer)).flatMap((g) => g.features); },
  landuse: async (pnu) => parseLanduse(await call('landuse', { pnu })),
  ledger: async (pnu) => parseLedger(await call('ledger', { pnu })),
  price: async (pnu) => parsePrice(await call('price', { pnu })),
  tile: (layer, z, x, y) => call('tile', { layer, z: String(z), x: String(x), y: String(y), ext: layer === 'Satellite' ? 'jpeg' : 'png' }, { blob: true, tries: 1 }),
};
