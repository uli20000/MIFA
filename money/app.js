// 記帳 App（2026-12-22）：獨立的記帳畫面，資料跟金秘書共用。
// 讀寫走 sec-acct、sec-debt（跟金秘書網站同一套規則）；整段日期的明細走 sec-money（sec-acct 只給最近 40 筆）；
  // 信封（先留著的錢）、設預算、想買清單走 sec-env。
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
    env: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 8 9 6 9-6"/>',
    plane: '<path d="M21 3 3 10l6 3 3 6zM9 13l5-5"/>',
    med: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>',
    cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    sh: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
    ok: '<path d="m5 12 5 5 9-10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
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
  let A = null, D = null, E = null, TX = [], YT = [], ST = null, seq = 0;
  const txs = async (from, to) => (await call("sec-money", null, `?from=${from}&to=${to}`)).tx;
  /** 還沒到的雙數月：之前留的水電到時會拿出來繳，先算進去 */
  function fixRelease(e) {
    if (e.month > today().slice(0, 7) && +e.month.slice(5) % 2 === 0 && !e.released) {
      e.pockets.filter((p) => p.budget).forEach((p) => { e.released += p.balance; e.free += p.balance; p.balance = 0; });
    }
    return e;
  }
  async function load() {
    const my = ++seq, m = ym;
    const [a, d, e, t] = await Promise.all([call("sec-acct", null, `?month=${m}`), call("sec-debt").catch(() => null), call("sec-env", null, `?month=${m}`), txs(`${m}-01`, `${m}-${pad(dim(m))}`)]);
    if (my !== seq) return false;
    A = a; D = d; E = fixRelease(e); TX = t;
    // 還沒到的月份：這個月的滾入和超支不算，直接看編好的預算
    if (m > today().slice(0, 7)) {
      A.cats.forEach((c) => { c.monthly = E.vars.find((v) => v.name === c.name)?.base ?? c.monthly; });
      A.left = A.cats.reduce((x, c) => x + c.monthly - c.spent, 0);
    }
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

  /** 日常花費：房租、信貸這些固定支出不算，月曆才看得出哪天花多 */
  const daily = (xs) => { const f = new Set(A.fixed.map((x) => x.name)); return xs.filter((t) => isX(t) && !f.has(t.category)); };
  const byDay = (xs) => xs.reduce((o, t) => { o[t.spent_on] = (o[t.spent_on] || 0) + t.amount; return o; }, {});

  // 信封：水位＝還剩多少
  const envl = (attr, icon, name, sub, tag, amt, pct, over) => {
    const p = Math.min(100, Math.max(0, pct || 0));
    return `<button class="w" ${attr}><span class="wb${amt === 0 ? " z" : ""}${over ? " o" : ""}">${p ? `<svg class="wv" viewBox="0 0 100 100" preserveAspectRatio="none" style="height:${Math.max(p, 14)}%" aria-hidden="true"><path d="M0 8C20 0 34 0 52 7S84 14 100 5V100H0Z"/></svg>` : ""}<svg class="fl" viewBox="0 0 108 40" preserveAspectRatio="none" aria-hidden="true"><path d="M1 1 54 36 107 1"/></svg><em>${ic(icon)}</em><small>${tag}</small><b>${money(Math.abs(amt))}</b></span><strong>${esc(name)}</strong><i>${sub}</i></button>`;
  };
  const varEnv = (c) => { const l = c.monthly - c.spent; return envl(`data-bud="${esc(c.name)}"`, CI[c.name] || "bill", S(c.name), money(c.monthly), l < 0 ? "超過" : "還剩", l, c.monthly ? l / c.monthly * 100 : 0, l < 0); };
  const fixEnv = (f) => { const l = Math.max(0, f.monthly - f.recorded); return envl(`data-fix="${esc(f.name)}"`, CI[f.name] || "bill", f.name.replace("中信", ""), money(f.monthly), !l ? "付完了" : f.recorded > 0 ? "還剩" : "還沒付", l, f.monthly ? l / f.monthly * 100 : 0); };
  /** 雙數月才繳的（水電）：下一個要繳的月份和金額 */
  const nextDue = (p, m) => { const amt = A.budget_info?.[p.budget]?.base || 0; return { amt, txt: `${(m % 2 ? m : m + 1) % 12 + 1} 月 ${money(amt)}` }; };
  const goalOf = (p) => p.budget ? nextDue(p, +ym.slice(5)) : p.goal ? { amt: p.goal, txt: money(p.goal) } : p.account ? { amt: p.balance, txt: "定存" } : { amt: 0, txt: "" };
  const pocEnv = (p) => { const g = goalOf(p); return envl(`data-poc="${p.id}"`, P[p.icon] ? p.icon : "env", p.name, g.txt || "&nbsp;", "存了", p.balance, g.amt ? p.balance / g.amt * 100 : p.balance > 0 ? 60 : 0); };
  /** 編了預算或花過錢的才放出來 */
  const vars = () => A.cats.filter((c) => c.monthly > 0 || c.spent !== 0);

  function home() {
    const by = byDay(daily(TX)), all = byDay(TX.filter(isX));
    const lead = (new Date(`${ym}-01T00:00:00Z`).getUTCDay() + 6) % 7, td = today(), pn = A.pending.length, cur = td.slice(0, 7);
    let cells = "<i></i>".repeat(lead);
    for (let i = 1; i <= dim(ym); i++) {
      const d = `${ym}-${pad(i)}`, v = by[d] || 0, l = v <= 0 ? 0 : v < 200 ? 1 : v < 500 ? 2 : v < 1200 ? 3 : 4, a = Math.abs(v);
      const txt = !v ? (all[d] ? "•" : "") : (v < 0 ? "−" : "") + (a >= 1e5 ? Math.round(a / 1e4) + "萬" : Math.round(a).toLocaleString("en-US"));
      cells += `<button data-day="${d}" class="l${l}${d === day ? " sel" : ""}${d > td ? " fu" : ""}${d === td ? " td" : ""}" aria-label="${md(d)} ${money(all[d] || 0)}"><b>${i}</b><em>${txt}</em></button>`;
    }
    const sum = A.cats.reduce((x, c) => x + c.monthly, 0), left = A.left, days = dim(ym) - +td.slice(8) + 1;
    const foot = ym === cur ? [left > 0 ? `今天可花 ${money(left / days)}` : `花了 ${money(total(TX))}`, `還有 ${days} 天`] : ym < cur ? [`花了 ${money(total(TX))}`, ""] : ["還沒開始", ""];
    const cap = left < 0 ? `${+ym.slice(5)} 月超過` : ym < cur ? `${+ym.slice(5)} 月剩下` : `${+ym.slice(5)} 月還能花`;
    const three = [...vars().filter((c) => c.monthly > 0).sort((a, b) => b.monthly - a.monthly).map(varEnv), ...E.pockets.map(pocEnv)].slice(0, 3);
    return `<div class="top">${step(label())}${find}</div>
      <div class="hero"><small>${cap}</small><b>${money(Math.abs(left))}</b><span class="hbar"><s style="width:${sum > 0 ? Math.min(100, Math.max(0, left / sum * 100)) : 0}%"></s></span><div><span>${foot[0]}</span><span>${foot[1]}</span></div></div>
      ${pn ? `<button class="pend" id="pend"><span>待確認 ${pn} 筆</span>${ic("r")}</button>` : ""}
      <div class="card wc"><div class="wg">${three.join("")}</div></div>
      <div class="card cal"><div class="wk">${[..."一二三四五六日"].map((x) => `<span>${x}</span>`).join("")}</div><div class="cg">${cells}</div></div>
      <h2><span>${md(day)} 星期${wd(day)}</span><span>${money(all[day] || 0)}</span></h2><div class="card">${list(TX.filter((t) => t.spent_on === day))}</div>`;
  }

  /** 每週（一到日）的日常花費 */
  function weeks() {
    const by = byDay(daily(TX)), n = dim(ym), out = [], td = today(), m = +ym.slice(5);
    for (let i = 1; i <= n;) {
      const e = Math.min(n, i + 6 - (new Date(`${ym}-${pad(i)}T00:00:00Z`).getUTCDay() + 6) % 7);
      let v = 0;
      for (let k = i; k <= e; k++) v += by[`${ym}-${pad(k)}`] || 0;
      if (`${ym}-${pad(i)}` <= td) out.push([i, e, v]);
      i = e + 1;
    }
    const mx = Math.max(1, ...out.map((x) => x[2]));
    return out.length ? `<div class="card"><div class="hd"><span>每週日常花費</span></div>${out.map(([a, b, v]) => `<button class="ln col" data-wk="${a}-${b}"><span><span>${m}/${a}–${m}/${b}</span><b>${money(v)}</b></span><span class="bar"><s style="width:${Math.max(0, v) / mx * 100}%"></s></span></button>`).join("")}</div>` : "";
  }

  async function report() {
    const seg = `<div class="seg"><button data-rep="m" class="${rep === "m" ? "on" : ""}">月</button><button data-rep="y" class="${rep === "y" ? "on" : ""}">年</button></div>`;
    if (rep === "m") {
      return `<div class="top">${step(label())}${seg}</div>
        <div class="card"><div class="hd"><span>花在哪裡</span><span>${money(total(TX))}</span></div>${bars(sumBy(TX, "category"), "data-cat")}</div>
        ${weeks()}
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

  const PLAN0 = "2027-01"; // 信封從這個月開始分
  const planM = () => { const c = today().slice(0, 7); return c < PLAN0 ? PLAN0 : ym === addM(c, 1) ? ym : c; };
  function envs() {
    const sub = (s) => `<button class="ln" data-sub="${s.id}"><span>${esc(s.name)}<small>${[s.next_on ? md(s.next_on) + " 扣款" : "", s.cycle === "year" ? "每年" : ""].filter(Boolean).join(" · ")}</small></span><b>${s.amount == null ? "" : money(s.amount)}</b></button>`;
    const h = (a, b) => `<h2><span>${a}</span><span class="lk">${b}</span></h2>`;
    const free = ym >= PLAN0 ? E.free : 0, wait = E.wishes.filter((w) => w.state === "wait").length;
    return `<div class="top">${step(label())}<button class="rb f" id="pocadd" aria-label="加信封">${ic("plus")}</button></div>
      <button class="pend" id="plan"><span>${free > 0 ? `還有 ${money(free)} 沒分` : free < 0 ? `多分了 ${money(-free)}` : `設 ${+planM().slice(5)} 月預算`}</span>${ic("r")}</button>
      ${h("這個月花的", A.left < 0 ? `超過 ${money(-A.left)}` : `剩 ${money(A.left)}`)}<div class="wg">${(vars().length ? vars() : A.cats).map(varEnv).join("")}</div>
      ${h("先留著的", money(E.pockets.reduce((x, p) => x + p.balance, 0)))}<div class="wg">${E.pockets.map(pocEnv).join("")}</div>
      ${h("固定要付", money(A.fixed.reduce((x, f) => x + f.monthly, 0)))}<div class="wg">${A.fixed.map(fixEnv).join("")}</div>
      <h2>想買</h2><div class="card"><button class="ln" id="wish"><span>想買清單</span><b>${wait ? `${wait} 樣在等` : ic("r")}</b></button></div>
      <h2>訂閱</h2><div class="card">${A.subs.map(sub).join("")}<button class="add" id="subadd">加訂閱</button></div>`;
  }

  async function draw(scroll) {
    const key = () => [seq, tab, rep, year].join();
    const k = key();
    const h = tab === "home" ? home() : tab === "rep" ? await report() : tab === "acc" ? wallet() : envs();
    if (k !== key()) return; // 等資料的時候她已經切到別頁
    main.innerHTML = h;
    nav.hidden = false;
    nav.innerHTML = `<div>${[["home", "home", "首頁"], ["rep", "chart", "報表"], ["add", "plus", ""], ["acc", "wallet", "帳戶"], ["env", "env", "信封"]].map(([t, i, n]) => t === "add"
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
      <div class="opt t h3" style="margin-top:12px"><button data-k="expense" class="on">支出</button><button data-k="income">收入</button><button data-k="want">想買</button></div>
      <div id="xo"><div class="lbl">付款方式</div><div class="opt t">${pays("現金")}</div><div class="lbl">分類</div><div class="opt">${cats()}</div></div>
      <button class="go">存起來</button>`);
    const ks = $$("[data-k]", s), ps = $$("[data-p]", s), cs = $$("[data-c]", s);
    ks.forEach((b) => { b.onclick = () => {
      if (b.dataset.k === "want") { const v = [$("#xi", s).value.trim(), num($("#xa", s).value)]; close(s); return gate(...v); }
      st.kind = b.dataset.k; mark(ks, b); $("#xo", s).hidden = st.kind === "income"; }; });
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
    const b = E.vars.find((v) => v.name === c.name) || {}, xs = TX.filter((t) => isX(t) && (t.category || "其他") === c.name), cur = today().slice(0, 7), over = c.spent > c.monthly;
    const can = ym === cur || ym === addM(cur, 1);
    const s = sheet(S(c.name), `<div class="big${over ? " bad" : ""}">${over ? "超過 " : ""}${money(Math.abs(c.monthly - c.spent))}</div><div class="sub">花了 ${money(c.spent)} / ${money(c.monthly)}</div>
      ${can ? `<div class="lbl">每月預算</div><div class="in1"><input id="m" inputmode="numeric" value="${b.base ?? c.monthly}" aria-label="每月預算" autocomplete="off"><button class="go">儲存</button></div>` : ""}
      <div class="card" style="margin-top:16px">${list(xs, true)}</div>`);
    if (can) once($(".go", s), () => { const v = num($("#m", s).value); return need(v) && act("sec-env", { op: "plan", month: ym, budgets: { [c.name]: v } }, "改好了", s); });
    $$("[data-tx]", s).forEach((x) => { x.onclick = () => { close(s); txSheet(xs.find((t) => t.id === +x.dataset.tx)); }; });
  }

  // ---------- 先留著的信封 ----------
  function pocSheet(p) {
    if (p.account_id) return acctSheet(A.accounts.find((a) => a.id === p.account_id));
    const st = { k: "in", to: null }, g = goalOf(p), cur = ym === today().slice(0, 7), KN = { plan: "預算留的", in: "存入", out: "領出", release: "拿出來繳" };
    const s = sheet(p.name, `<div class="big">${money(p.balance)}</div><div class="sub">${g.txt ? (p.budget ? g.txt : `目標 ${g.txt}`) : ""}</div>
      ${cur ? `<div class="opt t h" style="margin-top:14px"><button data-k="in" class="on">存入</button><button data-k="out">領出</button></div>
      <input class="amt" id="pa" inputmode="numeric" placeholder="$0" aria-label="金額" autocomplete="off" style="margin-top:8px">
      <div id="po" hidden><div class="lbl">拿去花在</div><div class="opt">${A.cats.map((c) => `<button data-c="${esc(c.name)}">${ic(CI[c.name] || "bill")}<span>${esc(S(c.name))}</span></button>`).join("")}</div></div>
      <button class="go" data-go2>存入</button>` : ""}
      ${p.budget ? "" : `<div class="lbl">目標</div><div class="in1"><input id="pg" inputmode="numeric" value="${p.goal || ""}" placeholder="沒有目標" aria-label="目標" autocomplete="off"><button class="go g2" data-goal>儲存</button></div>`}
      ${p.moves.length ? `<div class="card" style="margin-top:16px">${p.moves.map((m) => `<div class="ln"><span>${KN[m.kind]}${m.kind === "out" && m.category ? ` · ${esc(S(m.category))}` : ""}<small>${+m.month.slice(5)} 月</small></span><b>${m.amount > 0 ? "+" : ""}${money(m.amount)}</b></div>`).join("")}</div>` : ""}
      ${p.fund || p.budget ? "" : `<button class="del">刪除信封</button>`}`);
    const ks = $$("[data-k]", s), cs = $$("[data-c]", s), go = $("[data-go2]", s), gb = $("[data-goal]", s), dl = $(".del", s);
    ks.forEach((b) => { b.onclick = () => { st.k = b.dataset.k; mark(ks, b); $("#po", s).hidden = st.k === "in"; go.textContent = b.textContent; }; });
    cs.forEach((b) => { b.onclick = () => { st.to = st.to === b.dataset.c ? null : b.dataset.c; mark(cs, st.to ? b : null); }; });
    if (go) once(go, async () => {
      const v = num($("#pa", s).value);
      if (!(v > 0)) return toast("先填金額");
      await act("sec-env", { op: `pocket_${st.k}`, id: p.id, amount: v, ...(st.k === "out" && st.to ? { category: st.to } : {}) }, st.k === "in" ? "存好了" : "領好了", s);
    });
    if (gb) once(gb, () => { const x = $("#pg", s).value.trim(), v = x === "" ? 0 : num(x); return need(v) && act("sec-env", { op: "pocket_edit", id: p.id, goal: v }, "改好了", s); });
    if (dl) once(dl, async () => { if (confirm(`刪除「${p.name}」信封？`)) await act("sec-env", { op: "pocket_del", id: p.id }, "刪掉了", s); });
  }
  function pocAdd() {
    form("加信封", [["pn", "名稱", "", "text"], ["pg", "目標（可不填）", ""]], (g, s) => {
      if (!g("pn")) return toast("先填名稱");
      if (g("pn").length > 12) return toast("名稱最多 12 個字");
      const v = g("pg") === "" ? 0 : num(g("pg"));
      return need(v) && act("sec-env", { op: "pocket_add", name: g("pn"), goal: v }, "加好了", s);
    });
  }

  // ---------- 設預算：收入 → 先留著 → 分信封 → 確認 ----------
  async function planSheet() {
    const m = planM(), e = m === ym ? E : fixRelease(await call("sec-env", null, `?month=${m}`)), mn = +m.slice(5), pm = +addM(m, -1).slice(5);
    const pk = e.pockets.filter((p) => !p.account_id && !(p.budget && mn % 2 === 0)), vs = e.vars.filter((x) => !x.even || mn % 2 === 0);
    const v = { inc: e.income, poc: Object.fromEntries(pk.map((p) => [p.id, p.plan])), fix: Object.fromEntries(e.fixed.map((f) => [f.name, f.monthly])), vr: Object.fromEntries(vs.map((x) => [x.name, x.base])) };
    const add = (o) => Object.values(o).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
    // 中途存入的和雙數月拿出來繳的不在畫面上，也要算
    const rest = e.put - add(v.poc) - e.released, free = (n) => v.inc - (n > 0 ? add(v.poc) + rest : 0) - (n > 1 ? add(v.fix) + add(v.vr) : 0);
    const s = sheet(`設 ${mn} 月預算`, ""), bd = $(".bd", s), T = ["收入", "先留著", "分信封", "確認"];
    s.classList.add("wz");
    const inp = (g, k, n, h, x) => `<div class="ln"><span>${esc(n)}${h ? `<small>${h}</small>` : ""}</span><input class="box" data-g="${g}" data-n="${esc(k)}" inputmode="numeric" value="${x}" aria-label="${esc(n)}" autocomplete="off"></div>`;
    const past = (n) => e.last[n] ? `${pm} 月花 ${money(e.last[n])}` : "";
    const PG = [
      () => `<h2>${mn} 月有多少收入？</h2><input class="amt" data-g="inc" inputmode="numeric" value="${v.inc}" aria-label="收入" autocomplete="off">`,
      () => `<h2>這個月先留多少？</h2><div class="card">${pk.map((p) => inp("poc", p.id, p.name, p.budget ? nextDue(p, mn).txt : p.goal ? `目標 ${money(p.goal)}` : "", v.poc[p.id])).join("")}</div>`,
      () => `<h2>每個信封放多少？</h2><div class="chs"><button data-fill="last">照 ${pm} 月花費</button><button data-fill="back">還原</button></div><div class="card"><div class="hd"><span>這個月花的</span><span data-sum="vr"></span></div>${vs.map((x) => inp("vr", x.name, S(x.name), past(x.name), v.vr[x.name])).join("")}</div><div class="card"><div class="hd"><span>固定要付</span><span data-sum="fix"></span></div>${e.fixed.map((f) => inp("fix", f.name, f.name, "", v.fix[f.name])).join("")}</div>`,
      () => `<h2>這樣可以嗎？</h2><div class="card">${[["收入", v.inc], ["先留著", add(v.poc) + rest], ["固定要付", add(v.fix)], ["這個月花的", add(v.vr)]].filter((x) => x[1] >= 0).map(([a, b]) => `<div class="ln"><span>${a}</span><b>${money(b)}</b></div>`).join("")}${rest + add(v.poc) < 0 ? `<div class="ln"><span>之前留的拿來繳</span><b>${money(-rest - add(v.poc))}</b></div>` : ""}</div>`,
    ];
    let n = 0;
    const tick = () => {
      const f = free(n);
      $("#fl", s).textContent = f < 0 ? "多分了" : "還沒分";
      $("#fr", s).textContent = money(Math.abs(f)); $("#fr", s).classList.toggle("bad", f < 0);
      $$("[data-sum]", s).forEach((x) => { x.textContent = money(add(v[x.dataset.sum])); });
    };
    const show = () => {
      bd.innerHTML = `<div class="st">${T.map((x, k) => `<div class="${k < n ? "dn" : k === n ? "on" : ""}"><i>${k < n ? ic("ok") : k + 1}</i>${x}</div>`).join("")}</div>${PG[n]()}<div class="ft"><div><small id="fl"></small><b id="fr"></b></div>${n ? `<button data-b>上一步</button>` : ""}<button class="p" data-f>${n === 3 ? "存起來" : "下一步"}</button></div>`;
      tick();
      $$("[data-g]", bd).forEach((i) => {
        i.oninput = () => { const x = i.value.trim() === "" ? 0 : num(i.value); if (i.dataset.g === "inc") v.inc = x; else v[i.dataset.g][i.dataset.n] = x; tick(); };
        i.onfocus = () => i.select();
      });
      $$("[data-fill]", bd).forEach((b) => { b.onclick = () => { vs.forEach((x) => { v.vr[x.name] = b.dataset.fill === "last" ? Math.max(0, Math.round(e.last[x.name] || 0)) : x.base; }); show(); }; });
      if (n) $("[data-b]", bd).onclick = () => { n--; show(); };
      once($("[data-f]", bd), async () => {
        if (![v.inc, ...Object.values(v.poc), ...Object.values(v.fix), ...Object.values(v.vr)].every((x) => Number.isFinite(x) && x >= 0)) return toast("金額要填數字");
        if (n < 3) { n++; show(); s.firstElementChild.scrollTop = 0; return; }
        // 固定支出沒有分月份，只送有改的
        const fx = Object.fromEntries(e.fixed.filter((f) => v.fix[f.name] !== f.monthly).map((f) => [f.name, v.fix[f.name]]));
        await act("sec-env", { op: "plan", month: m, ...(v.inc !== e.income ? { income: v.inc } : {}), budgets: { ...v.vr, ...fx }, pockets: v.poc }, "預算設好了", s);
      });
    };
    show();
  }

  // ---------- 購物冷靜 ----------
  const hrs = (p) => E.income > 0 ? Math.round(p / (E.income / 240) * 10) / 10 : 0; // 月收入 ÷（30 天 × 8 小時）
  const hr = (h) => `${h >= 10 ? Math.round(h) : h} 小時`;
  const in3 = () => new Date(Date.now() + (8 + 72) * 3600e3).toISOString().slice(0, 10);
  function gate(name = "", price = NaN) {
    // [題目, 選項, 哪個答案代表先別買]
    const Q = [["家裡有能用的嗎？", ["有", "沒有"], 0], ["一個月後還會想要嗎？", ["會", "不會"], 1], ["月底前錢夠用嗎？", ["夠", "不夠"], 1]], a = [null, null, null];
    const s = sheet("想買", `<div class="in2" style="margin-top:0"><input id="wn" placeholder="想買什麼" aria-label="想買什麼" value="${esc(name)}" maxlength="40" autocomplete="off"><input id="wp" inputmode="numeric" placeholder="$0" aria-label="價格" value="${price > 0 ? price : ""}" autocomplete="off"></div>
      <div class="tw"><div class="card"><small>要工作</small><b id="wh"></b></div><div class="card"><small id="wt"></small><b id="wl"></b></div></div>
      <div class="card">${Q.map((q, i) => `<div class="q"><span>${q[0]}</span><div class="seg">${q[1].map((x, k) => `<button data-q="${i}" data-v="${k}">${x}</button>`).join("")}</div></div>`).join("")}</div><div id="wr"></div>`);
    const cost = () => num($("#wp", s).value);
    const calc = () => {
      const p = cost(), ok = p > 0, l = A.left - p;
      $("#wh", s).textContent = ok ? hr(hrs(p)) : "–";
      $("#wt", s).textContent = ok && l < 0 ? "買了會超過" : "買了還能花";
      $("#wl", s).textContent = ok ? money(Math.abs(l)) : "–"; $("#wl", s).classList.toggle("bad", ok && l < 0);
    };
    const verdict = () => {
      if (a.includes(null)) return;
      const wait = Q.some((q, i) => a[i] === q[2]);
      $("#wr", s).innerHTML = `<div class="res">${ic(wait ? "clock" : "ok")}<div><b>${wait ? "先放 3 天" : "可以買"}</b>${wait ? `<small>${md(in3())} 金秘書再問你</small>` : ""}</div></div>
        <button class="go" data-s="${wait ? "wait" : "buy"}">${wait ? "先放著" : "買"}</button><div class="two2"><button data-s="skip">不買了</button><button data-s="${wait ? "buy" : "wait"}">${wait ? "還是要買" : "先放 3 天"}</button></div>`;
      $$("[data-s]", s).forEach((b) => once(b, async () => {
        const n = $("#wn", s).value.trim(), p = cost(), k = b.dataset.s;
        if (!n) { toast("先填想買什麼"); $("#wn", s).focus(); return; }
        if (!(p > 0)) { toast("先填價格"); $("#wp", s).focus(); return; }
        await act("sec-env", { op: "wish_add", name: n, price: p, hours: hrs(p), state: k }, k === "wait" ? `${md(in3())} 再問你` : k === "skip" ? `省下 ${money(p)}` : "記好了", s);
      }));
      $("#wr", s).scrollIntoView({ block: "end" });
    };
    $$("[data-q]", s).forEach((b) => { b.onclick = () => { a[+b.dataset.q] = +b.dataset.v; mark($$(`[data-q="${b.dataset.q}"]`, s), b); verdict(); }; });
    $("#wp", s).oninput = calc;
    calc();
    if (!name) $("#wn", s).focus(); else if (!(price > 0)) $("#wp", s).focus();
  }
  function wishSheet() {
    const s = sheet("想買清單", ""), bd = $(".bd", s);
    const fill = () => {
      const g = (k) => E.wishes.filter((x) => x.state === k), sk = g("skip"), sum = (k) => sk.reduce((x, y) => x + y[k], 0);
      const item = (x) => `<button class="row" data-w="${x.id}"><span class="tile">${ic({ wait: "clock", skip: "ok", buy: "bag" }[x.state])}</span><span class="g"><b>${esc(x.name)}</b><small>${x.state === "wait" ? hr(x.hours) : md(x.on)}</small></span>${x.state === "wait" ? `<span class="tag">${md(x.ask_on)} 再問</span>` : ""}<span class="n">${money(x.price)}</span></button>`;
      const sec = (t, k) => g(k).length ? `<h2>${t}</h2><div class="card">${g(k).map(item).join("")}</div>` : "";
      bd.innerHTML = `${sk.length ? `<div class="hero"><small>忍住沒花</small><b>${money(sum("price"))}</b><div><span>等於工作 ${hr(Math.round(sum("hours") * 10) / 10)}</span><span>${sk.length} 樣</span></div></div>` : ""}${sec("先放著", "wait")}${sec("不買了", "skip")}${sec("買了", "buy")}${E.wishes.length ? "" : `<div class="card empty">還沒有想買的東西</div>`}<button class="go">加想買的</button>`;
      $(".go", bd).onclick = () => { close(s); gate(); };
      $$("[data-w]", bd).forEach((b) => { b.onclick = () => one(E.wishes.find((x) => x.id === +b.dataset.w)); });
    };
    const one = (x) => {
      const o = sheet(x.name, `<div class="big">${money(x.price)}</div><div class="sub">要工作 ${hr(x.hours)}</div>${x.state === "wait" ? `<button class="go" data-s="skip">不買了</button><button class="add" data-s="buy">要買</button>` : ""}<button class="del">刪除</button>`);
      $$("[data-s]", o).forEach((b) => once(b, async () => { if (await act("sec-env", { op: "wish_set", id: x.id, state: b.dataset.s }, b.dataset.s === "skip" ? `省下 ${money(x.price)}` : "記好了", o)) fill(); }));
      once($(".del", o), async () => { if (confirm(`刪除「${x.name}」？`) && await act("sec-env", { op: "wish_del", id: x.id }, "刪掉了", o)) fill(); });
    };
    fill();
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
      else if (d.poc) pocSheet(E.pockets.find((x) => x.id === +d.poc));
      else if (d.wk) { const [a, z] = d.wk.split("-").map((x) => `${ym}-${pad(x)}`); listSheet(`${md(a)}–${md(z)}`, daily(TX).filter((t) => t.spent_on >= a && t.spent_on <= z)); }
      else if (b.id === "plan") await planSheet();
      else if (b.id === "pocadd") pocAdd();
      else if (b.id === "wish") wishSheet();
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
