/* 인허가 판단 기준 (사업 면적, 근거 법령, 시행 방식, 공사 내용에 따라 달라지는 것).
 * 법이 바뀌면 LIMITS의 숫자와 CHECKED_ON만 고치면 됩니다. 화면 코드는 건드릴 필요가 없습니다.
 *
 * 각 규칙의 check(c)는 { status, reason, trace }를 돌려줍니다.
 *   status: 'hit' 대상일 가능성이 큼 / 'none' 해당 없음 / 'ask' 정보가 더 필요함
 *   trace:  [[항목, 내용]] 화면에 '판단 과정'으로 보이는 순서
 *   c: { area 사업면적, length 길이(km), zones {용도지역: 면적}, works Set, forest 임야 편입면적,
 *        farm 농지 { area, kinds, count, missing, zoned 농업진흥지역 }, statusOf(규제id),
 *        laws Set 근거 법령, exec, facility ('' 는 미정), has(규제id), areaOf(규제id) }
 * tasks: 화면에서 하나씩 체크하는 확인 목록. 순서와 저장이 연결되므로 새 항목은 맨 뒤에 추가해주세요.
 */
import { EXECUTORS, nameOf, lawNames } from './laws.config.js';

export const CHECKED_ON = '2026-12-30';

export const LIMITS = {
  /* 환경영향평가법 시행령 별표 4 (2025. 10. 1. 개정) 제1호 (㎡). 도시지역은 도시계획시설·지구단위계획 사업만 해당 */
  smallEia: { 보전관리지역: 5000, 생산관리지역: 7500, 계획관리지역: 10000, 농림지역: 7500, 자연환경보전지역: 5000, 녹지지역: 10000, 도시지역: 60000 },
  /* 같은 별표 제2·3·5·6·7호: 규제 id별 면적. 지구 구분을 알 수 없으면 가장 작은 면적을 씁니다 */
  smallEiaSpecial: { greenbelt: 5000, wildlife: 5000, naturepark: 5000, wetland: 5000, stream: 7500, river: 10000 },
  /* 같은 별표 제9호: 조례 등으로 대상이 될 수 있는 비율 */
  smallEiaLocal: 0.6,
  /* 자연재해대책법 시행령 별표 1 (㎡, km). disasterFull 이상이면 협의 기간 45일 */
  disasterSmall: 5000, disasterFull: 50000, disasterLength: 2,
  /* 국토계획법 시행령 제55조 개발행위허가의 규모 (㎡ 미만). 관리·농림지역은 조례로 더 작을 수 있음 */
  devSize: { 보전녹지지역: 5000, 공업지역: 30000, 관리지역: 30000, 농림지역: 30000, 자연환경보전지역: 5000, 도시지역: 10000 },
  /* 지하안전관리에 관한 특별법 시행령 제13조, 제23조 (m) */
  digSmall: 10, digFull: 20,
  /* 국가유산영향진단법 (㎡) */
  heritage: 30000,
};

const n = (v) => Math.round(v).toLocaleString('ko-KR');
const law = (x) => 'https://www.law.go.kr/법령/' + x;
const needWork = { status: 'ask', reason: '공사 종류를 입력하면 판단할 수 있습니다.' };

/* 용도지역 이름 → 적용 기준 */
const URBAN = /주거|상업|공업|녹지|^도시지역$/;
const isUrban = (z) => URBAN.test(z);
const eiaLimit = (z) => LIMITS.smallEia[z] ?? (/녹지/.test(z) ? LIMITS.smallEia.녹지지역 : isUrban(z) ? LIMITS.smallEia.도시지역 : null);
export const devLimit = (z) => LIMITS.devSize[z] ?? (/공업/.test(z) ? LIMITS.devSize.공업지역 : /관리/.test(z) ? LIMITS.devSize.관리지역 : isUrban(z) ? LIMITS.devSize.도시지역 : null);
/* 시행령 제55조 제2항: 용도지역마다 따로 보고, 전체 면적은 가장 큰 기준과 비교 */
function overDevSize(c) {
  const z = Object.entries(c.zones); if (!z.length || z.some(([k]) => devLimit(k) == null)) return null;
  const one = z.find(([k, a]) => a >= devLimit(k)); if (one) return `${one[0]} ${n(one[1])}㎡, 기준 ${n(devLimit(one[0]))}㎡ 미만`;
  const max = Math.max(...z.map(([k]) => devLimit(k))); return c.area >= max ? `전체 ${n(c.area)}㎡, 기준 ${n(max)}㎡ 미만` : false;
}
const planned = (c) => c.laws.has('plan') || c.facility === 'yes';
const lawRow = (c) => ['근거 법령', lawNames([...c.laws], 'short').join(', ') || '선택 안 함'];
const facilityRow = (c) => ['도시계획시설', planned(c) ? '결정함' : c.facility === 'no' ? '결정하지 않음' : '선택 안 함'];
const lengthText = (c) => c.length ? `, 길이 ${c.length}km` : '';

function checkDev(c) {
  const trace = [lawRow(c), facilityRow(c), ['시행 주체', c.exec ? nameOf(EXECUTORS, c.exec) : '선택 안 함']], out = (status, reason) => ({ status, reason, trace });
  if (planned(c)) return out('none', '도시·군계획시설사업은 개발행위허가 대신 실시계획 인가를 받습니다.');
  if (!c.works.size) return out('ask', needWork.reason);
  const build = c.works.has('build'), land = c.works.has('shape') || c.works.has('cut');
  trace.push(['공사', [build && '건축', land && '형질변경'].filter(Boolean).join(', ') || '건축·형질변경 없음']);
  if (!build && !land) return out('none', '선택한 공사에는 건축이나 형질변경이 없습니다.');
  if (!c.exec) return out('ask', '시행 주체를 선택하면 판단할 수 있습니다.');
  if (c.exec === 'local') return build ? out('ask', (land ? '지방자치단체가 직접 시행하는 형질변경은 허가 대상이 아닙니다. ' : '') + '건축은 이 예외에 들어 있지 않으므로 건축협의에서 함께 처리되는지 확인해주세요.') : out('none', '지방자치단체가 공익 목적으로 직접 시행하는 형질변경은 허가 대상이 아닙니다.');
  const over = overDevSize(c);
  trace.push(['허가 규모', over === null ? '용도지역 확인 필요' : over ? over + ' 초과' : '용도지역별 기준 이내']);
  if (c.laws.has('rural')) return out('hit', '시행자가 지방자치단체가 아니어서 허가 대상입니다. 시행계획 승인 때 의제 처리할 수 있습니다.');
  if (over) return out('hit', `허가할 수 있는 규모를 넘습니다. (${over}) 도시계획시설 결정이나 지구단위계획을 검토해주세요.`);
  return out('hit', '건축이나 땅 모양 변경이 있습니다.');
}

function checkEia(c) {
  const names = Object.keys(c.zones), trace = [lawRow(c), facilityRow(c)], out = (status, reason) => ({ status, reason, trace });
  if (!names.length) return out('ask', '용도지역을 확인하지 못했습니다.');
  /* 제2호~제7호: 다른 지정구역의 면적 기준 */
  let near = '';
  for (const [id, limit] of Object.entries(LIMITS.smallEiaSpecial)) {
    if (!c.has(id)) continue; const a = c.areaOf(id); trace.push([c.nameOf(id), `${n(a)}㎡ / 기준 ${n(limit)}㎡`]);
    if (a >= limit) return out('hit', `${c.nameOf(id)}에 ${n(a)}㎡가 들어가 기준 ${n(limit)}㎡ 이상입니다.`);
    if (a >= limit * LIMITS.smallEiaLocal) near = c.nameOf(id);
  }
  /* 제1호: 용도지역. 둘 이상이면 (면적 ÷ 기준)을 더해 1 이상인지 봅니다 (비고 제9호) */
  const urbanOn = planned(c) || c.has('district'); let sum = 0, maybe = 0, unknown = false; const parts = [];
  for (const z of names) {
    const limit = eiaLimit(z), a = c.zones[z];
    if (!limit) { unknown = true; trace.push([z, '세부 용도지역 확인 필요']); continue; }
    if (isUrban(z) && !urbanOn) { if (!c.facility) maybe += a / limit; trace.push([z, c.facility === 'no' ? '도시계획시설·지구단위계획 사업이 아니어서 제외' : `${n(a)}㎡ / 도시계획시설이면 기준 ${n(limit)}㎡`]); continue; }
    sum += a / limit; parts.push([z, a, limit]); trace.push([z, `${n(a)}㎡ / 기준 ${n(limit)}㎡`]);
  }
  if (parts.length > 1) trace.push(['합산 비율', `${sum.toFixed(2)} (1 이상이면 대상)`]);
  if (sum >= 1) { const o = parts.find(([, a, l]) => a >= l); return out('hit', o ? `${o[0]} 사업면적 ${n(o[1])}㎡로 기준 ${n(o[2])}㎡ 이상입니다.` : `용도지역별 면적 비율을 더하면 ${sum.toFixed(2)}로 1 이상입니다.`); }
  if (unknown) return out('ask', '관리지역의 세부 구분(보전·생산·계획)을 확인해주세요.');
  if (sum + maybe >= 1) return out('ask', '도시계획시설로 결정하면 대상이 됩니다. 결정 여부를 선택해주세요.');
  if (near || sum >= LIMITS.smallEiaLocal) return out('ask', '기준보다 작지만 60% 이상입니다. 시·도나 시·군 조례에서 정한 대상인지 확인해주세요.');
  return out('none', parts.length ? `기준(${parts.map(([z, , l]) => `${z} ${n(l)}㎡`).join(', ')})보다 작습니다.` : '도시지역에서는 도시계획시설이나 지구단위계획 사업만 대상입니다.');
}

function checkDisaster(c) {
  const S = LIMITS.disasterSmall, big = c.area >= S || c.length >= LIMITS.disasterLength, kind = c.area >= LIMITS.disasterFull ? '재해영향평가' : '소규모 재해영향평가';
  const trace = [lawRow(c), facilityRow(c), ['사업 규모', `${n(c.area)}㎡${lengthText(c)} / 기준 ${n(S)}㎡ 또는 ${LIMITS.disasterLength}km`]], out = (status, reason) => ({ status, reason, trace });
  if (!c.area) return out('ask', '사업 면적이 필요합니다.');
  if (!big) return c.has('flood') ? out('ask', `기준 ${n(S)}㎡보다 작지만, 부지 전체가 자연재해위험개선지구이면 대상입니다.`) : out('none', `사업 규모가 기준(${n(S)}㎡ 또는 길이 ${LIMITS.disasterLength}km)보다 작습니다.`);
  if (c.works.size === 1 && c.works.has('reuse')) return out('ask', '조성이 끝난 부지에서 형질변경과 불투수면 증가가 없으면 제외됩니다. 해당하는지 확인해주세요.');
  if (planned(c)) return out('hit', `도시·군계획시설사업 실시계획 인가 전에 ${kind} 협의를 받습니다.`);
  if (c.forest >= S) { trace.push(['산지전용', `임야 ${n(c.forest)}㎡`]); return out('hit', `산지전용 면적이 ${n(c.forest)}㎡로 기준 이상입니다. ${kind} 협의를 받습니다.`); }
  if (c.laws.has('rural')) return out('hit', `시행계획 수립 전에 ${kind} 협의를 검토해주세요. 마을 건설·재개발, 정주생활권개발에 해당하는 사업인지 확인이 필요합니다.`);
  /* 지원 근거 법령만 고른 경우: 지침은 농어촌정비법 조항을 준용하도록 하므로 절차를 더 확인해야 함 */
  const support = ['balance', 'life'].some((x) => c.laws.has(x)), route = ['permit', 'space', 'etc'].filter((x) => c.laws.has(x)), follow = '사업 지침은 농어촌정비법의 생활환경정비사업 조항을 준용합니다. 시행계획 승인으로 추진한다면 근거 법령에 농어촌정비법도 선택해주세요.';
  if (route.length === 1 && route[0] === 'permit') {
    const over = overDevSize(c); trace.push(['개발행위허가 규모', over === null ? '용도지역 확인 필요' : over ? over + ' 초과' : '용도지역별 기준 이내']);
    if (over === null) return out('ask', '용도지역을 확인하지 못했습니다.');
    if (!over && support) return out('ask', follow);
    if (!over) return out('none', '개발행위허가는 용도지역별 허가 규모를 넘을 때만 대상입니다. 시·군 조례의 규모가 더 작은지 확인해주세요.');
    return c.exec === 'local' ? out('ask', '허가 규모를 넘지만 지방자치단체가 직접 시행하는 사업입니다. 협의 대상인지 재난 담당부서에 확인해주세요.') : out('hit', `개발행위허가 규모를 넘어 ${kind} 협의를 받습니다. (${over})`);
  }
  if (support && !route.length) return out('ask', follow);
  return out('ask', route.length ? '승인으로 함께 처리되는 인허가 중에 협의 대상이 있는지 확인해주세요.' : '근거 법령을 선택하면 판단할 수 있습니다.');
}

function checkFarm(c) {
  const f = c.farm, zones = Object.keys(c.zones).join(', '), trace = [['지목', f.count ? `${f.kinds.join(', ')} ${f.count}필지` : f.missing ? '확인 안 됨' : '농지 없음'], ['농지 편입면적', `${n(f.area)}㎡`], ['용도지역', (zones || '확인 안 됨') + (f.count ? ' (구분 없이 대상)' : '')], ['농업진흥지역', f.zoned ? '해당' : c.statusOf('farm') === 'fail' ? '확인 안 됨' : '해당 없음']], out = (status, reason) => ({ status, reason, trace, fill: false });
  if (f.count) return out('hit', `농지(${f.kinds.join(', ')}) ${n(f.area)}㎡가 들어 있습니다. ` + (f.zoned ? '농업진흥지역이라 들어갈 수 있는 시설이 제한됩니다.' : '용도지역과 관계없이 전용 허가나 협의를 검토해주세요.') + (f.missing ? ` ${f.missing}필지는 지목을 확인하지 못했습니다.` : ''));
  if (f.missing || !c.area) return out('ask', '지목을 확인하지 못했습니다. 토지대장을 확인해주세요.');
  if (f.zoned) return out('ask', '지목은 농지가 아니지만 농업진흥지역입니다. 실제로 농사를 짓는 땅인지 확인해주세요.');
  return out('none', '지목이 전, 답, 과수원인 필지가 없습니다.');
}

export const PERMITS = [
  { id: 'p_farm', name: '농지전용 허가·협의', law: '농지법', agency: '시·군 농지 담당부서',
    todo: '전, 답, 과수원을 다른 용도로 쓰려면 계획관리지역이라도 농지전용 절차가 필요합니다. 농지보전부담금도 예산에 반영해주세요.', check: checkFarm,
    tasks: ['시행계획 승인 등 다른 절차로 의제 처리할 수 있는지 확인', '이미 농지전용협의를 거친 농지인지 확인', '농지보전부담금과 감면 대상인지 확인', '농업진흥지역이면 설치할 수 있는 시설인지 확인', '지목과 실제 이용 상태가 다른 필지가 있는지 확인'] },
  { id: 'p_dev', name: '개발행위허가', law: '국토의계획및이용에관한법률', agency: '시·군 도시계획 담당부서',
    todo: '의제 처리할 수 있는지, 도시·군계획조례에 다르게 정한 내용이 있는지 확인해주세요.', check: checkDev,
    tasks: ['시행자가 지방자치단체인지, 지정이나 위탁인지 확인', '도시·군계획조례의 허가 규모와 예외 확인', '시행계획 승인이나 건축협의로 의제 처리할지 결정'] },
  { id: 'p_facility', name: '도시계획시설 결정', law: '국토의계획및이용에관한법률', agency: '시·군 도시계획 담당부서',
    todo: '도시·군관리계획 결정을 먼저 받고 실시계획 인가를 진행해주세요. 농어촌정비법 시행계획으로 의제할 수 있는지도 확인해주세요.',
    check: (c) => ({ trace: [lawRow(c), facilityRow(c)], ...(planned(c) ? { status: 'hit', reason: '도시계획시설로 결정하는 사업입니다.' } : c.facility === 'no' ? { status: 'none', reason: '도시계획시설로 결정하지 않는 사업입니다.' } : { status: 'ask', reason: '도시계획시설로 결정하는지 선택해주세요.' }) }),
    tasks: ['설치할 시설이 도시계획시설 결정이 필요한 시설인지 확인', '도시·군관리계획 결정 일정 확인', '실시계획 인가 또는 의제 방법 확인'] },
  { id: 'p_build', name: '건축허가·신고', law: '건축법', agency: '시·군 건축 담당부서',
    todo: '용도와 연면적에 따라 허가인지 신고인지 확인해주세요. 공공건축이면 협의 절차도 확인해주세요.',
    check: (c) => !c.works.size ? needWork
      : c.works.has('build') ? { status: 'hit', reason: '건물을 새로 짓거나 늘립니다.' }
      : c.works.has('reuse') ? { status: 'ask', reason: '기존 건물의 용도변경이나 대수선에 해당하는지 확인이 필요합니다.' }
      : { status: 'none', reason: '선택한 공사에 건축이 없습니다.' } },
  { id: 'p_road', name: '도로 연결·점용 허가', law: '도로법', agency: '도로관리청',
    todo: '연결할 도로의 종류와 관리청을 확인해주세요. 변속차로 기준도 확인해주세요.',
    check: (c) => !c.works.size ? needWork
      : c.works.has('road') ? { status: 'hit', reason: '도로에 진출입로를 연결합니다.' }
      : { status: 'none', reason: '선택한 공사에 도로 연결이 없습니다.' } },
  { id: 'p_sewage', name: '오수처리·하수도 협의', law: '하수도법', agency: '시·군 하수도 담당부서',
    todo: '공공하수도에 연결할 수 있는지, 개인하수처리시설이 필요한지 확인해주세요.',
    check: (c) => !c.works.size ? needWork
      : c.works.has('sewage') ? { status: 'hit', reason: '오·폐수가 발생합니다.' }
      : c.works.has('build') ? { status: 'ask', reason: '건물에 화장실이나 급수시설이 있으면 대상입니다.' }
      : { status: 'none', reason: '선택한 공사에 오·폐수 발생이 없습니다.' } },
  { id: 'p_eia', name: '소규모 환경영향평가', law: '환경영향평가법시행령', agency: '유역·지방환경청',
    todo: '사업 승인 전에 협의를 마쳐야 합니다. 평가서 작성 기간을 일정에 넣어주세요.', check: checkEia,
    tasks: ['50m 이내에서 10년 안에 승인받은 사업과 합산해야 하는지 확인', '시·도, 시·군 조례에서 따로 정한 대상인지 확인', '농어촌정비사업의 대상 규모를 따로 정한 고시가 있는지 확인', '계획관리지역 나대지의 주차장·체육시설 등 제외 규정에 해당하는지 확인', '평가서 작성과 협의 기간을 사업 일정에 반영'] },
  { id: 'p_disasterplan', name: '재해영향성검토', law: '자연재해대책법시행령', agency: '시·군 재난 담당부서',
    todo: '도시·군관리계획을 결정하기 전, 관계기관 협의 단계에서 검토를 받아주세요.',
    check: (c) => { const trace = [facilityRow(c), ['사업 규모', `${n(c.area)}㎡${lengthText(c)} / 기준 ${n(LIMITS.disasterSmall)}㎡ 또는 ${LIMITS.disasterLength}km`]], big = c.area >= LIMITS.disasterSmall || c.length >= LIMITS.disasterLength;
      if (!c.area) return { status: 'ask', reason: '사업 면적이 필요합니다.', trace };
      if (!big) return { status: 'none', reason: `사업 규모가 기준(${n(LIMITS.disasterSmall)}㎡ 또는 길이 ${LIMITS.disasterLength}km)보다 작습니다.`, trace };
      return planned(c) ? { status: 'hit', reason: '도시계획시설 결정 단계에서 재해영향성검토 협의를 받습니다.', trace } : c.facility === 'no' ? { status: 'none', reason: '도시계획시설 결정이 없는 사업입니다.', trace } : { status: 'ask', reason: '도시계획시설로 결정하면 대상이 됩니다. 결정 여부를 선택해주세요.', trace }; },
    tasks: ['도시·군관리계획 입안 일정과 협의 시기 확인', '실시계획 단계의 재해영향평가와 함께 준비할지 결정'] },
  { id: 'p_disaster', name: '재해영향평가', law: '자연재해대책법시행령', agency: '시·군 재난 담당부서',
    todo: '승인이나 인가 전에 협의를 마쳐야 합니다. 협의 기간은 5만㎡ 미만 30일, 이상 45일입니다.', check: checkDisaster,
    tasks: ['근거 법령의 사업이 시행령 별표 1에 들어 있는지 확인', '의제되는 인허가 중 협의 대상이 있는지 확인', '같은 시행자의 같은 종류 사업과 면적을 합산해야 하는지 확인', '부지가 자연재해위험개선지구에 들어 있는지 확인', '협의 기간을 사업 일정에 반영'] },
  { id: 'p_dig', name: '지하안전평가', law: '지하안전관리에관한특별법시행령', agency: '국토교통부, 승인기관',
    todo: '집수정이나 엘리베이터 피트를 뺀 굴착 깊이로 판단합니다.',
    check: (c) => !c.works.size ? needWork : c.works.has('dig')
      ? { status: 'ask', fill: false, reason: `굴착 공사가 있습니다. 가장 깊은 곳이 ${LIMITS.digSmall}m 이상이면 소규모 지하안전평가, ${LIMITS.digFull}m 이상이면 지하안전평가 대상입니다.` }
      : { status: 'none', reason: `굴착 공사를 선택하지 않았습니다. 지하층 등으로 ${LIMITS.digSmall}m 이상 파면 대상입니다.` } },
  { id: 'p_heritage', name: '국가유산영향진단', law: '국가유산영향진단법', agency: '시·군 국가유산 담당부서',
    todo: '면적이 작아도 유존지역이나 보존지역이면 대상일 수 있습니다. 시·군에 확인해주세요.',
    check: (c) => !c.area ? { status: 'ask', reason: '사업 면적이 필요합니다.' }
      : c.has('buried') || c.has('heritage') ? { status: 'hit', reason: '국가유산 관련 지역이 들어 있습니다.' }
      : c.area >= LIMITS.heritage ? { status: 'hit', reason: `사업 면적 ${n(c.area)}㎡로 기준 ${n(LIMITS.heritage)}㎡ 이상입니다.` }
      : c.statusOf('buried') === 'manual' ? { status: 'ask', fill: false, reason: `사업 면적은 기준 ${n(LIMITS.heritage)}㎡보다 작습니다. 매장유산 유존지역인지 확인하면 판단할 수 있습니다.` }
      : { status: 'none', reason: `사업 면적 ${n(c.area)}㎡로 기준 ${n(LIMITS.heritage)}㎡보다 작습니다.` } },
].map((p) => ({ ...p, group: '인허가', lawUrl: law(p.law), link: ['국가법령정보센터', law(p.law)] }));
