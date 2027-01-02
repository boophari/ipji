/* 검토 결과 */
import { basisLaw, basisWay, setBasis } from '../basis.js';
import { lawNames } from '../../config/laws.config.js';
import { tile, skeleton, esc, m2, num, icon, actions, sheet, toast } from '../dom.js';
import { S, subscribe, setCondition, setCheck, setAnswer, setImport, loadSelected, missingShapes } from '../../core/session.js';
import { WORKS, PROJECT_TYPES } from '../../config/app.config.js';
import { GROUP_LOOK } from '../../config/regulations.config.js';
import { CHECKED_ON } from '../../config/permits.config.js';
import { building } from '../../core/building.js';
import { BUILDING_NOTE, BUILDING_USES } from '../../config/building.config.js';
import { STATUS } from '../../core/analysis.js';
import { statusLabel } from '../../report/model.js';
import { parseGeometry } from '../../data/parsers.js';
import { mapGeom, toTM } from '../../core/projection.js';
import { hasKey } from '../../data/source.vworld.js';

const GROUPS = [
  ['검토가 필요합니다', (i) => i.status === 'hit', ''],
  ['경계가 맞닿아 있습니다', (i) => i.status === 'touch', '설계나 측량에 따라 해당될 수 있습니다.'],
  ['정보가 더 필요합니다', (i) => i.status === 'ask', '사업 내용을 채우면 판단할 수 있습니다.'],
  ['자료를 받지 못했습니다', (i) => i.status === 'fail', '문제가 없다는 뜻이 아닙니다. 다시 조회해주세요.'],
  ['직접 확인해주세요', (i) => i.status === 'manual', '자동으로 조회할 수 없는 항목입니다.'],
  ['지정되거나 해당하는 항목이 없습니다', (i) => i.status === 'none', ''],
];
let openNone = false;

export function reviewTab(root, tab, go) {
  let raf = 0;
  /* 하나씩 확인할 차례: 해당 항목 먼저, 그다음 직접 확인할 항목 */
  const left = (skip = new Set()) => ['hit', 'manual'].flatMap((s) => S.result.items.filter((i) => i.status === s)).filter((i) => !S.project.checks[i.id]?.done && !skip.has(i.id));
  const draw = () => {
    const p = S.project, r = S.result, c = p.conditions;
    if (!p.selected.length) { root.innerHTML = '<div class="inner"><div class="lead"><h1>먼저 필지를 선택해주세요</h1><p>지도에서 필지를 선택하면 규제를 확인해드립니다.</p></div><button class="btn" data-act="map">필지 선택하기</button></div>'; return; }
    if (S.loading) { root.innerHTML = `<div class="inner">${skeleton('규제와 토지 정보를 확인하고 있습니다')}</div>`; return; }
    if (!r.rows.length) { root.innerHTML = `<div class="inner"><div class="lead"><h1>필지를 불러오지 못했습니다</h1><p>${esc(hasKey() || p.mode === 'demo' ? S.problems[0] || '' : '브이월드를 연결하면 다시 볼 수 있습니다.')}</p></div><button class="btn" data-act="${hasKey() ? 'retry' : 'connect'}">${hasKey() ? '다시 불러오기' : '연결하러 가기'}</button></div>`; return; }
    const hit = r.items.filter((i) => i.status === 'hit'), done = hit.filter((i) => p.checks[i.id]?.done).length, miss = missingShapes().length, works = c.works.map((w) => WORKS.find((x) => x.id === w).name);
    const row = (i) => `<button class="row ${p.checks[i.id]?.done ? 'done' : ''}" data-act="open" data-id="${i.id}">${tile(...GROUP_LOOK[i.group])}<span class="grow"><b>${esc(i.name)}</b><span class="small">${esc(i.overlap ? i.reason.replace(/, 도면에서 겹침$/, '') : i.reason).replace(/㎡/g, '\u2060㎡')}${i.overlap ? ` · 겹침 약 ${m2(i.overlap)}` : ''}</span></span><span class="tag ${p.checks[i.id]?.done ? 'gray' : STATUS[i.status].tone}">${p.checks[i.id]?.done ? '확인함' : statusLabel(i)}</span></button>`;
    const cta = left().length ? `<button class="btn" data-act="walk">${done ? '이어서' : '하나씩'} 확인하기</button>` : '<button class="btn" data-act="report">확인 완료, 조서 만들기</button>';
    const g = building(r, c), pct = (v) => num(v, 1) + '%', regs = r.items.filter((i) => i.kind === 'reg'), on = regs.filter((i) => i.status === 'hit'), bad = regs.filter((i) => i.status === 'fail').length;
    const zoneCard = `<section class="card top"><h3>입지규제</h3><div class="zones">${g.zones.map((z) => `<div><b>${esc(z.zone)}</b><span class="num">${m2(z.area)}</span></div>`).join('') || '<div><b>용도지역 확인 안 됨</b></div>'}</div>${r.zoneMissing && g.zones.length ? `<p class="small">${r.zoneMissing}필지는 용도지역을 확인하지 못했습니다.</p>` : ''}<div class="tags">${on.map((i) => `<button class="tag warn" data-act="open" data-id="${i.id}">${esc(i.name)}</button>`).join('') || (bad ? '' : '<span class="tag ok">자동 조회에서 해당하는 규제 없음</span>')}${regs.some((i) => i.id === 'buried' && i.status === 'manual') ? '<button class="tag info" data-act="open" data-id="buried">매장유산 직접 확인</button>' : ''}${bad ? `<span class="tag bad">조회 실패 ${bad}건</span>` : ''}</div></section>`;
    const fact = (t, big, sub, over) => `<div><span>${t}</span><strong class="num">${big}</strong>${sub ? `<em class="small num ${over ? 'over' : ''}">${sub}</em>` : ''}</div>`, plan = (v, over) => v == null ? '계획 입력 안 함' : `계획 ${pct(v)}${over == null ? '' : over ? ' · 상한 초과' : ' · 상한 이내'}`;
    const buildCard = `<section class="card top"><header><h3>건축개요</h3><button class="btn mini soft" data-act="building">${g.build || g.floor ? '수정' : '계획 입력'}</button></header>${g.use || g.floors ? `<p class="small">${esc([g.use, g.floors ? `지상 ${num(g.floors)}층` : ''].filter(Boolean).join(' · '))}</p>` : ''}<div class="facts">${fact(g.mixed ? '건폐율 상한 (면적 평균)' : '건폐율 상한', g.ok ? pct(g.bcr) : '확인 안 됨', plan(g.planBcr, g.overBcr), g.overBcr)}${fact(g.mixed ? '용적률 상한 (면적 평균)' : '용적률 상한', g.ok ? pct(g.far) : '확인 안 됨', plan(g.planFar, g.overFar), g.overFar)}${fact('최대 건축면적', g.ok ? m2(g.maxBuild) : '확인 안 됨', g.build ? `계획 ${m2(g.build)}` : '')}${fact('최대 연면적', g.ok ? m2(g.maxFloor) : '확인 안 됨', g.floor ? `계획 ${m2(g.floor)}` : '')}</div><p class="small">${BUILDING_NOTE}</p></section>`;
    root.innerHTML = `<div class="inner two"><div class="side"><div class="hero"><h1>${hit.length ? `검토할 항목이 <em>${hit.length}건</em> 있습니다` : '자동으로 찾은 해당 항목이 없습니다'}</h1><p class="sub" style="margin-top:6px">${num(r.total.count)}필지, ${m2(r.total.taken)}를 확인했습니다.</p>${hit.length ? `<div class="progress" role="img" aria-label="${hit.length}건 중 ${done}건 확인"><i style="width:${done / hit.length * 100}%"></i></div><p class="small" style="margin-top:8px">${done}건 확인했습니다</p>` : ''}</div>
      ${miss ? `<div class="note bad" style="margin-bottom:16px"><b>${miss}필지가 빠진 결과입니다</b>${esc(S.problems[0] || '')}<br><button data-act="retry">다시 불러오기</button></div>` : ''}
      ${zoneCard}${buildCard}
      <button class="card row" style="margin:0;width:100%;padding:20px 22px" data-act="cond">${tile('stamp')}<span class="grow"><b>${works.length && c.laws.length ? '사업 내용' : c.laws.length ? '공사 종류를 입력해주세요' : '근거 법령을 선택해주세요'}</b><span class="small">${works.length || c.laws.length ? esc([lawNames(c.laws, 'short').join(', '), works.join(', '), c.siteArea ? `사업면적 ${m2(c.siteArea)}` : ''].filter(Boolean).join(' · ')) : '인허가 대상인지 판단할 때 필요합니다'}</span></span>${icon('next')}</button><div class="only-pc" style="margin-top:12px">${cta}</div></div><div>
      ${GROUPS.map(([t, f, note], gi) => { const list = r.items.filter(f); if (!list.length) return ''; const last = gi === GROUPS.length - 1, open = !last || openNone; return `<section class="sec"><header><h2>${t} <span style="color:var(--ink-3)">${list.length}</span></h2>${last ? `<button class="btn mini soft" data-act="none" aria-expanded="${open}">${open ? '접기' : '펼치기'}</button>` : list[0].status === 'fail' ? '<button class="btn mini soft" data-act="retry">다시 조회</button>' : ''}</header>${note ? `<p class="small">${note}</p>` : ''}${open ? `<div>${list.map(row).join('')}</div>` : ''}</section>`; }).join('')}
      ${r.other.length ? `<section class="sec"><header><h2>그 밖에 지정된 것 <span style="color:var(--ink-3)">${r.other.length}</span></h2></header><p class="small">검토 목록에는 없지만 토지이용계획에 적혀 있습니다.</p><div class="rows">${r.other.map((o) => `<div class="row"><span class="grow"><b>${esc(o.name)}</b></span><span class="small end">${o.parcels.length}필지</span></div>`).join('')}</div></section>` : ''}
      <section class="sec"><header><h2>사업 준비 체크리스트</h2></header><div>${PROJECT_TYPES.find((t) => t.id === p.type).checklist.map((t, i) => { const id = `t_${p.type}_${i}`; return `<label class="switch"><input type="checkbox" data-task="${id}" ${p.checks[id]?.done ? 'checked' : ''}><span>${t}</span></label>`; }).join('')}</div></section>
      <p class="small" style="margin-top:32px">사전검토 결과입니다. 인허가 대상인지는 담당 기관이 최종 판단합니다. 면적 기준은 ${CHECKED_ON}에 확인했습니다.</p>
      </div><div class="foot only-m">${cta}</div></div>`;
  };
  /* 사업 내용: 한 번에 하나씩 묻습니다 */
  const cond = (from) => {
    const c = structuredClone(S.project.conditions);
    const list = () => ['law', 'way', 'works', ...(c.works.includes('build') ? ['build'] : []), 'size'];
    if (from === 'build' && !c.works.includes('build')) c.works = [...c.works, 'build'];
    let step = Math.max(0, list().indexOf(from));
    const unit = (k, u, h, t) => `<label class="field"><span>${t}</span><span class="unit"><input class="input" type="number" inputmode="decimal" min="0" step="any" data-k="${k}" value="${esc(c[k])}" placeholder="${h}"><i>${u}</i></span></label>`;
    const useBoxes = (main) => `<div class="boxes">${BUILDING_USES.filter((u) => !!u.main === main).map((u) => `<button class="box" type="button" role="checkbox" aria-checked="${c.uses.includes(u.id)}" data-u="${u.id}">${u.name}</button>`).join('')}</div>`;
    const Q = {
      law: () => ['근거 법령을 선택해주세요', '', basisLaw(c)],
      way: () => ['시행 방식을 선택해주세요', '', basisWay(c)],
      works: () => ['공사 종류를 선택해주세요', '해당하는 항목을 모두 선택해주세요.', `<div class="stack" style="gap:8px">${WORKS.map((w) => `<button class="pick" style="padding:15px 18px;border-radius:16px" role="checkbox" aria-checked="${c.works.includes(w.id)}" data-w="${w.id}"><b style="font-size:16px">${w.name}</b></button>`).join('')}</div>`],
      build: () => ['건축 계획을 입력해주세요', '정해진 것만 입력해주세요. 건폐율과 용적률을 상한과 비교합니다.', `<div class="field"><span>주용도</span><p class="small">해당하는 용도를 모두 선택해주세요.</p>${useBoxes(true)}<p class="small" style="margin-top:8px">그 밖의 용도</p>${useBoxes(false)}</div><label class="field"><span>용도 설명</span><input class="input" type="text" data-k="use" maxlength="40" value="${esc(c.use)}" placeholder="예: 작은도서관, 주민 커뮤니티센터"></label>` + unit('buildArea', '㎡', '예: 600', '건축면적') + unit('floorArea', '㎡', '예: 1200', '연면적') + unit('floors', '층', '예: 2', '지상 층수')],
      size: () => ['사업 규모를 입력해주세요', '비워두셔도 됩니다.', unit('siteArea', '㎡', `비우면 ${m2(S.result.total.taken)}로 계산`, '사업 면적') + unit('length', 'km', '도로처럼 길게 이어지는 사업만', '사업 길이') + `<label class="field"><span>메모</span><textarea class="input" data-k="memo" maxlength="2000">${esc(c.memo)}</textarea></label>`],
    };
    sheet({ title: '사업 내용', body: '<div data-q></div>', foot: '<div class="pair" data-f></div>', setup: (el, close) => {
      const q = el.querySelector('[data-q]');
      const show = () => { const [t, d, h] = Q[list()[step]](), last = step === list().length - 1; el.querySelector('h2').textContent = t; q.innerHTML = `<div class="stack" style="gap:20px">${d ? `<p class="sub">${d}</p>` : ''}${h}</div>`; q.parentNode.scrollTop = 0; el.querySelector('[data-f]').innerHTML = `<button class="btn soft" data-prev>${step ? '이전' : '닫기'}</button><button class="btn" data-next>${last ? '저장하기' : '다음'}</button>`; };
      const read = () => { for (const i of el.querySelectorAll('input[data-k],textarea[data-k]')) { if (i.type === 'number' && (i.validity.badInput || Number(i.value) < 0)) { toast('숫자를 다시 확인해주세요.'); return false; } c[i.dataset.k] = i.value.trim(); } return true; };
      el.addEventListener('click', (e) => {
        const r = e.target.closest('[data-act=basis]'), w = e.target.closest('[data-w]');
        if (r) { const top = q.parentNode.scrollTop; setBasis(c, r.dataset.k, r.dataset.v); show(); q.parentNode.scrollTop = top; return; }
        const u = e.target.closest('[data-u]'); if (u) { const on = u.getAttribute('aria-checked') !== 'true'; u.setAttribute('aria-checked', on); c.uses = on ? [...c.uses, u.dataset.u] : c.uses.filter((x) => x !== u.dataset.u); return; }
        if (w) { const on = w.getAttribute('aria-checked') !== 'true'; w.setAttribute('aria-checked', on); c.works = on ? [...c.works, w.dataset.w] : c.works.filter((x) => x !== w.dataset.w); }
        else if (e.target.closest('[data-prev]')) { if (!step) close(); else if (read()) { step--; show(); } }
        else if (e.target.closest('[data-next]') && read()) { if (step < list().length - 1) { step++; show(); } else { setCondition(c); close(); toast('다시 계산했습니다.'); } }
      });
      show();
    } });
  };
  const walk = (skip = new Set()) => { const next = left(skip)[0]; if (next) detail(next.id, skip); else toast(left().length ? '미룬 항목은 나중에 확인해주세요.' : '모두 확인했습니다.'); };
  /* skip이 있으면 '하나씩 확인하기'로 연 것입니다 */
  const detail = (id, skip = null) => {
    const i = S.result.items.find((x) => x.id === id), k = S.project.checks[id] || {}, im = S.project.imports[id];
    const failed = S.layers.get(id)?.ok === false;
    sheet({ title: i.name, body: `<div><span class="tag ${STATUS[i.status].tone}">${statusLabel(i)}</span>${skip ? ` <span class="tag gray">${left(skip).length}개 남았습니다</span>` : ''}<p style="margin-top:12px">${esc(i.reason)}</p></div>
      ${i.status === 'none' && i.kind === 'reg' ? '' : `<div class="note gray"><b>${i.status === 'none' ? '참고 사항' : '조치 사항'}</b>${esc(i.todo)}</div>`}
      ${i.kind === 'permit' && i.status === 'ask' && i.fill !== false ? '<button class="btn tint" data-fill>사업 내용 입력하기</button>' : ''}
      ${i.status === 'manual' || i.told ? `${i.how ? `<div><span class="label">확인 방법</span><ol class="how">${i.how.map((t) => `<li>${t}</li>`).join('')}</ol><a class="btn tint" href="${i.link[1]}" target="_blank" rel="noopener">${esc(i.link[0])} 열기</a></div>` : ''}<div><span class="label">확인한 결과</span><div class="pair even"><button class="btn ${i.told === 'yes' ? '' : 'soft'}" data-answer="yes" aria-pressed="${i.told === 'yes'}">해당함</button><button class="btn ${i.told === 'no' ? '' : 'soft'}" data-answer="no" aria-pressed="${i.told === 'no'}">해당 없음</button></div><p class="small" style="margin-top:8px">조서에도 반영됩니다. 필지를 바꾸면 다시 확인해야 합니다.</p></div>` : ''}
      ${i.trace?.length ? `<div><span class="label">판단 과정</span><ol class="trace">${i.trace.map(([a, b]) => `<li><span class="small">${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ol></div>` : ''}
      ${i.tasks && i.status !== 'none' ? `<div><span class="label">확인 목록</span>${i.tasks.map((t, n) => `<label class="check"><input type="checkbox" data-k="${n}" ${S.project.checks[`${id}_k${n}`]?.done ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>` : ''}
      <dl class="kv" style="margin:0"><div><dt>협의 기관</dt><dd>${esc(i.agency)}</dd></div><div><dt>근거 법령</dt><dd><a href="${encodeURI(i.lawUrl)}" target="_blank" rel="noopener">${esc(i.law)}</a></dd></div>${i.kind === 'reg' ? `<div><dt>더 확인하기</dt><dd><a href="${i.link[1]}" target="_blank" rel="noopener">${esc(i.link[0])}</a></dd></div>` : ''}${i.overlap ? `<div><dt>겹치는 면적</dt><dd>약 ${m2(i.overlap)} <span class="small">도면으로 잰 값</span></dd></div>` : failed && i.status === 'hit' ? '<div><dt>겹치는 면적</dt><dd class="small">도면을 불러오지 못했습니다</dd></div>' : ''}</dl>
      ${i.found.length ? `<div><span class="label">해당 필지</span><div class="rows">${i.found.map((f) => `<div class="row"><span class="grow"><b>${esc(f.label.split(' ').slice(-2).join(' '))}</b><span class="small">${esc(f.names.join(', '))}</span></span><span class="small end">${f.rel === 'touch' ? '맞닿음' : f.area ? m2(f.area) : ''}</span></div>`).join('')}</div></div>` : ''}
      ${i.kind === 'reg' && (!i.auto || im) ? `<div class="field"><span>도면 자료로 확인하기</span>${im ? `<p class="small">${esc(im.source)} · ${esc(im.date)} · 도형 ${im.features.length}개</p><button class="btn soft" data-rm>넣은 자료 빼기</button>` : `<p class="small">기관에서 받은 GeoJSON 파일(경위도)을 넣으면 겹치는지 계산합니다.</p><button class="btn soft" data-file>파일 넣기</button><input type="file" accept=".geojson,.json,application/json" hidden>`}</div>` : ''}
      <label class="field"><span>메모</span><textarea class="input" id="memo" maxlength="1000" placeholder="협의 결과나 담당자 의견을 입력해주세요">${esc(k.memo)}</textarea></label>`, foot: skip ? '<div class="pair"><button class="btn soft" data-later>나중에</button><button class="btn" data-done>확인 완료</button></div>' : `<button class="btn ${k.done ? 'soft' : ''}" data-done>${k.done ? '확인 취소하기' : '확인 완료'}</button>`, setup: (el, close) => {
      el.querySelectorAll('[data-answer]').forEach((b) => { b.onclick = () => { setAnswer(id, b.dataset.answer); close(); toast('확인한 결과를 반영했습니다.'); if (skip && b.dataset.answer === 'no') walk(skip); else detail(id, skip); }; });
      el.querySelector('[data-fill]')?.addEventListener('click', () => { close(); cond(); });
      el.addEventListener('change', (e) => { const n = e.target.dataset.k; if (n != null && e.target.type === 'checkbox') setCheck(`${id}_k${n}`, { done: e.target.checked }); });
      const memo = el.querySelector('#memo'); memo.oninput = () => setCheck(id, { memo: memo.value });
      el.querySelector('[data-done]').onclick = () => { setCheck(id, { done: !k.done }); close(); if (skip) walk(skip); };
      el.querySelector('[data-later]')?.addEventListener('click', () => { close(); walk(new Set([...skip, id])); });
      el.querySelector('[data-rm]')?.addEventListener('click', () => { setImport(id, null); close(); });
      const f = el.querySelector('input[type=file]'); el.querySelector('[data-file]')?.addEventListener('click', () => f.click());
      if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; try {
        if (file.size > 5e6) throw new Error('5MB 이하 파일만 넣을 수 있습니다.');
        let j; try { j = JSON.parse(await file.text()); } catch { throw new Error('GeoJSON 파일이 아닙니다.'); }
        const fs = j.type === 'FeatureCollection' ? j.features : j.type === 'Feature' ? [j] : null; if (!fs?.length) throw new Error('도형이 없는 파일입니다.');
        const features = fs.map((x) => mapGeom(parseGeometry(x.geometry), toTM)), d = new Date(); setImport(id, { features, source: file.name.slice(0, 60), date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} 넣음` }); close(); toast('자료를 넣고 다시 계산했습니다.');
      } catch (e) { toast(e.message); } };
    } });
  };
  actions(root, { map: () => tab('map'), connect: () => go('settings'), retry: () => loadSelected(true), report: () => tab('report'), walk: () => walk(), cond: () => cond(), building: () => cond('build'), open: (d) => detail(d.id), none: () => { openNone = !openNone; draw(); } });
  root.onchange = (e) => { const t = e.target.dataset.task; if (t) setCheck(t, { done: e.target.checked }); };
  const un = subscribe((w) => { if (w !== 'map') { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); } }); draw();
  return () => { un(); cancelAnimationFrame(raf); root.onchange = null; };
}
