/* 파일 내보내기. 휴대폰 앱에서는 공유 창, PC에서는 내려받기를 씁니다. */
import { RUNTIME, IOS, ANDROID } from '../data/runtime.js';
const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf', json: 'application/json', hwp: 'application/x-hwp' };
export const canSave = () => RUNTIME !== 'preview' || !!globalThis.NativeShare;
/* 휴대폰 웹앱에서 공유 창으로 보낼 수 있으면 파일을, 아니면 null을 돌려줍니다 */
export function shareable(bytes, name, ext) {
  if (RUNTIME !== 'web' || !(IOS || ANDROID)) return null;
  try { const f = new File([bytes], `${name}.${ext}`, { type: MIME[ext] }); return navigator.canShare?.({ files: [f] }) ? f : null; } catch { return null; }
}
export async function saveFile(bytes, name, ext) {
  const file = `${name}.${ext}`;
  if (globalThis.NativeShare?.postMessage) {
    let s = ''; for (let i = 0; i < bytes.length; i += 16384) s += String.fromCharCode(...bytes.subarray(i, i + 16384));
    NativeShare.postMessage(JSON.stringify({ name: file, mime: MIME[ext], data: btoa(s) })); return '공유 창을 열었습니다.';
  }
  if (!canSave()) throw new Error('미리보기 화면에서는 파일을 저장할 수 없습니다. 앱에서 저장해주세요.');
  const url = URL.createObjectURL(new Blob([bytes], { type: MIME[ext] })), a = document.createElement('a');
  a.href = url; a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); return '파일을 저장했습니다.';
}
