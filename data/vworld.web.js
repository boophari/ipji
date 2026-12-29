/* 웹앱용 조회: 휴대폰이 브이월드에 직접 묻습니다.
 * 브이월드는 다른 사이트의 일반 요청을 막아두고 JSONP(callback)를 안내하므로 그 방식을 씁니다. */
let contract = null, n = 0;
const load = () => contract ??= fetch(new URL('../config/api-contract.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('앱 파일을 불러오지 못했습니다.'); return r.json(); }).catch((e) => { contract = null; throw e; });
const fail = (msg, retry) => Object.assign(new Error(msg), { retry });

export async function webUrl(op, params, key) {
  const c = await load(), o = c.ops[op];
  for (const [k, rule] of Object.entries(o.params)) if (!new RegExp(rule).test(params[k] ?? '')) throw fail('조회 조건이 맞지 않습니다.');
  if (o.image) return `https://${c.host}` + o.path.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(k === 'key' ? key : params[k]));
  return `https://${c.host}${o.path}?` + new URLSearchParams({ ...o.fixed, ...params, key, domain: location.origin });
}

export async function webCall(op, params, key) {
  const url = await webUrl(op, params, key), name = '__vw' + (++n), s = document.createElement('script');
  return new Promise((ok, no) => {
    const end = (fn, v) => { clearTimeout(t); s.remove(); globalThis[name] = () => {}; setTimeout(() => delete globalThis[name], 60000); fn(v); };
    const t = setTimeout(() => end(no, fail('브이월드 응답이 늦습니다. 잠시 후 다시 시도해주세요.', true)), 25000);
    globalThis[name] = (j) => end(ok, j);
    s.onerror = () => end(no, fail('브이월드에 연결하지 못했습니다. 인터넷을 확인해주세요.', true));
    s.onload = () => setTimeout(() => s.isConnected && end(no, fail('브이월드 응답을 읽지 못했습니다.')), 50);
    s.src = url + '&callback=' + name; document.head.append(s);
  });
}

export async function webTile(params, key) {
  const img = new Image(); img.src = await webUrl('tile', params, key); await img.decode(); return img;
}
