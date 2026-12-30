/* 근거 법령과 시행 방식을 고르는 부분. 새 사업 만들기와 검토 화면이 함께 씁니다. */
import { LAWS, EXECUTORS, FACILITY } from '../config/laws.config.js';
const pick = (c, k, list) => `<div class="stack" style="gap:8px" role="radiogroup">${list.map((x) => `<button class="pick slim" role="radio" aria-checked="${c[k] === x.id}" data-act="basis" data-k="${k}" data-v="${x.id}"><b>${x.name}</b>${x.desc ? `<span class="small">${x.desc}</span>` : ''}</button>`).join('')}</div>`;
export const basisLaw = (c) => `<div class="stack" style="gap:16px"><p class="sub">소규모 환경영향평가와 재해영향평가 대상을 판단할 때 사용합니다.</p>${pick(c, 'law', LAWS)}</div>`;
export const basisWay = (c) => `<div class="stack" style="gap:28px"><div class="field"><span>시행 주체</span>${pick(c, 'exec', EXECUTORS)}</div>${c.law === 'plan' ? '' : `<div class="field"><span>도시계획시설 결정</span><p class="small">주차장, 광장, 공원 등을 도시계획시설로 결정하는 사업인지 선택해주세요.</p>${pick(c, 'facility', FACILITY)}</div>`}</div>`;
