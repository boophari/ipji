/* 건축개요 계산: 용도지역별 상한으로 지을 수 있는 최대 규모와 계획의 비율 */
import { BUILDING_LIMITS, BUILDING_USES } from '../config/building.config.js';
export function building(result, c) {
  const { taken, siteArea: area } = result.total, scale = taken ? area / taken : 1, val = (v) => (v === '' || v == null || !Number(v) ? null : Number(v));
  const zones = Object.entries(result.zones).map(([zone, a]) => { const l = BUILDING_LIMITS[zone.replace(/^제/, '')]; return { zone, area: a * scale, bcr: l?.[0] ?? null, far: l?.[1] ?? null }; });
  const ok = area > 0 && zones.length > 0 && !result.zoneMissing && zones.every((z) => z.bcr), sum = (k) => zones.reduce((s, z) => s + z.area * z[k] / 100, 0), all = zones.reduce((s, z) => s + z.area, 0);
  const maxBuild = ok ? sum('bcr') : null, maxFloor = ok ? sum('far') : null, bcr = ok ? maxBuild / all * 100 : null, far = ok ? maxFloor / all * 100 : null;
  const build = val(c.buildArea), floor = val(c.floorArea), planBcr = build && area ? build / area * 100 : null, planFar = floor && area ? floor / area * 100 : null;
  return { area, zones, ok, mixed: zones.length > 1, bcr, far, maxBuild, maxFloor, build, floor, floors: val(c.floors), use: [...BUILDING_USES.filter((u) => c.uses?.includes(u.id)).map((u) => u.name), c.use].filter(Boolean).join(', '), planBcr, planFar, overBcr: ok && planBcr != null ? planBcr > bcr + 1e-6 : null, overFar: ok && planFar != null ? planFar > far + 1e-6 : null };
}
