/* Our Diet Journey — a tiny no-build web app for two.
 * All data lives in localStorage on this device. Use Settings → Export/Import
 * to back up or copy data between phones. Weights are stored in kg internally.
 */
(() => {
  "use strict";

  const STORAGE_KEY = "dietJourney.v1";
  const WEIGH_IN_EVERY_DAYS = 14;
  const KG_TO_LB = 2.20462;
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const EMOJIS = ["🦁", "🐻", "🐼", "🦊", "🐯", "🐨", "🐰", "🐱", "🐶", "🦄", "🐸", "🐧", "🌸", "🌻", "⭐", "🔥", "💎", "🍓"];
  const EX_EMOJIS = ["🏃", "🚶", "🤸", "🦵", "🧘", "🚴", "🏊", "🏋️", "💃", "🥊", "⛹️", "🧗", "🤾", "🏓", "🪢"];
  const MOODS = ["😫", "😕", "😐", "🙂", "🤩"];

  const QUOTES = [
    "Small steps every day add up to big changes.",
    "Two hearts, one goal. Let's go!",
    "You don't have to be extreme, just consistent.",
    "Progress, not perfection.",
    "The best project you'll ever work on is you — together.",
    "Sweat now, shine later. ✨",
    "A walk together beats a nap alone.",
    "Every workout is a love letter to your future selves.",
    "Discipline is choosing what you want most over what you want now.",
    "Drink your water, partner! 💧",
    "Slow progress is still progress.",
    "Strong together, stronger every day.",
    "You're one workout away from a good mood.",
    "Don't count the days, make the days count.",
    "Teamwork makes the dream work. 💞",
    "Fall in love with taking care of yourselves.",
    "The scale is just one number. Celebrate the other wins too.",
    "Showing up is half the battle. You showed up!",
  ];

  // ---------------------------------------------------------------- utils
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const todayStr = () => ymd(new Date());
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);
  const fmtDate = (s, opts = { day: "numeric", month: "short" }) => parseYmd(s).toLocaleDateString(undefined, opts);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ---------------------------------------------------------------- state
  function defaultRoutine() {
    const all = [0, 1, 2, 3, 4, 5, 6];
    return [
      { id: uid(), emoji: "🚶", name: "Brisk walk", target: "30 min", days: all },
      { id: uid(), emoji: "🤸", name: "Push-ups", target: "3 × 10", days: [1, 3, 5] },
      { id: uid(), emoji: "🦵", name: "Squats", target: "3 × 15", days: [1, 3, 5] },
      { id: uid(), emoji: "🧘", name: "Plank", target: "60 sec", days: [2, 4, 6] },
      { id: uid(), emoji: "💃", name: "Stretch / yoga", target: "10 min", days: all },
    ];
  }

  function defaultState() {
    return {
      settings: { unit: "kg", theme: "auto", waterGoal: 8 },
      people: [
        { id: "p1", name: "Me", emoji: "🦁", heightCm: null, goalKg: null },
        { id: "p2", name: "Wife", emoji: "🌸", heightCm: null, goalKg: null },
      ],
      weighIns: [], // {id, date, weights: {p1: kg, p2: kg}}
      routines: { p1: defaultRoutine(), p2: defaultRoutine() },
      log: {}, // { "YYYY-MM-DD": { p1: {done: [ids], water: n, mood: i}, p2: {...} } }
      seenBadges: [],
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return migrate(JSON.parse(raw));
    } catch (e) {
      console.warn("Could not load saved data", e);
      return defaultState();
    }
  }

  function migrate(s) {
    const d = defaultState();
    return {
      settings: { ...d.settings, ...(s.settings || {}) },
      people: Array.isArray(s.people) && s.people.length === 2 ? s.people : d.people,
      weighIns: Array.isArray(s.weighIns) ? s.weighIns : [],
      routines: s.routines && s.routines.p1 && s.routines.p2 ? s.routines : d.routines,
      log: s.log || {},
      seenBadges: s.seenBadges || [],
    };
  }

  let state = load();
  const save = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { toast("⚠️ Couldn't save — storage may be full or blocked"); }
  };

  const ui = { tab: "home", person: "p1", date: todayStr() };

  // ---------------------------------------------------------------- units
  const unit = () => state.settings.unit;
  const toDisp = (kg) => (unit() === "lb" ? kg * KG_TO_LB : kg);
  const fromDisp = (v) => (unit() === "lb" ? v / KG_TO_LB : v);
  const fmtW = (kg, digits = 1) => (kg == null || isNaN(kg) ? "—" : `${toDisp(kg).toFixed(digits)} ${unit()}`);
  const fmtDelta = (kg) => {
    if (kg == null || isNaN(kg)) return "—";
    const v = toDisp(Math.abs(kg)).toFixed(1);
    if (Math.abs(kg) < 0.05) return `±0 ${unit()}`;
    return kg < 0 ? `▼ ${v} ${unit()}` : `▲ ${v} ${unit()}`;
  };

  // ---------------------------------------------------------------- derived
  const person = (pid) => state.people.find((p) => p.id === pid);
  const sortedWeighIns = () => [...state.weighIns].sort((a, b) => a.date.localeCompare(b.date));

  function series(pid) {
    return sortedWeighIns().filter((w) => w.weights[pid] != null).map((w) => ({ date: w.date, kg: w.weights[pid] }));
  }

  function personStats(pid) {
    const s = series(pid);
    const p = person(pid);
    const start = s[0]?.kg ?? null;
    const current = s[s.length - 1]?.kg ?? null;
    const prev = s.length > 1 ? s[s.length - 2].kg : null;
    const lost = start != null && current != null ? start - current : null;
    let pct = null;
    if (p.goalKg != null && start != null && current != null && start !== p.goalKg) {
      pct = clamp((start - current) / (start - p.goalKg), 0, 1);
    }
    const bmi = p.heightCm && current ? current / Math.pow(p.heightCm / 100, 2) : null;
    return { start, current, prev, lost, pct, bmi, change: prev != null ? current - prev : null, count: s.length };
  }

  function bmiLabel(b) {
    if (b == null) return "";
    if (b < 18.5) return "Under";
    if (b < 25) return "Healthy";
    if (b < 30) return "Over";
    return "Obese";
  }

  const dayLog = (date, pid) => state.log[date]?.[pid] || { done: [], water: 0, mood: null };
  function setDayLog(date, pid, patch) {
    state.log[date] = state.log[date] || {};
    state.log[date][pid] = { ...dayLog(date, pid), ...patch };
  }
  const scheduledFor = (pid, date) => state.routines[pid].filter((r) => r.days.includes(parseYmd(date).getDay()));

  function dayCompletion(pid, date) {
    const sched = scheduledFor(pid, date);
    if (!sched.length) return { total: 0, done: 0, ratio: null };
    const done = dayLog(date, pid).done.filter((id) => sched.some((r) => r.id === id)).length;
    return { total: sched.length, done, ratio: done / sched.length };
  }

  // Streak: consecutive days with all scheduled exercises done. Rest days (nothing
  // scheduled) don't break it. Today counts if complete, otherwise we start from yesterday.
  function streak(pid) {
    let d = todayStr();
    const t = dayCompletion(pid, d);
    if (t.ratio !== 1) d = addDays(d, -1);
    let n = 0;
    for (let i = 0; i < 1000; i++) {
      const c = dayCompletion(pid, d);
      if (c.ratio === null) { d = addDays(d, -1); continue; } // rest day
      if (c.ratio === 1) { n++; d = addDays(d, -1); } else break;
    }
    return n;
  }

  function bestStreak(pid) {
    const dates = Object.keys(state.log).sort();
    if (!dates.length) return 0;
    let best = 0, cur = 0;
    for (let d = dates[0]; d <= todayStr(); d = addDays(d, 1)) {
      const c = dayCompletion(pid, d);
      if (c.ratio === null) continue;
      if (c.ratio === 1) { cur++; best = Math.max(best, cur); } else cur = 0;
    }
    return best;
  }

  const completedDays = (pid) => Object.keys(state.log).filter((d) => dayCompletion(pid, d).ratio === 1).length;
  const totalExercises = (pid) => Object.values(state.log).reduce((n, l) => n + (l[pid]?.done?.length || 0), 0);
  const hydratedDays = (pid) => Object.values(state.log).filter((l) => (l[pid]?.water || 0) >= state.settings.waterGoal).length;
  const togetherDays = () => Object.keys(state.log).filter((d) => dayCompletion("p1", d).ratio === 1 && dayCompletion("p2", d).ratio === 1).length;

  function journeyStart() {
    const w = sortedWeighIns()[0]?.date;
    const l = Object.keys(state.log).sort()[0];
    return [w, l].filter(Boolean).sort()[0] || null;
  }

  function nextWeighIn() {
    const last = sortedWeighIns().slice(-1)[0];
    if (!last) return { due: todayStr(), days: 0, last: null };
    const due = addDays(last.date, WEIGH_IN_EVERY_DAYS);
    return { due, days: daysBetween(todayStr(), due), last: last.date };
  }

  // ---------------------------------------------------------------- badges
  function badgeDefs(pid) {
    const s = personStats(pid);
    const p = person(pid);
    const lost = s.lost || 0;
    const st = Math.max(streak(pid), bestStreak(pid));
    return [
      { key: "first", emoji: "👣", name: "First Step", desc: "Log your first weigh-in", got: s.count >= 1 },
      { key: "goal", emoji: "🎯", name: "Goal Setter", desc: "Set a goal weight", got: p.goalKg != null },
      { key: "lost1", emoji: "🥉", name: "First Kilo", desc: "Lose 1 kg", got: lost >= 1 },
      { key: "lost3", emoji: "🥈", name: "Three Down", desc: "Lose 3 kg", got: lost >= 3 },
      { key: "lost5", emoji: "🥇", name: "High Five", desc: "Lose 5 kg", got: lost >= 5 },
      { key: "lost10", emoji: "💎", name: "Double Digits", desc: "Lose 10 kg", got: lost >= 10 },
      { key: "half", emoji: "🌗", name: "Halfway There", desc: "50% of the way to goal", got: s.pct != null && s.pct >= 0.5 },
      { key: "goalhit", emoji: "👑", name: "Goal Crushed", desc: "Reach your goal weight", got: s.pct === 1 },
      { key: "consistent", emoji: "📅", name: "Consistent", desc: "Log 4 weigh-ins", got: s.count >= 4 },
      { key: "s3", emoji: "🔥", name: "On Fire", desc: "3-day workout streak", got: st >= 3 },
      { key: "s7", emoji: "⚡", name: "Unstoppable", desc: "7-day workout streak", got: st >= 7 },
      { key: "s30", emoji: "🌟", name: "Legend", desc: "30-day workout streak", got: st >= 30 },
      { key: "ex50", emoji: "💪", name: "Fifty Moves", desc: "Tick off 50 exercises", got: totalExercises(pid) >= 50 },
      { key: "days20", emoji: "🏅", name: "Full Days ×20", desc: "Complete 20 full workout days", got: completedDays(pid) >= 20 },
      { key: "water", emoji: "💧", name: "Hydration Hero", desc: "Hit your water goal 7 days", got: hydratedDays(pid) >= 7 },
    ];
  }

  function teamBadgeDefs() {
    const lost = (personStats("p1").lost || 0) + (personStats("p2").lost || 0);
    const both = state.people.every((p) => personStats(p.id).count > 0);
    return [
      { key: "t-start", emoji: "💑", name: "In It Together", desc: "Both log a weigh-in", got: both },
      { key: "t-day", emoji: "🤝", name: "Power Couple", desc: "Both finish the same day", got: togetherDays() >= 1 },
      { key: "t-week", emoji: "🫶", name: "Sync Week", desc: "Finish together 7 days", got: togetherDays() >= 7 },
      { key: "t-5", emoji: "🍉", name: "Watermelon Club", desc: "5 kg lost combined", got: lost >= 5 },
      { key: "t-10", emoji: "🎳", name: "Strike!", desc: "10 kg lost combined", got: lost >= 10 },
      { key: "t-20", emoji: "🚀", name: "Lift Off", desc: "20 kg lost combined", got: lost >= 20 },
    ];
  }

  function allBadges() {
    const out = [];
    for (const p of state.people) for (const b of badgeDefs(p.id)) out.push({ ...b, id: `${p.id}:${b.key}`, who: p });
    for (const b of teamBadgeDefs()) out.push({ ...b, id: `team:${b.key}`, who: null });
    return out;
  }

  function checkNewBadges() {
    const fresh = allBadges().filter((b) => b.got && !state.seenBadges.includes(b.id));
    if (!fresh.length) return;
    state.seenBadges.push(...fresh.map((b) => b.id));
    save();
    const b = fresh[0];
    const who = b.who ? `${b.who.emoji} ${b.who.name}` : "💞 Team";
    setTimeout(() => {
      toast(`🏆 Badge unlocked: ${b.emoji} ${b.name} — ${who}${fresh.length > 1 ? ` (+${fresh.length - 1} more)` : ""}`, 3500);
      confetti(160);
    }, 250);
  }

  // ---------------------------------------------------------------- effects
  let toastTimer;
  function toast(msg, ms = 2200) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), ms);
  }

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let confettiParts = [], confettiRunning = false;
  function confetti(count = 120, origin) {
    if (reducedMotion()) return;
    const cv = $("#confetti");
    const ctx = cv.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ["#ff7a59", "#ffb347", "#257de0", "#f47230", "#00b894", "#ee7fac", "#f2a600"];
    const ox = origin?.x ?? innerWidth / 2, oy = origin?.y ?? innerHeight / 3;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 8;
      confettiParts.push({
        x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        c: colors[(Math.random() * colors.length) | 0], life: 0,
      });
    }
    if (confettiRunning) return;
    confettiRunning = true;
    const tick = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      confettiParts = confettiParts.filter((p) => p.life < 160 && p.y < innerHeight + 20);
      for (const p of confettiParts) {
        p.life++; p.vy += 0.22; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - p.life / 160);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      }
      if (confettiParts.length) requestAnimationFrame(tick);
      else { confettiRunning = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    };
    requestAnimationFrame(tick);
  }

  function vibrate(ms = 15) { try { navigator.vibrate?.(ms); } catch (_) {} }

  // ---------------------------------------------------------------- theme
  function applyTheme() {
    const t = state.settings.theme;
    if (t === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
    const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    $("#theme-toggle").textContent = dark ? "☀️" : "🌙";
  }

  // ---------------------------------------------------------------- render: shared bits
  const pcStyle = (pid) => `--pc: var(--${pid})`;

  function ring(pct, pid, label) {
    const r = 42, c = 2 * Math.PI * r;
    const off = c * (1 - (pct ?? 0));
    return `<svg class="ring" viewBox="0 0 104 104" style="${pcStyle(pid)}" role="img" aria-label="${label}">
      <circle class="track" cx="52" cy="52" r="${r}"></circle>
      <circle class="bar" cx="52" cy="52" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-target="${off}" transform="rotate(-90 52 52)"></circle>
      <text x="52" y="52" text-anchor="middle" dominant-baseline="central" font-size="${pct == null ? 13 : 22}">${pct == null ? "Set goal" : Math.round(pct * 100) + "%"}</text>
    </svg>`;
  }

  function animateRings(root) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.querySelectorAll(".ring .bar").forEach((el) => el.setAttribute("stroke-dashoffset", el.dataset.target));
      root.querySelectorAll("[data-width]").forEach((el) => (el.style.width = el.dataset.width));
    }));
  }

  // Animated count-up for numbers marked with data-count.
  function countUp(root) {
    if (reducedMotion()) return;
    root.querySelectorAll("[data-count]").forEach((el) => {
      const end = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 1), suffix = el.dataset.suffix || "";
      const t0 = performance.now(), dur = 900;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = (end * e).toFixed(dec) + suffix;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // ---------------------------------------------------------------- chart
  function chartSVG() {
    const ss = state.people.map((p) => ({ p, pts: series(p.id) }));
    const all = ss.flatMap((s) => s.pts);
    if (!all.length) {
      return `<div class="empty"><span class="e">📈</span>Your progress chart appears after the first weigh-in.</div>`;
    }
    const W = clamp(($("#view")?.clientWidth || 640) - 66, 280, 900), H = W < 500 ? 220 : 280, m = { t: 16, r: 54, b: 28, l: 40 };
    const dates = [...new Set(all.map((d) => d.date))].sort();
    let d0 = parseYmd(dates[0]).getTime(), d1 = parseYmd(dates[dates.length - 1]).getTime();
    if (d0 === d1) { d0 -= 7 * 864e5; d1 += 7 * 864e5; }
    const vals = all.map((d) => toDisp(d.kg));
    state.people.forEach((p) => p.goalKg != null && vals.push(toDisp(p.goalKg)));
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const padY = Math.max(1, (hi - lo) * 0.12); lo = Math.floor(lo - padY); hi = Math.ceil(hi + padY);
    const x = (ds) => m.l + ((parseYmd(ds).getTime() - d0) / (d1 - d0)) * (W - m.l - m.r);
    const y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);

    // nice y ticks
    const span = hi - lo, rawStep = span / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const step = [1, 2, 5, 10].map((k) => k * mag).find((s) => s >= rawStep) || rawStep;
    let grid = "";
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      grid += `<line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis-label" x="${m.l - 8}" y="${y(v)}" text-anchor="end" dominant-baseline="central">${+v.toFixed(1)}</text>`;
    }
    // x ticks: up to 6 dates
    const maxT = W < 500 ? 4 : 7;
    const xt = dates.length <= maxT ? dates : dates.filter((_, i) => i % Math.ceil(dates.length / maxT) === 0);
    const xticks = xt.map((d) => `<text class="axis-label" x="${x(d)}" y="${H - 8}" text-anchor="middle">${fmtDate(d)}</text>`).join("");

    let goals = "", lines = "", dots = "", labels = "";
    const lastYs = [];
    ss.forEach(({ p, pts }) => {
      const col = `var(--${p.id})`;
      if (p.goalKg != null) {
        goals += `<line class="goal" stroke="${col}" x1="${m.l}" x2="${W - m.r}" y1="${y(toDisp(p.goalKg))}" y2="${y(toDisp(p.goalKg))}"/>`;
      }
      if (!pts.length) return;
      const d = pts.map((pt, i) => `${i ? "L" : "M"}${x(pt.date).toFixed(1)},${y(toDisp(pt.kg)).toFixed(1)}`).join("");
      lines += `<path class="series" stroke="${col}" d="${d}" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.2s ease forwards"/>`;
      dots += pts.map((pt) => `<circle class="dot" fill="${col}" cx="${x(pt.date)}" cy="${y(toDisp(pt.kg))}" r="5"/>`).join("");
      const last = pts[pts.length - 1];
      lastYs.push({ p, y: y(toDisp(last.kg)), x: x(last.date) });
    });
    // direct labels at line ends, nudged apart if they collide
    lastYs.sort((a, b) => a.y - b.y);
    if (lastYs.length === 2 && lastYs[1].y - lastYs[0].y < 16) { lastYs[0].y -= 8; lastYs[1].y += 8; }
    labels = lastYs.map((l) => `<text class="axis-label" style="fill:var(--text);font-weight:800;font-size:12px" x="${l.x + 9}" y="${l.y}" dominant-baseline="central">${esc(l.p.name)}</text>`).join("");

    const legend = state.people.map((p) => `<span><span class="sw" style="background:var(--${p.id})"></span>${esc(p.emoji)} ${esc(p.name)}</span>`).join("") +
      (state.people.some((p) => p.goalKg != null) ? `<span class="muted"><span class="sw dash" style="border-color:var(--muted)"></span>Goal</span>` : "");

    return `<div class="legend">${legend}</div>
      <div class="chart-wrap" id="chart">
        <style>@keyframes draw{to{stroke-dashoffset:0}}</style>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight over time for both of you">
          ${grid}${xticks}${goals}${lines}
          <line class="crosshair" id="xh" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" style="opacity:0"/>
          ${dots}${labels}
          <rect id="hit" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent"/>
        </svg>
        <div class="tooltip" id="tt"></div>
      </div>
      <script type="application/json" id="chart-meta">${JSON.stringify({ W, dates, xs: dates.map(x) })}</script>`;
  }

  function wireChart(root) {
    const wrap = root.querySelector("#chart");
    if (!wrap) return;
    const meta = JSON.parse(root.querySelector("#chart-meta").textContent);
    const svg = wrap.querySelector("svg"), tt = wrap.querySelector("#tt"), xh = wrap.querySelector("#xh");
    const move = (ev) => {
      const pt = ev.touches ? ev.touches[0] : ev;
      const r = svg.getBoundingClientRect();
      const sx = ((pt.clientX - r.left) / r.width) * meta.W;
      let bi = 0;
      meta.xs.forEach((xx, i) => { if (Math.abs(xx - sx) < Math.abs(meta.xs[bi] - sx)) bi = i; });
      const date = meta.dates[bi];
      const w = state.weighIns.find((wi) => wi.date === date);
      xh.setAttribute("x1", meta.xs[bi]); xh.setAttribute("x2", meta.xs[bi]); xh.style.opacity = 1;
      tt.innerHTML = `<div style="margin-bottom:4px">${fmtDate(date, { day: "numeric", month: "short", year: "numeric" })}</div>` +
        state.people.map((p) => `<div><span class="sw" style="background:var(--${p.id})"></span>${esc(p.name)}: ${fmtW(w?.weights[p.id])}</div>`).join("");
      tt.style.left = `${clamp((meta.xs[bi] / meta.W) * r.width, 70, r.width - 70)}px`;
      tt.style.top = `30px`;
      tt.style.opacity = 1;
    };
    const leave = () => { tt.style.opacity = 0; xh.style.opacity = 0; };
    const hit = svg.querySelector("#hit");
    hit.addEventListener("mousemove", move);
    hit.addEventListener("touchstart", move, { passive: true });
    hit.addEventListener("touchmove", move, { passive: true });
    hit.addEventListener("mouseleave", leave);
    hit.addEventListener("touchend", () => setTimeout(leave, 1500));
  }

  // ---------------------------------------------------------------- views
  function viewHome() {
    const nw = nextWeighIn();
    const quote = QUOTES[Math.floor(Date.now() / 864e5) % QUOTES.length];
    const hour = new Date().getHours();
    const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    const names = state.people.map((p) => esc(p.name)).join(" & ");

    let cd;
    if (!nw.last) cd = { big: "👋", title: "Let's start!", sub: "Log your first weigh-in to begin the journey." };
    else if (nw.days > 0) cd = { big: nw.days, title: `day${nw.days === 1 ? "" : "s"} until weigh-in`, sub: `Next weigh-in on ${fmtDate(nw.due, { weekday: "long", day: "numeric", month: "short" })}` };
    else if (nw.days === 0) cd = { big: "⚖️", title: "Weigh-in day!", sub: "Step on the scale and log it 🎉", due: true };
    else cd = { big: "⏰", title: `Weigh-in ${-nw.days} day${nw.days === -1 ? "" : "s"} overdue`, sub: "No pressure — just log it when you can.", due: true };

    const personCards = state.people.map((p) => {
      const s = personStats(p.id);
      const today = dayCompletion(p.id, todayStr());
      const st = streak(p.id);
      return `<div class="card person ${p.id}" style="${pcStyle(p.id)}">
        <div class="person-head">
          <div class="avatar">${esc(p.emoji)}</div>
          <div><div class="person-name">${esc(p.name)}</div>
          <div class="small muted">${p.goalKg != null ? `Goal ${fmtW(p.goalKg)}` : `<a href="#" data-goto="settings">Set a goal →</a>`}</div></div>
          <span class="spacer"></span>
          <span class="pill" title="Workout streak">🔥 ${st}</span>
        </div>
        <div class="person-body">
          ${ring(s.pct, p.id, `${esc(p.name)} progress to goal`)}
          <div class="stats">
            <div class="stat"><div class="v">${fmtW(s.current)}</div><div class="l">Now</div></div>
            <div class="stat"><div class="v ${s.lost > 0 ? "delta-down" : ""}">${s.lost != null ? (s.lost >= 0 ? "" : "+") + toDisp(Math.abs(s.lost)).toFixed(1) : "—"}</div><div class="l">${s.lost != null && s.lost < 0 ? "Gained" : "Lost"} ${unit()}</div></div>
            <div class="stat"><div class="v ${s.change < 0 ? "delta-down" : s.change > 0 ? "delta-up" : ""}" style="font-size:15px">${fmtDelta(s.change)}</div><div class="l">Last 2 wks</div></div>
            <div class="stat"><div class="v" style="font-size:15px">${s.bmi ? s.bmi.toFixed(1) : "—"}</div><div class="l">BMI ${s.bmi ? "· " + bmiLabel(s.bmi) : ""}</div></div>
          </div>
        </div>
        <div style="margin-top:12px">
          <div class="row small" style="margin-bottom:4px"><b>Today's workout</b><span class="spacer"></span><span class="muted">${today.total ? `${today.done}/${today.total}` : "Rest day 😴"}</span></div>
          <div class="progress"><div style="width:0" data-width="${today.total ? (today.ratio * 100).toFixed(0) : 100}%"></div></div>
        </div>
      </div>`;
    }).join("");

    // team card
    const totalLost = state.people.reduce((n, p) => n + Math.max(0, personStats(p.id).lost || 0), 0);
    const eqs = [
      { kg: 7.26, e: "🎳", n: "bowling ball" },
      { kg: 5, e: "🍉", n: "watermelon" },
      { kg: 4.5, e: "🐈", n: "house cat" },
      { kg: 1, e: "🍍", n: "pineapple" },
      { kg: 0.25, e: "🧈", n: "block of butter", pl: "blocks of butter" },
    ];
    const eq = eqs.find((q) => totalLost / q.kg >= 1) || eqs[eqs.length - 1];
    const cnt = Math.floor(totalLost / eq.kg);
    const together = togetherDays();

    return `
      <div class="grid">
        <div class="card hero">
          <div class="small">${greet}, ${names}!</div>
          <div class="quote">“${esc(quote)}”</div>
        </div>
        <div class="card countdown ${cd.due ? "due" : ""}">
          <div class="big">${cd.big}</div>
          <div style="flex:1"><h3 style="margin:0">${cd.title}</h3><div class="small muted">${cd.sub}</div></div>
          <button class="btn sm" data-goto="weigh">Log ⚖️</button>
        </div>
        <div class="grid grid-2">${personCards}</div>
        <div class="card team">
          <h2>💞 Team total</h2>
          <div class="row">
            <div><div class="big-num"><span data-count="${toDisp(totalLost)}">${toDisp(totalLost).toFixed(1)}</span> ${unit()}</div><div class="small muted">lost together</div></div>
            <span class="spacer"></span>
            <div style="text-align:right"><div class="big-num" style="color:var(--good)"><span data-count="${together}" data-dec="0">${together}</span></div><div class="small muted">days you both crushed it</div></div>
          </div>
          <div class="fun-eq" style="margin-top:10px">
            ${totalLost >= 0.25 ? `That's about <b>${cnt} ${cnt === 1 ? eq.n : eq.pl || eq.n + "s"}</b> gone! <div class="emoji-row">${eq.e.repeat(Math.min(cnt, 30))}</div>` : `<span class="muted">Your combined progress will show up here — as watermelons 🍉</span>`}
          </div>
        </div>
        <div class="card">
          <h2>📈 Weight over time</h2>
          ${chartSVG()}
        </div>
      </div>`;
  }

  function viewWeigh() {
    const ws = sortedWeighIns();
    const existing = ws.find((w) => w.date === ui.date);
    const nw = nextWeighIn();
    const inputs = state.people.map((p) => {
      const v = existing?.weights[p.id];
      const last = series(p.id).slice(-1)[0];
      return `<label class="field" style="${pcStyle(p.id)}">
        <span>${esc(p.emoji)} ${esc(p.name)} ${last ? `<span class="muted" style="font-weight:600">· last ${fmtW(last.kg)}</span>` : ""}</span>
        <div class="weight-input"><input type="number" inputmode="decimal" step="0.1" min="20" max="400" name="${p.id}" placeholder="${last ? toDisp(last.kg).toFixed(1) : "0.0"}" value="${v != null ? toDisp(v).toFixed(1) : ""}"/><span class="unit">${unit()}</span></div>
      </label>`;
    }).join("");

    const rows = [...ws].reverse().map((w, i, arr) => {
      const prev = arr[i + 1];
      const cells = state.people.map((p) => {
        const v = w.weights[p.id];
        const pv = prev?.weights[p.id];
        const d = v != null && pv != null ? v - pv : null;
        return `<td class="num">${fmtW(v)}</td><td class="num small ${d < 0 ? "delta-down" : d > 0 ? "delta-up" : "muted"}">${d != null ? fmtDelta(d) : ""}</td>`;
      }).join("");
      return `<tr><td>${fmtDate(w.date, { day: "numeric", month: "short", year: "numeric" })}</td>${cells}<td><button class="x-btn" data-del-weigh="${w.id}" title="Delete">✕</button></td></tr>`;
    }).join("");

    return `
      <div class="grid">
        <div class="card">
          <h2>⚖️ Log a weigh-in</h2>
          <p class="small muted" style="margin-top:-4px">We weigh in every 2 weeks. ${nw.last ? `Next one due <b>${fmtDate(nw.due, { weekday: "short", day: "numeric", month: "short" })}</b>.` : "This first one sets your starting point!"}</p>
          <form id="weigh-form" class="grid">
            <label class="field">Date<input type="date" name="date" value="${ui.date}" max="${todayStr()}"/></label>
            <div class="grid grid-2">${inputs}</div>
            <button class="btn block" type="submit">${existing ? "Update" : "Save"} weigh-in ✨</button>
          </form>
        </div>
        <div class="card">
          <h2>📜 History</h2>
          ${ws.length ? `<div class="table-scroll"><table>
            <thead><tr><th>Date</th>${state.people.map((p) => `<th class="num">${esc(p.emoji)} ${esc(p.name)}</th><th class="num">Δ</th>`).join("")}<th></th></tr></thead>
            <tbody>${rows}</tbody></table></div>` : `<div class="empty"><span class="e">🗓️</span>No weigh-ins yet.</div>`}
        </div>
        <div class="card"><h2>📈 Chart</h2>${chartSVG()}</div>
      </div>`;
  }

  function heatmap(date) {
    // 5 weeks ending this week, both partners shown as split halves
    const today = todayStr();
    const end = addDays(today, 6 - parseYmd(today).getDay());
    const start = addDays(end, -34);
    let cells = DOW.map((d) => `<div class="dow">${d[0]}</div>`).join("");
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const halves = state.people.map((p) => {
        const c = dayCompletion(p.id, d);
        const a = c.ratio === null ? 0.12 : 0.12 + c.ratio * 0.88;
        return `<span style="background:color-mix(in srgb, var(--${p.id}) ${Math.round(a * 100)}%, transparent)"></span>`;
      }).join("");
      const cls = ["cell", d === today && "today", d > today && "future", d === date && "sel"].filter(Boolean).join(" ");
      cells += `<button class="${cls}" ${d > today ? "disabled" : `data-pick-date="${d}"`} title="${fmtDate(d, { weekday: "short", day: "numeric", month: "short" })}"><div class="halves">${halves}</div><b>${parseYmd(d).getDate()}</b></button>`;
    }
    return `<div class="heat">${cells}</div>
      <div class="legend small" style="margin-top:8px">${state.people.map((p) => `<span><span class="sw" style="background:var(--${p.id});height:10px;width:10px;border-radius:3px"></span>${esc(p.name)} (${p.id === "p1" ? "left" : "right"})</span>`).join("")}<span class="muted">Darker = more done</span></div>`;
  }

  function viewWorkout() {
    const pid = ui.person, p = person(pid), date = ui.date;
    const sched = scheduledFor(pid, date);
    const log = dayLog(date, pid);
    const comp = dayCompletion(pid, date);
    const isToday = date === todayStr();

    const seg = state.people.map((pp) => `<button style="${pcStyle(pp.id)}" class="${pp.id === pid ? "active" : ""}" data-person="${pp.id}">${esc(pp.emoji)} ${esc(pp.name)}</button>`).join("");

    const list = sched.length ? sched.map((r) => {
      const done = log.done.includes(r.id);
      return `<button class="exercise ${done ? "done" : ""}" data-toggle-ex="${r.id}">
        <span class="ex-emoji">${esc(r.emoji)}</span>
        <span><div class="ex-name">${esc(r.name)}</div><div class="ex-target">${esc(r.target)}</div></span>
        <span class="check">${done ? "✓" : ""}</span>
      </button>`;
    }).join("") : `<div class="empty"><span class="e">😴</span>Rest day! Nothing scheduled. Recover well.</div>`;

    const water = Array.from({ length: state.settings.waterGoal }, (_, i) => `<button class="glass ${i < log.water ? "full" : ""}" data-water="${i + 1}" aria-label="${i + 1} glasses"></button>`).join("");
    const mood = MOODS.map((m, i) => `<button class="${log.mood === i ? "active" : ""}" data-mood="${i}" aria-label="mood ${i + 1}">${m}</button>`).join("");

    const routineRows = state.routines[pid].map((r) => `<div class="routine-item">
        <span style="font-size:22px">${esc(r.emoji)}</span>
        <div style="flex:1;min-width:0"><div style="font-weight:800">${esc(r.name)} <span class="muted small">${esc(r.target)}</span></div>
          <div class="day-chips" style="margin-top:4px">${DOW.map((d, i) => `<button class="day-chip ${r.days.includes(i) ? "on" : ""}" data-day-toggle="${r.id}:${i}">${d}</button>`).join("")}</div></div>
        <button class="x-btn" data-del-ex="${r.id}" title="Remove">✕</button>
      </div>`).join("");

    return `
      <div class="grid" style="${pcStyle(pid)}">
        <div class="seg">${seg}</div>
        <div class="card">
          <div class="date-nav">
            <button class="icon-btn" data-shift-day="-1" aria-label="Previous day">‹</button>
            <div class="date-label">${isToday ? "Today" : fmtDate(date, { weekday: "long" })}<div class="small muted">${fmtDate(date, { day: "numeric", month: "long", year: "numeric" })}</div></div>
            <button class="icon-btn" data-shift-day="1" ${isToday ? "disabled style='opacity:.3'" : ""} aria-label="Next day">›</button>
          </div>
          <div style="margin:14px 0 12px">
            <div class="row small" style="margin-bottom:4px"><b>${comp.total ? (comp.ratio === 1 ? "All done! 🎉" : `${comp.done} of ${comp.total} done`) : "Rest day"}</b><span class="spacer"></span><span class="pill">🔥 ${streak(pid)} day streak</span></div>
            <div class="progress"><div style="width:${comp.total ? comp.ratio * 100 : 0}%"></div></div>
          </div>
          <div class="exercise-list">${list}</div>
        </div>
        <div class="grid grid-2">
          <div class="card">
            <h2>💧 Water <span class="muted small" style="font-weight:700">${log.water}/${state.settings.waterGoal} glasses</span></h2>
            <div class="water">${water}</div>
          </div>
          <div class="card">
            <h2>😊 How do you feel?</h2>
            <div class="mood">${mood}</div>
          </div>
        </div>
        <div class="card">
          <h2>📆 Last 5 weeks</h2>
          ${heatmap(date)}
        </div>
        <div class="card">
          <h2>🛠️ ${esc(p.name)}'s routine</h2>
          <p class="small muted" style="margin-top:-4px">Tap the days to choose when each exercise happens.</p>
          ${routineRows || `<div class="empty">No exercises yet — add one below.</div>`}
          <form id="ex-form" class="routine-add">
            <select name="emoji" aria-label="Emoji">${EX_EMOJIS.map((e) => `<option>${e}</option>`).join("")}</select>
            <input type="text" name="name" placeholder="Exercise (e.g. Jumping jacks)" required maxlength="40"/>
            <input type="text" name="target" placeholder="Target (3 × 20)" maxlength="20"/>
            <button class="btn" type="submit">Add</button>
          </form>
        </div>
      </div>`;
  }

  function viewBadges() {
    const all = allBadges();
    const got = all.filter((b) => b.got).length;
    const section = (title, items, pid) => `
      <div class="section-title">${title} · ${items.filter((b) => b.got).length}/${items.length}</div>
      <div class="badges" ${pid ? `style="${pcStyle(pid)}"` : ""}>${items.map((b) => `
        <div class="badge ${b.got ? "unlocked" : "locked"}">
          <span class="b-emoji">${b.emoji}</span>
          <div class="b-name">${b.name}</div>
          <div class="b-desc">${b.desc}</div>
        </div>`).join("")}</div>`;
    return `
      <div class="card hero">
        <div class="small">Trophy cabinet</div>
        <div class="quote">${got} of ${all.length} badges unlocked 🏆</div>
        <div class="progress" style="background:rgba(255,255,255,.3);margin-top:6px"><div style="width:0;background:#fff" data-width="${(got / all.length) * 100}%"></div></div>
      </div>
      ${section("💞 Team", all.filter((b) => !b.who))}
      ${state.people.map((p) => section(`${esc(p.emoji)} ${esc(p.name)}`, all.filter((b) => b.who?.id === p.id), p.id)).join("")}`;
  }

  function viewSettings() {
    const people = state.people.map((p) => `
      <div class="card" style="${pcStyle(p.id)}">
        <h2><span class="avatar" style="width:38px;height:38px;font-size:20px">${esc(p.emoji)}</span> ${esc(p.name)}</h2>
        <form class="grid person-form" data-pid="${p.id}">
          <label class="field">Name<input type="text" name="name" value="${esc(p.name)}" maxlength="20"/></label>
          <div class="field" style="font-size:13px;font-weight:800;color:var(--muted)">Avatar
            <div class="emoji-pick">${EMOJIS.map((e) => `<button type="button" class="${e === p.emoji ? "active" : ""}" data-emoji="${p.id}:${e}">${e}</button>`).join("")}</div>
          </div>
          <div class="grid grid-2">
            <label class="field">Height (cm)<input type="number" name="heightCm" inputmode="decimal" min="100" max="250" value="${p.heightCm ?? ""}" placeholder="e.g. 165"/></label>
            <label class="field">Goal weight (${unit()})<input type="number" name="goalKg" step="0.1" inputmode="decimal" value="${p.goalKg != null ? toDisp(p.goalKg).toFixed(1) : ""}" placeholder="e.g. ${unit() === "kg" ? "60" : "130"}"/></label>
          </div>
          <button class="btn" type="submit">Save ${esc(p.name)}</button>
        </form>
      </div>`).join("");

    return `
      <div class="grid">
        <div class="grid grid-2">${people}</div>
        <div class="card">
          <h2>🎛️ Preferences</h2>
          <div class="grid grid-2">
            <label class="field">Units<select id="unit-sel"><option value="kg" ${unit() === "kg" ? "selected" : ""}>Kilograms (kg)</option><option value="lb" ${unit() === "lb" ? "selected" : ""}>Pounds (lb)</option></select></label>
            <label class="field">Theme<select id="theme-sel">${["auto", "light", "dark"].map((t) => `<option value="${t}" ${state.settings.theme === t ? "selected" : ""}>${t[0].toUpperCase() + t.slice(1)}</option>`).join("")}</select></label>
            <label class="field">Daily water goal (glasses)<input type="number" id="water-goal" min="1" max="16" value="${state.settings.waterGoal}"/></label>
          </div>
        </div>
        <div class="card">
          <h2>💾 Backup & sync</h2>
          <p class="small muted" style="margin-top:-4px">Your data is saved on this device only. Export a backup file and import it on the other phone to keep both in sync.</p>
          <div class="row">
            <button class="btn" id="export-btn">⬇️ Export backup</button>
            <label class="btn ghost" style="display:inline-block">⬆️ Import backup<input type="file" id="import-file" accept="application/json,.json" hidden/></label>
            <span class="spacer"></span>
            <button class="btn danger sm" id="reset-btn">Reset everything</button>
          </div>
        </div>
        <p class="small muted" style="text-align:center">Made with 💞 for the two of you. BMI is a rough guide only.</p>
      </div>`;
  }

  // ---------------------------------------------------------------- render
  function render(opts = {}) {
    const view = $("#view");
    const scroll = window.scrollY;
    const fn = { home: viewHome, weigh: viewWeigh, workout: viewWorkout, badges: viewBadges, settings: viewSettings }[ui.tab];
    view.innerHTML = fn();
    if (opts.animate) { view.classList.remove("view-enter"); void view.offsetWidth; view.classList.add("view-enter"); window.scrollTo(0, 0); }
    else window.scrollTo(0, scroll);
    document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === ui.tab));

    const start = journeyStart();
    $("#day-count").textContent = start ? `Day ${daysBetween(start, todayStr()) + 1} of our journey` : "Starting today ✨";
    $("#app-title").textContent = `${state.people[0].name} & ${state.people[1].name}`;

    animateRings(view);
    if (opts.animate) countUp(view);
    wireChart(view);
  }

  function goto(tab) {
    ui.tab = tab;
    if (tab === "weigh" || tab === "workout") ui.date = todayStr();
    location.hash = tab;
    render({ animate: true });
  }

  // ---------------------------------------------------------------- events
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, a, [data-goto]");
    if (!t) return;
    const ds = t.dataset;

    if (ds.tab) return goto(ds.tab);
    if (ds.goto) { e.preventDefault(); return goto(ds.goto); }

    if (ds.person) { ui.person = ds.person; return render(); }
    if (ds.shiftDay) {
      const nd = addDays(ui.date, +ds.shiftDay);
      if (nd <= todayStr()) { ui.date = nd; render(); }
      return;
    }
    if (ds.pickDate) { ui.date = ds.pickDate; return render(); }

    if (ds.toggleEx) {
      const pid = ui.person, date = ui.date;
      const log = dayLog(date, pid);
      const before = dayCompletion(pid, date).ratio;
      const done = log.done.includes(ds.toggleEx) ? log.done.filter((x) => x !== ds.toggleEx) : [...log.done, ds.toggleEx];
      setDayLog(date, pid, { done });
      save();
      vibrate();
      const after = dayCompletion(pid, date).ratio;
      const r = t.getBoundingClientRect();
      render();
      const el = document.querySelector(`[data-toggle-ex="${ds.toggleEx}"]`);
      el?.classList.add("pop");
      if (after === 1 && before !== 1) {
        confetti(180);
        const other = state.people.find((p) => p.id !== pid);
        const bothDone = dayCompletion(other.id, date).ratio === 1;
        toast(bothDone ? "💞 You BOTH finished today — power couple!" : `🎉 All done, ${person(pid).name}! Nudge ${other.name} 😉`, 3000);
      } else if (done.length > log.done.length) {
        confetti(18, { x: r.right - 30, y: r.top + r.height / 2 });
      }
      return checkNewBadges();
    }

    if (ds.water) {
      const log = dayLog(ui.date, ui.person);
      const n = +ds.water;
      const water = log.water === n ? n - 1 : n;
      setDayLog(ui.date, ui.person, { water });
      save(); vibrate(10); render();
      if (water === state.settings.waterGoal && log.water < water) { toast("💧 Water goal reached! Hydration hero!"); confetti(60); }
      return checkNewBadges();
    }
    if (ds.mood) {
      const log = dayLog(ui.date, ui.person);
      setDayLog(ui.date, ui.person, { mood: log.mood === +ds.mood ? null : +ds.mood });
      save(); return render();
    }
    if (ds.dayToggle) {
      const [rid, d] = ds.dayToggle.split(":");
      const r = state.routines[ui.person].find((x) => x.id === rid);
      const day = +d;
      r.days = r.days.includes(day) ? r.days.filter((x) => x !== day) : [...r.days, day].sort();
      save(); return render();
    }
    if (ds.delEx) {
      const r = state.routines[ui.person].find((x) => x.id === ds.delEx);
      if (!confirm(`Remove "${r.name}" from the routine?`)) return;
      state.routines[ui.person] = state.routines[ui.person].filter((x) => x.id !== ds.delEx);
      save(); return render();
    }
    if (ds.delWeigh) {
      const w = state.weighIns.find((x) => x.id === ds.delWeigh);
      if (!confirm(`Delete the weigh-in from ${fmtDate(w.date, { day: "numeric", month: "short", year: "numeric" })}?`)) return;
      state.weighIns = state.weighIns.filter((x) => x.id !== ds.delWeigh);
      save(); toast("Deleted"); return render();
    }
    if (ds.emoji) {
      const [pid, em] = ds.emoji.split(":");
      person(pid).emoji = em;
      save(); vibrate(); return render();
    }

    if (t.id === "theme-toggle") {
      const dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && matchMedia("(prefers-color-scheme: dark)").matches);
      state.settings.theme = dark ? "light" : "dark";
      save(); applyTheme(); return render();
    }
    if (t.id === "export-btn") {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `diet-journey-${todayStr()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return toast("⬇️ Backup downloaded");
    }
    if (t.id === "reset-btn") {
      if (!confirm("Erase ALL data on this device? Export a backup first if you want to keep it.")) return;
      if (!confirm("Really sure? This can't be undone.")) return;
      state = defaultState(); save(); applyTheme(); toast("Fresh start ✨"); return goto("home");
    }
  });

  document.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const fd = new FormData(f);

    if (f.id === "weigh-form") {
      const date = fd.get("date") || todayStr();
      const weights = {};
      for (const p of state.people) {
        const v = parseFloat(fd.get(p.id));
        if (!isNaN(v) && v > 0) weights[p.id] = Math.round(fromDisp(v) * 100) / 100;
      }
      if (!Object.keys(weights).length) return toast("Enter at least one weight 🙂");
      const ex = state.weighIns.find((w) => w.date === date);
      const prevStats = Object.fromEntries(state.people.map((p) => [p.id, personStats(p.id).current]));
      if (ex) ex.weights = { ...ex.weights, ...weights };
      else state.weighIns.push({ id: uid(), date, weights });
      save();
      ui.date = date;
      const msgs = state.people.filter((p) => weights[p.id] != null && prevStats[p.id] != null).map((p) => {
        const d = weights[p.id] - prevStats[p.id];
        return d < 0 ? `${p.name} ${fmtDelta(d)} 🎉` : `${p.name} ${fmtDelta(d)}`;
      });
      const anyLoss = state.people.some((p) => weights[p.id] != null && prevStats[p.id] != null && weights[p.id] < prevStats[p.id]);
      toast(msgs.length ? msgs.join(" · ") : "Weigh-in saved! The journey begins 🚀", 3200);
      if (anyLoss || !msgs.length) confetti(anyLoss ? 200 : 120);
      render();
      return checkNewBadges();
    }

    if (f.id === "ex-form") {
      const name = String(fd.get("name") || "").trim();
      if (!name) return;
      const all = [0, 1, 2, 3, 4, 5, 6];
      state.routines[ui.person].push({ id: uid(), emoji: fd.get("emoji"), name, target: String(fd.get("target") || "").trim(), days: all });
      save(); toast(`Added ${name} 💪`); return render();
    }

    if (f.classList.contains("person-form")) {
      const p = person(f.dataset.pid);
      const name = String(fd.get("name") || "").trim();
      if (name) p.name = name;
      const h = parseFloat(fd.get("heightCm"));
      p.heightCm = isNaN(h) ? null : h;
      const g = parseFloat(fd.get("goalKg"));
      p.goalKg = isNaN(g) ? null : Math.round(fromDisp(g) * 100) / 100;
      save(); toast(`Saved ${p.name} ✅`); render();
      return checkNewBadges();
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "unit-sel") { state.settings.unit = t.value; save(); return render(); }
    if (t.id === "theme-sel") { state.settings.theme = t.value; save(); applyTheme(); return render(); }
    if (t.id === "water-goal") { state.settings.waterGoal = clamp(parseInt(t.value) || 8, 1, 16); save(); return render(); }
    if (t.name === "date" && t.closest("#weigh-form")) { ui.date = t.value || todayStr(); return render(); }
    if (t.id === "import-file" && t.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data.people || !data.weighIns) throw new Error("bad file");
          if (!confirm("Replace the data on this device with the backup?")) return;
          state = migrate(data); save(); applyTheme(); toast("⬆️ Backup imported!"); confetti(80); render();
        } catch (_) { toast("⚠️ That doesn't look like a Diet Journey backup"); }
      };
      reader.readAsText(t.files[0]);
    }
  });

  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => $("#chart") && render(), 200); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (h && h !== ui.tab && ["home", "weigh", "workout", "badges", "settings"].includes(h)) { ui.tab = h; render({ animate: true }); }
  });

  // ---------------------------------------------------------------- boot
  const initial = location.hash.slice(1);
  if (["home", "weigh", "workout", "badges", "settings"].includes(initial)) ui.tab = initial;
  applyTheme();
  render({ animate: true });
  // Mark already-earned badges as seen on first load so we don't spam celebrations.
  if (!state.seenBadges.length) { state.seenBadges = allBadges().filter((b) => b.got).map((b) => b.id); save(); }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
