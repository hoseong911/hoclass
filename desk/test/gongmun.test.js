/* 공문 본문에서 일정을 뽑는 parseGongmun 을 desk.js 에서 떼어 와 못박는다. (cd desk && node test/gongmun.test.js)
   본보기는 선생님이 2026-12-05 에 에듀파인에서 복사해 준 임용시험 감독관 추천 공문이다. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "desk.js"), "utf8");
const 떼낸것 = src.slice(src.indexOf("/* 공문(에듀파인"), src.indexOf("function allDdays"));
const pre = 'const pad = (n) => String(n).padStart(2, "0");\n';
const { parseGongmun } = new Function(pre + 떼낸것 + "; return { parseGongmun };")();

const 공문 = [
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

const got = parseGongmun(공문, 2026);
assert.deepStrictEqual(got, [
  { date: "2026-11-16", title: "시험" },
  { date: "2026-11-28", title: "감독관 회의 (07:10, 시험장별 감독관 회의실)" },
  { date: "2026-11-16", title: "제출 기한" },
], "선생님 공문에서 일정 세 건, 발신일(11.2)과 붙임 줄은 빠진다\n실제: " + JSON.stringify(got, null, 1));

/* 둘째 본보기: 북부 보람상 표창 공문(선생님이 2026-12-05 에 준 것).
   라벨이 「… 방법:」 으로 끝나고, 수령 기간은 표에 혼자 떨어져 있고, 주제는 본문에만 있다. */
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
  { date: "2026-12-31", title: "표창일" },
  { date: "2026-12-14", title: "북부 보람상 표창 수령 (12.14.~12.18. 17:00)" },
], "주제(북부 보람상 표창)를 본문에서 뽑아 앞에 붙이고, 기간은 괄호에 적는다\n실제: " + JSON.stringify(got2, null, 1));

// 주제가 긴 문장이면(임용시험 공문) 쓰지 않는다. 라벨만으로 읽히는 공문은 전과 같다
assert.strictEqual(parseGongmun("2. 2026년 북부 보람상 표창 대상자 명단을 안내합니다.\n가. 수령 기간: 12. 14. ~ 12. 18.", 2026)[0].title,
  "북부 보람상 표창 수령 (12.14.~12.18.)", "라벨에 주제 낱말이 없으면 주제를 붙인다");
assert.strictEqual(parseGongmun("2. 2026년 북부 보람상 표창 대상자 명단을 안내합니다.\n가. 표창 일자: 12. 31.", 2026)[0].title,
  "표창", "라벨에 주제 낱말이 이미 있으면 붙이지 않는다");

// 기간, 연도 없는 날짜, 한 줄짜리 보통 일정도 받는다
assert.deepStrictEqual(parseGongmun("가. 운영 기간: 2027. 1. 5.(화) ~ 1. 8.(금)", 2026),
  [{ date: "2027-01-05", title: "운영 (1.5.~1.8.)" }], "기간은 괄호에 적고 이름의 「기간」은 뗀다");
assert.deepStrictEqual(parseGongmun("○ 제출 기한: 12. 24.(목) 17:00", 2026),
  [{ date: "2026-12-24", title: "제출 기한 (17:00)" }], "연도가 없으면 3월 시작 학년도로 본다");
assert.deepStrictEqual(parseGongmun("12.24 겨울방학식", 2026),
  [{ date: "2026-12-24", title: "겨울방학식" }], "라벨이 없으면 날짜 뒤 글을 이름으로 쓴다");
assert.deepStrictEqual(parseGongmun("가. 대상: 3학년 1반\n나. 금액: 100,000원", 2026), [], "날짜가 아닌 숫자는 줍지 않는다");

console.log("공문 일정 뽑기 시험 통과");
/* 미리보기에서 체크를 풀거나 날짜, 이름이 빈 줄은 넣지 않는다. 설정 화면과 공문 창이 같이 쓰는 셈이다. */
const 넣는것 = src.slice(src.indexOf("const planPickCount"), src.indexOf("/* 공문 붙여넣기 창"));
const 넣은계획 = [];
const { planPickCount, planPickApply } = new Function("plansOf", "uid",
  넣는것 + "; return { planPickCount, planPickApply };")(() => 넣은계획, () => "새id");
const plan = { from: "붙여 넣은 공문", rows: [
  { d: "2026-11-16", text: "시험", dup: false, off: false },
  { d: "2026-11-28", text: "감독관 회의", dup: false, off: true },      // 체크를 풀었다
  { d: "", text: "날짜를 지운 줄", dup: false, off: false },
  { d: "2026-12-01", text: "   ", dup: false, off: false },             // 이름을 비웠다
] };
assert.strictEqual(planPickCount(plan), 1, "넣을 줄은 한 건");
assert.strictEqual(planPickApply(plan), 1, "넣은 것도 한 건");
assert.deepStrictEqual(넣은계획.map(p => [p.d, p.text, p.done]), [["2026-11-16", "시험", false]],
  "체크한 줄만, 고친 날짜와 이름 그대로 들어간다");

console.log("계획 넣기 시험 통과");

