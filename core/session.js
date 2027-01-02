/* 지금 열려 있는 사업의 상태. 화면은 이 파일의 함수로만 자료를 바꿉니다. */
import { REGULATIONS } from '../config/regulations.config.js';
import { analyze } from './analysis.js';
import { toTM } from './projection.js';
import { bounds, convexPieces, piecesArea, isSimpleRing, area, pointInGeom, unionBounds } from './geometry.js';
import { storage } from '../data/storage.js';
import { vworldSource } from '../data/source.vworld.js';
import { demoSource } from '../data/source.demo.js';

export const S = { project: null, source: null, parcels: new Map(), info: new Map(), layers: new Map(), result: null, loading: 0, problems: [] };
const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const emit = (what) => subs.forEach((f) => f(what));

let saveTimer = null, layerSeq = 0, epoch = 0; export const saveState = { error: '' };
export function touch(now = false) {
  if (!S.project) return; S.project.updatedAt = Date.now();
  clearTimeout(saveTimer); const p = S.project;
  const run = () => storage.put(p).then(() => { saveState.error = ''; }, (e) => { saveState.error = e.message; emit('save'); });
  if (now) return run(); saveTimer = setTimeout(run, 400);
}

export function openProject(p) {
  epoch++; S.project = p; S.source = p.mode === 'demo' ? demoSource : vworldSource;
  S.parcels = new Map(); S.info = new Map(); S.layers = new Map(); S.result = null; S.loading = 0; S.problems = [];
  recompute(); return loadSelected();
}
export async function closeProject() { if (S.project) { clearTimeout(saveTimer); await touch(true); } epoch++; S.project = null; S.result = null; }

export const boundaryTM = () => S.project.boundary ? [[S.project.boundary.map(toTM)]] : null;
export const isSelected = (pnu) => S.project.selected.some((s) => s.pnu === pnu);
export const missingShapes = () => S.project.selected.filter((s) => !S.parcels.has(s.pnu));
export const complete = () => S.project.selected.length > 0 && !S.loading && !missingShapes().length;

/* 직접 확인한 답. 필지나 경계가 바뀌면 다시 확인해야 하므로 그때의 땅과 묶어 둡니다 */
const landKey = (p) => { let h = 5381; for (const c of p.selected.map((s) => s.pnu).sort().join() + JSON.stringify(p.boundary || '')) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return String(h); };
const answers = (p) => Object.fromEntries(Object.entries(p.checks).filter(([, v]) => v?.answer && v.land === landKey(p)).map(([id, v]) => [id, v.answer]));
export function setAnswer(id, answer) { S.project.checks[id] = { ...S.project.checks[id], answer, land: landKey(S.project), done: false }; changed('conditions'); }

export function recompute() {
  const p = S.project; if (!p) return;
  const parcels = p.selected.map((s) => S.parcels.get(s.pnu)).filter(Boolean);
  const layers = new Map(S.layers);
  for (const [id, im] of Object.entries(p.imports)) layers.set(id, { ok: true, imported: true, features: im.features, source: `${im.source} · ${im.date}` });
  S.result = analyze({ parcels, info: S.info, layers, boundary: boundaryTM(), conditions: p.conditions, answers: answers(p) });
  if (!S.loading && !missingShapes().length) p.summary = { count: S.result.total.count, area: S.result.total.taken, hit: S.result.counts.hit };
}
const changed = (what) => { recompute(); touch(); emit(what); };

export function addParcels(list) { for (const p of list) if (!S.parcels.has(p.pnu)) S.parcels.set(p.pnu, p); emit('map'); }

/* 필지 하나의 토지 정보 세 가지를 받습니다. 하나가 실패해도 나머지는 보여줍니다. */
async function loadInfo(pnu, force = false) {
  const now = S.info.get(pnu) || {}, src = S.source, my = epoch;
  await Promise.all(['landuse', 'ledger', 'price'].map(async (k) => {
    if (now[k]?.data && !force) return;
    let v; try { v = { data: await src[k](pnu) }; } catch (e) { v = { error: e.message }; }
    if (my !== epoch) return;
    S.info.set(pnu, { ...S.info.get(pnu), [k]: v });
  }));
}

/* 선택한 땅 주변의 규제 도면을 받아 겹치는 면적을 잽니다 */
async function loadLayers() {
  const my = epoch, seq = ++layerSeq, ps = S.project.selected.map((s) => S.parcels.get(s.pnu)).filter(Boolean);
  if (!ps.length) { S.layers = new Map(); return; }
  const b = unionBounds(ps.map((p) => bounds(p.ll))), pad = 0.0003, box = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad], next = new Map();
  await Promise.all(REGULATIONS.filter((r) => r.layer).map(async (r) => {
    try { next.set(r.id, { ok: true, features: await S.source.layer(r.layer, box) }); } catch (e) { next.set(r.id, { ok: false, error: e.message }); }
  }));
  if (my === epoch && seq === layerSeq) S.layers = next;
}

export async function loadSelected(force = false) {
  const my = epoch; S.loading++; S.problems = []; emit('data');
  try {
    await Promise.all(S.project.selected.map(async (s) => {
      if (!S.parcels.has(s.pnu)) {
        try { const p = await S.source.parcelByPnu(s.pnu); if (my !== epoch) return; S.parcels.set(s.pnu, p); s.label = p.label; }
        catch (e) { if (my === epoch) S.problems.push(`${s.label}: ${e.message}`); return; }
      }
      await loadInfo(s.pnu, force);
    }));
    if (my === epoch) await loadLayers();
  } finally { if (my === epoch) { S.loading--; changed('data'); } }
}

export function toggleParcel(p) {
  const list = S.project.selected, i = list.findIndex((s) => s.pnu === p.pnu);
  if (i >= 0) list.splice(i, 1); else { S.parcels.set(p.pnu, p); list.push({ pnu: p.pnu, label: p.label }); }
  if (!list.length) S.project.boundary = null;
  changed('select'); loadSelected();
}
export function clearSelection() { S.project.selected = []; S.project.boundary = null; S.layers = new Map(); changed('select'); }
export function clearBoundary() { S.project.boundary = null; changed('select'); }

/* 그린 영역에 걸친 필지를 고릅니다. 영역 안의 필지를 모두 새로 받은 뒤 고르므로 빠지는 필지가 없습니다. */
export async function selectByArea(ringLL, minRatio = 0.01) {
  const my = epoch;
  if (ringLL.length < 3) throw new Error('점을 세 개 이상 찍어주세요.');
  const ring = ringLL.map(toTM); if (!isSimpleRing(ring)) throw new Error('선이 서로 엇갈렸습니다. 다시 그려주세요.');
  const b = bounds([[ringLL]]); if (b[2] - b[0] > 0.03 || b[3] - b[1] > 0.03) throw new Error('영역이 너무 넓습니다. 3km 안쪽으로 그려주세요.');
  const got = await S.source.parcelsInBox(b); if (my !== epoch) return null; addParcels(got.parcels);
  const g = [[ring]], picked = got.parcels.filter((p) => { const full = area(p.xy), a = piecesArea(convexPieces(p.xy, g)); return a > 1 && a / full >= minRatio; });
  if (!picked.length) throw new Error('이 영역에는 필지가 없습니다.');
  if (picked.length > 200) throw new Error(`필지가 ${picked.length}개입니다. 200개 이하로 나눠서 그려주세요.`);
  S.project.boundary = ringLL; S.project.selected = picked.map((p) => ({ pnu: p.pnu, label: p.label }));
  changed('select'); loadSelected(); return { count: picked.length, skipped: got.skipped };
}
export const parcelAt = (ll) => [...S.parcels.values()].find((p) => pointInGeom(ll, p.ll));

export function setProject(patch) { Object.assign(S.project, patch); changed('project'); }
export function setCondition(patch) { Object.assign(S.project.conditions, patch); changed('conditions'); }
export function setCheck(id, patch) { S.project.checks[id] = { ...S.project.checks[id], ...patch }; touch(); emit('check'); }
export function setImport(id, data) { if (data) S.project.imports[id] = data; else delete S.project.imports[id]; changed('data'); }
