/* 엑셀 파일 만들기 (외부 라이브러리 없음) */
import { COLORS } from '../config/app.config.js';
const enc = new TextEncoder(), B = (s) => enc.encode(s);
const join = (ps) => { const o = new Uint8Array(ps.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of ps) { o.set(p, i); i += p.length; } return o; };
const T = Uint32Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const head = (n, f) => { const a = new Uint8Array(n); f(new DataView(a.buffer)); return a; };
function zip(files) {
  const loc = [], cen = []; let off = 0;
  for (const [name, text] of files) {
    const n = B(name), d = B(text), c = crc(d);
    const h = head(30, (v) => { v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x800, true); v.setUint16(12, 0x21, true); v.setUint32(14, c, true); v.setUint32(18, d.length, true); v.setUint32(22, d.length, true); v.setUint16(26, n.length, true); });
    cen.push(head(46, (v) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 0x800, true); v.setUint16(14, 0x21, true); v.setUint32(16, c, true); v.setUint32(20, d.length, true); v.setUint32(24, d.length, true); v.setUint16(28, n.length, true); v.setUint32(42, off, true); }), n);
    loc.push(h, n, d); off += h.length + n.length + d.length;
  }
  const size = cen.reduce((s, p) => s + p.length, 0);
  return join([...loc, ...cen, head(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, off, true); })]);
}
const x = (s) => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const col = (n) => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };

/* 서식 번호: 0 글자, 1 머리글, 2 제목, 3 정수, 4 소수, 5 합계 글자, 6 합계 숫자, 7 주황, 8 회색 안내 */
function sheet({ title, note, cols, rows, total, filter = true }) {
  const cell = (v, r, c, s) => { const ref = col(c) + r; if (typeof v === 'number') return `<c r="${ref}" s="${s ?? (Number.isInteger(v) ? 3 : 4)}"><v>${v}</v></c>`; if (v && v.f) return `<c r="${ref}" s="${s ?? 6}"><f>${x(v.f)}</f><v>${v.v}</v></c>`; return `<c r="${ref}" t="inlineStr" s="${s ?? 0}"><is><t xml:space="preserve">${x(v)}</t></is></c>`; };
  const out = [`<row r="1" ht="30" customHeight="1">${cell(title, 1, 0, 2)}</row>`, `<row r="2" ht="20" customHeight="1">${cell(note, 2, 0, 8)}</row>`, `<row r="3" ht="24" customHeight="1">${cols.map((c, i) => cell(c[0], 3, i, 1)).join('')}</row>`];
  rows.forEach((r, i) => out.push(`<row r="${i + 4}">${r.map((v, c) => cell(v, i + 4, c, ['해당', '검토 대상'].includes(v) ? 7 : undefined)).join('')}</row>`));
  const last = rows.length + 3; if (total) out.push(`<row r="${last + 1}">${total(4, last).map((v, c) => cell(v, last + 1, c, v && v.f ? 6 : 5)).join('')}</row>`);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join('')}</cols><sheetData>${out.join('')}</sheetData>${filter && rows.length ? `<autoFilter ref="A3:${col(cols.length - 1)}${last}"/>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
export function buildXlsx(m) {
  const note = `${m.demo ? '예시 자료 · ' : ''}${m.today} · 사전검토용`;
  const sum = (c) => (a, b) => ({ f: `SUM(${c}${a}:${c}${b})`, v: 0 });
  const total = (key) => m.parcels.reduce((s, p) => s + (typeof p[key] === 'number' ? p[key] : 0), 0);
  const S = [
    ['사업 개요', { title: m.title, note, cols: [['항목', 24], ['내용', 80]], rows: [...m.overview, ...m.building.map(([a, b]) => ['건축개요: ' + a, b]), ...m.notices.map((n) => ['유의사항', n])], filter: false }],
    ['규제·인허가 검토', { title: '입지규제·인허가 검토', note, cols: [['구분', 16], ['항목', 26], ['결과', 12], ['판단 근거', 46], ['판단 과정', 46], ['겹치는 면적(㎡)', 16], ['해당 필지', 30], ['할 일', 56], ['협의 기관', 28], ['근거 법령', 34], ['확인 목록', 50], ['확인', 10], ['메모', 30], ['자료', 28]], rows: m.items.map((i) => [i.group, i.name, i.status, i.reason, i.trace, i.area, i.parcels, i.todo, i.agency, i.law, i.status === '해당 없음' ? '-' : i.tasks, i.done, i.memo, i.source]) }],
    ['토지조서', { title: '토지조서', note, cols: [['연번', 7], ['소재지·지번', 38], ['지목', 10], ['용도지역', 18], ['대장면적(㎡)', 14], ['편입면적(㎡)', 14], ['잔여면적(㎡)', 14], ['편입', 8], ['소유구분', 14], ['개별공시지가(원/㎡)', 20], ['기준연도', 10], ['참고금액(원)', 18], ['필지번호(PNU)', 24]],
      rows: m.parcels.map((p, i) => [i + 1, p.label, p.jimok, p.zone, p.ledger, p.taken, p.left, p.part, p.owner, p.price, p.priceYear, p.money, p.pnu]),
      total: (a, b) => ['', `합계 ${m.parcels.length}필지`, '', '', { ...sum('E')(a, b), v: total('ledger') }, { ...sum('F')(a, b), v: total('taken') }, { ...sum('G')(a, b), v: total('left') }, '', '', '', '', { ...sum('L')(a, b), v: total('money') }, ''] }],
    ['필지별 지정 현황', { title: '필지별 토지이용계획', note, cols: [['소재지·지번', 38], ['지역·지구', 36], ['관계', 10], ['자료 갱신일', 16]], rows: m.uses.map((u) => [u.label, u.name, u.rel, u.date]) }],
    ['현장 메모', { title: '현장 메모', note, cols: [['내용', 110]], rows: [[m.siteMemo || '기재 사항 없음']], filter: false }],
  ];
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const names = S.map(([n], i) => (S[i][1].filter !== false && S[i][1].rows.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(n)}'!$A$3:$${col(S[i][1].cols.length - 1)}$${S[i][1].rows.length + 3}</definedName>` : '')).join('');
  const font = (sz, c, b) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/><color rgb="FF${c}"/><name val="맑은 고딕"/></font>`, xf = (f, fi, b, nf, al) => `<xf numFmtId="${nf}" fontId="${f}" fillId="${fi}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" ${al}/></xf>`;
  const styles = `${H}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.0"/></numFmts><fonts count="6">${font(10, '191F28')}${font(10, 'FFFFFF', 1)}${font(16, '191F28', 1)}${font(10, '191F28', 1)}${font(10, 'B83A08', 1)}${font(9, '6B7684')}</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${[COLORS.head, 'F4F5F7', 'FFF0E8'].map((c) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`).join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE1E4E8"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">${xf(0, 0, 1, 0, 'horizontal="left" indent="1" wrapText="1"')}${xf(1, 2, 0, 0, 'horizontal="center" wrapText="1"')}${xf(2, 0, 0, 0, '')}${xf(0, 0, 1, 3, 'horizontal="right"')}${xf(0, 0, 1, 164, 'horizontal="right"')}${xf(3, 3, 1, 0, '')}${xf(3, 3, 1, 164, 'horizontal="right"')}${xf(4, 4, 1, 0, 'horizontal="center"')}${xf(5, 0, 0, 0, '')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${PK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/>${S.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${CT}worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${PK}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${S.map(([n], i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${names}</definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${PK}/relationships">${S.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${S.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles], ...S.map(([, d], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(d)]),
  ]);
}
