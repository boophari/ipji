/* 인허가 판단 기준 (사업 면적과 공사 내용에 따라 달라지는 것).
 * 법이 바뀌면 이 파일의 숫자와 CHECKED_ON만 고치면 됩니다. 화면 코드는 건드릴 필요가 없습니다.
 *
 * 각 규칙의 check(c)는 { status, reason }을 돌려줍니다.
 *   status: 'hit' 대상일 가능성이 큼 / 'none' 기준에 못 미침 / 'ask' 정보가 더 필요함
 *   c: { area, zones: {용도지역: 면적}, works: Set, dig, has(규제id) }
 */
export const CHECKED_ON = '2026-12-29';

export const LIMITS = {
  /* 환경영향평가법 시행령 별표 4 (㎡) */
  smallEia: { 보전관리지역: 5000, 생산관리지역: 7500, 계획관리지역: 10000, 농림지역: 7500, 자연환경보전지역: 5000 },
  /* 자연재해대책법 시행령 별표 1 (㎡) */
  disasterSmall: 5000, disasterFull: 50000,
  /* 지하안전관리에 관한 특별법 시행령 제13조, 제23조 (m) */
  digSmall: 10, digFull: 20,
  /* 국가유산영향진단법 (㎡) */
  heritage: 30000,
};

const n = (v) => Math.round(v).toLocaleString('ko-KR');
const law = (x) => 'https://www.law.go.kr/법령/' + x;
const needWork = { status: 'ask', reason: '공사 종류를 입력하면 판단할 수 있습니다.' };

export const PERMITS = [
  { id: 'p_dev', name: '개발행위허가', law: '국토의계획및이용에관한법률', agency: '시·군 도시계획 담당부서',
    todo: '시행계획 승인으로 의제 처리할 수 있는지 함께 확인해주세요.',
    check: (c) => !c.works.size ? needWork
      : ['build', 'shape', 'cut'].some((w) => c.works.has(w)) ? { status: 'hit', reason: '건축이나 땅 모양 변경이 있습니다.' }
      : { status: 'none', reason: '선택한 공사에는 건축이나 형질변경이 없습니다.' } },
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
    todo: '농어촌정비사업은 면적 기준이 따로 고시될 수 있습니다. 고시와 승인기관 의견을 확인해주세요.',
    check: (c) => {
      const L = LIMITS.smallEia, known = Object.entries(c.zones).filter(([z]) => L[z]);
      if (!Object.keys(c.zones).length) return { status: 'ask', reason: '용도지역을 확인하지 못했습니다.' };
      const over = known.find(([z, a]) => a >= L[z]);
      if (over) return { status: 'hit', reason: `${over[0]} 편입면적 ${n(over[1])}㎡로 기준 ${n(L[over[0]])}㎡ 이상입니다.` };
      const ratio = known.reduce((s, [z, a]) => s + a / L[z], 0);
      if (ratio >= 1) return { status: 'ask', reason: '용도지역별로는 기준보다 작지만, 합쳐서 보면 넘을 수 있습니다.' };
      if (known.length < Object.keys(c.zones).length) return { status: 'ask', reason: '도시지역은 사업 종류에 따라 기준이 다릅니다. 따로 확인해주세요.' };
      return { status: 'none', reason: `용도지역별 기준(${known.map(([z]) => `${z} ${n(L[z])}㎡`).join(', ')})보다 작습니다.` };
    } },
  { id: 'p_disaster', name: '재해영향평가', law: '자연재해대책법시행령', agency: '시·군 재난 담당부서',
    todo: '승인받는 근거 법령이 협의 대상에 들어 있는지 확인해주세요. 길이로 정하는 사업은 기준이 다릅니다.',
    check: (c) => !c.area ? { status: 'ask', reason: '사업 면적이 필요합니다.' }
      : c.area >= LIMITS.disasterFull ? { status: 'hit', reason: `사업 면적 ${n(c.area)}㎡로 재해영향평가 기준 ${n(LIMITS.disasterFull)}㎡ 이상입니다.` }
      : c.area >= LIMITS.disasterSmall ? { status: 'hit', reason: `사업 면적 ${n(c.area)}㎡로 소규모 기준 ${n(LIMITS.disasterSmall)}㎡ 이상입니다.` }
      : { status: 'none', reason: `사업 면적 ${n(c.area)}㎡로 기준 ${n(LIMITS.disasterSmall)}㎡보다 작습니다.` } },
  { id: 'p_dig', name: '지하안전평가', law: '지하안전관리에관한특별법시행령', agency: '국토교통부, 승인기관',
    todo: '집수정이나 엘리베이터 피트를 뺀 굴착 깊이로 판단합니다.',
    check: (c) => c.dig == null
      ? (c.works.size && !c.works.has('dig') && !c.works.has('build') ? { status: 'none', reason: '선택한 공사에 굴착이 없습니다.' } : { status: 'ask', reason: '굴착 깊이를 입력하면 판단할 수 있습니다.' })
      : c.dig >= LIMITS.digFull ? { status: 'hit', reason: `굴착 깊이 ${c.dig}m로 지하안전평가 기준 ${LIMITS.digFull}m 이상입니다.` }
      : c.dig >= LIMITS.digSmall ? { status: 'hit', reason: `굴착 깊이 ${c.dig}m로 소규모 기준 ${LIMITS.digSmall}m 이상입니다.` }
      : { status: 'none', reason: `굴착 깊이 ${c.dig}m로 기준 ${LIMITS.digSmall}m보다 얕습니다.` } },
  { id: 'p_heritage', name: '국가유산영향진단', law: '국가유산영향진단법', agency: '시·군 국가유산 담당부서',
    todo: '면적이 작아도 유존지역이나 보존지역이면 대상일 수 있습니다. 시·군에 확인해주세요.',
    check: (c) => !c.area ? { status: 'ask', reason: '사업 면적이 필요합니다.' }
      : c.has('buried') || c.has('heritage') ? { status: 'hit', reason: '국가유산 관련 지역이 들어 있습니다.' }
      : c.area >= LIMITS.heritage ? { status: 'hit', reason: `사업 면적 ${n(c.area)}㎡로 기준 ${n(LIMITS.heritage)}㎡ 이상입니다.` }
      : { status: 'none', reason: `사업 면적 ${n(c.area)}㎡로 기준 ${n(LIMITS.heritage)}㎡보다 작습니다.` } },
].map((p) => ({ ...p, group: '인허가', lawUrl: law(p.law), link: ['국가법령정보센터', law(p.law)] }));
