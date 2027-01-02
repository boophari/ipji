/* 새 사업 만들기: 한 화면에 하나씩 묻습니다 */
import { esc, icon, actions, toast } from '../dom.js';
import { basisLaw, basisWay, setBasis } from '../basis.js';
import { DEFAULT_LAWS } from '../../config/laws.config.js';
import { PROJECT_TYPES, REGIONS } from '../../config/app.config.js';
import { newProject } from '../../data/project.js';
import { storage } from '../../data/storage.js';

export function create(app, go) {
  const v = { step: 0, name: '', type: '', region: '', c: { laws: [...DEFAULT_LAWS], exec: '', facility: '' } };
  const steps = [
    () => ['사업 유형을 선택해주세요', `<div class="stack" role="radiogroup">${PROJECT_TYPES.map((t) => `<button class="pick" role="radio" aria-checked="${v.type === t.id}" data-act="type" data-id="${t.id}"><b>${t.name}</b><span class="small">${t.desc}</span></button>`).join('')}</div>`, !!v.type],
    () => ['근거 법령을 선택해주세요', basisLaw(v.c), !!v.c.laws.length],
    () => ['시행 방식을 선택해주세요', basisWay(v.c), !!v.c.exec && (v.c.laws.includes('plan') || !!v.c.facility)],
    () => ['사업 이름을 입력해주세요', `<input class="input big-input" id="name" maxlength="60" aria-label="사업 이름" placeholder="예: ○○면 기초생활거점" value="${esc(v.name)}">`, !!v.name.trim()],
    () => ['대상 지역을 선택해주세요', `<div class="stack" role="radiogroup">${REGIONS.map((r) => `<button class="pick" role="radio" aria-checked="${v.region === r.id}" data-act="region" data-id="${r.id}"><b>${r.name}</b></button>`).join('')}</div>`, !!v.region],
  ];
  const draw = () => {
    const [title, body, ok] = steps[v.step]();
    app.innerHTML = `<div class="page plain"><div class="bar"><button class="icon" data-act="back" aria-label="뒤로">${icon('back')}</button><span class="grow"></span><span class="steps-dots" role="img" aria-label="${steps.length}단계 중 ${v.step + 1}단계" style="margin-right:12px">${steps.map((_, i) => `<i class="${i === v.step ? 'on' : ''}"></i>`).join('')}</span></div><main><div class="lead"><h1>${title}</h1></div>${body}</main><div class="foot"><button class="btn" data-act="next" ${ok ? '' : 'disabled'}>${v.step === steps.length - 1 ? '지도에서 필지 선택' : '다음'}</button></div></div>`;
    const i = app.querySelector('#name'); if (i) { i.focus(); i.oninput = () => { v.name = i.value; app.querySelector('[data-act=next]').disabled = !v.name.trim(); }; i.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing && v.name.trim()) act.next(); }; }
  };
  const act = {
    back() { if (v.step) { v.step--; draw(); } else go('home'); },
    type(d) { v.type = d.id; draw(); }, region(d) { v.region = d.id; draw(); },
    basis(d) { const top = scrollY; setBasis(v.c, d.k, d.v); draw(); scrollTo(0, top); },
    async next() {
      if (v.step < steps.length - 1) { v.step++; return draw(); }
      try { const p = newProject({ name: v.name.trim(), type: v.type, region: v.region, conditions: { ...newProject().conditions, ...v.c } }); await storage.put(p); go(`p-${p.id}-map`); } catch (e) { toast(e.message); }
    },
  };
  actions(app, act); draw();
}
