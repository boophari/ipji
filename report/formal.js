/* 화면의 '~해주세요' 문장을 조서에 맞게 '~해야 합니다'로 바꿉니다. 빠진 말투는 tests/core.test.js가 알려줍니다. */
const RULES = [[/쓰지 말아주세요/g, '쓸 수 없습니다'], [/받아주세요/g, '받아야 합니다'], [/해주세요/g, '해야 합니다'], [/넣어주세요/g, '넣어야 합니다']];
export const formal = (s) => RULES.reduce((t, [a, b]) => t.replace(a, b), String(s));
