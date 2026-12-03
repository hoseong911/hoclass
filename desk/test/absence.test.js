/* 결석계 자동 생성기(absence/index.html)가 수첩이 보내는 줄을 그대로 읽는지 본다.
   줄 모양은 desk.js 의 attFormRows() 가 만드는 것과 같아야 한다. 어긋나면 서류가 한 장도 안 나온다. */
const fs = require("fs"), path = require("path"), assert = require("assert");

const src = fs.readFileSync(path.join(__dirname, "..", "absence", "index.html"), "utf8");
const a = src.indexOf("/* ---------- 날짜 ---------- */");
const b = src.indexOf("/* ---------- 한글 파일 만들기 ---------- */");
assert(a > 0 && b > a, "생성기에서 날짜와 분기 코드를 못 찾았다");
const { buildGroups, toValues, defaultForm } = new Function(src.slice(a, b) + "; return { buildGroups, toValues, defaultForm };")();

/* 수첩이 보내는 줄: 머리줄 + 출결 한 건마다 한 줄 */
const rows = [{ n: 1, c: { A: "일자", B: "번호", C: "성명", D: "출결구분", E: "결시교시", F: "사유" } }];
const put = (A, B, C, D, E, F) => rows.push({ n: rows.length + 1, c: { A, B, C, D, E, F } });
put("2026-11-09", "7", "라라라", "질병결석", "", "사유하나");
put("2026-11-10", "7", "라라라", "질병결석", "", "사유하나");
put("2026-11-12", "1", "홍길동", "질병조퇴", "6교시,7교시,종례", "병원 진료");
put("2026-11-05", "1", "홍길동", "미인정지각", "1교시", "");
put("2026-11-20", "3", "김철수", "출석인정결석", "", "독감");
put("2026-11-20", "4", "박영희", "미인정지각", "1교시", "");

const { groups, skipped } = buildGroups(rows);
assert.deepStrictEqual(skipped, [], "빈 칸이 있다고 버리는 줄이 없어야 한다");
/* 번호순, 같은 학생은 날짜순이다(선생님 지시 2026-12-03) */
assert.deepStrictEqual(groups.map(g => [g.no, g.from.d, g.gubun, g.days, g.form]), [
  ["1", 5, "미인정지각", 1, ""],
  ["1", 12, "질병조퇴", 1, ""],                // 자동으로는 안 만든다(표에서 선생님이 고른다)
  ["3", 20, "출석인정결석", 1, "담임확인서"],  // 법정전염병
  ["4", 20, "미인정지각", 1, ""],
  ["7", 9, "질병결석", 2, "결석신고서"],       // 이어진 이틀은 한 장
], "번호순 날짜순, 서류 분기와 연속 결석 묶기");
const byNo = (n) => groups.filter(g => g.no === n);

const base = { gr: "3", cl: "9", tc: "김호성" };
const v = toValues(byNo("7")[0], "결석신고서", base);
assert.strictEqual(v.기간1, "2026년 11월 9일부터");
assert.strictEqual(v.기간2, "2026년 11월 10일까지  ( 2 일)");
assert.strictEqual(v.작성일, "2026년 11월 11일", "작성일은 결석한 날의 다음 평일");
assert.strictEqual(v.성명 + v.번호 + v.사유, "라라라7사유하나");

const p = toValues(byNo("1")[1], "결석신고서", base);
assert.strictEqual(p.기간1, "2026년 11월 12일 6교시부터", "조퇴는 교시가 들어간다");
assert.strictEqual(p.기간2, "2026년 11월 12일 종례까지");

/* 금요일 결석의 작성일은 다음 주 월요일(토, 일, 공휴일은 미룬다) */
assert.strictEqual(toValues(byNo("3")[0], "담임확인서", base).작성일, "2026년 11월 23일");

/* 표 앞 체크를 켤 때 고르는 서류: 자동 판정이 있으면 그것, 없으면 결석은 신고서, 나머지는 담임확인서 */
assert.strictEqual(defaultForm(byNo("7")[0]), "결석신고서", "자동 판정을 그대로 쓴다");
assert.strictEqual(defaultForm(byNo("1")[1]), "담임확인서", "질병조퇴는 담임확인서");
assert.strictEqual(defaultForm(byNo("4")[0]), "담임확인서", "미인정지각은 담임확인서");
assert.strictEqual(defaultForm({ gubun: "미인정결석", auto: "" }), "결석신고서", "결석은 결석신고서");

/* 수첩이 보내는 머리줄이 바뀌면 서류가 한 장도 안 나온다 */
const deskSrc = fs.readFileSync(path.join(__dirname, "..", "desk.js"), "utf8");
const 떼낸것 = deskSrc.slice(deskSrc.indexOf("function attFormRows"), deskSrc.indexOf("function attMonths"));
for (const col of ["일자", "번호", "성명", "출결구분", "결시교시", "사유"])
  assert(떼낸것.includes('"' + col + '"'), "attFormRows 머리줄에 " + col + " 이 있어야 한다");


/* 조퇴는 그날 끝까지, 지각은 조회부터(선생님 지시 2026-12-03). 수첩은 한 칸만 적어 두므로 내보낼 때 편다. */
const 교시떼낸것 = deskSrc.slice(deskSrc.indexOf("const ATT_KINDS"), deskSrc.indexOf("const attKeyOf"));
const { formPeriods } = new Function(교시떼낸것 + "; return { formPeriods };")();
assert.strictEqual(formPeriods({ k: "조퇴", p: [5] }, 6), "5교시,6교시", "조퇴는 체크한 교시부터 그날 마지막 교시까지");
assert.strictEqual(formPeriods({ k: "조퇴", p: [5] }, 5), "5교시", "마지막 교시에 조퇴하면 그 교시만");
assert.strictEqual(formPeriods({ k: "조퇴", p: [8] }, 7), "종례", "종례 조퇴는 그대로(시간표보다 늦어도 거꾸로 되지 않는다)");
assert.strictEqual(formPeriods({ k: "지각", p: [2] }, 7), "조회,1교시,2교시", "지각은 조회부터 체크한 교시까지");
assert.strictEqual(formPeriods({ k: "결과", p: [3, 5] }, 7), "3교시,5교시", "결과는 빠진 교시 그대로");
assert.strictEqual(formPeriods({ k: "결석", p: [] }, 7), "", "결석은 교시 칸이 빈다");

/* 펴 둔 줄이 생성기를 지나면 서류에 범위로 찍힌다 */
const er = [rows[0], { n: 2, c: { A: "2026-11-06", B: "7", C: "라라라", D: "출석인정조퇴", E: formPeriods({ k: "조퇴", p: [5] }, 6), F: "병원 진료" } }];
const ev = toValues(buildGroups(er).groups[0], "담임확인서", base);
assert.strictEqual(ev.기간1, "2026년 11월 6일 5교시부터");
assert.strictEqual(ev.기간2, "2026년 11월 6일 6교시까지");

console.log("결석계 넘기기 셈 통과");
