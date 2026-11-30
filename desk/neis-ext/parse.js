/* 수첩이 낸 글을 건별로 읽고, 어느 칸을 눌러야 하는지 셈한다.
   화면을 안 건드리는 부분만 여기 둔다(노드에서 시험한다). */
globalThis.NXP = (() => {
  const ENTRY_RE = /^(질병|미인정|출석인정|기타|사유 미정)\s?(결석|지각|조퇴|결과)(?:\((.*)\))?$/;
  const EDGE_RE = /^(조회|종례|\d교시)(까지|부터)$/;
  const PERIOD_RE = /^(조회|종례|\d교시)$/;

  /* 한 건: "질병조퇴(1교시부터, 복통)" 처럼 수첩이 내는 글 그대로다 */
  function readEntry(s) {
    const m = ENTRY_RE.exec(s);
    if (!m) return { bad: "읽지 못한 줄입니다" };
    if (m[1] === "사유 미정") return { bad: "사유가 없습니다. 수첩에서 사유를 골라 주세요" };
    const kind = m[2], type = m[1] + kind;
    const periods = [], memo = [];
    let edge = null;
    for (const p of (m[3] || "").split(",").map(x => x.trim()).filter(Boolean)) {
      const g = EDGE_RE.exec(p);
      if (g) { edge = { at: g[1], dir: g[2] }; continue; }
      if (PERIOD_RE.test(p)) { periods.push(p); continue; }
      memo.push(p);
    }
    if (kind === "지각" && (!edge || edge.dir !== "까지")) return { bad: "언제까지 지각인지가 없습니다" };
    if (kind === "조퇴" && (!edge || edge.dir !== "부터")) return { bad: "언제부터 조퇴인지가 없습니다" };
    if (kind === "결과" && !periods.length) return { bad: "빠진 교시가 없습니다" };
    return { kind, type, edge, periods, memo: memo.join(", ") };
  }

  function parse(text) {
    const head = /(\d{4})년\s*(\d{1,2})월/.exec(text);
    const year = head ? +head[1] : new Date().getFullYear();
    const out = [];
    let no = 0, name = "";
    for (const raw of String(text).split(/\r?\n/)) {
      if (!raw.trim()) continue;
      const indented = /^\s/.test(raw);
      const who = /^(\d+)번\s*(.*)$/.exec(raw.trim());
      if (who && !indented) { no = +who[1]; name = who[2].trim(); continue; }
      const ent = /^\s+(\d{1,2})\/(\d{1,2})\s+(.+)$/.exec(raw);
      if (!ent || !no) continue;
      out.push({ no, name, mon: +ent[1], day: +ent[2], year, text: ent[3].trim(), ...readEntry(ent[3].trim()) });
    }
    return out;
  }

  const dateKey = (e) => `${e.year}-${String(e.mon).padStart(2, "0")}-${String(e.day).padStart(2, "0")}`;

  /* 칸 하나를 누를 때 미치는 범위가 종류마다 다르다(2026-11-30 실제로 확인):
     결석은 줄 전체, 지각은 조회부터 그 교시까지, 조퇴는 그 교시부터 종례까지. 결과만 하나씩. */
  function plan(e, cols) {
    const i = (lab) => cols.indexOf(lab);
    if (e.kind === "결석") return { clicks: [cols[1] || cols[0]], want: cols.slice() };
    if (e.kind === "지각") { const k = i(e.edge.at); return k < 0 ? null : { clicks: [e.edge.at], want: cols.slice(0, k + 1) }; }
    if (e.kind === "조퇴") { const k = i(e.edge.at); return k < 0 ? null : { clicks: [e.edge.at], want: cols.slice(k) }; }
    const want = e.periods.filter(p => i(p) >= 0);
    return want.length ? { clicks: want.slice(), want } : null;
  }

  return { readEntry, parse, dateKey, plan };
})();
