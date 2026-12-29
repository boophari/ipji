/* 설정: 브이월드 연결, 작성자, 백업 */
import { esc, icon, actions, toast, busy, copy, ask } from '../dom.js';
import { APP } from '../../config/app.config.js';
import { prefs, storage } from '../../data/storage.js';
import { setKey, hasKey, usesTeamKey, canConnect, vworldSource } from '../../data/source.vworld.js';
import { upgrade } from '../../data/project.js';
import { deliver } from '../deliver.js';
import { SERVICE_URL } from '../../data/runtime.js';

export async function settings(app, go) {
  const keep = await storage.persistent();
  const draw = () => {
    app.innerHTML = `<div class="page"><div class="bar"><button class="icon" data-act="back" aria-label="뒤로">${icon('back')}</button><h3>설정</h3></div><main class="gap-l">
    <section class="sec stack" style="gap:20px"><div><h2>브이월드 연결</h2><p class="sub" style="margin-top:6px">${hasKey() ? '연결되어 있습니다. 지도와 토지 정보를 볼 수 있습니다.' : '인증키 하나로 지도, 규제, 공시지가, 소유구분을 모두 조회합니다.'}</p></div>
    ${canConnect() ? '' : '<div class="note mid"><b>지금은 미리보기 화면입니다</b>실제 자료는 PC의 시작 파일이나 설치한 휴대폰 앱에서 볼 수 있습니다.</div>'}
    ${usesTeamKey() ? '<p class="small">팀 인증키로 연결돼 있어서 따로 할 일이 없습니다.</p>' : hasKey() ? '<button class="btn soft" data-act="off">연결 끊기</button>' : `<ol class="steps">
      <li><div><b>브이월드에서 인증키를 받아주세요</b><span class="small">이미 있다면 그대로 쓰면 됩니다. 활용 API는 검색, 2D데이터, WMTS, 국가중점데이터를 선택해주세요.</span><span><a href="https://www.vworld.kr/" target="_blank" rel="noopener">브이월드 열기</a></span></div></li>
      <li><div><b>서비스 URL을 아래 주소로 바꿔주세요</b><span class="small">다른 주소로 등록된 키는 이 앱에서 쓸 수 없습니다.</span><code class="addr">${SERVICE_URL}<button class="btn mini tint" data-act="copy">복사</button></code></div></li>
      <li><div><b>인증키를 붙여넣어 주세요</b><input class="input" id="key" type="password" autocomplete="off" spellcheck="false" aria-label="브이월드 인증키" placeholder="인증키">
      <label class="switch"><input type="checkbox" id="remember"><span><b style="font-weight:600">이 기기에 기억하기</b><span class="small" style="display:block">여럿이 쓰는 PC에서는 켜지 말아주세요</span></span></label></div></li></ol><p class="small" id="keymsg" role="alert" style="color:var(--bad)"></p><button class="btn" data-act="connect" ${canConnect() ? '' : 'disabled'}>연결하기</button>`}</section>
    <section class="sec stack" style="gap:18px"><div><h2>작성자</h2><p class="sub" style="margin-top:6px">조서 첫 장에 들어갑니다.</p></div><label class="field"><span>소속</span><input class="input" id="team" maxlength="40" value="${esc(prefs.get('team'))}" placeholder="예: 농촌개발팀"></label><label class="field"><span>이름</span><input class="input" id="who" maxlength="20" value="${esc(prefs.get('who'))}"></label></section>
    <section class="sec stack"><div><h2>백업</h2><p class="sub" style="margin-top:6px">사업은 이 기기에만 저장됩니다. 기기를 바꾸기 전에 백업 파일을 만들어주세요.</p></div>${keep ? '' : '<div class="note bad"><b>이 화면에서는 저장이 유지되지 않습니다</b>창을 닫으면 사업이 사라집니다.</div>'}<div class="pair even"><button class="btn soft" data-act="backup">백업 만들기</button><button class="btn soft" data-act="restore">백업 불러오기</button></div><input type="file" id="file" accept=".json,application/json" hidden></section>
    <p class="small">${APP.name} ${APP.version}</p></main></div>`;
    for (const [id, k] of [['team', 'team'], ['who', 'who']]) app.querySelector('#' + id).oninput = (e) => prefs.set(k, e.target.value.trim());
    app.querySelector('#file').onchange = (e) => restore(e.target.files[0]);
  };
  async function restore(file) {
    if (!file) return;
    try {
      if (file.size > 30e6) throw new Error('파일이 너무 큽니다.');
      let j; try { j = JSON.parse(await file.text()); } catch { throw new Error('이 앱의 백업 파일이 아닙니다.'); }
      if (j.kind !== 'rural-review-backup' || !Array.isArray(j.projects)) throw new Error('이 앱의 백업 파일이 아닙니다.');
      const ps = j.projects.map(upgrade), have = new Map((await storage.list()).map((p) => [p.id, p])), dup = ps.filter((p) => have.has(p.id)).length;
      if (dup && !(await ask({ title: '같은 사업이 있습니다', text: `${dup}개 사업을 백업 파일의 내용으로 바꾸시겠습니까?`, yes: '바꾸기' }))) return;
      for (const p of ps) await storage.put(p); toast(`사업 ${ps.length}개를 불러왔습니다.`); go('home');
    } catch (e) { toast(e.message); }
  }
  actions(app, {
    back: () => history.length > 1 ? history.back() : go('home'), copy: () => copy(SERVICE_URL),
    async connect(_, b) {
      const k = app.querySelector('#key').value.trim(), msg = app.querySelector('#keymsg'), rem = app.querySelector('#remember').checked; msg.textContent = '';
      if (!/^[A-Za-z0-9_-]{12,128}$/.test(k)) { msg.textContent = '인증키 형식이 맞지 않습니다. 영문, 숫자, -만 들어갑니다.'; return; }
      try { await busy(b, '확인하는 중', () => vworldSource.test(k)); setKey(k); prefs.set('key', rem ? k : null); toast('연결했습니다.'); draw(); } catch (e) { msg.textContent = e.message; }
    },
    off() { setKey(''); prefs.set('key', null); toast('인증키를 지웠습니다.'); draw(); },
    async backup() { try { const projects = (await storage.list()).filter((p) => p.mode !== 'demo'); if (!projects.length) throw new Error('백업할 사업이 없습니다.'); const d = new Date(); await deliver(new TextEncoder().encode(JSON.stringify({ kind: 'rural-review-backup', version: APP.version, projects })), `입지검토_백업_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`, 'json'); } catch (e) { toast(e.message); } },
    restore: () => app.querySelector('#file').click(),
  });
  draw();
}
