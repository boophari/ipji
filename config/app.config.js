/* 앱 전체 설정. 팀이나 지역이 늘어나면 이 파일만 고치면 됩니다. */
export const APP = {
  name: '농촌계획 도우미(경북)',
  version: '0.9.0',
  origin: 'http://localhost:8000',
};

/* 지도와 조서에 쓰는 색. 화면 색은 styles/tokens.css에 있습니다. */
export const COLORS = { select: '#1b64da', selectLine: '#1450b4', selectText: '#0b3a86', boundary: '#e8590c', head: '1B64DA' };

/* 대상 지역: PNU(필지번호) 앞 두 자리로 구분합니다. 지역을 넓히려면 한 줄을 추가해주세요. */
export const REGIONS = [
  { id: '47', name: '경상북도', center: [128.5056, 36.5760], match: /경상북도|경북/ },
  { id: '27', name: '대구광역시', center: [128.6014, 35.8714], match: /대구/ },
];

export const PROJECT_TYPES = [
  { id: 'base', name: '기초생활거점조성사업', desc: '면 소재지의 생활서비스 거점을 만듭니다',
    checklist: ['기존 공공시설을 고쳐 쓸 수 있는지', '배후마을에서 오는 길과 주차 공간', '시설 운영 주체와 유지관리 계획'] },
  { id: 'center', name: '농촌중심지활성화사업', desc: '읍·면 중심지의 기능을 키웁니다',
    checklist: ['중심지 시설과 배후마을 연계 범위', '기존 생활SOC와 기능이 겹치는지', '시설 운영 주체와 유지관리 계획'] },
];

export const PHASES = ['예비계획', '기본계획', '시행계획', '실시설계'];

/* 사업에서 하는 공사. id는 인허가 규칙(permits.config.js)에서 쓰므로 바꾸지 말아주세요. */
export const WORKS = [
  { id: 'build', name: '건물 신축·증축' },
  { id: 'shape', name: '땅 모양 변경 (형질변경)' },
  { id: 'cut', name: '땅 깎기·쌓기' },
  { id: 'road', name: '도로에 진출입로 연결' },
  { id: 'river', name: '하천에 시설 설치' },
  { id: 'sewage', name: '오·폐수 발생' },
  { id: 'dig', name: '굴착 (땅 파기)' },
  { id: 'reuse', name: '기존 시설 고쳐 쓰기' },
];
