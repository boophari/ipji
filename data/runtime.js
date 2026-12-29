/* 앱이 어디에서 실행 중인지. 화면과 조회 방식이 이 값을 보고 달라집니다.
 *   local    PC의 시작 파일이나 설치한 휴대폰 앱 (localhost:8000)
 *   web      웹앱 (web/build_web.py가 만든 것)
 *   preview  그 밖의 미리보기 */
import { APP } from '../config/app.config.js';
export const RUNTIME = location.origin === APP.origin ? 'local' : document.querySelector('meta[name="rural-web"]') ? 'web' : 'preview';
export const SERVICE_URL = RUNTIME === 'web' ? location.origin : APP.origin;
const ua = navigator.userAgent;
export const IOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const ANDROID = /Android/.test(ua);
export const KAKAO = /KAKAOTALK/i.test(ua);
export const IN_APP = KAKAO || /NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua);
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
