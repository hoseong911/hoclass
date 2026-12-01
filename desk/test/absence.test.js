/* 결석계 자동 생성기(absence/index.html)가 수첩이 보내는 줄을 그대로 읽는지 본다.
   줄 모양은 desk.js 의 formRows() 가 만드는 것과 같아야 한다. 어긋나면 서류가 한 장도 안 나온다. */
const fs = require("fs"), path = require("path"), assert = require("assert");

const src = fs.readFileSync(path.join(__dirname, "..", "absence", "index.html"), "utf8");
const a = src.indexOf("/* ---------- 날짜 ---------- */");
const b = src.indexOf("/* ---------- 한글 파일 만들기 ---------- */");
assert(a > 0 && b > a, "생성기에서 날짜와 분기 코드를 못 찾았다");
const { buildGroups, toValues } = new Function(src.slice(a, b) + "; return { buildGroups, toValues };")();

/* 수첩이 보내는 줄: 머리줄 + 출결 한 건마다 한 줄 */
const rows = [{ n: 1, c: { A: "일자", B: "번호", C: "성명", D: "출결구분", E: "결시교시", F: "사유" } }];
const put = (A, B, C, D, E, F) => rows.push({ n: rows.length + 1, c: { A, B, C, D, E, F } });
put("2026-11-09", "7", "라라라", "질병결석", "", "사유하나");
put("2026-11-10", "7", "라라라", "질병결석", "", "사유하나");
put("2026-11-12", "1", "홍길동", "질병조퇴", "6교시,7교시,종례", "병원 진료");
put("2026-11-20", "3", "김철수", "출석인정결석", "", "독감");
put("2026-11-20", "4", "박영희", "미인정지각", "1교시", "");

const { groups, skipped } = buildGroups(rows);
assert.deepStrictEqual(skipped, [], "빈 칸이 있다고 버리는 줄이 없어야 한다");
assert.deepStrictEqual(groups.map(g => [g.no, g.gubun, g.days, g.form]), [
  ["7", "질병결석", 2, "결석신고서"],      // 이어진 이틀은 한 장
  ["1", "질병조퇴", 1, ""],                // 자동으로는 안 만든다(표에서 선생님이 고른다)
  ["3", "출석인정결석", 1, "담임확인서"],  // 법정전염병
  ["4", "미인정지각", 1, ""],
], "서류 분기와 연속 결석 묶기");

const base = { gr: "3", cl: "9", tc: "김호성" };
const v = toValues(groups[0], "결석신고서", base);
assert.strictEqual(v.기간1, "2026년 11월 9일부터");
assert.strictEqual(v.기간2, "2026년 11월 10일까지  ( 2 일)");
assert.strictEqual(v.작성일, "2026년 11월 11일", "작성일은 결석한 날의 다음 평일");
assert.strictEqual(v.성명 + v.번호 + v.사유, "라라라7사유하나");

const p = toValues(groups[1], "결석신고서", base);
assert.strictEqual(p.기간1, "2026년 11월 12일 6교시부터", "조퇴는 교시가 들어간다");
assert.strictEqual(p.기간2, "2026년 11월 12일 종례까지");

/* 금요일 결석의 작성일은 다음 주 월요일(토, 일, 공휴일은 미룬다) */
assert.strictEqual(toValues(groups[2], "담임확인서", base).작성일, "2026년 11월 23일");

console.log("결석계 넘기기 셈 통과");
