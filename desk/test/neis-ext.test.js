/* 확장 프로그램의 셈하는 부분만 본다(화면은 안 건드린다).
   수첩 「나이스 올리기용 복사」 글을 그대로 넣고, 건별로 어느 칸을 눌러야 하는지 맞는지. */
const fs = require("fs"), path = require("path"), assert = require("assert");
new Function(fs.readFileSync(path.join(__dirname, "..", "neis-ext", "parse.js"), "utf8"))();
const { parse, plan, dateKey } = globalThis.NXP;

/* 수첩이 내는 글 모양으로 지어낸 목록이다(실제 학생이 아니다) */
const LIST = [
  "1학년 1반 2026년 11월 나이스 출결",
  "4번 가가가",
  "  11/26 질병조퇴(1교시부터, 사유하나)",
  "6번 나나나",
  "  11/25 출석인정결석(빈칸 든 사유)",
  "9번 다다다",
  "  11/16 질병결석(사유둘)",
  "  11/17 출석인정결석(사유셋)",
  "16번 라라라",
  "  11/26 질병지각(5교시까지, 사유넷)",
  "22번 마마마",
  "  11/26 미인정지각(조회까지, 사유다섯)",
].join("\n");

const got = parse(LIST);
assert.strictEqual(got.length, 6, "여섯 건을 읽는다");
assert.strictEqual(got.filter(e => e.bad).length, 0, "못 읽은 줄이 없다");

const byNo = (n) => got.filter(e => e.no === n);
assert.deepStrictEqual(
  byNo(4)[0] && { type: byNo(4)[0].type, at: byNo(4)[0].edge.at, dir: byNo(4)[0].edge.dir, memo: byNo(4)[0].memo },
  { type: "질병조퇴", at: "1교시", dir: "부터", memo: "사유하나" }, "조퇴는 종류, 교시, 사유로 갈린다");
assert.strictEqual(byNo(6)[0].memo, "빈칸 든 사유", "빈칸 든 사유도 그대로 남는다");
assert.strictEqual(byNo(9).length, 2, "한 학생의 여러 날이 따로 선다");
assert.strictEqual(dateKey(byNo(9)[0]), "2026-11-16", "머리줄의 연도를 쓴다");
assert.strictEqual(byNo(22)[0].edge.at, "조회", "조회까지 지각도 읽는다");

/* 2026-11-26 은 6교시까지였다 */
const COLS6 = ["조회", "1교시", "2교시", "3교시", "4교시", "5교시", "6교시", "종례"];
const COLS7 = ["조회", "1교시", "2교시", "3교시", "4교시", "5교시", "6교시", "7교시", "종례"];

/* 결석: 칸 하나만 눌러도 줄 전체가 찬다 */
const absent = plan(byNo(6)[0], COLS7);
assert.deepStrictEqual(absent.clicks, ["1교시"], "결석은 1교시 한 번만 누른다");
assert.deepStrictEqual(absent.want, COLS7, "결석은 조회부터 종례까지 다 찬다");

/* 지각: 조회부터 그 교시까지 */
const late = plan(byNo(16)[0], COLS6);
assert.deepStrictEqual(late.clicks, ["5교시"], "지각은 그 교시 한 번");
assert.deepStrictEqual(late.want, ["조회", "1교시", "2교시", "3교시", "4교시", "5교시"], "5교시까지 지각");
assert.deepStrictEqual(plan(byNo(22)[0], COLS6).want, ["조회"], "조회까지 지각은 조회만");

/* 조퇴: 그 교시부터 종례까지. 조회는 출석으로 남는다 */
const early = plan(byNo(4)[0], COLS6);
assert.deepStrictEqual(early.clicks, ["1교시"], "조퇴는 그 교시 한 번");
assert.deepStrictEqual(early.want, ["1교시", "2교시", "3교시", "4교시", "5교시", "6교시", "종례"], "1교시부터 조퇴");
assert(!early.want.includes("조회"), "조퇴에 조회는 안 든다");

/* 결과: 빠진 교시만 하나씩 누른다 */
const out = parse("9번 홍길동\n  11/5 미인정결과(2교시, 3교시, 보건실)")[0];
assert.strictEqual(out.memo, "보건실", "교시가 아닌 것은 사유로 간다");
assert.deepStrictEqual(plan(out, COLS7).clicks, ["2교시", "3교시"], "결과는 교시마다 누른다");
assert.deepStrictEqual(plan(out, COLS7).want, ["2교시", "3교시"], "결과는 그 교시만 찬다");

/* 그 날 시간표에 없는 교시는 넣지 않는다(7교시 지각인데 그 날은 4교시까지) */
const far = parse("1번 가나다\n  11/18 질병지각(7교시까지, 감기)")[0];
assert.strictEqual(plan(far, ["조회", "1교시", "2교시", "3교시", "4교시", "종례"]), null,
  "없는 교시면 셈을 못 한다고 알린다");

/* 사유를 안 고른 옛 기록은 건너뛴다 */
const undecided = parse("1번 가나다\n  11/5 사유 미정 결석")[0];
assert(undecided.bad && undecided.bad.includes("사유"), "사유 미정은 못 넣는다고 알린다");

/* 학생 줄과 날짜 줄을 들여쓰기로 가른다(이름에 숫자가 들어도 안 섞인다) */
const odd = parse("12번 사사사\n  11/24 출석인정결석(사유여섯)\n27번 바바바\n  11/23 질병지각(5교시까지, 사유일곱)");
assert.deepStrictEqual(odd.map(e => e.no), [12, 27], "학생이 바뀌면 번호도 바뀐다");

console.log("나이스 확장 셈 통과");
