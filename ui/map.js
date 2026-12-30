/* 지도 그리기와 손동작. 무엇을 선택했는지는 모르고, 눌린 위치만 알려줍니다. */
import { HALF, toMerc, fromMerc } from '../core/projection.js';
import { COLORS } from '../config/app.config.js';
import { bounds, unionBounds } from '../core/geometry.js';

const BASE = 2 * HALF / 256;
export class MapView {
  constructor(canvas, { onTap, onMove, scene, still = false, pad = 70 }) {
    Object.assign(this, { still, pad, c: canvas, x: canvas.getContext('2d'), onTap, onMove, scene, center: toMerc([128.6014, 35.8714]), zoom: 17, tiles: new Map(), base: 'Base', w: 1, h: 1, frame: 0, ptr: new Map(), tileErr: 0, tileOk: 0 });
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas); this.resize(); this.bind();
  }
  destroy() { this.dead = true; this.ro.disconnect(); clearTimeout(this.mt); for (const t of this.tiles.values()) t.img?.close?.(); this.tiles.clear(); }
  get res() { return BASE / 2 ** this.zoom; }
  resize() { const d = Math.min(2, devicePixelRatio || 1), r = this.c.getBoundingClientRect(); if (!r.width) return; this.w = r.width; this.h = r.height; this.c.width = r.width * d; this.c.height = r.height * d; this.d = d; if (this.wantFit) { const f = this.wantFit; this.wantFit = null; this.fit(f); } this.redraw(); }
  redraw() { if (!this.frame && !this.dead) this.frame = requestAnimationFrame(() => { this.frame = 0; if (!this.dead) this.draw(); }); }
  px([mx, my]) { return [(mx - this.center[0]) / this.res + this.w / 2, (this.center[1] - my) / this.res + this.h / 2]; }
  merc([x, y]) { return [this.center[0] + (x - this.w / 2) * this.res, this.center[1] - (y - this.h / 2) * this.res]; }
  view() { return [...fromMerc(this.center), this.zoom]; }
  box() { const a = fromMerc(this.merc([0, this.h])), b = fromMerc(this.merc([this.w, 0])); return [a[0], a[1], b[0], b[1]]; }
  setView([lon, lat, z]) { this.center = toMerc([lon, lat]); if (z) this.zoom = z; this.moved(); }
  fit(geoms) { if (!geoms.length) return; if (this.w < 10) { this.wantFit = geoms; return; } const b = unionBounds(geoms.map(bounds)), pad = this.pad; this.center = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; const s = Math.max((b[2] - b[0]) / Math.max(80, this.w - pad * 2), (b[3] - b[1]) / Math.max(80, this.h - pad * 2.2), 0.05); this.zoom = Math.max(7, Math.min(19, Math.log2(BASE / s))); this.moved(); }
  zoomAt(z, p = [this.w / 2, this.h / 2]) { z = Math.max(7, Math.min(20, z)); const m = this.merc(p); this.zoom = z; const n = this.merc(p); this.center = [this.center[0] + m[0] - n[0], this.center[1] + m[1] - n[1]]; this.moved(); }
  moved() { this.redraw(); clearTimeout(this.mt); this.mt = setTimeout(() => !this.dead && this.onMove?.(), 350); }
  bind() {
    const at = (e) => { const r = this.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    if (this.still) { this.c.onclick = (e) => this.onTap(fromMerc(this.merc(at(e)))); return; }
    this.c.onpointerdown = (e) => { this.c.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, at(e)); this.drag = this.ptr.size === 1 ? { p: at(e), far: false } : { far: true }; };
    this.c.onpointermove = (e) => {
      if (!this.ptr.has(e.pointerId)) return; const p = at(e), old = this.ptr.get(e.pointerId), pts = [...this.ptr];
      if (pts.length === 2) {
        const o = pts.find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(old[0] - o[0], old[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]), mid = [(p[0] + o[0]) / 2, (p[1] + o[1]) / 2], om = [(old[0] + o[0]) / 2, (old[1] + o[1]) / 2];
        this.shift(mid[0] - om[0], mid[1] - om[1]); if (d0 > 5) this.zoomAt(this.zoom + Math.log2(d1 / d0), mid);
      } else if (this.drag) { if (!this.drag.far && Math.hypot(p[0] - this.drag.p[0], p[1] - this.drag.p[1]) > 7) { this.drag.far = true; this.shift(p[0] - this.drag.p[0], p[1] - this.drag.p[1]); } else if (this.drag.far) this.shift(p[0] - old[0], p[1] - old[1]); }
      this.ptr.set(e.pointerId, p);
    };
    const up = (e, tap) => { if (!this.ptr.delete(e.pointerId)) return; if (tap && this.drag && !this.drag.far) this.onTap(fromMerc(this.merc(at(e)))); if (this.ptr.size) this.drag = { far: true }; else this.drag = null; };
    this.c.onpointerup = (e) => up(e, true); this.c.onpointercancel = (e) => up(e, false);
    this.c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomAt(this.zoom - Math.max(-1, Math.min(1, e.deltaY / 240)), at(e)); }, { passive: false });
  }
  shift(dx, dy) { this.center = [this.center[0] - dx * this.res, this.center[1] + dy * this.res]; this.moved(); }
  setBase(b) { this.base = b; this.redraw(); }

  drawTiles(source) {
    const z = Math.max(6, Math.min(19, Math.round(this.zoom))), span = 2 * HALF / 2 ** z, size = span / this.res, a = this.merc([0, 0]), b = this.merc([this.w, this.h]);
    const x0 = Math.floor((a[0] + HALF) / span), x1 = Math.floor((b[0] + HALF) / span), y0 = Math.floor((HALF - a[1]) / span), y1 = Math.floor((HALF - b[1]) / span), want = new Set();
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 80) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const id = `${this.base}/${z}/${x}/${y}`; want.add(id); let t = this.tiles.get(id);
      if (!t) { t = { st: 0 }; this.tiles.set(id, t); source.tile(this.base, z, x, y).then((img) => { if (this.dead) return img.close?.(); t.img = img; t.st = 1; this.tileOk++; this.redraw(); }, () => { t.st = 2; t.at = Date.now(); this.tileErr++; this.redraw(); }); }
      if (t.st === 2 && Date.now() - t.at > 20000) this.tiles.delete(id);
      if (t.img) { const p = this.px([x * span - HALF, HALF - y * span]); this.x.drawImage(t.img, p[0], p[1], size + 0.6, size + 0.6); }
    }
    if (this.tiles.size > 160) for (const [id, t] of this.tiles) { if (this.tiles.size <= 120) break; if (!want.has(id) && t.st) { t.img?.close?.(); this.tiles.delete(id); } }
  }
  /* 선택한 필지에 지번과 값을 두 줄로 적음. 필지가 작으면 지번만, 더 작으면 적지 않습니다 */
  drawLabels(s, seen) {
    const { x } = this; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 4; x.strokeStyle = '#ffffffee';
    for (const p of seen) { if (!s.selected.has(p.pnu)) continue; const b = p.mb, w = (b[2] - b[0]) / this.res, h = (b[3] - b[1]) / this.res; if (w < 34 || h < 16) continue; const q = this.px([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]), two = w >= 56 && h >= 34; const put = (t, dy, f, c) => { x.font = f + ' Pretendard, "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif'; x.strokeText(t, q[0], q[1] + dy); x.fillStyle = c; x.fillText(t, q[0], q[1] + dy); };
      put(p.label.split(' ').at(-1), two ? -9 : 0, '600 12px', '#333d4b'); if (two) put(s.labels.get(p.pnu) || '', 8, '700 14px', COLORS.selectText); }
  }
  path(g, tf) { const x = this.x; x.beginPath(); for (const poly of g) for (const r of poly) { r.forEach((p, i) => { const q = this.px(tf ? tf(p) : p); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); } }
  draw() {
    const { x } = this, s = this.scene(); x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, this.w, this.h); x.fillStyle = '#eef0ea'; x.fillRect(0, 0, this.w, this.h); x.lineJoin = 'round';
    if (s.source.hasTiles && s.connected) this.drawTiles(s.source);
    const vb = [...this.merc([0, this.h]), ...this.merc([this.w, 0])], seen = s.parcels.filter((p) => { const b = p.mb ??= bounds(p.mc); return b[0] < vb[2] && b[2] > vb[0] && b[1] < vb[3] && b[3] > vb[1]; }), sat = this.base === 'Satellite';
    if (this.zoom > 14.5) for (const p of seen) { this.path(p.mc); x.fillStyle = s.source.hasTiles ? '#ffffff14' : p.jimok === '도로' ? '#ffffff' : p.jimok === '임야' ? '#d5e6cf' : p.jimok === '대' ? '#f3e7d3' : '#f7f6e6'; x.fill('evenodd'); x.strokeStyle = sat ? '#ffe28a' : '#8f9a86'; x.lineWidth = 1; x.stroke(); }
    for (const l of s.overlays) { x.save(); for (const g of l.features) { this.path(g); x.globalAlpha = 0.2; x.fillStyle = l.color; x.fill('evenodd'); x.globalAlpha = 1; x.strokeStyle = l.color; x.lineWidth = 2; x.setLineDash([7, 5]); x.stroke(); } x.restore(); }
    for (const p of s.parcels) if (s.selected.has(p.pnu)) { this.path(p.mc); x.fillStyle = COLORS.select + '4d'; x.fill('evenodd'); x.strokeStyle = COLORS.selectLine; x.lineWidth = 2.5; x.stroke(); }
    if (s.boundary) { this.path([[s.boundary]], toMerc); x.strokeStyle = COLORS.boundary; x.lineWidth = 3; x.setLineDash([10, 6]); x.stroke(); x.setLineDash([]); }
    if (s.labels) this.drawLabels(s, seen);
    else if (this.zoom > 16.4) { x.textAlign = 'center'; x.textBaseline = 'middle'; for (const p of seen) { const b = p.mb; if ((b[2] - b[0]) / this.res < 40) continue; const q = this.px([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]), on = s.selected.has(p.pnu), t = p.label.split(' ').at(-1); x.font = `${on ? 700 : 500} 12px Pretendard, "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif`; x.lineWidth = 3.5; x.strokeStyle = '#ffffffe8'; x.strokeText(t, q[0], q[1]); x.fillStyle = on ? COLORS.selectText : '#3d4a3f'; x.fillText(t, q[0], q[1]); } }
    if (s.drawing) { const pts = s.drawing.map((p) => this.px(toMerc(p))); if (pts.length) { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); if (pts.length > 2) { x.closePath(); x.fillStyle = COLORS.boundary + '22'; x.fill(); } x.strokeStyle = COLORS.boundary; x.lineWidth = 3; x.stroke(); for (const p of pts) { x.beginPath(); x.arc(p[0], p[1], 6, 0, 7); x.fillStyle = '#fff'; x.fill(); x.stroke(); } } }
    const lat = fromMerc(this.center)[1], mpp = this.res * Math.cos(lat * Math.PI / 180), step = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000].find((v) => v / mpp > 46) || 100000, len = step / mpp;
    x.strokeStyle = '#191f28'; x.lineWidth = 2; const sy = this.still ? this.h - 14 : 84; x.beginPath(); x.moveTo(16, sy - 5); x.lineTo(16, sy); x.lineTo(16 + len, sy); x.lineTo(16 + len, sy - 5); x.stroke(); x.font = '600 12px sans-serif'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.lineWidth = 3; x.strokeStyle = '#ffffffd9'; const label = step >= 1000 ? step / 1000 + 'km' : step + 'm'; x.strokeText(label, 22 + len, sy); x.fillStyle = '#191f28'; x.fillText(label, 22 + len, sy);
  }
}
