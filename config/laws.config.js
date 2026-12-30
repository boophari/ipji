/* 사업의 근거 법령과 시행 방식. 인허가 판단(permits.config.js)이 이 id를 봅니다. id는 바꾸지 말아주세요. */
export const LAWS = [
  { id: 'rural', name: '농어촌정비법', act: '생활환경정비사업 시행계획 (제59조)', desc: '기초생활거점·농촌중심지 사업 고시에 주로 쓰입니다' },
  { id: 'plan', name: '국토계획법 (도시계획시설사업)', act: '도시·군계획시설사업 실시계획 인가 (제88조)', desc: '도시계획시설로 결정하고 실시계획 인가를 받습니다' },
  { id: 'space', name: '농촌공간재구조화법', act: '농촌공간 재구조화 및 재생 사업계획', desc: '농촌공간 재구조화 및 재생 사업으로 시행합니다' },
  { id: 'permit', name: '개별 허가 (국토계획법·건축법)', act: '개발행위허가 또는 건축허가', desc: '별도 사업법 없이 허가만 받아 시행합니다' },
  { id: 'etc', name: '그 밖의 법령', act: '그 밖의 법령에 따른 승인', desc: '지역개발지원법, 도시재생법 등' },
  { id: 'unknown', name: '아직 정해지지 않음', act: '', desc: '나중에 검토 화면에서 선택할 수 있습니다' },
];
export const EXECUTORS = [
  { id: 'local', name: '시·군이 직접 시행' },
  { id: 'agency', name: '농어촌공사 등이 시행자로 지정' },
  { id: 'unknown', name: '아직 정해지지 않음' },
];
export const FACILITY = [
  { id: 'yes', name: '결정함' },
  { id: 'no', name: '결정하지 않음' },
  { id: 'unknown', name: '아직 정해지지 않음' },
];
export const nameOf = (list, id) => list.find((x) => x.id === id)?.name || '';
