/* 첫 화면: 내 사업 목록 */
import { tile, esc, num, m2, icon, actions, ask, sheet, toast } from '../dom.js';
import { storage } from '../../data/storage.js';
import { hasKey, canConnect } from '../../data/source.vworld.js';
import { installRow, openInstall } from '../install.js';
import { newProject, upgrade } from '../../data/project.js';
import { PROJECT_TYPES, APP } from '../../config/app.config.js';

export async function home(app, go) {
  const items = [];
  for (const raw of await storage.list()) { try { items.push(upgrade(raw)); } catch (e) { console.warn(e); } }
  items.sort((a, b) => b.updatedAt - a.updatedAt);
  const demo = items.find((p) => p.mode === 'demo'), real = items.filter((p) => p.mode !== 'demo'), type = (p) => PROJECT_TYPES.find((t) => t.id === p.type).name;
  const line = (p) => p.summary?.count ? `${num(p.summary.count)}필지 · ${m2(p.summary.area)}` : p.selected.length ? `${p.selected.length}필지` : '아직 필지를 선택하지 않았습니다';
  const art = `<svg viewBox="0 0 320 170" width="100%" style="display:block;margin:4px 0 20px" aria-hidden="true"><g stroke="#fff" stroke-width="4" stroke-linejoin="round"><path d="M18 118l82-46 60 28-80 50z" fill="#cfe8c6"/><path d="M100 72l68-38 64 26-72 40z" fill="#e4efc4"/><path d="M80 150l80-50 68 36-46 28z" fill="#f3e4c6"/></g><path d="M160 100l72-40 70 30-74 46z" fill="#bdd3f7" stroke="#1b64da" stroke-width="4" stroke-linejoin="round"/><ellipse cx="231" cy="98" rx="15" ry="6" fill="#0b3a8640"/><path d="M231 96c-18-22-27-34-27-48a27 27 0 0154 0c0 14-9 26-27 48z" fill="#1b64da"/><circle cx="231" cy="47" r="10" fill="#fff"/></svg>`;
  app.innerHTML = `<div class="page home"><div class="bar"><img src="icon.svg" alt="" width="30" height="30" style="margin:0 8px 0 10px"><h3 class="grow">${APP.name}</h3><button class="icon" data-act="settings" aria-label="설정">${icon('gear')}</button></div><main>
    <div class="intro"><div class="lead" style="margin-bottom:22px"><h1>${real.length ? '이어서 검토할 사업을<br>선택해주세요' : '사업지의 규제와 인허가를<br>한 번에 확인합니다'}</h1>${real.length ? '' : '<p>지도에서 필지만 선택하면 나머지는 찾아드립니다.</p>'}<button class="btn only-pc" data-act="new">새 사업 검토하기</button></div><div class="${real.length ? 'only-pc' : ''}">${art}</div></div>
    <div class="gap-l">
    ${real.length ? `<section class="card" style="padding:12px 22px">${real.map((p) => `<div style="display:flex;align-items:center"><button class="row" style="margin-right:0" data-act="open" data-id="${p.id}">${tile('folder')}<span class="grow"><b>${esc(p.name)}</b><span class="small">${esc(type(p))}<br>${line(p)}</span></span>${p.summary?.count ? `<span class="tag ${p.summary.hit ? 'warn' : 'gray'}">검토 ${p.summary.hit}건</span>` : ''}</button><button class="icon" style="margin-right:-12px" data-act="more" data-id="${p.id}" aria-label="${esc(p.name)} 더보기">${icon('more')}</button></div>`).join('')}</section>` : ''}
    <section class="card" style="padding:12px 22px">${installRow()}${hasKey() ? '' : `<button class="row" data-act="settings">${tile('plug', '#c2570c', '#fff0e2')}<span class="grow"><b>브이월드 연결하기</b><span class="small">실제 필지를 조회하려면 필요합니다</span></span>${icon('next')}</button>`}<button class="row" data-act="demo">${tile('eye', '#087f5b', '#e0f6ef')}<span class="grow"><b>예시 사업 둘러보기</b><span class="small">연결하지 않아도 사용할 수 있습니다</span></span>${icon('next')}</button></section>
    <p class="small" style="padding:6px 4px">${canConnect() ? '사업은 이 기기의 이 브라우저에만 저장됩니다. 다른 사람에게는 보이지 않습니다.' : '체험 화면입니다. 실제 업무는 PC나 휴대폰에 설치한 앱에서 해주세요.'}<br>버전 ${APP.version}</p></div>
    </main><div class="foot"><button class="btn" data-act="new">새 사업 검토하기</button></div></div>`;
  actions(app, {
    install: openInstall, settings: () => go('settings'), new: () => go('new'), open: (d) => go(`p-${d.id}-map`),
    async demo() {
      let p = demo;
      if (!p) { p = newProject({ mode: 'demo', name: '예시면 기초생활거점조성사업', selected: [47, 48, 38].map((n) => ({ pnu: '47999250211' + String(100 + n).padStart(4, '0') + String(n % 4).padStart(4, '0'), label: '예시리' })), conditions: { works: ['build', 'road'], dig: '', floorArea: '980', siteArea: '', length: '', memo: '', law: 'rural', exec: 'local', facility: 'no', buildArea: '620', floors: '2', use: '문화·복지시설' } }); await storage.put(p); }
      go(`p-${p.id}-map`);
    },
    more(d) {
      const p = items.find((x) => x.id === d.id);
      sheet({ title: p.name, body: `<div><button class="row" data-copy><span class="grow"><b>복사해서 새 사업 만들기</b><span class="small">다른 안을 비교할 때 좋습니다</span></span></button><button class="row" data-del><span class="grow"><b style="color:var(--bad)">삭제하기</b></span></button></div>`, setup: (el, close) => {
        el.querySelector('[data-copy]').onclick = async () => { const { id, ...rest } = structuredClone(p); await storage.put(newProject({ ...rest, name: p.name + ' 사본', createdAt: Date.now(), updatedAt: Date.now() })); close(); toast('사본을 만들었습니다.'); go('home'); };
        el.querySelector('[data-del]').onclick = async () => { if (await ask({ title: '사업을 삭제하시겠습니까?', text: `'${p.name}'의 선택 필지와 메모가 모두 지워지고 되돌릴 수 없습니다.`, yes: '삭제하기', danger: true })) { await storage.remove(p.id); toast('삭제했습니다.'); go('home'); } };
      } });
    },
  });
}
