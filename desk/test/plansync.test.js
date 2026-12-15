// 계획 <-> 구글 「교무수첩」 캘린더 맞추기 셈 시험 (cd desk && npm test)
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "plansync.js"), "utf8").replace(/^export /gm, "");
const M = new Function(src + "; return { fromEvent, toEvent, mergePlans, reconcile, livePlans, unsent, addDaysUtc, detachAll };")();
const W = { now: 5000, from: "2026-09-01", to: "2027-12-31" };
const ev = (gid, d, text, updated, extra = {}) => ({ gid, d, t: "", dur: 0, text, done: false, updated, ...extra });

// API 모양 오가기
{
  const all = M.fromEvent({ id: "a", summary: "✓ 교과협의회", start: { date: "2026-11-20" }, end: { date: "2026-11-21" }, updated: "2026-11-14T00:00:00Z" });
  assert.strictEqual(all.done, true); assert.strictEqual(all.text, "교과협의회"); assert.strictEqual(all.d, "2026-11-20"); assert.strictEqual(all.t, "");
  const timed = M.fromEvent({ id: "b", summary: "학부모 상담", start: { dateTime: "2026-11-20T15:30:00+09:00" }, end: { dateTime: "2026-11-20T16:00:00+09:00" }, updated: "x" });
  assert.strictEqual(timed.t, "15:30"); assert.strictEqual(timed.dur, 30);
  const b1 = M.toEvent({ d: "2026-11-30", text: "보고", done: true });
  assert.deepStrictEqual(b1, { summary: "보고", colorId: "8", extendedProperties: { private: { done: "1" } },
    start: { date: "2026-11-30" }, end: { date: "2026-12-01" } }, "다 했어도 제목에 표시를 넣지 않는다. 숨은 칸과 회색으로만");
  // 여러 날 걸친 종일 일정: 구글은 끝날을 하루 뒤로 적는다(12.14~12.18 이면 end 는 12.19)
  const span = M.toEvent({ d: "2026-12-14", d2: "2026-12-18", text: "보람상 표창 수령", done: false });
  assert.deepStrictEqual(span, { summary: "보람상 표창 수령", colorId: null, extendedProperties: { private: { done: "0" } },
    start: { date: "2026-12-14" }, end: { date: "2026-12-19" } }, "안 한 것은 색을 비워 캘린더 기본색으로 되돌린다");
  const back = M.fromEvent({ id: "c", summary: "보람상 표창 수령", start: { date: "2026-12-14" }, end: { date: "2026-12-19" }, updated: "2026-12-05T00:00:00Z" });
  assert.strictEqual(back.d, "2026-12-14"); assert.strictEqual(back.d2, "2026-12-18");
  assert.strictEqual("d2" in all, false, "하루짜리에는 끝 날짜가 붙지 않는다");
  const b2 = M.toEvent({ d: "2026-11-20", t: "23:30", dur: 60, text: "늦게", done: false });
  assert.strictEqual(b2.start.dateTime, "2026-11-20T23:30:00+09:00"); assert.strictEqual(b2.end.dateTime, "2026-11-21T00:30:00+09:00");
  /* 다 했음은 숨은 칸으로 읽는다(선생님 지시 2026-12-15: 폰에 체크 글자가 보이지 않게) */
  const ext = (done) => ({ id: "h", summary: "숨은 칸", start: { date: "2026-11-20" }, end: { date: "2026-11-21" },
    extendedProperties: { private: { done } }, updated: "2026-11-14T00:00:00Z" });
  assert.strictEqual(M.fromEvent(ext("1")).done, true, "숨은 칸이 1 이면 다 함");
  assert.strictEqual(M.fromEvent(ext("0")).done, false, "숨은 칸이 0 이면 안 함");
  assert.strictEqual("mark" in M.fromEvent(ext("0")), false, "제목이 깨끗하면 다시 쓸 일이 없다");
  assert.strictEqual(all.mark, true, "제목에 옛 체크 글자가 남아 있으면 다시 쓰라고 알린다");
}
// 새 계획은 구글로, 구글에만 있는 일정은 여기로
{
  const r = M.mergePlans([{ id: "p1", d: "2026-11-20", text: "새 계획", done: false, at: 100 }], [ev("g9", "2026-11-21", "구글에서 넣음", 300)], W);
  assert.deepStrictEqual(r.ops, [{ op: "insert", id: "p1" }]);
  const got = r.plans.find(p => p.gid === "g9");
  assert(got && got.text === "구글에서 넣음" && got.sat === got.at, "구글 일정이 계획으로 들어오고 보낼 것으로 치지 않는다");
}
// 한쪽만 고친 것, 둘 다 고친 것
{
  const base = { id: "p1", d: "2026-11-20", text: "옛", done: false, gid: "g1", gat: 100, at: 50, sat: 50 };
  let r = M.mergePlans([{ ...base, text: "여기서 고침", at: 200 }], [ev("g1", "2026-11-20", "옛", 100)], W);
  assert.deepStrictEqual(r.ops, [{ op: "patch", id: "p1" }]); assert.strictEqual(r.plans[0].text, "여기서 고침");
  r = M.mergePlans([base], [ev("g1", "2026-11-22", "구글에서 고침", 300, { done: true })], W);
  assert.deepStrictEqual(r.ops, []); assert.strictEqual(r.plans[0].text, "구글에서 고침"); assert.strictEqual(r.plans[0].d, "2026-11-22"); assert(r.plans[0].done);
  r = M.mergePlans([{ ...base, text: "여기 나중", at: 400 }], [ev("g1", "2026-11-20", "구글 먼저", 300)], W);
  assert.strictEqual(r.plans[0].text, "여기 나중", "둘 다 고치면 나중 것"); assert.deepStrictEqual(r.ops, [{ op: "patch", id: "p1" }]);
  r = M.mergePlans([{ ...base, text: "여기 먼저", at: 200 }], [ev("g1", "2026-11-20", "구글 나중", 300)], W);
  assert.strictEqual(r.plans[0].text, "구글 나중"); assert.deepStrictEqual(r.ops, []);
}
// 지우기: 여기서 지우면 구글에서도, 구글에서 지우면 여기서도. 구간 밖은 건드리지 않는다
{
  const base = { id: "p1", d: "2026-11-20", text: "x", done: false, gid: "g1", gat: 100, at: 50, sat: 50 };
  let r = M.mergePlans([{ ...base, del: true, at: 90 }], [ev("g1", "2026-11-20", "x", 100)], W);
  assert.deepStrictEqual(r.ops, [{ op: "delete", id: "p1" }]);
  r = M.mergePlans([{ id: "p2", d: "2026-11-20", text: "안 보낸 것", del: true }], [], W);
  assert.strictEqual(r.plans.length, 0, "구글에 안 간 것은 그냥 걷는다"); assert.deepStrictEqual(r.ops, []);
  r = M.mergePlans([base], [], W);
  assert.strictEqual(r.plans.length, 0, "구글에서 지운 것은 여기서도 지운다");
  r = M.mergePlans([{ ...base, text: "그 사이 고침", at: 200 }], [], W);
  assert.deepStrictEqual(r.ops, [{ op: "insert", id: "p1" }], "구글에서 지웠어도 그 사이 고쳤으면 다시 보낸다"); assert(!r.plans[0].gid);
  r = M.mergePlans([{ ...base, d: "2025-01-01" }], [], W);
  assert.strictEqual(r.plans.length, 1, "구간 밖은 모르니 그대로");
}
// 맞추는 사이에 고친 것을 잃지 않는다
{
  const live = [
    { id: "a", d: "2026-11-20", text: "그 사이 고침", at: 900 },
    { id: "b", d: "2026-11-21", text: "그대로", at: 10 },
    { id: "c", d: "2026-11-22", text: "그 사이 새로", at: 950 },
  ];
  const done = [
    { id: "a", d: "2026-11-20", text: "보낸 것", gid: "ga", gat: 500, at: 10, sat: 10 },
    { id: "b", d: "2026-11-21", text: "그대로", gid: "gb", gat: 500, at: 10, sat: 10 },
    { id: "g_x", d: "2026-11-23", text: "구글 새것", gid: "x", gat: 500, at: 800, sat: 800 },
  ];
  const out = M.reconcile(live, done, 800);
  const a = out.find(p => p.id === "a");
  assert(a.text === "그 사이 고침" && a.gid === "ga", "고친 글은 남기고 구글 id 는 받는다(안 그러면 두 번 보낸다)");
  assert(out.find(p => p.id === "b").gid === "gb");
  assert(out.find(p => p.id === "c"), "그 사이 새로 적은 것");
  assert(out.find(p => p.id === "g_x"), "구글에서 새로 온 것");
  assert.strictEqual(M.unsent(out), 2, "보낼 것: 고친 a, 새 c");
}
/* 주고받을 캘린더를 바꾸면 맞춘 자취를 걷는다. 안 걷으면 새 캘린더에 그 일정이 없어 계획이 지워진다 */
{
  const before = [
    { id: "a", d: "2026-11-20", text: "올린 것", gid: "ga", gat: 500, at: 10, sat: 10 },
    { id: "b", d: "2026-11-21", text: "아직 안 올린 것", at: 20 },
    { id: "c", d: "2026-11-22", text: "지울 것", gid: "gc", del: true, at: 30 },
  ];
  const out = M.detachAll(before, 7000);
  assert.strictEqual(out.length, 2, "지울 표시를 단 것은 옛 캘린더 일이라 걷는다");
  for (const q of out) assert(!q.gid && !q.gat && !q.sat, "구글 자취를 다 걷는다: " + q.id);
  assert.strictEqual(out.find(q => q.id === "a").text, "올린 것", "글과 날짜는 그대로다");
  assert.strictEqual(M.unsent(out), 2, "전부 새 캘린더로 다시 올라간다");
  // 걷은 뒤에는 새 캘린더가 비어 있어도 계획이 지워지지 않는다
  const r = M.mergePlans(out, [], W);
  assert.strictEqual(r.plans.length, 2, "새 캘린더가 비어 있어도 계획은 남는다");
  assert.deepStrictEqual(r.ops.map(o => o.op).sort(), ["insert", "insert"], "둘 다 새로 올린다");
  assert.strictEqual(before[0].gid, "ga", "넘긴 목록을 고치지 않는다");
}
/* 옛 일정에 남은 체크 글자는 한 번 쓸어서 뗀다 */
{
  const p0 = { id: "p1", d: "2026-11-20", text: "교과협의회", done: true, gid: "g1", gat: 500, at: 10, sat: 10 };
  // 양쪽 다 그대로인데도 제목에 ✓ 가 남아 있으면 다시 쓴다
  let r = M.mergePlans([p0], [ev("g1", "2026-11-20", "교과협의회", 500, { done: true, mark: true })], W);
  assert.deepStrictEqual(r.ops, [{ op: "patch", id: "p1" }], "고친 것이 없어도 옛 체크 글자는 떼러 간다");
  r = M.mergePlans([p0], [ev("g1", "2026-11-20", "교과협의회", 500, { done: true })], W);
  assert.deepStrictEqual(r.ops, [], "깨끗한 제목은 건드리지 않는다");
  // 구글에서 새로 온 일정에 ✓ 가 있어도 뗀다
  r = M.mergePlans([], [ev("g9", "2026-11-25", "보고", 900, { done: true, mark: true })], W);
  assert.deepStrictEqual(r.ops, [{ op: "patch", id: "g_g9" }], "새로 받은 일정도 떼러 간다");
  assert.strictEqual(r.plans[0].done, true, "다 함은 그대로 받는다");
}
console.log("계획 맞추기 셈 통과");
