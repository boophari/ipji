/* 필지 선택 */
import { esc, m2, num, icon, actions, toast, busy, sheet, ask } from '../dom.js';
import { MapView } from '../map.js';
import { S, subscribe, toggleParcel, parcelAt, addParcels, selectByArea, clearSelection, clearBoundary, isSelected, missingShapes, loadSelected, touch } from '../../core/session.js';
import { REGULATIONS } from '../../config/regulations.config.js';
import { REGIONS } from '../../config/app.config.js';
import { hasKey } from '../../data/source.vworld.js';
import { mapGeom, fromTM, toMerc } from '../../core/projection.js';

const cache = new WeakMap(), merc = (g) => { let v = cache.get(g); if (!v) cache.set(g, v = mapGeom(g, (p) => toMerc(fromTM(p)))); return v; };
const shown = new Set(['farm', 'school', 'heritage']); let base = 'Base';

export function overlays(ids) {
  return REGULATIONS.filter((r) => ids.has(r.id)).flatMap((r) => { const f = S.project.imports[r.id]?.features || S.layers.get(r.id)?.features; return f?.length ? [{ id: r.id, name: r.name, color: r.color, features: f }] : []; });
}

export function mapTab(root, tab, go) {
  const live = S.project.mode !== 'demo', off = live && !hasKey(); let drawing = null, seq = 0, msg = '', dead = false;
  root.innerHTML = `<div class="mapwrap"><div class="mapbox"><canvas aria-label="필지 선택 지도"></canvas><form class="search" role="search">${icon('search')}<input id="q" type="search" enterkeyhint="search" aria-label="지번 검색" placeholder="${live ? '지번 검색 (예: 의성읍 후죽리 123)' : '지번 검색 (예: 예시리 147)'}" autocomplete="off"></form><div class="credit" ${live && !off ? '' : 'hidden'}>지도: 브이월드</div><div class="maptip" role="status"></div>
    <div class="tools"><button data-act="draw" aria-pressed="false" aria-label="영역을 그려서 선택" title="영역 그리기">${icon('draw')}</button><button data-act="layers" aria-label="지도 종류와 규제 표시" title="지도 표시">${icon('layers')}</button><button data-act="fit" aria-label="선택한 필지으로 이동" title="선택한 필지으로">${icon('fit')}</button><button class="zoom" data-act="in" aria-label="확대">${icon('plus')}</button><button class="zoom" data-act="out" aria-label="축소">${icon('minus')}</button></div></div><section class="panel" aria-label="선택한 필지"></section></div>`;
  const canvas = root.querySelector('canvas'), panel = root.querySelector('.panel'), tip = root.querySelector('.maptip');
  const map = new MapView(canvas, {
    onTap: async (ll) => {
      if (drawing) { drawing.push(ll); map.redraw(); draw(); return; }
      if (off) return go('settings');
      const p = parcelAt(ll); if (p) return toggleParcel(p);
      if (live && map.zoom < S.source.minZoom) { map.zoomAt(17.5); toast('지도를 확대했습니다. 필지를 눌러주세요.'); } else toast(live ? '필지를 불러오는 중입니다. 잠시 뒤 다시 눌러주세요.' : '여기에는 필지가 없습니다.');
    },
    onMove: () => { S.project.view = map.view(); touch(); load(); },
    scene: () => ({ source: S.source, connected: hasKey(), parcels: [...S.parcels.values()], selected: new Set(S.project.selected.map((s) => s.pnu)), boundary: S.project.boundary, drawing, overlays: overlays(shown).map((o) => ({ ...o, features: o.features.map(merc) })) }),
  });
  map.base = base;
  const chosen = () => S.project.selected.map((s) => S.parcels.get(s.pnu)).filter(Boolean);
  async function load() {
    if (off) return tips(); const my = ++seq;
    if (map.zoom < S.source.minZoom) { msg = '지도를 확대하면 필지가 보입니다'; return tips(); }
    if (map.w < 10) return; msg = '필지를 불러오는 중입니다'; if (live) tips();
    try { const r = await S.source.parcelsInBox(map.box()); if (dead || my !== seq) return; msg = r.skipped ? `모양이 잘못된 필지 ${r.skipped}개는 빠졌습니다` : ''; addParcels(r.parcels); } catch (e) { if (dead || my !== seq) return; msg = e.message; }
    tips();
  }
  const tips = () => { const t = drawing ? (drawing.length < 3 ? '지도를 눌러 점을 찍어주세요' : '점을 더 찍거나 완료를 눌러주세요') : msg || (S.project.selected.length ? '' : '사업에 들어갈 필지를 눌러주세요'); tip.innerHTML = t && !off ? `<span>${esc(t)}</span>` : ''; };
  function draw() {
    if (dead) return; canvas.classList.toggle('draw', !!drawing); root.querySelector('[data-act=draw]').setAttribute('aria-pressed', !!drawing); tips();
    if (drawing) { panel.innerHTML = `<div class="sum"><div><strong>사업 경계를 그려주세요</strong><span class="small">경계와 겹치는 부분만 편입면적으로 계산합니다</span></div></div><div class="acts"><button class="btn soft" data-act="undo" ${drawing.length ? '' : 'disabled'}>마지막 점 지우기</button><div class="pair"><button class="btn soft" data-act="cancel">취소</button><button class="btn" data-act="finish" ${drawing.length > 2 ? '' : 'disabled'}>완료</button></div></div>`; return; }
    if (off && !S.project.selected.length) { panel.innerHTML = '<div class="sum"><div><strong>브이월드를 연결해주세요</strong><span class="small">인증키를 등록하면 실제 지도에서 필지를 선택할 수 있습니다</span></div></div><div class="acts"><button class="btn" data-act="connect">연결하러 가기</button></div>'; return; }
    const t = S.result.total, sel = S.project.selected, miss = missingShapes().length, area = new Map(S.result.rows.map((r) => [r.pnu, r]));
    panel.innerHTML = `<div class="sum"><div><span class="small">${sel.length ? `${num(sel.length)}필지${S.project.boundary ? ' · 그린 경계 기준' : ''}` : '선택한 필지'}</span><strong class="num">${sel.length ? (t.count ? m2(t.taken) : S.loading ? '계산 중' : '확인 안 됨') : '아직 없습니다'}</strong></div>${sel.length ? '<button class="btn mini soft" data-act="clear">모두 지우기</button>' : ''}</div>
      ${miss && !S.loading ? `<div class="note bad"><b>${miss}필지를 불러오지 못했습니다</b>${off ? '브이월드를 연결하면 다시 볼 수 있습니다.' : esc(S.problems[0] || '')}<br><button data-act="${off ? 'connect' : 'retry'}">${off ? '연결하러 가기' : '다시 불러오기'}</button></div>` : ''}
      <div class="list rows">${sel.map((s) => { const r = area.get(s.pnu); return `<div class="row"><span class="grow"><b>${esc(s.label.split(' ').slice(-2).join(' '))}</b><span class="small">${r ? `${esc(r.jimok || (S.loading ? '조회 중' : '지목 확인 안 됨'))} · ${m2(r.taken)}${r.ratio < 1 ? ` (${num(r.ratio * 100)}%)` : ''}` : '불러오기 전'}</span></span><button class="icon" data-act="drop" data-pnu="${s.pnu}" aria-label="${esc(s.label)} 빼기">${icon('close')}</button></div>`; }).join('')}</div>
      <div class="acts">${S.project.boundary ? '<button class="btn soft" data-act="noborder">경계를 지우고 필지 전체로 계산</button>' : ''}<button class="btn" data-act="next" ${sel.length ? '' : 'disabled'}>규제 확인하기</button></div>`;
  }
  actions(root, {
    connect: () => go('settings'), next: () => tab('review'), retry: () => loadSelected(true), noborder: () => clearBoundary(),
    in: () => map.zoomAt(map.zoom + 1), out: () => map.zoomAt(map.zoom - 1),
    fit: () => { const c = chosen(); if (c.length) map.fit(c.map((p) => p.mc)); else home(); },
    drop: (d) => { const s = S.project.selected.find((x) => x.pnu === d.pnu); toggleParcel(S.parcels.get(d.pnu) || s); },
    clear: async () => { if (await ask({ title: '선택한 필지를 모두 지우시겠습니까?', text: '필지와 사업 경계가 지워집니다. 적어둔 메모는 남아 있습니다.', yes: '지우기' })) clearSelection(); },
    draw: async () => { if (off) return go('settings'); if (drawing) drawing = null; else { if (S.project.selected.length && !(await ask({ title: '영역을 새로 그리시겠습니까?', text: '지금 선택한 필지는 새로 그린 영역의 필지로 바뀝니다.', yes: '그리기' }))) return; if (dead) return; drawing = []; } draw(); map.redraw(); },
    cancel: () => { drawing = null; draw(); map.redraw(); }, undo: () => { drawing.pop(); draw(); map.redraw(); },
    finish: (_, b) => busy(b, '필지를 찾는 중', async () => { const r = await selectByArea([...drawing]); if (dead || !r) return; drawing = null; draw(); map.redraw(); toast(r.skipped ? `${r.count}필지를 선택했습니다. 모양이 잘못된 ${r.skipped}필지는 빠졌으니 확인해주세요.` : `${r.count}필지를 선택했습니다.`); }).catch((e) => toast(e.message)),
    layers() {
      const list = REGULATIONS.filter((r) => r.layer || S.project.imports[r.id]);
      sheet({ title: '지도에 표시하기', body: `${live ? `<div class="field"><span>지도 종류</span><div class="chips" role="radiogroup">${[['Base', '일반'], ['Satellite', '위성']].map(([v, t]) => `<button class="chip" role="radio" aria-checked="${base === v}" data-base="${v}">${t}</button>`).join('')}</div></div>` : ''}<div class="field"><span>규제 구역</span><p class="small">선택한 필지 둘레의 구역만 보입니다.</p><div>${list.map((r) => { const l = S.layers.get(r.id), n = (S.project.imports[r.id]?.features || l?.features || []).length; return `<label class="switch"><input type="checkbox" data-l="${r.id}" ${shown.has(r.id) ? 'checked' : ''}><span class="dot" style="background:${r.color}"></span><span><b style="font-weight:600">${r.name}</b><span class="small" style="display:block">${n ? '이 근처에 있습니다' : !S.project.selected.length ? '필지를 선택하면 확인합니다' : l?.ok === false ? '불러오지 못했습니다' : l ? '이 근처에는 없습니다' : '확인 중입니다'}</span></span></label>`; }).join('')}</div></div>`, setup: (el) => {
        el.addEventListener('change', (e) => { const id = e.target.dataset.l; if (id) { e.target.checked ? shown.add(id) : shown.delete(id); map.redraw(); } });
        el.addEventListener('click', (e) => { const b = e.target.closest('[data-base]'); if (b) { base = b.dataset.base; map.setBase(base); el.querySelectorAll('[data-base]').forEach((x) => x.setAttribute('aria-checked', x === b)); } });
      } });
    },
  });
  root.querySelector('form').onsubmit = async (e) => {
    e.preventDefault(); const q = root.querySelector('#q'), s = q.value.trim(); if (off) return go('settings'); if (s.length < 2) return toast('지번을 두 글자 이상 입력해주세요.');
    try {
      const list = await S.source.search(s); if (dead) return; if (!list.length) return toast('찾지 못했습니다. 읍·면과 리 이름까지 입력해주세요.'); q.blur();
      const move = async (a) => { try { map.setView([a.lon, a.lat, 18]); if (a.pnu) { const p = S.parcels.get(a.pnu) || await S.source.parcelByPnu(a.pnu); if (dead) return; addParcels([p]); map.fit([p.mc]); map.zoomAt(Math.min(map.zoom, 18.3)); if (!isSelected(p.pnu)) toggleParcel(p); toast('검색한 필지를 선택했습니다.'); } } catch (err) { toast(err.message); } };
      if (list.length === 1) return move(list[0]);
      sheet({ title: '필지를 선택해주세요', body: `<div>${list.map((a, i) => `<button class="row" data-i="${i}"><span class="grow"><b>${esc(a.label)}</b></span>${icon('next')}</button>`).join('')}</div>`, setup: (el, close) => el.addEventListener('click', (ev) => { const b = ev.target.closest('[data-i]'); if (b) { close(); move(list[b.dataset.i]); } }) });
    } catch (err) { toast(err.message); }
  };
  const home = () => { const r = REGIONS.find((x) => x.id === S.project.region); map.setView(live ? [...r.center, 17] : S.source.home()); };
  let fitted = !!S.project.view; if (S.project.view) map.setView(S.project.view); else home(); if (!fitted && chosen().length && !S.loading) { fitted = true; map.fit(chosen().map((p) => p.mc)); }
  const un = subscribe((w) => { if (!fitted && !S.loading && chosen().length) { fitted = true; map.fit(chosen().map((p) => p.mc)); } map.redraw(); if (w !== 'map' && w !== 'check') draw(); });
  draw(); load();
  return () => { dead = true; un(); map.destroy(); };
}
