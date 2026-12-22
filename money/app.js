// 記帳 App（2026-12-22）：獨立的記帳畫面，資料跟金秘書共用。
// 讀寫走 sec-acct、sec-debt（跟金秘書網站同一套規則）；整段日期的明細走 sec-money（sec-acct 只給最近 40 筆）。
(() => {
  // ---------- 通行碼：網址 #t=…，或貼金秘書「開啟網站」的連結 ----------
  const store = { get: () => { try { return localStorage.getItem("sec_token"); } catch { return null; } }, set: (v) => { try { v ? localStorage.setItem("sec_token", v) : localStorage.removeItem("sec_token"); } catch { /* 無痕模式 */ } } };
  const hashT = new URLSearchParams(location.hash.slice(1)).get("t");
  if (hashT) store.set(hashT);
  let token = hashT || store.get();
  const BASE = window.SEC_CONFIG.apiUrl.replace(/sec-api$/, "");

  async function call(fn, body, q = "") {
    const r = await fetch(BASE + fn + q, body
      ? { method: "POST", headers: { "x-token": token, "content-type": "application/json" }, body: JSON.stringify(body) }
      : { headers: { "x-token": token } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || `連線失敗 ${r.status}`); e.status = r.status; throw e; }
    return j;
  }

  // ---------- 小工具 ----------
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const main = $("#main"), nav = $("#nav");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => (Math.round(n) < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
  const num = (s) => { const t = String(s).replace(/[,$\s股元]/g, "").replace("−", "-"); return t === "" ? NaN : Number(t); };
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const addM = (m, k) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + k, 1)).toISOString().slice(0, 7);
  const dim = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
  const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
  const wd = (d) => "日一二三四五六"[new Date(d + "T00:00:00Z").getUTCDay()];
  const PAY = ["現金", "線上支付", "金融卡", "信用卡"];
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    wallet: '<path d="M4 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/><path d="M16 13h.01"/>',
    more: '<path stroke-width="3" d="M5 12h.01M12 12h.01M19 12h.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    l: '<path d="m15 6-6 6 6 6"/>', r: '<path d="m9 6 6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    food: '<path d="M7 3v7a2 2 0 0 1-4 0V3M5 12v9M17 3c-2 1-3 4-3 7 0 2 1 3 3 3zM17 13v8"/>',
    car: '<path d="M5 16V11l2-5h10l2 5v5zM5 11h14M7 16v3M17 16v3"/>',
    bag: '<path d="M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2"/>',
    bolt: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
    debt: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4M9 12l2 2 4-4"/>',
    sub: '<path d="M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4"/>',
    bill: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    bank: '<path d="M3 9 12 4l9 5zM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    wifi: '<path d="M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M10 16a3 3 0 0 1 4 0M12 19.5h.01"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 10l3-3 3 3"/>',
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const CI = { 吃飯日常: "food", 交通: "car", 購物: "bag", 水電: "bolt", 還債: "debt", 訂閱: "sub", 房租: "home", 手機: "phone", 網路: "wifi", 中信信貸: "bank", 其他: "bill" };
  const icOf = (t) => ic(t.kind === "income" ? "coin" : CI[t.category] || "bill");
  const S = (n) => n === "吃飯日常" ? "吃飯" : n;
  let tt;
  function toast(m) {
    $(".toast")?.remove();
    const d = document.createElement("div");
    d.className = "toast"; d.setAttribute("role", "status"); d.textContent = m;
    document.body.append(d);
    clearTimeout(tt); tt = setTimeout(() => d.remove(), 2400);
  }

  // ---------- 資料 ----------
  let tab = "home", ym = today().slice(0, 7), day = today(), rep = "m", year = +ym.slice(0, 4);
  let A = null, D = null, TX = [], YT = [], ST = null, seq = 0;
  const txs = async (from, to) => (await call("sec-money", null, `?from=${from}&to=${to}`)).tx;
  async function load() {
    const my = ++seq, m = ym;
    const [a, d, t] = await Promise.all([call("sec-acct", null, `?month=${m}`), call("sec-debt").catch(() => null), txs(`${m}-01`, `${m}-${pad(dim(m))}`)]);
    if (my !== seq) return false;
    A = a; D = d; TX = t;
    return true;
  }
  const isX = (t) => t.kind === "expense";
  const sumBy = (xs, k) => xs.filter(isX).reduce((o, t) => { const n = t[k] || "其他"; o[n] = (o[n] || 0) + t.amount; return o; }, {});
  const total = (xs) => xs.filter(isX).reduce((a, t) => a + t.amount, 0);

  async function refresh() { if (await load()) await draw(); }
  /** 存一筆改動 → 關視窗 → 重新讀。回傳有沒有成功 */
  async function act(fn, body, msg, sh) {
    try { await call(fn, body); } catch (e) { toast("沒成功：" + e.message); return false; }
    if (sh) close(sh);
    if (msg) toast(msg);
    await refresh().catch(fail);
    return true;
  }
  function fail(e) {
    if (e.status === 401) { store.set(null); token = null; A = null; return login("通行碼換過了，請重新貼上連結"); }
    if (A) return toast("更新失敗：" + e.message);
    main.innerHTML = `<div class="card empty">${esc(e.message)}<button class="add" id="again">再試一次</button></div>`;
    $("#again").onclick = start;
  }

  // ---------- 畫面 ----------
  const row = (t, withDay) => {
    const info = [withDay ? md(t.spent_on) : "", t.kind === "income" ? "收入" : S(t.category || "其他"), t.pay_method, t.spent_time?.slice(0, 5)].filter(Boolean).map(esc).join(" · ");
    const tag = t.status === "pending" ? '<span class="tag">待確認</span>' : t.kind === "advance" ? '<span class="tag">代墊</span>' : "";
    return `<button class="row" data-tx="${t.id}"><span class="tile">${icOf(t)}</span><span class="g"><b>${esc(t.merchant || t.category || "支出")}</b><small>${info}</small></span>${tag}<span class="n">${t.kind === "income" ? "+" : ""}${money(t.amount)}</span></button>`;
  };
  const list = (xs, withDay) => xs.length ? xs.map((t) => row(t, withDay)).join("") : `<div class="empty">沒有記帳</div>`;
  const step = (label) => `<div class="mon"><button class="rb" data-go="-1" aria-label="上一個">${ic("l")}</button><h1>${label}</h1><button class="rb" data-go="1" aria-label="下一個">${ic("r")}</button></div>`;
  const find = `<button class="rb f" id="find" aria-label="搜尋">${ic("search")}</button>`;
  const label = () => ym.slice(0, 4) === today().slice(0, 4) ? `${+ym.slice(5)} 月` : `${ym.slice(0, 4)}/${+ym.slice(5)}`;
  const bars = (o, attr) => {
    const e = Object.entries(o).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]), m = e[0]?.[1] || 1;
    return e.length ? e.map(([n, v]) => `<button class="hb" ${attr}="${esc(n)}"><span>${esc(S(n))}</span><u><s style="width:${v / m * 100}%"></s></u><b>${money(v)}</b></button>`).join("") : `<div class="empty">沒有記帳</div>`;
  };

  function home() {
    const by = {};
    TX.filter(isX).forEach((t) => { by[t.spent_on] = (by[t.spent_on] || 0) + t.amount; });
    const lead = (new Date(`${ym}-01T00:00:00Z`).getUTCDay() + 6) % 7, td = today(), pn = A.pending.length;
    let cells = "<i></i>".repeat(lead);
    for (let i = 1; i <= dim(ym); i++) {
      const d = `${ym}-${pad(i)}`, v = by[d] || 0, l = v <= 0 ? 0 : v < 400 ? 1 : v < 1200 ? 2 : v < 3000 ? 3 : 4, a = Math.abs(v);
      const txt = !v ? "" : (v < 0 ? "−" : "") + (a >= 1e5 ? Math.round(a / 1e4) + "萬" : Math.round(a).toLocaleString("en-US"));
      cells += `<button data-day="${d}" class="l${l}${d === day ? " sel" : ""}${d > td ? " fu" : ""}${d === td ? " td" : ""}" aria-label="${md(d)} ${money(v)}"><b>${i}</b><em>${txt}</em></button>`;
    }
    return `<div class="top">${step(label())}${find}</div>
      <div class="two"><div><small>花了</small><b>${money(total(TX))}</b></div><div><small>${ym < td.slice(0, 7) ? "剩下" : "還能花"}</small><b class="${A.left < 0 ? "bad" : ""}">${money(A.left)}</b></div></div>
      ${pn ? `<button class="pend" id="pend"><span>待確認 ${pn} 筆</span>${ic("r")}</button>` : ""}
      <div class="card cal"><div class="wk">${[..."一二三四五六日"].map((x) => `<span>${x}</span>`).join("")}</div><div class="cg">${cells}</div></div>
      <h2><span>${md(day)} 星期${wd(day)}</span><span>${money(by[day] || 0)}</span></h2><div class="card">${list(TX.filter((t) => t.spent_on === day))}</div>`;
  }

  async function report() {
    const seg = `<div class="seg"><button data-rep="m" class="${rep === "m" ? "on" : ""}">月</button><button data-rep="y" class="${rep === "y" ? "on" : ""}">年</button></div>`;
    if (rep === "m") {
      return `<div class="top">${step(label())}${seg}</div>
        <div class="card"><div class="hd"><span>花在哪裡</span><span>${money(total(TX))}</span></div>${bars(sumBy(TX, "category"), "data-cat")}</div>
        <div class="card"><div class="hd"><span>怎麼付的</span></div>${bars(sumBy(TX, "pay_method"), "data-pay")}</div>`;
    }
    const y = year, all = await txs(`${y}-01-01`, `${y}-12-31`);
    if (y !== year) return "";
    YT = all;
    const ms = Array.from({ length: 12 }, (_, i) => total(YT.filter((t) => +t.spent_on.slice(5, 7) === i + 1))), mx = Math.max(...ms, 1);
    const short = (v) => v >= 1e4 ? (v / 1e4).toFixed(1) + "萬" : v > 0 ? Math.round(v).toLocaleString("en-US") : "";
    const cur = today().slice(0, 7), n = ms.filter((v) => v > 0).length;
    const cols = ms.map((v, i) => { const m = `${y}-${pad(i + 1)}`; return `<button data-m="${m}" class="${m === cur ? "on" : ""}" aria-label="${i + 1} 月 ${money(v)}"><em>${short(v)}</em><s style="height:${Math.max(0, v) / mx * 145}px"></s><i>${i + 1}</i></button>`; }).join("");
    return `<div class="top">${step(y)}${seg}</div>
      <div class="two"><div><small>花了</small><b>${money(total(YT))}</b></div><div><small>平均每月</small><b>${money(n ? total(YT) / n : 0)}</b></div></div>
      <div class="card"><div class="hd"><span>每個月花多少</span></div><div class="cols">${cols}</div></div>
      <div class="card"><div class="hd"><span>花在哪裡</span></div>${bars(sumBy(YT, "category"), "data-cat")}</div>`;
  }

  function wallet() {
    const own = A.accounts.filter((a) => ["bank", "cash", "stock"].includes(a.kind)), cards = A.accounts.filter((a) => a.kind === "card"), loans = A.accounts.filter((a) => a.kind === "loan");
    const line = (a) => {
      const up = a.after != null && a.upcoming_total ? `<small class="${a.after < 0 ? "bad" : ""}">${a.upcoming.map((u) => md(u.date)).join("、")} 要扣 ${money(a.upcoming_total)}${a.after < 0 ? `，還差 ${money(-a.after)}` : ""}</small>` : "";
      return `<button class="ln" data-ac="${a.id}"><span>${esc(a.name)}${up}</span><b>${a.now == null ? "填餘額" : money(a.now)}</b></button>`;
    };
    const card = (a) => `<button class="ln" data-ac="${a.id}"><span>${esc(a.name)}<small>${a.cycle ? `本期 ${md(a.cycle.from)}–${md(a.cycle.to)} 已刷` : "填結帳日"}${a.last?.due ? ` · ${md(a.last.due)} 要繳` : ""}</small></span><b>${a.cycle ? money(a.cycle.spent) : ""}</b></button>`;
    // 信貸只列每月扣款
    const loan = (a) => `<div class="ln"><span>${esc(a.name)}${a.upcoming?.[0] ? `<small>${md(a.upcoming[0].date)} 扣款</small>` : ""}</span><b>${a.monthly == null ? "" : money(a.monthly)}</b></div>`;
    const open = (D?.debts || []).filter((d) => d.balance > 0), done = (D?.debts || []).filter((d) => d.balance <= 0);
    return `<div class="top"><h1>帳戶</h1>${find}</div>
      ${D ? `<div class="card"><div class="hd"><span>負債清零</span><span>${D.pct}%</span></div><span class="bar"><s style="width:${Math.min(100, D.pct)}%"></s></span>
        ${open.map((d) => `<button class="ln" data-debt="${d.id}"><span>${esc(d.name)}</span><b>${money(d.balance)}</b></button>`).join("")}
        ${done.length ? `<div class="ln off"><span>${esc(done.map((d) => d.name).join("、"))}</span><b>已清</b></div>` : ""}</div>` : ""}
      <h2><span>我有的錢</span><span>${money(own.reduce((s, a) => s + (a.now || 0), 0))}</span></h2><div class="card">${own.map(line).join("")}</div>
      ${cards.length ? `<h2>信用卡</h2><div class="card">${cards.map(card).join("")}</div>` : ""}
      ${loans.length ? `<h2>每月信貸</h2><div class="card">${loans.map(loan).join("")}</div>` : ""}
      ${worth()}`;
  }
  /** 淨資產：每月一點，跟金秘書同一份數字（不含信貸） */
  function worth() {
    const w = A.networth || [], c = w[w.length - 1];
    if (!c) return "";
    const v = w.map((x) => x.net), lo = Math.min(...v), sp = Math.max(...v) - lo || 1;
    const pt = w.map((x, i) => [10 + i * 300 / Math.max(1, w.length - 1), 60 - (x.net - lo) / sp * 48]);
    return `<h2><span>淨資產（不含信貸）</span><span>${money(c.net)}</span></h2>${w.length > 1 ? `<div class="card"><svg class="nw" viewBox="0 0 320 90" role="img" aria-label="每月淨資產"><polyline points="${pt.map((p) => p.join()).join(" ")}"/>${pt.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4"/><text x="${p[0]}" y="84" text-anchor="${i ? i === w.length - 1 ? "end" : "middle" : "start"}">${+w[i].month.slice(5)} 月</text>`).join("")}</svg></div>` : ""}`;
  }

  function more() {
    const bi = A.budget_info || {};
    const bud = (c) => {
      const over = c.spent > c.monthly, w = c.monthly ? Math.min(100, Math.max(0, c.spent) / c.monthly * 100) : over ? 100 : 0;
      return `<button class="ln col" data-bud="${esc(c.name)}"><span><span>${esc(S(c.name))}</span><span>${money(c.spent)} / ${money(c.monthly)}</span></span><span class="bar ${over ? "w" : ""}"><s style="width:${w}%"></s></span></button>`;
    };
    const fix = (f) => `<button class="ln" data-fix="${esc(f.name)}"><span>${esc(f.name)}<small>${[bi[f.name]?.due_day ? `每月 ${bi[f.name].due_day} 號` : "", f.recorded > 0 ? `已記 ${money(f.recorded)}` : ""].filter(Boolean).join(" · ")}</small></span><b>${money(f.monthly)}</b></button>`;
    const sub = (s) => `<button class="ln" data-sub="${s.id}"><span>${esc(s.name)}<small>${[s.next_on ? md(s.next_on) + " 扣款" : "", s.cycle === "year" ? "每年" : ""].filter(Boolean).join(" · ")}</small></span><b>${s.amount == null ? "" : money(s.amount)}</b></button>`;
    return `<div class="top"><h1>更多</h1>${find}</div>
      <div class="card"><div class="hd"><span>預算</span><span>${label()}</span></div>${A.cats.map(bud).join("")}</div>
      <div class="card"><div class="hd"><span>固定支出</span><span>${money(A.fixed.reduce((s, f) => s + f.monthly, 0))}</span></div>${A.fixed.map(fix).join("")}</div>
      <div class="card"><div class="hd"><span>訂閱</span></div>${A.subs.map(sub).join("")}<button class="add" id="subadd">加訂閱</button></div>
      <div class="card"><button class="ln" id="fund"><span>急用金</span><b>${money(A.emergency_fund)}${A.emergency_goal ? ` / ${money(A.emergency_goal)}` : ""}</b></button></div>`;
  }

  async function draw(scroll) {
    const key = () => [seq, tab, rep, year].join();
    const k = key();
    const h = tab === "home" ? home() : tab === "rep" ? await report() : tab === "acc" ? wallet() : more();
    if (k !== key()) return; // 等資料的時候她已經切到別頁
    main.innerHTML = h;
    nav.hidden = false;
    nav.innerHTML = `<div>${[["home", "home", "首頁"], ["rep", "chart", "報表"], ["add", "plus", ""], ["acc", "wallet", "帳戶"], ["more", "more", "更多"]].map(([t, i, n]) => t === "add"
      ? `<button class="plus" data-tab="add" aria-label="記一筆">${ic(i)}</button>`
      : `<button data-tab="${t}"${tab === t ? ' class="on" aria-current="page"' : ""}>${ic(i)}${n}</button>`).join("")}</div>`;
    if (scroll) scrollTo(0, 0);
  }

  // ---------- 彈出視窗 ----------
  function sheet(title, html) {
    const s = document.createElement("div");
    s.className = "sheet";
    s.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sh"><span>${esc(title)}</span><button class="rb f" data-x aria-label="關閉">${ic("x")}</button></div><div class="bd">${html}</div></div>`;
    document.body.append(s);
    document.body.classList.add("lock");
    s.addEventListener("click", (e) => { if (e.target === s || e.target.closest("[data-x]")) close(s); });
    return s;
  }
  function close(s) { s.remove(); if (!$(".sheet")) document.body.classList.remove("lock"); }
  addEventListener("keydown", (e) => { if (e.key === "Escape") { const s = $$(".sheet").pop(); if (s) close(s); } });
  /** 按一次就鎖住，避免連點記兩筆 */
  const once = (b, f) => { b.onclick = async () => { if (b.disabled) return; b.disabled = true; try { await f(); } finally { b.disabled = false; } }; };
  const mark = (bs, b) => bs.forEach((x) => x.classList.toggle("on", x === b));
  const cats = (on) => A.categories.map((c) => `<button data-c="${esc(c.name)}" class="${c.name === on ? "on" : ""}">${ic(CI[c.name] || "bill")}<span>${esc(S(c.name))}</span></button>`).join("");
  const pays = (on) => PAY.map((p) => `<button data-p="${p}" class="${p === on ? "on" : ""}">${p}</button>`).join("");

  function addSheet() {
    const st = { kind: "expense", cat: null, pay: "現金" };
    const s = sheet("記一筆", `<input class="amt" id="xa" inputmode="numeric" placeholder="$0" aria-label="金額" autocomplete="off">
      <div class="in2"><input id="xi" placeholder="買什麼" aria-label="買什麼" autocomplete="off"><input id="xd" type="date" aria-label="日期" value="${tab === "home" && day <= today() ? day : today()}"></div>
      <div class="opt t h" style="margin-top:12px"><button data-k="expense" class="on">支出</button><button data-k="income">收入</button></div>
      <div id="xo"><div class="lbl">付款方式</div><div class="opt t">${pays("現金")}</div><div class="lbl">分類</div><div class="opt">${cats()}</div></div>
      <button class="go">存起來</button>`);
    const ks = $$("[data-k]", s), ps = $$("[data-p]", s), cs = $$("[data-c]", s);
    ks.forEach((b) => { b.onclick = () => { st.kind = b.dataset.k; mark(ks, b); $("#xo", s).hidden = st.kind === "income"; }; });
    ps.forEach((b) => { b.onclick = () => { st.pay = b.dataset.p; mark(ps, b); }; });
    cs.forEach((b) => { b.onclick = () => { const off = st.cat === b.dataset.c; st.cat = off ? null : b.dataset.c; mark(cs, off ? null : b); }; });
    $("#xa", s).focus();
    once($(".go", s), async () => {
      const amount = num($("#xa", s).value), date = $("#xd", s).value || today();
      if (!(amount > 0)) { toast("先填金額"); $("#xa", s).focus(); return; }
      const was = [ym, day];
      ym = date.slice(0, 7); day = date;
      const ok = await act("sec-acct", { op: "add", amount, item: $("#xi", s).value.trim(), kind: st.kind, pay: st.pay, category: st.cat || undefined, date }, "記好了", s);
      if (!ok) [ym, day] = was;
    });
  }

  const dupTag = (t) => t.dup ? `<span class="tag w">可能重複：${md(t.dup.spent_on)} ${esc(t.dup.merchant || "")}</span>` : "";
  function txSheet(t) {
    t = { ...t, ...(A.pending.find((p) => p.id === t.id) || {}) };
    const pd = t.status === "pending", ex = t.kind !== "income";
    const s = sheet(pd ? "待確認" : "明細", `<div class="big">${money(t.amount)}</div><div class="sub">${esc(t.merchant || "")}<br>${md(t.spent_on)} 星期${wd(t.spent_on)}${t.spent_time ? " " + esc(t.spent_time.slice(0, 5)) : ""}${t.note ? `<br>${esc(t.note)}` : ""}${t.dup ? `<br>${dupTag(t)}` : ""}</div>
      ${ex ? `<div class="lbl">分類</div><div class="opt">${cats(t.category)}</div><div class="lbl">付款方式</div><div class="opt t">${pays(t.pay_method)}</div>` : ""}
      ${pd ? `<button class="go">確認</button>` : ""}<button class="del">刪除</button>`);
    const ps = $$("[data-p]", s);
    $$("[data-c]", s).forEach((b) => once(b, () => act("sec-acct", { op: pd ? "confirm" : "cat", id: t.id, category: b.dataset.c }, pd ? "確認好了" : "改好了", s)));
    // 待確認的先改付款方式，視窗留著讓她接著選分類
    ps.forEach((b) => once(b, async () => { if (await act("sec-acct", { op: "pay", id: t.id, pay: b.dataset.p }, "改好了", pd ? null : s)) mark(ps, b); }));
    if (pd) once($(".go", s), () => act("sec-acct", { op: "confirm", id: t.id }, "確認好了", s));
    once($(".del", s), async () => { if (confirm(`刪除「${t.merchant || ""} ${money(t.amount)}」？`)) await act("sec-acct", { op: "del", id: t.id }, "刪掉了", s); });
  }

  function pendSheet() {
    const s = sheet("待確認", ""), bd = $(".bd", s);
    const fill = () => {
      if (!A.pending.length) return close(s);
      bd.innerHTML = A.pending.map((t) => `<div class="card" data-id="${t.id}"><button class="row" data-more style="padding:0;min-height:44px"><span class="tile">${icOf(t)}</span><span class="g"><b>${esc(t.merchant || "")}</b><small>${md(t.spent_on)}${t.spent_time ? " " + esc(t.spent_time.slice(0, 5)) : ""} · ${esc(t.pay_method || "")}</small></span><span class="n">${money(t.amount)}</span></button>${t.dup ? `<div style="margin-top:10px">${dupTag(t)}</div>` : ""}<div class="opt">${cats(t.category)}</div></div>`).join("")
        + (A.pending.length > 1 ? `<button class="go">全部確認</button>` : "");
      $$(".card", bd).forEach((c) => {
        const t = A.pending.find((x) => x.id === +c.dataset.id);
        $("[data-more]", c).onclick = () => { close(s); txSheet(t); };
        $$("[data-c]", c).forEach((b) => once(b, async () => { if (await act("sec-acct", { op: "confirm", id: t.id, category: b.dataset.c }, "確認好了")) fill(); }));
      });
      const g = $(".go", bd);
      if (g) once(g, async () => { if (await act("sec-acct", { op: "confirm", all: true }, "都確認好了")) fill(); });
    };
    fill();
  }

  /** 幾個欄位的小表單。fields：[id, 名稱, 目前值, 種類] */
  function form(title, fields, save, extra = "") {
    const s = sheet(title, fields.map(([id, n, v, k]) => `<div class="lbl">${esc(n)}</div><input id="${id}" value="${esc(v ?? "")}" ${k === "date" ? 'type="date"' : k === "text" ? "" : 'inputmode="numeric"'} aria-label="${esc(n)}" autocomplete="off">`).join("") + `<button class="go">儲存</button>${extra}`);
    once($(".go", s), () => save((id) => $("#" + id, s).value.trim(), s));
    return s;
  }
  const need = (v) => { if (Number.isFinite(v)) return true; toast("金額要填數字"); return false; };

  function acctSheet(a) {
    if (a.kind === "card") {
      return form(a.name, [["sd", "結帳日", a.statement_day], ["dd", "繳款日", a.due_day], ["l4", "卡號末四碼", a.card_last4]],
        (g, s) => act("sec-acct", { op: "acct", id: a.id, statement_day: g("sd"), due_day: g("dd"), card_last4: g("l4") }, "改好了", s));
    }
    if (a.kind === "stock") {
      const s = form(a.name, [["hs", "股票代號", "", "text"], ["hn", "股數（0 是刪掉）", ""]],
        (g, sh) => need(num(g("hn"))) && act("sec-acct", { op: "holding", symbol: g("hs"), shares: num(g("hn")) }, "改好了", sh));
      $(".bd", s).insertAdjacentHTML("afterbegin", `<div class="card">${(a.holdings || []).map((h) => `<button class="ln" data-h="${esc(h.symbol)}" data-n="${h.shares}"><span>${esc(h.name || h.symbol)}<small>${h.shares.toLocaleString("en-US")} 股${h.price == null ? "" : ` · $${h.price}`}</small></span><b>${h.value == null ? "" : money(h.value)}</b></button>`).join("") || `<div class="empty">還沒有股票</div>`}</div>`);
      $$("[data-h]", s).forEach((b) => { b.onclick = () => { $("#hs", s).value = b.dataset.h; $("#hn", s).value = b.dataset.n; $("#hn", s).focus(); }; });
      return;
    }
    form(a.name, [["v", "現在餘額", a.now]], (g, s) => need(num(g("v"))) && act("sec-acct", { op: "acct", id: a.id, balance: num(g("v")) }, "改好了", s));
  }

  function debtSheet(x) {
    form(x.name, [["paid", "還了多少", ""], ["bal", "或直接改成現在還欠", ""]], (g, s) => {
      const p = num(g("paid")), v = num(g("bal"));
      if (v >= 0) return act("sec-debt", { id: x.id, balance: v }, "改好了", s);
      if (p > 0) return act("sec-debt", { id: x.id, paid: p }, "改好了", s);
      toast("填其中一格");
    });
  }
  function budSheet(c) {
    form(`${S(c.name)}預算`, [["m", "每月預算", A.budget_info?.[c.name]?.base ?? c.monthly]],
      (g, s) => need(num(g("m"))) && act("sec-acct", { op: "budget", name: c.name, monthly: num(g("m")) }, "改好了", s));
  }
  function fixSheet(f) {
    const i = A.budget_info?.[f.name] || {};
    const s = form(f.name, [["m", "每月金額", i.base ?? f.monthly], ["dd", "幾號扣", i.due_day]],
      (g, sh) => need(num(g("m"))) && act("sec-acct", { op: "budget", name: f.name, monthly: num(g("m")), due_day: g("dd") === "" ? null : num(g("dd")) }, "改好了", sh),
      A.current && !f.recorded ? `<button class="add" data-done>這個月已扣</button>` : "");
    const b = $("[data-done]", s);
    if (b) once(b, () => act("sec-acct", { op: "fixed_done", name: f.name }, "記好了", s));
  }
  function subSheet() {
    let cy = "month";
    const s = form("加訂閱", [["sn", "名稱", "", "text"], ["sa", "金額", ""], ["sx", "下次扣款日", "", "date"]],
      (g, sh) => need(num(g("sa"))) && act("sec-acct", { op: "sub_add", name: g("sn"), amount: num(g("sa")), next_on: g("sx"), cycle: cy }, "加好了", sh));
    $(".go", s).insertAdjacentHTML("beforebegin", `<div class="opt t h" style="margin-top:14px"><button data-cy="month" class="on">每月</button><button data-cy="year">每年</button></div>`);
    const bs = $$("[data-cy]", s);
    bs.forEach((b) => { b.onclick = () => { cy = b.dataset.cy; mark(bs, b); }; });
  }
  function fundSheet() {
    form("急用金", [["in", "存入（領出打負數）", "", "text"], ["gl", "目標", A.emergency_goal || ""]], (g, s) => {
      const o = { op: "fund" };
      if (g("in") !== "") { o.delta = num(g("in")); if (!need(o.delta)) return; }
      if (g("gl") !== "") { o.goal = num(g("gl")); if (!need(o.goal)) return; }
      return act("sec-acct", o, "改好了", s);
    });
  }

  function listSheet(title, xs) {
    const s = sheet(title, `<div class="card">${list(xs, true)}</div>`);
    $$("[data-tx]", s).forEach((b) => { b.onclick = () => { close(s); txSheet(xs.find((x) => x.id === +b.dataset.tx)); }; });
  }
  async function searchSheet() {
    const s = sheet("搜尋", `<input id="q" type="search" placeholder="店名、品項、金額" aria-label="搜尋" autocomplete="off"><div id="res" class="card" style="margin-top:14px" hidden></div>`);
    const q = $("#q", s), res = $("#res", s);
    const run = () => {
      const k = q.value.trim().toLowerCase();
      res.hidden = !k;
      if (!k) return;
      if (!ST) { res.innerHTML = `<div class="empty">載入中…</div>`; return; }
      const n = k.replace(/[,$]/g, "");
      res.innerHTML = list(ST.filter((t) => `${t.merchant || ""} ${t.note || ""} ${t.category || ""}`.toLowerCase().includes(k) || String(t.amount) === n).slice(0, 100), true);
      $$("[data-tx]", res).forEach((b) => { b.onclick = () => { close(s); txSheet(ST.find((x) => x.id === +b.dataset.tx)); }; });
    };
    q.oninput = run;
    q.focus();
    ST = null;
    try { ST = await txs(`${addM(today().slice(0, 7), -12)}-01`, today()); run(); } catch (e) { toast("搜尋失敗：" + e.message); }
  }

  // ---------- 點擊 ----------
  async function goMonth(m) {
    const td = today(), was = [ym, day];
    ym = m; day = m === td.slice(0, 7) ? td : `${m}-01`;
    try { await refresh(); } catch (e) { if (ym === m) [ym, day] = was; throw e; }
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || b.closest(".sheet") || !A) return;
    const d = b.dataset;
    try {
      if (d.tab === "add") addSheet();
      else if (d.tab) { tab = d.tab; await draw(true); }
      else if (d.go && tab === "rep" && rep === "y") { year += +d.go; await draw(); }
      else if (d.go) await goMonth(addM(ym, +d.go));
      else if (d.day) { day = d.day; await draw(); }
      else if (d.rep) { rep = d.rep; await draw(); }
      else if (d.m) { rep = "m"; await goMonth(d.m); }
      else if (d.tx) txSheet(TX.find((t) => t.id === +d.tx));
      else if (d.cat || d.pay) {
        const k = d.cat ? "category" : "pay_method", v = d.cat || d.pay;
        listSheet(S(v), (rep === "y" ? YT : TX).filter((t) => isX(t) && (t[k] || "其他") === v));
      }
      else if (d.ac) acctSheet(A.accounts.find((a) => a.id === +d.ac));
      else if (d.debt) debtSheet(D.debts.find((x) => x.id === +d.debt));
      else if (d.bud) budSheet(A.cats.find((x) => x.name === d.bud));
      else if (d.fix) fixSheet(A.fixed.find((x) => x.name === d.fix));
      else if (d.sub) { const x = A.subs.find((y) => y.id === +d.sub); if (confirm(`不再追蹤「${x.name}」？`)) await act("sec-acct", { op: "sub_del", id: x.id }, "拿掉了"); }
      else if (b.id === "subadd") subSheet();
      else if (b.id === "fund") fundSheet();
      else if (b.id === "find") await searchSheet();
      else if (b.id === "pend") pendSheet();
    } catch (err) { fail(err); }
  });

  // ---------- 開始 ----------
  function login(msg = "") {
    nav.hidden = true;
    main.innerHTML = `<div class="top"><h1>記帳</h1></div><div class="card"><div class="lbl" style="margin-top:0">在 LINE 跟金秘書打「開啟網站」，把它回的連結貼到這裡</div><input id="lk" placeholder="貼上連結" aria-label="連結" autocomplete="off"><button class="go">打開</button></div>`;
    if (msg) toast(msg);
    $(".go", main).onclick = () => {
      const v = $("#lk").value.trim(), t = v.match(/[#&?]t=([0-9a-f]{16,})/i)?.[1] || v.match(/^[0-9a-f]{16,}$/i)?.[0];
      if (!t) return toast("這不是金秘書的連結");
      token = t; store.set(t); start();
    };
  }
  async function start() {
    if (!token) return login();
    // 網址留著通行碼，加入主畫面後那個圖示才打得開（主畫面 App 和 Safari 的儲存空間是分開的）
    history.replaceState(null, "", `${location.pathname}#t=${token}`);
    main.innerHTML = `<div class="empty">載入中…</div>`;
    try { await refresh(); } catch (e) { fail(e); }
  }
  // 從背景回來就更新；過了午夜跳到今天
  let last = today();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !A || $(".sheet")) return;
    if (today() !== last) { last = day = today(); ym = day.slice(0, 7); }
    refresh().catch(fail);
  });
  start();
})();
