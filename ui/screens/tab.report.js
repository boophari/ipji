/* 조서: 앱 화면으로 내용을 확인하고 PDF, 한글로 저장 */
import { skeleton, esc, m2, num, won, icon, tile, actions, toast, busy, sheet } from '../dom.js';
import { S, subscribe, complete } from '../../core/session.js';
import { prefs } from '../../data/storage.js';
import { reportModel } from '../../report/model.js';
import { formModel, formRows, buildHwp } from '../../report/form.js';
import { drawForm } from '../../report/form.page.js';
import { drawPages, buildPdf } from '../../report/pdf.js';
import { canSave } from '../../report/output.js';
import { deliver } from '../deliver.js';
import { REGULATIONS, GROUP_LOOK } from '../../config/regulations.config.js';
import { STATUS } from '../../core/analysis.js';
import { overlays } from './tab.map.js';

const VIEWS = [['sum', '개요'], ['reg', '규제·인허가'], ['land', '토지조서'], ['form', '입지규제 검토서']]; let view = 'sum';
const val = (v) => typeof v === 'number' ? num(v, 1) : esc(v), kv = (list) => `<dl class="kv read">${list.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${val(b)}</dd></div>`).join('')}</dl>`;

export function reportTab(root, tab) {
  const model = () => reportModel(S.project, S.result, { team: prefs.get('team'), name: prefs.get('who') });
  const pages = () => { const hit = new Set(REGULATIONS.filter((r) => S.result.items.some((i) => i.id === r.id && i.status === 'hit')).map((r) => r.id)); return drawPages(model(), { project: S.project, parcels: [...S.parcels.values()], overlays: overlays(hit) }); };
  const V = {
    sum: (m) => `<section class="sec"><header><h2>사업 개요</h2></header>${kv(m.overview)}</section><section class="sec"><header><h2>건축개요</h2></header>${kv(m.building)}</section><section class="sec"><header><h2>유의사항</h2></header><ul class="notes">${m.notices.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>`,
    reg: (m) => { const show = m.items.filter((i) => i.raw !== 'none').sort((a, b) => STATUS[a.raw].rank - STATUS[b.raw].rank), none = m.items.filter((i) => i.raw === 'none');
      return `<section class="sec"><header><h2>확인할 항목 <span class="dim3">${show.length}</span></h2></header>${show.map((i) => `<article class="item"><div class="top">${tile(...GROUP_LOOK[i.group])}<b>${esc(i.name)}</b><span class="tag ${STATUS[i.raw].tone}">${esc(i.status)}</span></div><p>${esc(i.reason)}${typeof i.area === 'number' ? ` · 겹침 ${m2(i.area)}` : ''}</p>${i.todo !== '-' ? `<p class="todo">${esc(i.todo)}</p>` : ''}<p class="small">${esc(i.agency)}${i.done ? ' · 확인함' : ''}</p>${i.memo ? `<p class="small">메모: ${esc(i.memo)}</p>` : ''}</article>`).join('')}</section><section class="sec"><header><h2>지정되거나 해당하는 항목 없음 <span class="dim3">${none.length}</span></h2></header><p class="names">${none.map((i) => esc(i.name)).join(', ') || '없음'}</p></section>`; },
    land: (m) => `<section class="sec"><header><h2>토지조서 <span class="dim3">${m.parcels.length}필지</span></h2></header><div class="facts" style="margin:14px 0 6px"><div><span>편입면적</span><strong class="num">${m2(m.total.taken)}</strong></div><div><span>공시지가 참고금액</span><strong class="num">${m.total.priced ? won(m.total.money) : '확인 안 됨'}</strong></div></div></section><section class="sec">${m.parcels.map((p) => `<article class="item"><div class="top"><b>${esc(p.label)}</b><span class="tag gray">${esc(p.jimok)}</span></div>${kv([['용도지역', p.zone], ['소유', p.owner], ['편입면적', typeof p.taken === 'number' ? `${num(p.taken, 1)}㎡ (${p.part})` : p.taken], ['대장면적', typeof p.ledger === 'number' ? `${num(p.ledger, 1)}㎡` : p.ledger], ['공시지가', typeof p.price === 'number' ? `${won(p.price)}/㎡ (${p.priceYear})` : p.price], ['참고금액', typeof p.money === 'number' ? won(p.money) : p.money]])}</article>`).join('')}</section>`,
    form: () => { const rows = formRows(formModel(S.project, S.result)), left = rows.filter((r) => r[2] == null).length, groups = [...new Set(rows.map((r) => r[0]))];
      return `<div class="note gray" style="margin-top:12px"><b>${rows.length - left}칸을 채웠고 ${left}칸은 비워 두었습니다</b>'직접 작성'으로 표시된 칸은 한글 파일에서 적어주세요. 판단할 정보가 부족한 칸도 비워 둡니다.</div>${groups.map((g) => `<section class="sec"><header><h2>${g}</h2></header><dl class="kv read">${rows.filter((r) => r[0] === g).map(([, a, b]) => `<div><dt>${esc(a)}</dt><dd>${b == null ? '<span class="tag mid">직접 작성</span>' : esc(b)}</dd></div>`).join('')}</dl></section>`).join('')}`; },
  };
  const draw = () => {
    if (!S.project.selected.length) { root.innerHTML = '<div class="inner"><div class="lead"><h1>먼저 필지를 선택해주세요</h1><p>검토 결과를 PDF와 한글로 만들어드립니다.</p></div><button class="btn" data-act="map">필지 선택하기</button></div>'; return; }
    if (!complete()) { root.innerHTML = `<div class="inner">${S.loading ? skeleton('조서에 넣을 자료를 확인하고 있습니다') : '<div class="lead"><h1>빠진 필지가 있습니다</h1><p>모든 필지를 불러와야 조서를 만들 수 있습니다.</p></div><button class="btn" data-act="map">지도에서 확인하기</button>'}</div>`; return; }
    const fail = S.result.counts.fail, todo = S.result.items.filter((i) => ['hit', 'manual', 'ask'].includes(i.status) && !S.project.checks[i.id]?.done).length, off = canSave() ? '' : 'disabled';
    root.innerHTML = `<div class="inner two"><div class="side"><div class="hero"><h1>조서가 준비됐습니다</h1><p class="sub" style="margin-top:6px">내용을 확인하고 필요한 형식으로 저장해주세요.</p></div>
      ${fail ? `<div class="note bad" style="margin-bottom:16px"><b>자료를 받지 못한 항목이 ${fail}건 있습니다</b>조서에는 '조회 실패'로 적힙니다.<br><button data-act="review">확인하러 가기</button></div>` : todo ? `<div class="note mid" style="margin-bottom:16px"><b>아직 확인할 항목이 ${todo}건 남았습니다</b>그대로 만들어도 조서에 표시됩니다.<br><button data-act="review">확인하러 가기</button></div>` : ''}
      ${off ? '<div class="note mid" style="margin-bottom:16px"><b>지금은 미리보기 화면입니다</b>파일 저장은 PC나 휴대폰에 설치한 앱에서 할 수 있습니다.</div>' : ''}<div class="card out"><h3>사전검토 조서</h3><div class="pair even"><button class="btn soft" data-act="paper">인쇄 모양 보기</button><button class="btn" data-act="pdf" ${off}>PDF 저장</button></div></div><div class="card out"><h3>입지규제 검토서</h3><div class="pair even"><button class="btn soft" data-act="formpaper">인쇄 모양 보기</button><button class="btn" data-act="hwp" ${off}>한글 저장</button></div></div></div><div>
      <div class="segs" role="tablist">${VIEWS.map(([k, t]) => `<button role="tab" aria-selected="${view === k}" data-act="view" data-v="${k}">${t}</button>`).join('')}</div><div data-view>${V[view](model())}</div></div></div>`;
  };
  const save = (fn) => (_, b) => busy(b, '만드는 중', fn).catch((e) => toast(e.message));
  actions(root, {
    map: () => tab('map'), review: () => tab('review'),
    view: (d) => { view = d.v; root.querySelectorAll('[data-act=view]').forEach((b) => b.setAttribute('aria-selected', b.dataset.v === view)); root.querySelector('[data-view]').innerHTML = V[view](model()); const s = root.querySelector('.segs'); if (s.getBoundingClientRect().top < 0) s.scrollIntoView(); },
    pdf: save(async () => { await deliver(await buildPdf(pages()), model().file, 'pdf'); }),
    hwp: save(async () => { const m = formModel(S.project, S.result); await deliver(await buildHwp(m), m.file, 'hwp'); }),
    paper: () => papers('사전검토 조서', pages()),
    formpaper: (_, b) => busy(b, '그리는 중', async () => papers('입지규제 검토서', await drawForm(formModel(S.project, S.result)), " 빈칸은 직접 적으실 부분입니다. 한글에서는 줄 바뀌는 위치가 조금 다를 수 있습니다.")).catch((e) => toast(e.message)),
  });
  function papers(title, list, note = '') { sheet({ title, body: `<p class="small">종이를 누르면 글씨가 커집니다. 다시 누르면 작아집니다.${note}</p><div class="papers"></div>`, setup: (el) => { el.querySelector('.sheet').classList.add('wide'); const box = el.querySelector('.papers'); for (const [i, c] of list.entries()) { const b = document.createElement('button'); b.className = 'paper'; b.setAttribute('aria-label', `${i + 1}쪽 크게 보기`); c.className = 'preview'; b.append(c); b.onclick = (e) => { const r = c.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width || 0, fy = (e.clientY - r.top) / r.height || 0, on = b.classList.toggle('zoom'); if (on) { const n = c.getBoundingClientRect(), p = b.getBoundingClientRect(); b.scrollLeft = fx * n.width - p.width / 2; b.scrollTop = fy * n.height - p.height / 2; } }; box.append(b); } } }); }
  const un = subscribe((w) => w !== 'map' && draw()); draw();
  return un;
}
