/* 화면 공통 도구: 글자 안전 처리, 아이콘, 알림, 창 */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = (v, d = 0) => Number(v || 0).toLocaleString('ko-KR', { maximumFractionDigits: d });
export const m2 = (v) => num(v, v < 100 ? 1 : 0) + '\u2060㎡' /* 숫자와 단위가 줄바꿈으로 떨어지지 않게 */;
export const won = (v) => num(Math.round(v)) + '원';

const P = {
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>', map: '<path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>', land: '<path d="M4 4h16v16H4zM4 11h16M12 4v7M9 11v9"/>', doc: '<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>',
  gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', more: '<path d="M12 5.5h.01M12 12h.01M12 18.5h.01"/>', draw: '<path d="M5 18L4 7l9-3 7 7-6 8z"/>', layers: '<path d="M12 4l9 5-9 5-9-5zM3 14l9 5 9-5"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', undo: '<path d="M9 7L4 12l5 5M4 12h10a5 5 0 010 10"/>',
  home: '<path d="M12 4v10M8 10.5l4 4 4-4M5 14v5h14v-5"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-13 14M5 19c2-5 5-8 9-9"/>', drop: '<path d="M12 3.5c4 4.6 6 7.5 6 10.5a6 6 0 01-12 0c0-3 2-5.9 6-10.5z"/>', temple: '<path d="M3 10c4 0 7-2 9-5 2 3 5 5 9 5M6 10v9M18 10v9M10 19v-5h4v5M4 19h16"/>',
  tree: '<path d="M12 21v-4M12 3l5 7h-2.5l3.5 6H6l3.5-6H7z"/>', alert: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', stamp: '<path d="M9 3h6v4l-1 5h-4L9 7zM5 12h14v4H5zM5 20h14"/>', folder: '<path d="M3 6h7l2 2.5h9V19H3z"/>',
  eye: '<path d="M2.5 12C5 7.5 8 5.500 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.5 6.500-9.500 6.500S5 16.500 2.500 12z"/><circle cx="12" cy="12" r="2.5"/>', plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4"/>',
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/* 색 바탕이 있는 둥근 아이콘 */
export const tile = (n, color = 'var(--brand)', bg = 'var(--brand-soft)') => `<span class="tile" style="color:${color};background:${bg}">${icon(n)}</span>`;
/* 불러오는 동안 보여주는 빈 목록 */
export const skeleton = (text) => `<div class="loading" role="status"><p>${text}</p>${'<i><s></s><u></u></i>'.repeat(5)}</div>`;

let tt; export function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }

let current = null;
export function closeSheet() { current?.(); }
/* 아래에서 올라오는 창. setup(창, 닫기)에서 버튼을 연결합니다. */
export function sheet({ title, body, foot = '', setup, onClose }) {
  closeSheet(); document.getElementById('toast').classList.remove('on');
  const root = document.getElementById('layer'), before = document.activeElement;
  root.innerHTML = `<div class="dim"><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="icon" data-close aria-label="닫기">${icon('close')}</button></header><div>${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section></div>`;
  const el = root.firstChild;
  const close = () => { if (current !== close) return; current = null; document.removeEventListener('keydown', onKey); root.innerHTML = ''; onClose?.(); if (before?.isConnected) before.focus?.({ preventScroll: true }); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { const f = [...el.querySelectorAll('button:not(:disabled),input,select,textarea,a[href]')], a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  };
  current = close; document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) close(); });
  el.querySelector('[data-close]').focus({ preventScroll: true });
  setup?.(el, close); return close;
}
export function ask({ title, text, yes = '확인', no = '취소', danger = false }) {
  return new Promise((ok) => { let v = false; sheet({ title, body: `<p class="sub">${esc(text)}</p>`, foot: `<div class="pair even"><button class="btn soft" data-close>${esc(no)}</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${esc(yes)}</button></div>`, onClose: () => ok(v), setup: (el, close) => { el.querySelector('[data-yes]').onclick = () => { v = true; close(); }; } }); });
}
/* data-act 이름과 같은 함수를 실행합니다 */
export function actions(root, map) { root.onclick = (e) => { const b = e.target.closest('[data-act]'); if (b && root.contains(b) && !b.disabled) map[b.dataset.act]?.(b.dataset, b, e); }; }
export async function busy(btn, label, fn) { const t = btn.innerHTML; btn.disabled = true; btn.textContent = label; try { return await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = t; } } }
export async function copy(text) { try { await navigator.clipboard.writeText(text); toast('복사했습니다.'); } catch { toast('직접 선택해서 복사해주세요.'); } }
