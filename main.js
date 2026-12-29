/* 시작점과 화면 이동. 주소 끝의 #이름으로 화면을 구분해 뒤로 가기가 자연스럽게 됩니다. */
import { closeSheet, toast, esc } from './ui/dom.js';
import { storage, prefs } from './data/storage.js';
import { setKey } from './data/source.vworld.js';
import { readV02, markV02 } from './data/project.js';
import { RUNTIME } from './data/runtime.js';
import { closeProject } from './core/session.js';
import { home } from './ui/screens/home.js';
import { create } from './ui/screens/create.js';
import { settings } from './ui/screens/settings.js';
import { project } from './ui/screens/project.js';

const app = document.getElementById('app'); let leave = null, seq = 0;
export const go = (hash) => { if (location.hash === '#' + hash) render(); else location.hash = hash; };

async function render() {
  const my = ++seq, h = location.hash.slice(1) || 'home'; closeSheet();
  const m = h.match(/^p-([\w-]+?)-(map|review|land|report)$/);
  if (m && leave?.keep === m[1]) { leave.tab(m[2]); return; }
  try {
    leave?.(); leave = null; await closeProject(); if (my !== seq) return; app.onclick = null; app.scrollTop = 0; scrollTo(0, 0);
    const next = m ? await project(app, m[1], m[2], go) : h === 'new' ? create(app, go) : h === 'settings' ? await settings(app, go) : await home(app, go);
    if (my !== seq) { next?.(); return; } leave = next || null;
  } catch (e) { console.error(e); app.innerHTML = `<div class="page"><main class="stack"><h1>화면을 열지 못했습니다</h1><p class="sub">${esc(e.message)}</p><a class="btn" href="#home">처음으로</a></main></div>`; if (h === 'home') app.querySelector('a').onclick = () => location.reload(); }
}
setKey(prefs.get('key'));
navigator.storage?.persist?.().catch(() => {}); /* 브라우저가 공간이 부족해도 사업을 지우지 않게 요청 */
const old = readV02();
try { for (const p of old) await storage.put(p); markV02(); if (old.length) toast(`이전 버전의 사업 ${old.length}개를 옮겨왔습니다.`); } catch (e) { console.error(e); }
addEventListener('hashchange', render);
/* 휴대폰 앱에서 외부 링크는 기기의 브라우저로 엽니다 */
document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="https://"]'); if (a && globalThis.OpenExternal) { e.preventDefault(); OpenExternal.postMessage(a.href); } });
render();
if (RUNTIME === 'web') navigator.serviceWorker?.register('sw.js').catch((e) => console.warn(e));
