/* 토지 화면의 필지별 공시지가 지도. 움직이지 않는 그림이고, 필지를 누르면 상세 창이 열립니다. */
import { MapView } from './map.js';
import { num } from './dom.js';
import { S } from '../core/session.js';
import { hasKey } from '../data/source.vworld.js';
import { pointInGeom } from '../core/geometry.js';
let base = 'Satellite';
export function priceMap(onOpen) {
  const tiles = S.project.mode !== 'demo' && hasKey(), el = document.createElement('div'); el.className = 'pricemap';
  el.innerHTML = `<canvas role="img" aria-label="필지별 공시지가 지도"></canvas>${tiles ? '<div class="bases"><button data-base="Satellite">위성</button><button data-base="Base">일반</button></div><div class="credit">지도: 브이월드</div>' : ''}`;
  const rows = () => S.result.rows, parcels = () => rows().map((r) => r.p);
  const map = new MapView(el.querySelector('canvas'), { still: true, pad: 34,
    onTap: (ll) => { const p = parcels().find((x) => pointInGeom(ll, x.ll)); if (p) onOpen(p.pnu); },
    scene: () => ({ source: S.source, connected: tiles, parcels: [...S.parcels.values()], selected: new Set(rows().map((r) => r.pnu)), boundary: S.project.boundary, drawing: null, overlays: [], labels: new Map(rows().map((r) => [r.pnu, r.price != null ? num(r.price) + '원' : '확인 안 됨'])) }) });
  const press = () => el.querySelectorAll('[data-base]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.base === base));
  map.base = tiles ? base : 'Base'; press(); el.addEventListener('click', (e) => { const b = e.target.closest('[data-base]'); if (b) { base = b.dataset.base; map.setBase(base); press(); } });
  let key = '';
  return { el, refresh() { const k = rows().map((r) => r.pnu).join(); if (k !== key && k) { key = k; map.fit(parcels().map((p) => p.mc)); } map.redraw(); }, destroy: () => map.destroy() };
}
