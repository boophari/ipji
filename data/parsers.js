/* 브이월드 응답 해석. 응답 형식이 바뀌면 이 파일만 고칩니다.
 * 원칙: 자료가 비어 있거나 형식이 다르면 '없음'으로 넘기지 않고 오류로 알립니다. */
import { toTM, toMerc, mapGeom } from '../core/projection.js';
import { cleanRing, isSimpleRing, signedArea } from '../core/geometry.js';

const FRIENDLY = [
  [/KEY|AUTH/i, '인증키를 확인해주세요. 브이월드에 등록한 서비스 URL도 앱 주소와 같아야 합니다.'],
  [/LIMIT|QUOTA/i, '오늘 조회할 수 있는 횟수를 넘었습니다. 내일 다시 시도해주세요.'],
  [/PARAM|TYPE|RANGE/i, '요청 형식이 맞지 않습니다.'],
];
export function apiError(code, fallback) {
  const f = FRIENDLY.find(([re]) => re.test(code || ''));
  const e = new Error((f ? f[1] : fallback || '브이월드가 응답하지 않습니다. 잠시 후 다시 시도해주세요.') + (code ? ` (${String(code).slice(0, 40)})` : ''));
  e.code = code; return e;
}

/* /req/* 공통 */
export function readResponse(json) {
  const r = json?.response; if (!r) throw apiError('', '브이월드 응답을 읽지 못했습니다.');
  const st = String(r.status || '').toUpperCase();
  if (st === 'NOT_FOUND') return null;
  if (st !== 'OK') throw apiError(r.error?.code || 'UNKNOWN', r.error?.text);
  return r;
}

export function parseSearch(json, regions) {
  const r = readResponse(json); if (!r) return [];
  return (r.result?.items || []).flatMap((it) => {
    const lon = Number(it.point?.x), lat = Number(it.point?.y), label = it.address?.parcel || it.title || '', pnu = /^\d{19}$/.test(it.id || '') ? it.id : null;
    const region = regions.find((g) => (pnu ? pnu.startsWith(g.id) : g.match.test(label)));
    return label && region && Number.isFinite(lon) && Number.isFinite(lat) ? [{ label, lon, lat, pnu }] : [];
  });
}

export function parseGeometry(g) {
  if (!g || !['Polygon', 'MultiPolygon'].includes(g.type)) throw new Error('면 모양의 도형만 쓸 수 있습니다.');
  const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((poly) => poly.map((ring) => cleanRing(ring.map(([x, y]) => {
    x = Number(x); y = Number(y);
    if (!(x > 123 && x < 133 && y > 32 && y < 40)) throw new Error('경위도(EPSG:4326) 좌표가 아닙니다.');
    return [x, y];
  }))).filter((r) => r.length > 2)).filter((p) => p.length);
  if (!polys.length) throw new Error('빈 도형입니다.');
  return polys;
}

export function makeParcel(pnu, label, jimok, ll) {
  const xy = mapGeom(ll, toTM);
  for (const poly of xy) for (const r of poly) if (!isSimpleRing(r) || Math.abs(signedArea(r)) < 1e-3) throw new Error('도형 오류');
  return { pnu, label, jimok, ll, xy, mc: mapGeom(ll, toMerc) };
}

const JIMOK = { 전: '전', 답: '답', 과: '과수원', 목: '목장용지', 임: '임야', 광: '광천지', 염: '염전', 대: '대', 장: '공장용지', 학: '학교용지', 차: '주차장', 주: '주유소용지', 창: '창고용지', 도: '도로', 철: '철도용지', 제: '제방', 천: '하천', 구: '구거', 유: '유지', 양: '양어장', 수: '수도용지', 공: '공원', 체: '체육용지', 원: '유원지', 종: '종교용지', 사: '사적지', 묘: '묘지', 잡: '잡종지' };
export function parseParcels(json) {
  const r = readResponse(json); if (!r) return { parcels: [], skipped: 0, pages: 1 };
  const fs = r.result?.featureCollection?.features; if (!Array.isArray(fs)) throw apiError('', '지적도 응답을 읽지 못했습니다.');
  const parcels = []; let skipped = 0;
  for (const f of fs) {
    const p = f.properties || {}, pnu = String(p.pnu || '');
    try {
      if (!/^\d{19}$/.test(pnu)) throw 0;
      const jibun = String(p.jibun || ''), mark = jibun.trim().match(/([가-힣])$/)?.[1];
      parcels.push(makeParcel(pnu, String(p.addr || jibun || pnu), JIMOK[mark] || '', parseGeometry(f.geometry)));
    } catch { skipped++; }
  }
  return { parcels, skipped, pages: Number(r.page?.total) || 1 };
}

export function parseLayer(json) {
  const r = readResponse(json); if (!r) return { features: [], pages: 1 };
  const fs = r.result?.featureCollection?.features; if (!Array.isArray(fs)) throw apiError('', '도면 응답을 읽지 못했습니다.');
  return { features: fs.map((f) => mapGeom(parseGeometry(f.geometry), toTM)), pages: Number(r.page?.total) || 1 };
}

/* /ned/data/* 공통 */
function readNed(json, root) {
  if (json?.response) readResponse(json);
  let box = json?.[root]; if (!box) throw apiError(json?.error?.code || json?.resultCode || '', '토지 정보 응답을 읽지 못했습니다.');
  const code = String(box.resultCode ?? box.error ?? '').trim();
  if (code && !/^(0|00|OK|NORMAL.*|INFO-0*)$/i.test(code)) throw apiError(code, box.resultMsg || box.message);
  let rows = box.field ?? box[root] ?? [];
  if (!Array.isArray(rows)) rows = [rows];
  const total = Number(box.totalCount);
  if (total > rows.length) throw apiError('', '자료가 일부만 도착했습니다. 다시 조회해주세요.');
  return rows;
}

export function parseLanduse(json) {
  const seen = new Map();
  for (const r of readNed(json, 'landUses')) {
    const name = String(r.prposAreaDstrcCodeNm || '').trim(); if (!name) continue;
    const text = String(r.cnflcAtNm || ''), rel = /접/.test(text) || String(r.cnflcAt) === '3' ? 'touch' : /저촉/.test(text) || String(r.cnflcAt) === '2' ? 'conflict' : 'in';
    const old = seen.get(name); if (!old || (old.rel === 'touch' && rel !== 'touch')) seen.set(name, { name, rel, date: r.lastUpdtDt || '' });
  }
  if (!seen.size) throw apiError('', '토지이용계획 자료가 비어 있습니다.');
  return [...seen.values()];
}

const OWNER = { 1: 'private', 2: 'national', 3: 'private', 4: 'public', 5: 'public', 6: 'private', 7: 'private', 8: 'private', 9: 'private' };
export function parseLedger(json) {
  const r = readNed(json, 'ladfrlVOList')[0]; if (!r) throw apiError('', '토지대장 자료가 비어 있습니다.');
  const name = String(r.posesnSeCodeNm || '').trim(), code = String(r.posesnSeCode ?? '').replace(/^0+(?=\d)/, '');
  const owner = OWNER[code] || (/국유/.test(name) ? 'national' : /도유|시유|군유|구유|공유지/.test(name) ? 'public' : /개인|법인|종중|종교|단체|외국/.test(name) ? 'private' : null);
  return { jimok: String(r.lndcgrCodeNm || '').trim(), area: Number(r.lndpclAr) || null, owner, ownerName: name || '확인 안 됨', date: r.lastUpdtDt || '' };
}

export function parsePrice(json) {
  const rows = readNed(json, 'indvdLandPrices').map((r) => ({ year: String(r.stdrYear || ''), month: String(r.stdrMt || ''), value: Number(r.pblntfPclnd) })).filter((r) => r.value > 0);
  rows.sort((a, b) => (b.year + b.month).localeCompare(a.year + a.month));
  return rows[0] || { value: null, year: '' };
}
