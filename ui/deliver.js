/* 만든 파일을 사용자에게 건네기. 휴대폰 웹앱은 공유 창을 써야 해서 한 번 더 누르게 합니다. */
import { saveFile, shareable } from '../report/output.js';
import { esc, sheet, toast } from './dom.js';
export async function deliver(bytes, name, ext) {
  const file = shareable(bytes, name, ext); if (!file) return toast(await saveFile(bytes, name, ext));
  sheet({ title: '파일이 준비됐습니다', body: `<p class="sub">${esc(file.name)}</p><p class="small">파일에 저장하거나 카카오톡, 메일로 보낼 수 있습니다.</p>`, foot: '<button class="btn" data-go>저장하거나 보내기</button>', setup: (el, close) => { el.querySelector('[data-go]').onclick = async () => { try { await navigator.share({ files: [file] }); close(); } catch (e) { if (e.name === 'AbortError') return; try { toast(await saveFile(bytes, name, ext)); close(); } catch (x) { toast(x.message); } } }; } });
}
