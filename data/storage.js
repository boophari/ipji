/* 저장소. 지금은 이 기기(IndexedDB)에만 저장합니다.
 * 나중에 서버를 붙이려면 아래 네 함수(list, get, put, remove)만 서버 호출로 바꾸면 됩니다. */
const DB = 'rural-review', mem = new Map(); let dbp = null;

function open() {
  return dbp ??= new Promise((ok) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
}
async function tx(mode, fn) {
  const db = await open(); if (!db) return null;
  return new Promise((ok, no) => { const t = db.transaction('projects', mode), q = fn(t.objectStore('projects')); t.oncomplete = () => ok({ v: q.result }); t.onerror = t.onabort = () => no(new Error('저장 공간이 부족합니다.')); });
}
export const storage = {
  persistent: async () => !!(await open()),
  async list() { const r = await tx('readonly', (s) => s.getAll()); return r ? r.v : [...mem.values()]; },
  async get(id) { const r = await tx('readonly', (s) => s.get(id)); return r ? r.v : mem.get(id); },
  async put(p) { const c = structuredClone(p); if (!(await tx('readwrite', (s) => s.put(c)))) mem.set(p.id, c); },
  async remove(id) { if (!(await tx('readwrite', (s) => s.delete(id)))) mem.delete(id); },
};

/* 짧은 설정값 (작성자, 소속, 기억하기를 켠 인증키) */
export const prefs = {
  get(k, d = '') { try { return JSON.parse(localStorage.getItem('rr3-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v == null || v === '' ? localStorage.removeItem('rr3-' + k) : localStorage.setItem('rr3-' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
