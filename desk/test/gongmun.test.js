/* 공문 본문에서 일정을 뽑는 parseGongmun 과, 미리보기에서 넣는 planPickApply 를 desk.js 에서 떼어 와
   못박는다. (cd desk && node test/gongmun.test.js)
   본보기 둘은 선생님이 2026-12-05 에 에듀파인에서 복사해 준 공문 그대로다. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "desk.js"), "utf8");
const 뽑는것 = src.slice(src.indexOf("/* 공문(에듀파인"), src.indexOf("function allDdays"));
const pre = 'const pad = (n) => String(n).padStart(2, "0");\n';
const { parseGongmun } = new Function(pre + 뽑는것 + "; return { parseGongmun };")();

/* ---------- 첫째 본보기: 임용시험 감독관 추천 (라벨과 표, 주제는 너무 길어 쓰지 않는다) ---------- */
const 공문1 = [
  "1. 관련: 인천광역시교육청 중등교육과-37139(2026. 11. 2.)",
  "2. 2027학년도 인천광역시교육청 중등학교[특수(중등)‧보건‧사서‧전문상담‧영양 포함]임용후보자 선정경쟁시험(1차) 시행에 따른 감독관 추천을 다음과 같이 요청하오니, 유의사항을 숙지하시어 기한 내에 추천하여 주시기 바랍니다.",
  "  가. 시험 일자: 2026. 11. 16.(금)",
  "  나. 감독관 회의 일시: 2026. 11. 28.(토) 07:10 ",
  "  다. 감독관 회의 장소: 시험장별 감독관 회의실",
  "  라. 감독관 추천 요청 인원: 【붙임1】 추천 인원 배정표 참고",
  "  마. 제출 안내",
  "",
  "제출 기한",
  "제출 내용",
  "제출처",
  "제출 방법",
  "2026. 11. 16.(금)",
  "【붙임2】 추천 양식",
  "북부교육지원청 ",
  "중등교육과",
  "(전자문서)",
  "전자문서",
  "(비공개 6호, ",
  "열람제한 영구)",
  "",
  "  바. 추천시 유의사항",
  "    1) 감독관 추천시 정감독관과 부감독관을 구별하여 추천",
  "    2) 정감독관의 경우 가급적 보직교사 추천",
  "    3) 기간제교원 추천 제외(복도감독관도 추천 제외)",
  "    4) 감독관은 본인 및 배우자의 직계 존‧비속, 형제자매, 조카(배우자 포함) 중 본 시험 응시자가 없어야 함",
  "  사. 지급수당: 감독관(8시간 이하 100,000원, 8시간 초과 120,000원)",
  "",
  "붙임  1. 2027학년도 중등교사 임용시험(1차) 감독관 추천 인원 배정표 1부.",
  "        2. 2027학년도 중등교사 임용시험(1차) 감독관 추천(양식) 1부.  끝.",
].join("\n");

const got1 = parseGongmun(공문1, 2026);
assert.deepStrictEqual(got1, [
  { date: "2026-11-16", title: "시험", end: "" },
  { date: "2026-11-28", title: "감독관 회의 (07:10, 시험장별 감독관 회의실)", end: "" },
  { date: "2026-11-16", title: "제출 기한", end: "" },
], "일정 세 건, 보낸 날(11.2)과 붙임 줄은 빠진다\n실제: " + JSON.stringify(got1, null, 1));

/* ---------- 둘째 본보기: 북부 보람상 표창 (라벨이 「… 방법:」 으로 끝나고, 주제는 본문에만 있다) ---------- */
const 공문2 = [
  "1. 관련: 인천광역시북부교육지원청 중등교육과-21305(2026. 11. 16.)",
  "2. 2026년 북부 보람상 표창 대상자 명단을 붙임과 같이 안내하오니, 각 학교에서는 표창장을 수령하여 해당 교원에게 전수하여 주시기 바랍니다.",
  "  가. 훈격: 교육장 표창",
  "  나. 표창일 및 표창 수여 방법: 2026. 12. 31., 학교 일정에 의거하여 학교장 전수 ",
  "  다. 표창장 수령 장소 및 기간",
  "",
  "구분",
  "수령 장소",
  "수령 기간",
  "중등",
  "북부교육지원청 중등교육과(3층)",
  "2026. 12. 14.(월) ~ 12. 18.(금) 17:00",
  "",
  "    ",
  "붙임  2026 북부 보람상 표창 대상자 명부(중학교) 1부.  끝.",
].join("\n");

const got2 = parseGongmun(공문2, 2026);
assert.deepStrictEqual(got2, [
  { date: "2026-12-31", title: "표창일", end: "" },
  { date: "2026-12-14", title: "북부 보람상 표창 수령 (17:00)", end: "2026-12-18" },
], "주제(북부 보람상 표창)를 본문에서 뽑아 붙이고, 기간은 끝 날짜로 들고 온다\n실제: " + JSON.stringify(got2, null, 1));

/* ---------- 주제를 붙이는 때와 붙이지 않는 때 ---------- */
const 주제 = "2. 2026년 북부 보람상 표창 대상자 명단을 안내합니다.\n";
assert.strictEqual(parseGongmun(주제 + "가. 수령 기간: 12. 14. ~ 12. 18.", 2026)[0].title,
  "북부 보람상 표창 수령", "라벨에 주제 낱말이 없으면 주제를 붙인다");
assert.strictEqual(parseGongmun(주제 + "가. 표창 일자: 12. 31.", 2026)[0].title,
  "표창", "라벨에 주제 낱말이 이미 있으면 붙이지 않는다");

/* ---------- 기간, 연도 없는 날짜, 한 줄짜리 보통 일정 ---------- */
assert.deepStrictEqual(parseGongmun("가. 운영 기간: 2027. 1. 5.(화) ~ 1. 8.(금)", 2026),
  [{ date: "2027-01-05", title: "운영", end: "2027-01-08" }], "기간은 끝 날짜로 들고 오고 이름의 「기간」은 뗀다");
assert.deepStrictEqual(parseGongmun("가. 신청 기간: 12. 28. ~ 1. 9.", 2026),
  [{ date: "2026-12-28", title: "신청", end: "2027-01-09" }], "12월 ~ 1월은 끝 날짜가 다음 해다");
assert.deepStrictEqual(parseGongmun("○ 제출 기한: 12. 24.(목) 17:00", 2026),
  [{ date: "2026-12-24", title: "제출 기한 (17:00)", end: "" }], "연도가 없으면 3월 시작 학년도로 본다");
assert.deepStrictEqual(parseGongmun("12.24 겨울방학식", 2026),
  [{ date: "2026-12-24", title: "겨울방학식", end: "" }], "라벨이 없으면 날짜 뒤 글을 이름으로 쓴다");
assert.deepStrictEqual(parseGongmun("가. 대상: 3학년 1반\n나. 금액: 100,000원", 2026), [], "날짜가 아닌 숫자는 줍지 않는다");


/* ---------- 한글 파일(.hwpx) 글줄 뽑기 ---------- */
const hwpxSrc = fs.readFileSync(path.join(__dirname, "..", "..", "shared", "hwpx-text.js"), "utf8").replace(/^export /gm, "");
const { hwpxLines } = new Function(hwpxSrc + "; return { hwpxLines };")();
const 섹션 = '<hs:sec xmlns:hp="x"><hp:p><hp:run><hp:t>가. 시험 일자: 2026. 11. 16.(금)</hp:t></hp:run></hp:p>'
  + '<hp:p><hp:run><hp:t>첫 줄</hp:t><hp:lineBreak/><hp:t>둘째 줄</hp:t></hp:run></hp:p>'
  + '<hp:tbl><hp:tr><hp:tc><hp:p><hp:t>제출 기한</hp:t></hp:p></hp:tc><hp:tc><hp:p><hp:t>2026. 11. 16.</hp:t></hp:p></hp:tc></hp:tr></hp:tbl>'
  + '<hp:p><hp:run><hp:t>굵게 <hp:markpenBegin/>낀 표시<hp:markpenEnd/>도 글이다</hp:t></hp:run></hp:p>'
  + '<hp:p><hp:run><hp:t>참가 &amp; 신청 &lt;필수&gt;</hp:t></hp:run></hp:p>'
  + '<hp:p><hp:run><hp:t>   </hp:t></hp:run></hp:p></hs:sec>';
assert.deepStrictEqual(hwpxLines(섹션), [
  "가. 시험 일자: 2026. 11. 16.(금)",
  "첫 줄",
  "둘째 줄",
  "제출 기한",
  "2026. 11. 16.",
  "굵게 낀 표시도 글이다",
  "참가 & 신청 <필수>",
], "문단, 강제 줄나눔, 표 칸마다 한 줄이고 빈 줄은 버린다\n실제: " + JSON.stringify(hwpxLines(섹션), null, 1));
// 뽑아 놓은 글줄은 붙여 넣은 공문과 같은 모양이라 그대로 뽑개에 넣을 수 있다
assert.deepStrictEqual(parseGongmun(hwpxLines(섹션).join("\n"), 2026), [
  { date: "2026-11-16", title: "시험", end: "" },
  { date: "2026-11-16", title: "제출 기한", end: "" },
], "한글 파일에서 뽑은 글줄도 같은 길로 일정이 된다");

/* 긴 문서(붙임 공고)에서는 주제를 뽑지 않는다. 「2.」 로 시작하는 줄이 본문 항목이 아니다 */
const 긴문서 = ["2. 기존의 작품을 손질해 내는 것은 안 됩니다.", "○ 접수기간: 2026. 7. 1.(수) ~ 2026. 9. 3.(목)",
  ...Array.from({ length: 70 }, (_, i) => "줄 " + i)].join("\n");
assert.strictEqual(parseGongmun(긴문서, 2026)[0].title, "접수", "긴 문서는 주제를 붙이지 않는다");

console.log("공문 일정 뽑기 시험 통과");

/* ---------- 미리보기에서 넣는 셈: 체크, 날짜, 기간 ---------- */
const 넣는것 = src.slice(src.indexOf("/* 「계획 올리기」와 공문 창이"), src.indexOf("/* 공문 붙여넣기 창"));
const 넣은계획 = [];
const { planPickCount, planPickApply } = new Function("plansOf", "uid",
  넣는것 + "; return { planPickCount, planPickApply };")(() => 넣은계획, () => "새id");

const plan = { from: "붙여 넣은 공문", rows: [
  { d: "2026-12-14", d2: "2026-12-18", text: "북부 보람상 표창 수령", dup: false, off: false },
  { d: "2026-12-31", d2: "", text: "표창일", dup: false, off: true },        // 체크를 풀었다
  { d: "", d2: "", text: "날짜를 지운 줄", dup: false, off: false },
  { d: "2026-12-01", d2: "", text: "   ", dup: false, off: false },           // 이름을 비웠다
] };
assert.strictEqual(planPickCount(plan), 1, "기간이어도 계획은 한 건이다");
assert.strictEqual(planPickApply(plan), 1, "넣은 것도 한 건");
assert.deepStrictEqual(넣은계획.map(p => [p.d, p.d2, p.text, p.done]),
  [["2026-12-14", "2026-12-18", "북부 보람상 표창 수령", false]],
  "기간은 끝 날짜를 단 한 건으로 들어간다(날마다 쪼개지 않는다)");

// 끝 날짜가 시작과 같거나 앞서면 달지 않는다(하루짜리 계획이다)
넣은계획.length = 0;
planPickApply({ from: "x", rows: [{ d: "2026-12-14", d2: "2026-12-14", text: "하루", dup: false, off: false }] });
assert.strictEqual("d2" in 넣은계획[0], false, "하루짜리에는 끝 날짜를 달지 않는다");

/* ---------- 띠 자리: 걸친 날마다 어디쯤인지 ---------- */
const 띠 = src.slice(src.indexOf("function planSpan"), src.indexOf("const planToggle"));
const { planSpan } = new Function("parseDate", 띠 + "; return { planSpan };")(
  (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); });
const 기간 = { d: "2026-12-14", d2: "2026-12-18", text: "수령" };   // 월~금
assert.deepStrictEqual(planSpan(기간, "2026-12-14", 1), { cls: " sp sp-s", head: true }, "시작 날은 왼쪽 끝, 글을 적는다");
assert.deepStrictEqual(planSpan(기간, "2026-12-16", 1), { cls: " sp sp-m", head: false }, "가운데 날은 띠만");
assert.deepStrictEqual(planSpan(기간, "2026-12-18", 1), { cls: " sp sp-e", head: false }, "끝 날은 오른쪽 끝");
assert.strictEqual(planSpan(기간, "2026-12-16", 3).head, true, "주 첫날(여기서는 수요일)에는 글을 다시 적는다");
assert.deepStrictEqual(planSpan({ d: "2026-12-14", text: "하루" }, "2026-12-14"), { cls: "", head: true }, "하루짜리는 띠가 아니다");

console.log("계획 넣기, 띠 자리 시험 통과");
