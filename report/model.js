/* 조서에 들어갈 내용. 앱 화면과 PDF가 같은 내용을 쓰도록 여기서 한 번만 만듭니다. */
import { APP, PROJECT_TYPES, REGIONS, WORKS } from '../config/app.config.js';
import { LAWS, EXECUTORS, FACILITY, nameOf } from '../config/laws.config.js';
import { CHECKED_ON } from '../config/permits.config.js';
import { STATUS } from '../core/analysis.js';
import { building } from '../core/building.js';
import { BUILDING_NOTE } from '../config/building.config.js';
import { formal } from './formal.js';

export const statusLabel = (i) => i.kind === 'permit' ? { hit: '검토 대상', none: '해당 없음', ask: '정보 필요' }[i.status] : i.id === 'publicland' && i.status === 'none' ? '해당 없음' : STATUS[i.status].label;
export const relLabel = { in: '포함', conflict: '저촉', touch: '맞닿음' };
const r1 = (v) => Math.round(v * 10) / 10;

export function reportModel(project, result, author) {
  const type = PROJECT_TYPES.find((t) => t.id === project.type), t = result.total, demo = project.mode === 'demo', c = project.conditions;
  const now = new Date(), today = `${now.getFullYear()}. ${now.getMonth() + 1}. ${now.getDate()}.`;
  const g = building(result, c), pct = (v) => r1(v).toLocaleString('ko-KR') + '%', ratio = (max, plan, over) => [g.ok ? `상한 ${pct(max)}${g.mixed ? ' (면적 평균)' : ''}` : '상한 확인 안 됨', plan == null ? '계획 입력 안 함' : `계획 ${pct(plan)}${over ? ' (상한 초과)' : ''}`].join(', ');
  const failed = result.rows.filter((r) => ['landuse', 'ledger', 'price'].some((k) => !r.info[k]?.data));
  return {
    title: project.name, demo, today, author,
    overview: [
      ['사업명', project.name], ['사업 유형', type.name], ['사업 단계', project.phase], ['대상 지역', REGIONS.find((r) => r.id === project.region).name],
      ['소속 / 작성자', [author.team, author.name].filter(Boolean).join(' / ') || '-'], ['작성일', today], ['자료', demo ? '예시 자료 (실제 땅이 아님)' : '브이월드 (조회일 ' + today + ')'],
      ['선택 필지', t.count], ['편입면적 (㎡)', r1(t.taken)], ['판단에 쓴 사업면적 (㎡)', r1(t.siteArea)], ['편입 기준', project.boundary ? '직접 그린 사업 경계와 겹치는 부분' : '선택한 필지 전체'],
      ['용도지역 (㎡)', Object.entries(result.zones).map(([z, a]) => `${z} ${r1(a).toLocaleString('ko-KR')}`).join(', ') || '확인 안 됨'],
      ['근거 법령', [nameOf(LAWS, c.law), LAWS.find((l) => l.id === c.law)?.act].filter(Boolean).join(' - ') || '선택 안 함'], ['시행 주체', nameOf(EXECUTORS, c.exec) || '선택 안 함'], ['도시계획시설', c.law === 'plan' ? '결정함' : nameOf(FACILITY, c.facility) || '선택 안 함'], ['사업 길이 (km)', c.length ? Number(c.length) : '해당 없음'],
      ['주요 공사', c.works.map((w) => WORKS.find((x) => x.id === w)?.name).filter(Boolean).join(', ') || '입력 안 함'], ['굴착 깊이 (m)', c.dig === '' ? '입력 안 함' : Number(c.dig)], ['사업 메모', c.memo || '-'],
    ],
    building: [['주용도', g.use || '입력 안 함'], ['대지면적 (㎡)', r1(g.area)], ['건축면적 (㎡)', g.build ?? '입력 안 함'], ['연면적 (㎡)', g.floor ?? '입력 안 함'], ['지상 층수', g.floors ?? '입력 안 함'], ['건폐율', ratio(g.bcr, g.planBcr, g.overBcr)], ['용적률', ratio(g.far, g.planFar, g.overFar)], ['최대 건축면적 (㎡)', g.ok ? r1(g.maxBuild) : '확인 안 됨'], ['최대 연면적 (㎡)', g.ok ? r1(g.maxFloor) : '확인 안 됨']],
    parcels: result.rows.map((r) => ({ label: r.label, pnu: r.pnu, jimok: r.jimok || '확인 안 됨', zone: r.zones.join(', ') || '확인 안 됨', ledger: r.ledgerArea ?? '확인 안 됨', drawn: r1(r.full), taken: r1(r.taken), left: r1(r.left), part: r.ratio >= 1 ? '전부' : '일부', owner: r.ownerName || '확인 안 됨', price: r.price ?? '확인 안 됨', priceYear: r.priceYear || '-', money: r.price == null ? '확인 안 됨' : Math.round(r.taken * r.price) })),
    items: result.items.map((i) => { const k = project.checks[i.id] || {}; return { group: i.group, name: i.name, status: statusLabel(i), raw: i.status, reason: formal(i.reason), area: i.overlap ? r1(i.overlap) : '-', parcels: i.found.map((f) => f.label.split(' ').slice(-2).join(' ')).join(', ') || '-', todo: i.status === 'none' && i.kind === 'reg' ? '-' : formal(i.todo), agency: i.agency, law: i.law, done: k.done ? '확인함' : '', memo: k.memo || '', trace: (i.trace || []).map(([a, b]) => `${a}: ${b}`).join('\n') || '-', tasks: (i.tasks || []).map((t, n) => `${project.checks[`${i.id}_k${n}`]?.done ? '[확인] ' : '[미확인] '}${t}`).join('\n') || '-', source: i.source || (i.kind === 'permit' ? `인허가 기준 (${CHECKED_ON} 확인)` : i.auto ? '브이월드 토지 정보' : '자동 조회 없음') }; }),
    uses: result.rows.flatMap((r) => (r.uses || []).map((u) => ({ label: r.label, name: u.name, rel: relLabel[u.rel], date: u.date || '-' }))),
    total: t, siteMemo: project.siteMemo || '',
    notices: [
      ...(demo ? ['이 조서는 예시 자료로 만들었습니다. 실제 업무에 쓰지 말아주세요.'] : []),
      ...(failed.length ? [`${failed.length}필지는 일부 자료를 받지 못했습니다. '확인 안 됨'으로 적힌 칸을 따로 확인해주세요.`] : []),
      '사전검토용 자료입니다. 인허가 대상 여부와 편입면적은 관계기관 협의와 측량으로 확정해주세요.',
      '참고금액은 편입면적에 개별공시지가를 곱한 값입니다. 보상금액이 아닙니다.',
      '건폐율과 용적률: ' + BUILDING_NOTE,
      '면적은 토지대장 면적에 도형이 겹치는 비율을 곱했습니다. 측량 성과와 다를 수 있습니다.',
    ].map(formal),
    file: `${project.name.replace(/[^가-힣a-zA-Z0-9_-]+/g, '_').slice(0, 50)}_입지검토${demo ? '_예시' : ''}`, app: `${APP.name} ${APP.version}`,
  };
}
