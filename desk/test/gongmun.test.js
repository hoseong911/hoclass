/* 공문 본문에서 일정을 뽑는 길과, 미리보기에서 넣는 planPickApply 를 desk.js 에서 떼어 와 못박는다.
   (cd desk && node test/gongmun.test.js)
   뽑는 일은 Claude 가 하므로(2026-12-08) 바깥 인터넷을 부르지 않는다. fetch 를 가짜로 끼워
   「받은 글을 어떻게 읽는가」와 「무엇을 보내는가」만 시험한다. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "desk.js"), "utf8");
const 뽑는것 = src.slice(src.indexOf("/* 공문(에듀파인"), src.indexOf("function allDdays"));
const 끼우기 = (fetch) => new Function("fetch", 뽑는것 + "; return { parseGongmun, gmRows, gmDate };")(fetch);
const { parseGongmun, gmRows, gmDate } = 끼우기(() => { throw new Error("부르지 말아야 한다"); });

// 중계소가 돌려준 척하는 가짜. 보낸 몸통을 적어 두고 들여다본다
function 가짜중계소(blocks, { ok = true, status = 200, boom = false } = {}) {
  const 본 = {};
  const fetch = async (url, opt) => {
    본.url = url;
    본.body = JSON.parse(opt.body);
    if (boom) throw new Error("끊김");
    return { ok, status, json: async () => ({ content: blocks }) };
  };
  return { 본, ...끼우기(fetch) };
}
const 글조각 = (t) => [{ type: "text", text: t }];

/* ---------- 받은 글 읽기 (gmRows) ---------- */
assert.deepStrictEqual(gmRows('[{"date":"2026-12-17","title":"졸업생 노트북 확인서 제출","end":""}]', 2026),
  [{ date: "2026-12-17", title: "졸업생 노트북 확인서 제출", end: "" }], "고른 꼴은 그대로 읽는다");

assert.deepStrictEqual(gmRows('네, 뽑았습니다.\n```json\n[{"date":"2026-12-14","title":"표창장 수령","end":"2026-12-18"}]\n```\n끝.', 2026),
  [{ date: "2026-12-14", title: "표창장 수령", end: "2026-12-18" }], "코드 울타리와 앞뒤 말이 붙어 와도 배열만 떼어 읽는다");

assert.deepStrictEqual(gmRows(JSON.stringify([
  { date: "2026. 12. 17.", title: "날짜 꼴이 틀림" },
  { date: "2026-13-01", title: "없는 달" },
  { date: "2026-12-00", title: "없는 날" },
  { date: "2026-12-17", title: "   " },
  { date: "2026-12-17" },
  "글자가 들어옴",
  null,
  { date: "2026-12-18", title: "쓸 만한 것" },
]), 2026), [{ date: "2026-12-18", title: "쓸 만한 것", end: "" }], "날짜나 이름이 쓸 수 없으면 그 줄만 버린다");

assert.deepStrictEqual(gmRows('[{"date":"2026-12-18","title":"거꾸로 기간","end":"2026-12-14"},{"date":"2026-12-20","title":"같은 날","end":"2026-12-20"}]', 2026),
  [{ date: "2026-12-18", title: "거꾸로 기간", end: "" }, { date: "2026-12-20", title: "같은 날", end: "" }],
  "끝 날짜가 시작과 같거나 앞서면 떼고 하루로 둔다");

assert.deepStrictEqual(gmRows('[{"date":"2026-12-17","title":"제출"},{"date":"2026-12-17","title":"제출"}]', 2026),
  [{ date: "2026-12-17", title: "제출", end: "" }], "같은 날 같은 이름은 하나만 남긴다");

assert.strictEqual(gmRows(JSON.stringify([{ date: "2026-12-17", title: "여러\n줄로   온   이름" }]), 2026)[0].title,
  "여러 줄로 온 이름", "줄바꿈과 겹친 빈칸은 빈칸 하나로 모은다");
assert.strictEqual(gmRows(`[{"date":"2026-12-17","title":"${"가".repeat(200)}"}]`, 2026)[0].title.length,
  80, "이름은 80자까지만 쓴다");

assert.deepStrictEqual(gmRows("[]", 2026), [], "뽑을 것이 없으면 빈 목록이다");
assert.throws(() => gmRows('[{"date":"x", "title":}]', 2026), /일정 목록을 받지 못했습니다/, "JSON 이 깨져 있으면 오류를 낸다");
assert.throws(() => gmRows("일정을 찾지 못했습니다", 2026), /일정 목록을 받지 못했습니다/, "배열이 아예 없으면 오류를 낸다");

assert.strictEqual(gmDate("2027-01-05"), "2027-01-05");
assert.strictEqual(gmDate("2027-1-5"), "", "한 자리 달과 날은 받지 않는다");

/* ---------- 중계소에 다녀오기 (parseGongmun) ---------- */
(async () => {
  // 생각하는 모델은 첫 조각이 생각이다. 글 조각만 모아야 한다
  const 생각 = 가짜중계소([{ type: "thinking", thinking: "어디 보자" },
    { type: "text", text: '[{"date":"2026-12-17","title":"확인서 제출","end":""}]' }]);
  assert.deepStrictEqual(await 생각.parseGongmun("가. 제출 기한: 12. 17.", 2026),
    [{ date: "2026-12-17", title: "확인서 제출", end: "" }], "생각 조각은 건너뛰고 글 조각만 읽는다");

  // 보내는 몸통
  const 봄 = 가짜중계소(글조각("[]"));
  await 봄.parseGongmun("아무 공문", 2026);
  assert.ok(/claudeProxy$/.test(봄.본.url), "열쇠가 든 중계소로 보낸다(화면은 열쇠를 모른다)");
  assert.ok(봄.본.body.model && 봄.본.body.max_tokens && Array.isArray(봄.본.body.messages),
    "중계소가 바라는 세 칸(model, max_tokens, messages)을 다 보낸다");
  const 프롬 = 봄.본.body.messages[0].content;
  assert.ok(프롬.includes("아무 공문"), "공문 본문을 그대로 넣는다");
  assert.ok(프롬.includes("2026년") && 프롬.includes("2027년"), "연도가 없는 날짜를 가릴 학년도 규칙을 적어 보낸다");

  // 빈 글이면 중계소에 가지 않는다(괜히 돈 쓰지 않게)
  const 빈것 = 가짜중계소(글조각("[]"));
  assert.deepStrictEqual(await 빈것.parseGongmun("   \n  ", 2026), [], "빈 글은 빈 목록이다");
  assert.strictEqual(빈것.본.url, undefined, "빈 글로는 중계소를 부르지 않는다");

  // 긴 붙임 문서는 앞부분만
  const 긴것 = 가짜중계소(글조각("[]"));
  await 긴것.parseGongmun("가".repeat(50000), 2026);
  const 긴프롬 = 긴것.본.body.messages[0].content;
  assert.ok(긴프롬.includes("가".repeat(20000)) && !긴프롬.includes("가".repeat(20001)),
    "20000자까지만 보낸다");

  // 못 갔을 때
  await assert.rejects(() => 가짜중계소(글조각("[]"), { boom: true }).parseGongmun("공문", 2026),
    /인터넷에 닿지 못해/, "끊기면 사람 말로 알린다");
  await assert.rejects(() => 가짜중계소(글조각("[]"), { ok: false, status: 503 }).parseGongmun("공문", 2026),
    /503/, "중계소가 거절하면 상태 번호를 함께 알린다");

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

  console.log("공문 일정 뽑기 시험 통과");
})().catch(e => { console.error(e); process.exit(1); });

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
