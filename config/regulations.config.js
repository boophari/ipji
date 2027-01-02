/* 입지규제 목록 (땅에 이미 지정된 것).
 * 규제를 추가하려면 배열에 한 덩어리를 추가하면 화면, 분석, PDF에 모두 반영됩니다.
 *
 *  id      저장 자료와 연결되는 이름. 한 번 정하면 바꾸지 말아주세요.
 *  match   토지이용계획의 지역·지구 이름에서 찾을 말
 *  not     match에 걸려도 제외할 말
 *  jimok   해당하는 지목 / owner 해당하는 소유구분(national, public)
 *  layer   브이월드 도면 이름 (겹치는 면적 계산과 지도 표시용)
 *  auto    false면 자동으로 알 수 없어 '직접 확인'으로 표시. 사용자가 '해당/해당 없음'을 적으면 그 답을 따릅니다
 *  manualNote, how  직접 확인할 때 보여줄 설명과 순서
 *  jimokName, jimokNote  지목만으로 해당할 때 쓰는 이름과 설명
 */
const law = (n) => 'https://www.law.go.kr/법령/' + n;
const EUM = ['토지이음', 'https://www.eum.go.kr/'];

/* 묶음별 아이콘과 색 */
export const GROUP_LOOK = {
  '농지·산지': ['leaf', '#2b8a3e', '#e6f6e9'], '물': ['drop', '#1971c2', '#e3f1fd'], '국가유산·교육': ['temple', '#9c36b5', '#f8eafc'], '토지·도시계획': ['land', '#c2570c', '#fff0e2'],
  '자연환경': ['tree', '#087f5b', '#e0f6ef'], '재해·현장': ['alert', '#c92a2a', '#ffecec'], '인허가': ['stamp', '#3b5bdb', '#eaeffe'],
};

export const REGULATIONS = [
  { id: 'farm', name: '농지·농업진흥지역', group: '농지·산지', color: '#C98A00',
    match: /농업진흥구역|농업보호구역|농업진흥지역/, jimok: ['전', '답', '과수원'], jimokName: '농지', jimokNote: '용도지역과 관계없이 농지전용 대상입니다.', layer: 'LT_C_AGRIXUE101',
    todo: '농지전용 허가 또는 협의를 검토해주세요. 농업진흥지역이면 들어갈 수 있는 시설이 제한됩니다.',
    agency: '시·군 농지 담당부서', law: '농지법', link: ['농지공간포털', 'https://njy.mafra.go.kr/'] },
  { id: 'forest', name: '산지·보전산지', group: '농지·산지', color: '#2F8F4E',
    match: /산지|임업용|공익용/, jimok: ['임야'], jimokName: '산지',
    todo: '산지전용 허가 또는 협의를 검토해주세요. 보전산지는 행위가 제한됩니다.',
    agency: '시·군 산림 담당부서', law: '산지관리법', link: ['산지정보시스템', 'https://www.forestland.go.kr/'] },
  { id: 'forestguard', name: '산림보호구역', group: '농지·산지', color: '#1E6E3A',
    match: /산림보호구역|보안림|산림유전자원/, layer: 'LT_C_UF151',
    todo: '산림보호구역 안의 행위 제한과 지정 해제 절차를 확인해주세요.',
    agency: '시·군 산림 담당부서', law: '산림보호법', link: ['산지정보시스템', 'https://www.forestland.go.kr/'] },
  { id: 'baekdu', name: '백두대간보호지역', group: '농지·산지', color: '#7A7F2A',
    match: /백두대간/, layer: 'LT_C_UF901',
    todo: '핵심구역인지 완충구역인지 확인하고 산림청과 협의해주세요.',
    agency: '산림청', law: '백두대간보호에관한법률', link: ['산지정보시스템', 'https://www.forestland.go.kr/'] },

  { id: 'river', name: '하천구역', group: '물', color: '#2C7FC0',
    match: /하천/, not: /소하천/,
    todo: '하천점용 허가와 하천관리청 협의를 검토해주세요.',
    agency: '하천관리청 (시·도, 지방환경청)', law: '하천법', link: EUM },
  { id: 'stream', name: '소하천구역', group: '물', color: '#4A9BD4',
    match: /소하천/,
    todo: '소하천 점용·사용 허가와 관리청 협의를 검토해주세요.',
    agency: '시·군 하천 담당부서', law: '소하천정비법', link: EUM },
  { id: 'watersource', name: '상수원보호구역', group: '물', color: '#1F5FA8',
    match: /상수원보호/, layer: 'LT_C_UM710',
    todo: '행위 제한이 강합니다. 허가나 신고가 가능한 시설인지 먼저 확인해주세요.',
    agency: '시·군 상수도 담당부서', law: '수도법', link: ['환경공간정보서비스', 'https://egis.me.go.kr/'] },
  { id: 'riparian', name: '수변구역', group: '물', color: '#2A9C97',
    match: /수변구역/,
    todo: '들어갈 수 없는 시설과 오·폐수 처리 기준을 확인해주세요.',
    agency: '유역환경청', law: '낙동강수계물관리및주민지원등에관한법률', link: ['환경공간정보서비스', 'https://egis.me.go.kr/'] },
  { id: 'waterquality', name: '수질오염총량제', group: '물', color: '#4F93A3', auto: false,
    todo: '사업지의 단위유역과 남은 개발 할당량을 시·군에 확인해주세요.',
    agency: '시·군 환경 담당부서', law: '물환경보전법', link: ['물환경정보시스템', 'https://water.nier.go.kr/'] },

  { id: 'heritage', name: '국가유산·역사문화환경', group: '국가유산·교육', color: '#9A55B0',
    match: /문화재|국가유산|문화유산|자연유산|역사문화|현상변경|천연기념물/, not: /매장|유존/, layer: 'LT_C_UO301',
    todo: '보존지역의 건축 허용기준과 현상변경 허가 대상인지 확인해주세요.',
    agency: '시·군 국가유산 담당부서', law: '문화유산의보존및활용에관한법률', link: ['국가유산청', 'https://www.khs.go.kr/'] },
  { id: 'buried', name: '매장유산 유존지역', group: '국가유산·교육', color: '#B07AA0',
    match: /매장(문화재|유산)|유존지역/, auto: false, manualNote: '토지이용계획만으로는 알 수 없습니다. 국가유산보존관리지도에서 확인해주세요.',
    how: ['국가유산보존관리지도를 엽니다.', "'통합검색'에서 '매장유산'을 선택합니다.", "국가유산명에 마을 이름(예: 임포)을 넣고 검색합니다.", "'문화유적분포지도'와 '매장유산유존지역' 결과를 모두 확인합니다.", '유적이 사업지와 겹치거나 가까운지 지도에서 확인합니다.'],
    todo: '유존지역이면 공사 전에 국가유산청과 협의해야 합니다. 시·군 국가유산 담당부서에 먼저 확인해주세요.',
    agency: '시·군 국가유산 담당부서', law: '매장유산보호및조사에관한법률', link: ['국가유산보존관리지도', 'https://gis-heritage.go.kr/newMap.do'] },
  { id: 'school', name: '교육환경보호구역', group: '국가유산·교육', color: '#D0563F',
    match: /교육환경|상대보호구역|절대보호구역|학교환경위생/, layer: 'LT_C_UO101',
    todo: '금지되는 시설인지 확인하고, 필요하면 교육지원청 심의를 받아주세요.',
    agency: '교육지원청', law: '교육환경보호에관한법률', link: ['교육환경정보시스템', 'https://eeis.schoolkeepa.or.kr/'] },

  { id: 'publicland', name: '국공유지', group: '토지·도시계획', color: '#7560A8',
    owner: ['national', 'public'], info: 'ledger',
    todo: '재산관리관을 확인하고 사용허가, 대부, 무상귀속·양여 가능 여부를 협의해주세요.',
    agency: '재산관리청 (한국자산관리공사, 시·군)', law: '국유재산법', link: ['토지이음', 'https://www.eum.go.kr/'] },
  { id: 'planfacility', name: '도시계획시설', group: '토지·도시계획', color: '#B0726F',
    match: /광로|대로|중로|소로|계획시설|근린공원|소공원|어린이공원|공공공지|주차장|광장/,
    todo: '기존 결정과 맞는지 확인하고, 필요하면 도시관리계획 변경을 검토해주세요.',
    agency: '시·군 도시계획 담당부서', law: '국토의계획및이용에관한법률', link: EUM },
  { id: 'district', name: '지구단위계획구역', group: '토지·도시계획', color: '#B08A2E',
    match: /지구단위계획/,
    todo: '건축물 용도와 배치가 지구단위계획에 맞는지 확인해주세요.',
    agency: '시·군 도시계획 담당부서', law: '국토의계획및이용에관한법률', link: EUM },
  { id: 'greenbelt', name: '개발제한구역', group: '토지·도시계획', color: '#5E8A33',
    match: /개발제한구역/, layer: 'LT_C_UD801',
    todo: '허용되는 시설인지, 관리계획 반영이 필요한지 확인해주세요.',
    agency: '시·군 도시계획 담당부서', law: '개발제한구역의지정및관리에관한특별조치법', link: EUM },
  { id: 'devlimit', name: '개발행위허가 제한지역', group: '토지·도시계획', color: '#A05A2C',
    match: /개발행위허가제한/,
    todo: '제한 기간과 예외 대상인지 확인해주세요.',
    agency: '시·군 도시계획 담당부서', law: '국토의계획및이용에관한법률', link: EUM },
  { id: 'roadzone', name: '도로구역·접도구역', group: '토지·도시계획', color: '#9A6B3E',
    match: /도로구역|접도구역/,
    todo: '도로점용과 접도구역 안 행위 제한을 확인해주세요.',
    agency: '도로관리청', law: '도로법', link: EUM },
  { id: 'military', name: '군사시설보호구역', group: '토지·도시계획', color: '#5D6778',
    match: /군사기지|군사시설|비행안전|대공방어|제한보호구역|통제보호구역/,
    noneNote: '군사 관련 정보는 공개되지 않는 경우가 있습니다.',
    todo: '관할부대 협의 대상인지 확인해주세요.',
    agency: '관할부대 (시·군 경유)', law: '군사기지및군사시설보호법', link: EUM },

  { id: 'naturepark', name: '자연공원', group: '자연환경', color: '#4C9A57',
    match: /국립공원|도립공원|군립공원|자연공원|공원자연|공원마을/, layer: 'LT_C_WGISNPGUG',
    todo: '용도지구와 공원계획을 확인하고 행위허가를 검토해주세요.',
    agency: '공원관리청', law: '자연공원법', link: ['환경공간정보서비스', 'https://egis.me.go.kr/'] },
  { id: 'wetland', name: '습지보호지역', group: '자연환경', color: '#35998C',
    match: /습지/, layer: 'LT_C_UM901',
    todo: '행위 제한과 승인 절차를 확인해주세요.',
    agency: '유역·지방환경청', law: '습지보전법', link: ['환경공간정보서비스', 'https://egis.me.go.kr/'] },
  { id: 'wildlife', name: '야생생물보호구역', group: '자연환경', color: '#5F8C39',
    match: /야생생물|야생동식물|조수보호/,
    todo: '보호구역 안의 행위 제한을 확인해주세요.',
    agency: '시·군 환경 담당부서', law: '야생생물보호및관리에관한법률', link: ['환경공간정보서비스', 'https://egis.me.go.kr/'] },
  { id: 'ecomap', name: '생태·자연도', group: '자연환경', color: '#4F9150', auto: false,
    todo: '1등급 권역이나 별도관리지역이 들어 있는지 확인해주세요.',
    agency: '국립생태원, 지방환경청', law: '자연환경보전법', link: ['환경공간정보서비스', 'https://egis.me.go.kr/'] },

  { id: 'slope', name: '급경사지·산사태', group: '재해·현장', color: '#A3824A',
    match: /급경사지|산사태취약/, noneNote: '지정되지 않은 비탈면도 위험할 수 있습니다. 현장을 확인해주세요.',
    todo: '붕괴위험지역 여부와 사면 안정 대책을 확인해주세요.',
    agency: '시·군 재난 담당부서', law: '급경사지재해예방에관한법률', link: ['생활안전지도', 'https://www.safemap.go.kr/'] },
  { id: 'flood', name: '침수·자연재해위험', group: '재해·현장', color: '#4B8ECB',
    match: /자연재해위험|침수/, noneNote: '홍수위험지도와 과거 침수 이력은 따로 확인해주세요.',
    todo: '침수 이력과 배수계획을 확인해주세요.',
    agency: '시·군 재난 담당부서', law: '자연재해대책법', link: ['생활안전지도', 'https://www.safemap.go.kr/'] },
  { id: 'agriinfra', name: '농업생산기반시설', group: '재해·현장', color: '#94902F', auto: false,
    todo: '용·배수로와 농로가 있으면 목적 외 사용승인이나 폐지 절차를 확인해주세요.',
    agency: '한국농어촌공사, 시·군', law: '농어촌정비법', link: ['한국농어촌공사', 'https://www.ekr.or.kr/'] },
  { id: 'utility', name: '지하매설물', group: '재해·현장', color: '#7D8C9A', auto: false,
    todo: '상하수도, 전기, 통신, 가스 매설 여부를 관리기관에 문의해주세요.',
    agency: '시·군, 한국전력, 통신사', law: '지하안전관리에관한특별법', link: ['정보공개포털', 'https://www.open.go.kr/'] },
].map((r) => ({ auto: true, info: 'landuse', ...r, lawUrl: law(r.law) }));

/* 용도지역: 이름이 구체적인 것부터 찾습니다. */
export const ZONE_PATTERN = /(보전관리|생산관리|계획관리|농림|자연환경보전|보전녹지|생산녹지|자연녹지|제?[123]종전용주거|제?[123]종일반주거|준주거|[가-힣]+상업|[가-힣]*공업)지역/;
export const ZONE_BROAD = /^(도시지역|관리지역|녹지지역|주거지역)$/;
