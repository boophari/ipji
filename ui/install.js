/* 웹앱: 홈 화면에 추가하기 안내 */
import { RUNTIME, IOS, ANDROID, KAKAO, IN_APP, installed } from '../data/runtime.js';
import { tile, icon, sheet, copy, toast } from './dom.js';

let prompt = null;
if (RUNTIME === 'web') addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; });
export const canInstall = () => RUNTIME === 'web' && !installed();
export const installRow = () => canInstall() ? `<button class="row" data-act="install">${tile('home')}<span class="grow"><b>${IN_APP ? '다른 브라우저로 열어주세요' : '홈 화면에 추가하기'}</b><span class="small">${IN_APP ? '여기서는 홈 화면에 추가할 수 없습니다' : '사업을 만들기 전에 먼저 추가해주세요'}</span></span>${icon('next')}</button>` : '';

const steps = (list) => `<ol class="steps">${list.map(([a, b]) => `<li><div style="gap:2px"><b>${a}</b>${b ? `<span class="small">${b}</span>` : ''}</div></li>`).join('')}</ol>`;
export async function openInstall() {
  const url = location.origin + location.pathname;
  if (IN_APP) return sheet({ title: IOS ? 'Safari로 열어주세요' : '브라우저로 열어주세요', body: `<p class="sub">지금은 다른 앱 안에서 열려 있습니다. 여기서 만든 사업은 홈 화면 앱으로 넘어가지 않습니다.</p>${KAKAO ? '' : steps([['주소를 복사해주세요', ''], [IOS ? 'Safari를 열어주세요' : 'Chrome을 열어주세요', '주소창에 붙여넣으면 됩니다']])}`, foot: `<div class="${KAKAO ? 'pair even' : ''}"><button class="btn ${KAKAO ? 'soft' : ''}" data-copy>주소 복사하기</button>${KAKAO ? '<button class="btn" data-out>브라우저로 열기</button>' : ''}</div>`, setup: (el) => { el.querySelector('[data-copy]').onclick = () => copy(url); const o = el.querySelector('[data-out]'); if (o) o.onclick = () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url); }; } });
  if (prompt) { const p = prompt; prompt = null; p.prompt(); const r = await p.userChoice; if (r.outcome === 'accepted') toast('홈 화면에 추가했습니다. 이제 아이콘으로 열어주세요.'); return; }
  const list = IOS ? [['공유 버튼을 눌러주세요', '네모에서 화살표가 위로 나온 모양입니다. 안 보이면 ••• 안에 있습니다.'], ["'홈 화면에 추가'를 선택해주세요", '목록을 아래로 내리면 있습니다.'], ["오른쪽 위 '추가'를 눌러주세요", '이제 홈 화면의 아이콘으로 열면 됩니다.']]
    : ANDROID ? [['오른쪽 위 메뉴(⋮)를 눌러주세요', '삼성 인터넷은 아래쪽 메뉴(≡)입니다.'], ["'홈 화면에 추가'를 선택해주세요", "'앱 설치'라고 나오기도 합니다."], ["'추가' 또는 '설치'를 눌러주세요", '이제 홈 화면의 아이콘으로 열면 됩니다.']]
    : [['휴대폰에서 이 주소를 열어주세요', url], ["메뉴에서 '홈 화면에 추가'를 선택해주세요", 'PC에서는 주소창 오른쪽의 설치 아이콘을 눌러도 됩니다.']];
  sheet({ title: '홈 화면에 추가하기', body: steps(list) + '<div class="note mid"><b>사업을 만들기 전에 추가해주세요</b>브라우저에서 만든 사업은 홈 화면 앱에서 안 보일 수 있습니다.</div>', foot: '<button class="btn" data-close>확인</button>' });
}
