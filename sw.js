const FILES = ["./", "config/api-contract.json", "config/app.config.js", "config/building.config.js", "config/laws.config.js", "config/permits.config.js", "config/regulations.config.js", "config/team-key.js", "core/analysis.js", "core/building.js", "core/geometry.js", "core/projection.js", "core/session.js", "data/parsers.js", "data/project.js", "data/runtime.js", "data/source.demo.js", "data/source.vworld.js", "data/storage.js", "data/vworld.web.js", "icon.png", "icons/app-192.png", "icons/app-512.png", "icons/app-apple.png", "icons/app-mask.png", "main.js", "manifest.webmanifest", "report/form.js", "report/form.page.js", "report/form.template.js", "report/formal.js", "report/hwp.js", "report/model.js", "report/output.js", "report/pdf.js", "styles/app.css", "styles/tokens.css", "ui/basis.js", "ui/deliver.js", "ui/dom.js", "ui/install.js", "ui/map.js", "ui/pricemap.js", "ui/screens/create.js", "ui/screens/home.js", "ui/screens/project.js", "ui/screens/settings.js", "ui/screens/tab.land.js", "ui/screens/tab.map.js", "ui/screens/tab.report.js", "ui/screens/tab.review.js"];
/* 웹앱을 인터넷이 없을 때도 열리게 합니다. 새 버전을 올리면 다음에 열 때 바로 바뀌도록 인터넷을 먼저 봅니다.
 * 브이월드에서 받은 자료는 저장하지 않습니다. */
const CACHE = 'rural-review';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = u.origin + u.pathname;
    try { const r = await fetch(key, { cache: 'no-cache' }); if (r.ok) c.put(key, r.clone()); return r; }
    catch { return (await c.match(key)) || (e.request.mode === 'navigate' && await c.match('./')) || Response.error(); }
  })());
});
