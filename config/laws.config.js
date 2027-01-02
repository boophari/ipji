/* 사업의 근거 법령과 시행 방식. 인허가 판단(permits.config.js)이 이 id를 봅니다. id는 바꾸지 말아주세요.
 * support: 사업비 지원의 근거인 법. 이것만으로는 인허가 절차가 정해지지 않습니다.
 * DEFAULT_LAWS: 새 사업을 만들 때 미리 선택해 두는 법령 (2026년 일반농산어촌개발사업 지침의 근거 법령) */
export const LAWS = [
  { id: 'balance', name: '지방자치분권 및 지역균형발전에 관한 특별법', short: '지역균형발전법', act: '제78조, 제80조, 제81조', desc: '일반농산어촌개발사업 지원 근거 (제78조, 제80조, 제81조)', support: true },
  { id: 'life', name: '농어업인 삶의 질 향상 및 농어촌지역 개발촉진에 관한 특별법', short: '삶의질법', act: '제38조, 제39조', desc: '일반농산어촌개발사업 추진 근거 (제38조, 제39조)', support: true },
  { id: 'rural', name: '농어촌정비법', short: '농어촌정비법', act: '생활환경정비사업 시행계획 (제59조)', desc: '기본·시행계획 수립과 사업 추진에 준용하는 생활환경정비사업 조항' },
  { id: 'plan', name: '국토계획법 (도시계획시설사업)', short: '국토계획법', act: '도시·군계획시설사업 실시계획 인가 (제88조)', desc: '도시계획시설로 결정하고 실시계획 인가를 받습니다' },
  { id: 'space', name: '농촌공간재구조화법', short: '농촌공간재구조화법', act: '농촌공간 재구조화 및 재생 사업계획', desc: '농촌공간 재구조화 및 재생 사업으로 시행합니다' },
  { id: 'permit', name: '개별 허가 (국토계획법·건축법)', short: '개별 허가', act: '개발행위허가 또는 건축허가', desc: '개발행위허가나 건축허가를 따로 받아 시행합니다' },
  { id: 'etc', name: '그 밖의 법령', short: '그 밖의 법령', act: '그 밖의 법령에 따른 승인', desc: '지역개발지원법, 도시재생법 등' },
  { id: 'unknown', name: '아직 정해지지 않음', short: '', act: '', desc: '나중에 검토 화면에서 선택할 수 있습니다' },
];
export const DEFAULT_LAWS = ['balance', 'life', 'rural'];
/* 여러 개를 고를 수 있고, '아직 정해지지 않음'은 혼자만 선택됩니다 */
export const toggleLaw = (laws, id) => laws.includes(id) ? laws.filter((x) => x !== id) : id === 'unknown' ? ['unknown'] : LAWS.map((l) => l.id).filter((x) => x !== 'unknown' && (x === id || laws.includes(x)));
export const lawNames = (laws, key = 'name') => LAWS.filter((l) => l.id !== 'unknown' && laws.includes(l.id)).map((l) => l[key]);
export const EXECUTORS = [
  { id: 'local', name: '시·군이 직접 시행' },
  { id: 'agency', name: '농어촌공사 등이 위탁·지정받아 시행' },
  { id: 'unknown', name: '아직 정해지지 않음' },
];
export const FACILITY = [
  { id: 'yes', name: '결정함' },
  { id: 'no', name: '결정하지 않음' },
  { id: 'unknown', name: '아직 정해지지 않음' },
];
export const nameOf = (list, id) => list.find((x) => x.id === id)?.name || '';
