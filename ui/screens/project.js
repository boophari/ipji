/* 사업 화면의 틀: 위 막대와 네 개의 탭 */
import { esc, icon, sheet, toast } from '../dom.js';
import { storage } from '../../data/storage.js';
import { upgrade } from '../../data/project.js';
import { S, openProject, subscribe, setProject, saveState } from '../../core/session.js';
import { PROJECT_TYPES, PHASES } from '../../config/app.config.js';
import { mapTab } from './tab.map.js';
import { reviewTab } from './tab.review.js';
import { landTab } from './tab.land.js';
import { reportTab } from './tab.report.js';

const TABS = [['map', '필지 선택', 'map', mapTab], ['review', '검토', 'list', reviewTab], ['land', '토지', 'land', landTab], ['report', '조서', 'doc', reportTab]];

export async function project(app, id, tab, go) {
  const raw = await storage.get(id); if (!raw) throw new Error('사업을 찾지 못했습니다.');
  app.innerHTML = `<div class="proj"><div class="bar"><button class="icon" data-nav="home" aria-label="목록으로">${icon('back')}</button><h3 class="grow" id="ptitle"></h3><span id="pdemo"></span><button class="icon" data-nav="edit" aria-label="사업 정보 수정">${icon('gear')}</button></div><nav class="tabs" aria-label="사업 메뉴">${TABS.map(([k, n, i]) => `<button data-tab="${k}">${icon(i)}${n}</button>`).join('')}</nav><div class="body" id="tabbody"></div></div>`;
  const body = app.querySelector('#tabbody'); let stop = null;
  const title = () => { app.querySelector('#ptitle').textContent = S.project.name; app.querySelector('#pdemo').innerHTML = S.project.mode === 'demo' ? '<span class="demo-flag">예시</span>' : ''; };
  const show = (k) => {
    stop?.(); body.innerHTML = ''; body.onclick = null; body.scrollTop = 0;
    app.querySelectorAll('[data-tab]').forEach((b) => b.dataset.tab === k ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    stop = TABS.find((t) => t[0] === k)[3](body, (t) => go(`p-${id}-${t}`), go);
  };
  const nav = (e) => {
    const t = e.target.closest('[data-tab]'); if (t) return go(`p-${id}-${t.dataset.tab}`);
    const n = e.target.closest('[data-nav]')?.dataset.nav; if (n === 'home') go('home'); if (n === 'edit') edit();
  };
  const frame = app.firstChild; frame.addEventListener('click', nav);
  function edit() {
    const p = S.project, d = { type: p.type, phase: p.phase };
    const chips = (name, list) => `<div class="chips" role="radiogroup">${list.map(([v, t]) => `<button class="chip" role="radio" aria-checked="${d[name] === v}" data-set="${name}" data-v="${v}">${t}</button>`).join('')}</div>`;
    sheet({ title: '사업 정보', body: `<label class="field"><span>사업 이름</span><input class="input" id="en" maxlength="60" value="${esc(p.name)}"></label><div class="field"><span>사업 유형</span>${chips('type', PROJECT_TYPES.map((t) => [t.id, t.name]))}</div><div class="field"><span>사업 단계</span>${chips('phase', PHASES.map((x) => [x, x]))}</div>`, foot: '<button class="btn" data-save>저장하기</button>', setup: (el, close) => {
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-set]'); if (!b) return; d[b.dataset.set] = b.dataset.v; el.querySelectorAll(`[data-set=${b.dataset.set}]`).forEach((x) => x.setAttribute('aria-checked', x === b)); });
      el.querySelector('[data-save]').onclick = () => { const name = el.querySelector('#en').value.trim(); if (!name) return toast('사업 이름을 입력해주세요.'); setProject({ ...d, name }); title(); close(); };
    } });
  }
  openProject(upgrade(raw)); title(); show(tab);
  const un = subscribe((w) => { if (w === 'save') toast('저장하지 못했습니다. ' + saveState.error); });
  const leave = () => { stop?.(); un(); frame.removeEventListener('click', nav); }; leave.keep = id; leave.tab = show; return leave;
}
