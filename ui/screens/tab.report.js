/* 조서 만들기와 미리보기 */
import { skeleton, esc, actions, toast, busy, sheet } from '../dom.js';
import { S, subscribe, complete } from '../../core/session.js';
import { prefs } from '../../data/storage.js';
import { reportModel } from '../../report/model.js';
import { buildXlsx } from '../../report/xlsx.js';
import { drawPages, buildPdf } from '../../report/pdf.js';
import { canSave } from '../../report/output.js';
import { deliver } from '../deliver.js';
import { REGULATIONS } from '../../config/regulations.config.js';
import { overlays } from './tab.map.js';

export function reportTab(root, tab) {
  let pages = [];
  const model = () => reportModel(S.project, S.result, { team: prefs.get('team'), name: prefs.get('who') });
  const draw = () => {
    if (!S.project.selected.length) { root.innerHTML = '<div class="inner"><div class="lead"><h1>먼저 필지를 선택해주세요</h1><p>검토 결과를 엑셀과 PDF로 만들어드립니다.</p></div><button class="btn" data-act="map">필지 선택하기</button></div>'; return; }
    if (!complete()) { root.innerHTML = `<div class="inner">${S.loading ? skeleton('조서에 넣을 자료를 확인하고 있습니다') : '<div class="lead"><h1>빠진 필지가 있습니다</h1><p>모든 필지를 불러와야 조서를 만들 수 있습니다.</p></div><button class="btn" data-act="map">지도에서 확인하기</button>'}</div>`; return; }
    const fail = S.result.counts.fail, todo = S.result.items.filter((i) => ['hit', 'manual', 'ask'].includes(i.status) && !S.project.checks[i.id]?.done).length, hit = new Set(REGULATIONS.filter((r) => S.result.items.some((i) => i.id === r.id && i.status === 'hit')).map((r) => r.id));
    pages = drawPages(model(), { project: S.project, parcels: [...S.parcels.values()], overlays: overlays(hit) });
    root.innerHTML = `<div class="inner two"><div class="side"><div class="hero"><h1>조서가 준비됐습니다</h1><p class="sub" style="margin-top:6px">엑셀은 고쳐 쓸 때, PDF는 보고하거나 인쇄할 때 좋습니다.</p></div>
      ${fail ? `<div class="note bad" style="margin-bottom:16px"><b>자료를 받지 못한 항목이 ${fail}건 있습니다</b>조서에는 '조회 실패'로 적힙니다.<br><button data-act="review">확인하러 가기</button></div>` : todo ? `<div class="note mid" style="margin-bottom:16px"><b>아직 확인할 항목이 ${todo}건 남았습니다</b>그대로 만들어도 조서에 표시됩니다.<br><button data-act="review">확인하러 가기</button></div>` : ''}
      ${canSave() ? '' : '<div class="note mid" style="margin-bottom:16px"><b>지금은 미리보기 화면입니다</b>엑셀과 PDF 저장은 PC나 휴대폰에 설치한 앱에서 할 수 있습니다.</div>'}<div class="pair even"><button class="btn tint" data-act="xlsx" ${canSave() ? '' : 'disabled'}>엑셀 저장</button><button class="btn" data-act="pdf" ${canSave() ? '' : 'disabled'}>PDF 저장</button></div></div><div>
      <section class="sec"><header style="margin-bottom:14px"><h2>미리보기</h2><span class="small">${pages.length}쪽</span></header><div class="pages">${pages.map((_, i) => `<button data-act="page" data-i="${i}" aria-label="${i + 1}쪽 크게 보기"></button>`).join('')}</div></section></div></div>`;
    root.querySelectorAll('[data-act=page]').forEach((b, i) => { pages[i].className = 'preview'; b.append(pages[i]); });
  };
  actions(root, {
    map: () => tab('map'), review: () => tab('review'),
    xlsx: (_, b) => busy(b, '만드는 중', async () => { const m = model(); await deliver(buildXlsx(m), m.file, 'xlsx'); }).catch((e) => toast(e.message)),
    pdf: (_, b) => busy(b, '만드는 중', async () => { const m = model(); await deliver(await buildPdf(pages), m.file, 'pdf'); }).catch((e) => toast(e.message)),
    page: (d) => sheet({ title: `${Number(d.i) + 1}쪽`, body: '<div data-p></div>', setup: (el) => { const c = document.createElement('canvas'), s = pages[d.i]; c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c.className = 'preview'; el.querySelector('[data-p]').append(c); } }),
  });
  const un = subscribe((w) => w !== 'map' && draw()); draw();
  return () => { un(); pages = []; };
}
