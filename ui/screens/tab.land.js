/* 토지: 필지별 면적, 소유, 공시지가 */
import { skeleton, esc, m2, num, won, icon, actions, sheet } from '../dom.js';
import { S, subscribe, loadSelected, touch } from '../../core/session.js';
import { priceMap } from '../pricemap.js';
import { relLabel } from '../../report/model.js';

const OWNER_COLOR = { 국유: '#6741d9', 공유: '#0ca678', 사유: '#1b64da', '확인 안 됨': '#adb5bd' };

export function landTab(root, tab) {
  let view = null;
  const draw = () => {
    if (root.contains(document.activeElement) && document.activeElement.id === 'site') return;
    const p = S.project, r = S.result, t = r.total;
    if (!p.selected.length) { root.innerHTML = '<div class="inner"><div class="lead"><h1>먼저 필지를 선택해주세요</h1><p>필지별 면적과 소유, 공시지가를 정리해드립니다.</p></div><button class="btn" data-act="map">필지 선택하기</button></div>'; return; }
    const owners = {}; for (const x of r.rows) { const k = { national: '국유', public: '공유', private: '사유' }[x.owner] || '확인 안 됨'; owners[k] = (owners[k] || 0) + x.taken; }
    const fail = r.rows.filter((x) => ['landuse', 'ledger', 'price'].some((k) => x.info[k]?.error)).length;
    root.innerHTML = `<div class="inner two"><div class="side"><div class="hero"><h1 class="num">편입면적 ${m2(t.taken)}</h1><p class="sub" style="margin-top:6px">${p.boundary ? '그린 경계와 겹치는 부분만 계산했습니다.' : '선택한 필지 전체를 계산했습니다.'}</p></div>
      ${S.loading ? skeleton('토지 정보를 확인하고 있습니다') + '<br>' : ''}${fail && !S.loading ? `<div class="note bad" style="margin-bottom:16px"><b>${fail}필지는 일부 정보를 받지 못했습니다</b>합계에서 빠진 값이 있을 수 있습니다.<br><button data-act="retry">다시 조회하기</button></div>` : ''}
      <div class="card"><h3>소유 구분</h3><div class="ratio" aria-hidden="true">${Object.entries(owners).map(([k, v]) => `<i style="flex:${Math.max(v, 1)};background:${OWNER_COLOR[k]}"></i>`).join('')}</div><div class="facts">${Object.entries(owners).map(([k, v]) => `<div><span><i class="dot" style="background:${OWNER_COLOR[k]}"></i>${k}</span><strong class="num">${m2(v)}</strong></div>`).join('')}<div><span>공시지가 참고금액${t.priced < t.count ? ` (${t.priced}/${t.count}필지)` : ''}</span><strong class="num">${t.priced ? won(t.money) : '확인 안 됨'}</strong></div><div><span>남는 땅</span><strong class="num">${m2(t.left)}</strong></div></div></div>
      <p class="small" style="margin-top:12px">참고금액은 편입면적에 개별공시지가를 곱한 값입니다. 보상금액은 감정평가로 정해집니다.</p></div><div>
      <section class="sec"><header><h2>필지별 공시지가</h2><span class="small">원/㎡</span></header><p class="small" style="margin-bottom:12px">필지를 누르면 자세한 정보가 나옵니다.</p><div data-map></div></section>
      <section class="sec"><header><h2>필지 <span style="color:var(--ink-3)">${num(r.rows.length)}</span></h2>${t.priced ? `<b class="num">합계 ${won(t.money)}</b>` : ''}</header><p class="small">총 금액은 편입면적에 공시지가를 곱한 값입니다.${t.priced < t.count ? ` ${t.count - t.priced}필지는 공시지가를 확인하지 못해 합계에서 빠졌습니다.` : ''}</p><div>${r.rows.map((x) => `<button class="row" data-act="open" data-id="${x.pnu}"><span class="grow"><b>${esc(x.label.split(' ').slice(-2).join(' '))}</b><span class="small">${esc([x.jimok || '지목 확인 안 됨', x.ownerName || '소유 확인 안 됨', x.zones.join(', ')].filter(Boolean).join(' · '))}</span><span class="price num">${x.price != null ? `<span>공시지가 ${won(x.price)}/㎡</span> <span class="sum">총 ${won(x.taken * x.price)}</span>` : `<i>공시지가 ${x.info.price?.error ? '조회 실패' : S.loading ? '조회 중' : '확인 안 됨'}</i>`}</span></span><span class="end"><b class="num">${m2(x.taken)}</b><span class="small">${x.ratio < 1 ? `일부 ${num(x.ratio * 100)}%` : '전부'}</span></span></button>`).join('')}</div></section>
      <section class="sec"><label class="field"><h2>현장 메모</h2><textarea class="input" id="site" maxlength="4000" placeholder="건축물, 수목, 관정, 진입로 등 (주민 이름이나 연락처는 적지 말아주세요)">${esc(p.siteMemo)}</textarea></label></section></div></div>`;
    view ??= priceMap(open); root.querySelector('[data-map]').append(view.el); view.refresh();
    root.querySelector('#site').oninput = (e) => { S.project.siteMemo = e.target.value; touch(); };
  };
  const open = (id) => {
    const x = S.result.rows.find((r) => r.pnu === id), none = (k) => x.info[k]?.error ? `조회 실패: ${x.info[k].error}` : '확인 안 됨';
    const kv = [['지목', x.jimok || none('ledger')], ['대장면적', x.ledgerArea ? m2(x.ledgerArea) : (x.info.ledger?.error ? none('ledger') : '대장면적이 없어 도형면적을 썼습니다')], ['도형면적', m2(x.full)], ['편입면적', `${m2(x.taken)} (${num(x.ratio * 100, 1)}%)`], ['남는 면적', m2(x.left)], ['소유구분', x.ownerName || none('ledger')], ['공시지가', x.price != null ? `${won(x.price)}/㎡ (${x.priceYear})` : none('price')], ['참고금액', x.price != null ? won(x.taken * x.price) : '확인 안 됨'], ['필지번호', x.pnu]];
    sheet({ title: x.label, body: `<dl class="kv" style="margin:0">${kv.map(([a, b]) => `<div><dt>${a}</dt><dd class="num">${esc(b)}</dd></div>`).join('')}</dl><div><span class="label">토지이용계획</span>${x.uses ? `<div class="rows">${x.uses.map((u) => `<div class="row" style="min-height:48px;padding:8px 0"><span class="grow">${esc(u.name)}</span><span class="tag ${u.rel === 'touch' ? 'gray' : 'mid'}">${relLabel[u.rel]}</span></div>`).join('')}</div>` : `<p class="small">${esc(none('landuse'))}</p>`}</div>` });
  };
  actions(root, { map: () => tab('map'), retry: () => loadSelected(true), open: (d) => open(d.id) });
  const un = subscribe((w) => w !== 'map' && w !== 'check' && draw()); draw();
  return () => { un(); view?.destroy(); };
}
