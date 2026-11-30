/* 교무수첩 「나이스 올리기용 복사」 목록을 나이스 일일출결관리(담임용) 화면에 넣는다.
   넣기 전에 무엇을 넣을지 보여 주고, 넣은 뒤에는 그 줄을 다시 읽어 맞는지 본다.
   나이스는 넥사크로라 안쪽 함수를 부를 수 없다. 사람처럼 눌러서 한다. */
(() => {
  if (window.top !== window) return;
  if (document.getElementById("nxAttPanel")) return;

  /* 글 읽기와 어느 칸을 누를지는 parse.js 에 있다(노드에서 시험한다) */
  const { parse, dateKey, plan } = globalThis.NXP;
  const KIND = /(결석|지각|조퇴|결과)/;

  /* ---------- 화면 더듬기 ---------- */
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const txt = (el) => (el.textContent || "").trim();
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  async function until(fn, ms, what) {
    const end = Date.now() + ms;
    for (;;) {
      let v; try { v = fn(); } catch (_) { v = null; }
      if (v) return v;
      if (Date.now() > end) throw new Error(what + "을(를) 기다리다 멈췄습니다.");
      await sleep(120);
    }
  }

  function fire(el, type, x, y) {
    const o = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: 1 };
    try { el.dispatchEvent(new PointerEvent(type.replace("mouse", "pointer"), { ...o, pointerId: 1, isPrimary: true })); } catch (_) {}
    el.dispatchEvent(new MouseEvent(type, o));
  }
  function clickAt(x, y, what) {
    const el = document.elementFromPoint(x, y);
    if (!el) throw new Error((what || "칸") + "을(를) 찾지 못했습니다.");
    fire(el, "mousemove", x, y); fire(el, "mousedown", x, y); fire(el, "mouseup", x, y);
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y }));
    return el;
  }
  function clickEl(el, what) {
    if (!el) throw new Error((what || "단추") + "를 찾지 못했습니다.");
    const r = el.getBoundingClientRect();
    return clickAt(r.left + r.width / 2, r.top + r.height / 2, what);
  }

  /* 넥사크로 단추는 글자가 든 div 다. 화면에 보이는 것 중에서 고른다. */
  function button(label) {
    const all = $$('div[class*="cl-button"], button').filter(seen).filter(e => txt(e) === label);
    return all.length ? all[all.length - 1] : null;
  }
  function msgOnScreen(re) {
    return $$("div").filter(seen).some(e => e.children.length === 0 && re.test(txt(e)));
  }

  /* ---------- 표 읽기 ---------- */
  /* 같은 자리에 여러 겹이 깔려 있어 자리로 추린다. */
  function scanGrid() {
    const raw = $$('div[class*="cl-grid-cell"]').filter(seen).map(el => {
      const r = el.getBoundingClientRect();
      return { el, t: txt(el), x: Math.round(r.left), y: Math.round(r.top), w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    }).filter(c => c.w < 500);
    const once = new Map();
    for (const c of raw) if (!once.has(c.x + "|" + c.y)) once.set(c.x + "|" + c.y, c);
    const cells = [...once.values()];

    const rows = new Map();
    for (const c of cells) {
      let key = null;
      for (const k of rows.keys()) if (Math.abs(k - c.y) <= 6) { key = k; break; }
      if (key === null) { key = c.y; rows.set(key, []); }
      rows.get(key).push(c);
    }
    const ordered = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1].sort((a, b) => a.x - b.x));
    const headIdx = ordered.findIndex(r => r.some(c => c.t === "번호") && r.some(c => c.t === "성명"));
    if (headIdx < 0) throw new Error("출결 표를 찾지 못했습니다. 일일출결관리(담임용)에서 조회를 먼저 눌러 주세요.");

    const cols = [];
    for (const c of ordered[headIdx]) {
      let key = null;
      if (c.t === "번호" || c.t === "성명" || c.t === "마감" || c.t === "조회" || c.t === "종례" || c.t === "사유") key = c.t;
      else { const p = /^(\d+)교시/.exec(c.t); if (p) key = p[1] + "교시"; }
      if (key && !cols.some(x => x.key === key)) cols.push({ key, cx: c.cx });
    }
    const body = new Map();
    for (const r of ordered.slice(headIdx + 1)) {
      const first = r.find(c => /^\d+$/.test(c.t));
      if (!first) continue;
      body.set(+first.t, { cy: first.cy, cells: r });
    }
    return { cols, body };
  }

  const markCols = (g) => g.cols.filter(c => c.key === "조회" || c.key === "종례" || /교시$/.test(c.key)).map(c => c.key);

  function readRow(g, no) {
    const row = g.body.get(no);
    if (!row) return null;
    const at = (key) => {
      const col = g.cols.find(c => c.key === key);
      if (!col) return "";
      const hit = row.cells.reduce((best, c) => Math.abs(c.cx - col.cx) < Math.abs((best ? best.cx : 1e9) - col.cx) ? c : best, null);
      return hit && Math.abs(hit.cx - col.cx) < 40 ? hit.t : "";
    };
    return { done: at("마감"), marked: markCols(g).filter(k => at(k) === "/") };
  }

  /* 번호가 안 보이면 번호 열을 눌러 순서를 뒤집는다(27번까지 한 화면에 들어온다) */
  async function needRow(no) {
    let g = scanGrid();
    if (g.body.has(no)) return g;
    const head = $$('div[class*="cl-grid-cell"]').filter(seen).find(e => txt(e) === "번호");
    for (let i = 0; i < 2 && head; i++) {
      clickEl(head, "번호 열 머리");
      await sleep(600);
      g = scanGrid();
      if (g.body.has(no)) return g;
    }
    throw new Error(no + "번 줄을 화면에서 찾지 못했습니다.");
  }

  /* ---------- 넣기 ---------- */
  function typeCombo() {
    const all = $$('div[class*="cl-combobox"]').filter(seen);
    return all.find(c => KIND.test(txt(c)) || txt(c) === "출석") || null;
  }

  async function setType(type) {
    const combo = typeCombo();
    if (!combo) throw new Error("출결 종류 고르개를 찾지 못했습니다.");
    if (txt(combo) === type) return;
    clickEl(combo, "출결 종류 고르개");
    await sleep(400);
    const item = await until(() => $$("div").filter(e => e.children.length === 0 && txt(e) === type && !combo.contains(e)).pop(), 4000, "종류 목록");
    clickEl(item, type);
    await until(() => txt(typeCombo()) === type, 4000, "종류가 " + type + "으로 바뀌기");
  }

  function reasonInput() {
    const combo = typeCombo();
    if (!combo) return null;
    const r = combo.getBoundingClientRect();
    return $$("input").filter(seen).filter(i => {
      const q = i.getBoundingClientRect();
      return q.left > r.right && Math.abs(q.top - r.top) < 20 && q.width > 80;
    }).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[0] || null;
  }

  function setReason(text) {
    const box = reasonInput();
    if (!box) throw new Error("사유 칸을 찾지 못했습니다.");
    box.focus();
    box.select && box.select();
    let ok = false;
    try { ok = document.execCommand("insertText", false, text || ""); } catch (_) {}
    if (!ok) {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      set.call(box, text || "");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
    /* change 를 보내고 커서를 떼어야 줄의 사유 칸까지 들어간다(2026-11-30 확인) */
    box.dispatchEvent(new Event("change", { bubbles: true }));
    box.blur();
  }

  async function save() {
    clickEl(button("저장"), "저장");
    await until(() => msgOnScreen(/저장하시겠습니까/), 8000, "저장 확인 창");
    clickEl(button("확인"), "확인");
    await until(() => msgOnScreen(/저장했|저장되/), 20000, "저장 완료 알림");
    clickEl(button("확인"), "확인");
    await sleep(800);
  }

  /* ---------- 날짜 ---------- */
  /* 일자 칸. 라벨 글자는 별표가 「필수입력」으로 들어 있어 "필수입력일자" 다. */
  function dateBox() {
    const boxes = $$("div.cl-dateinput").filter(seen);
    if (!boxes.length) return null;
    const lab = $$("div.cl-text").filter(seen).find(e => /일자$/.test(txt(e)) && txt(e).length < 10);
    if (!lab) return boxes[0];
    const r = lab.getBoundingClientRect();
    const mine = boxes.map(b => ({ b, q: b.getBoundingClientRect() }))
      .filter(o => o.q.left >= r.right - 10 && Math.abs(o.q.top - r.top) < 26)
      .sort((a, b) => a.q.left - b.q.left);
    return mine.length ? mine[0].b : boxes[0];
  }
  const dateField = () => { const b = dateBox(); return b ? b.querySelector("div.cl-dateinput-button") : null; };

  const asKey = (s) => { const m = /(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(s || ""); return m ? `${m[1]}-${String(+m[2]).padStart(2, "0")}-${String(+m[3]).padStart(2, "0")}` : ""; };
  function shownDate() {
    const b = dateBox(), i = b && b.querySelector("input");
    const fromBox = i && asKey(i.value);
    if (fromBox) return fromBox;
    return asKey($$("div").filter(seen).map(txt).find(t => /\d{4}\.\d{1,2}\.\d{1,2}\./.test(t)));
  }

  async function setDate(key) {
    if (shownDate() === key) return;
    const icon = dateField();
    if (!icon) throw new Error("일자 달력 단추를 찾지 못했습니다.");
    clickEl(icon, "달력");
    await sleep(500);
    const day = +key.slice(8);
    const nums = $$("div").filter(e => e.children.length === 0 && seen(e) && /^\d{1,2}$/.test(txt(e)))
      .map(e => ({ e, r: e.getBoundingClientRect() }))
      .filter(o => o.r.width < 40 && o.r.height < 32)
      .sort((a, b) => (a.r.top - b.r.top) || (a.r.left - b.r.left));
    const first = nums.findIndex(o => txt(o.e) === "1");
    if (first < 0 || !nums[first + day - 1]) throw new Error("달력에서 " + day + "일을 찾지 못했습니다.");
    clickEl(nums[first + day - 1].e, day + "일");
    await sleep(400);
  }

  async function search(key) {
    clickEl(button("조회"), "조회");
    await sleep(1200);
    if (msgOnScreen(/시간표를 확인/)) { clickEl(button("확인"), "확인"); await sleep(400); }
    await until(() => { try { return scanGrid().body.size > 0; } catch (_) { return false; } }, 15000, "표가 뜨기");
    const now = shownDate();
    if (key && now && now !== key) throw new Error("날짜가 " + key + " 로 안 바뀌었습니다(지금 " + now + ").");
  }

  /* 한 건 넣고 그 줄을 다시 읽어 맞는지 본다. 어긋나면 저장하지 않고 멈춘다. */
  async function putOne(e, log) {
    const g0 = await needRow(e.no);
    const cols = markCols(g0);
    const p = plan(e, cols);
    if (!p) throw new Error(e.no + "번 " + e.text + ": 교시를 이 날 시간표에서 찾지 못했습니다.");
    await setType(e.type);
    setReason(e.memo);
    for (const key of p.clicks) {
      const g = scanGrid();
      const row = g.body.get(e.no);
      const col = g.cols.find(c => c.key === key);
      if (!row || !col) throw new Error(e.no + "번 " + key + " 칸을 찾지 못했습니다.");
      clickAt(col.cx, row.cy, key + " 칸");
      await sleep(900);                 // 연달아 빨리 누르면 한 칸 걸러 찍힌다
    }
    await sleep(400);
    const got = readRow(scanGrid(), e.no);
    const same = got && got.done === e.type &&
      got.marked.length === p.want.length && p.want.every(k => got.marked.includes(k));
    if (!same) {
      throw new Error(e.no + "번 " + e.text + ": 넣은 모양이 달라 저장하지 않았습니다. 화면에서 " +
        (got ? "「" + got.done + " / " + (got.marked.join(" ") || "교시 없음") + "」" : "빈 줄") +
        " 로 보입니다. 바라던 것은 「" + e.type + " / " + p.want.join(" ") + "」 입니다.");
    }
    await save();
    log("넣었습니다: " + e.mon + "/" + e.day + " " + e.no + "번 " + (e.name || "") + " " + e.text, "ok");
  }

  /* ---------- 화면 ---------- */
  const panel = document.createElement("div");
  panel.id = "nxAttPanel";
  panel.innerHTML = `
    <div class="nx-head">
      <b>교무수첩 출결 넣기</b>
      <button type="button" class="nx-fold" aria-label="접기">－</button>
      <button type="button" class="nx-fold nx-x" data-act="off" aria-label="닫기" title="닫기 (툴바의 확장 단추로 다시 켭니다)">×</button>
    </div>
    <div class="nx-body">
      <textarea class="nx-in" rows="5" aria-label="교무수첩에서 복사한 목록" spellcheck="false"></textarea>
      <div class="nx-row">
        <button type="button" class="nx-btn" data-act="paste">클립보드에서 읽기</button>
        <button type="button" class="nx-btn nx-main" data-act="check">무엇을 넣을지 보기</button>
      </div>
      <div class="nx-plan" hidden></div>
      <div class="nx-row nx-go" hidden>
        <button type="button" class="nx-btn" data-act="one">첫 한 건만</button>
        <button type="button" class="nx-btn nx-main" data-act="day">이 날짜만</button>
        <button type="button" class="nx-btn nx-main" data-act="all">다 넣기</button>
      </div>
      <div class="nx-log" role="log"></div>
    </div>`;
  panel.hidden = true;            /* 저장된 켜짐·꺼짐을 읽기 전에는 안 보인다 */
  document.body.appendChild(panel);

  const q = (s) => panel.querySelector(s);
  const inBox = q(".nx-in"), planBox = q(".nx-plan"), goRow = q(".nx-go"), logBox = q(".nx-log");
  let entries = [], busy = false;

  function log(msg, cls) {
    const p = document.createElement("p");
    if (cls) p.className = "nx-" + cls;
    p.textContent = msg;
    logBox.appendChild(p);
    logBox.scrollTop = logBox.scrollHeight;
  }
  /* 넣는 중에는 닫지도 못하게 한다. 닫아도 넣기는 계속 돌기 때문이다. */
  const lock = (on) => { busy = on; panel.querySelectorAll(".nx-btn, .nx-x").forEach(b => b.disabled = on); };

  function check() {
    logBox.textContent = "";
    entries = parse(inBox.value);
    const bad = entries.filter(e => e.bad);
    const good = entries.filter(e => !e.bad);
    const days = [...new Set(good.map(dateKey))].sort();
    planBox.hidden = false;
    planBox.innerHTML = "";
    if (!good.length) { planBox.textContent = "읽을 수 있는 줄이 없습니다. 수첩의 「나이스 올리기용 복사」 글을 그대로 붙여 주세요."; goRow.hidden = true; return; }
    const h = document.createElement("p");
    h.innerHTML = `<b>${good.length}건</b>, ${days.length}일 (${days.map(d => +d.slice(5, 7) + "/" + +d.slice(8)).join(", ")})`;
    planBox.appendChild(h);
    const ul = document.createElement("ul");
    for (const e of good) {
      const li = document.createElement("li");
      li.textContent = `${e.mon}/${e.day}  ${e.no}번 ${e.name || ""}  ${e.text}`;
      ul.appendChild(li);
    }
    planBox.appendChild(ul);
    for (const e of bad) log(`${e.mon}/${e.day} ${e.no}번 ${e.name || ""}: ${e.bad} (건너뜁니다)`, "warn");
    goRow.hidden = false;
  }

  async function run(list) {
    if (busy) return;
    lock(true);
    let done = 0;
    try {
      const days = [...new Set(list.map(dateKey))].sort();
      for (const d of days) {
        const mine = list.filter(e => dateKey(e) === d);
        log(`${+d.slice(5, 7)}/${+d.slice(8)} 로 갑니다 (${mine.length}건)`);
        if (shownDate() !== d) { await setDate(d); await search(d); }
        else { await search(d); }
        for (const e of mine) { await putOne(e, log); done++; }
      }
      log(`끝났습니다. ${done}건 넣었습니다. 화면에서 한 번 확인해 주세요.`, "ok");
    } catch (err) {
      log(String(err && err.message || err), "err");
      log(`여기서 멈췄습니다. ${done}건까지는 저장됐습니다.`, "warn");
    } finally { lock(false); }
  }

  panel.addEventListener("click", async (ev) => {
    const act = ev.target && ev.target.dataset && ev.target.dataset.act;
    if (act === "off") return setOn(false);
    if (ev.target.classList && ev.target.classList.contains("nx-fold")) {
      panel.classList.toggle("nx-small");
      ev.target.textContent = panel.classList.contains("nx-small") ? "＋" : "－";
      return;
    }
    if (!act) return;
    if (act === "paste") {
      try { inBox.value = await navigator.clipboard.readText(); check(); }
      catch (_) { log("클립보드를 못 읽었습니다. 칸을 누르고 Ctrl+V 로 붙여 주세요.", "warn"); }
      return;
    }
    if (act === "check") return check();
    const good = entries.filter(e => !e.bad);
    if (!good.length) return;
    if (act === "one") return run(good.slice(0, 1));
    if (act === "day") {
      const d = shownDate();
      const mine = good.filter(e => dateKey(e) === d);
      if (!mine.length) return log(`지금 화면(${d || "날짜 모름"})에 넣을 것이 없습니다.`, "warn");
      return run(mine);
    }
    if (act === "all") return run(good);
  });

  /* ---------- 켜기·끄기 ---------- */
  /* 툴바의 확장 단추로 끈다. 끈 것은 브라우저에 남아, 다시 켤 때까지 어느 나이스 화면에서도 안 뜬다. */
  function setOn(on) { panel.hidden = !on; chrome.storage.local.set({ nxOn: on }); }
  chrome.storage.local.get({ nxOn: true }, (v) => { panel.hidden = !v.nxOn; });
  chrome.runtime.onMessage.addListener((m) => { if (m === "nx-toggle") setOn(panel.hidden); });

  /* 화면을 못 찾을 때 들여다보는 손잡이. 확장 쪽에만 보이고 나이스 쪽에서는 안 보인다. */
  globalThis.__NXATT = { scanGrid, readRow, typeCombo, reasonInput, button, shownDate, dateField, markCols };
})();
