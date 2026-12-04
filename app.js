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
  const fmtN = (n) => Math.round(n).toLocaleString();
  // "Muhammad Haris Haikal" -> "Haris", "Nur Aina Sofea" -> "Aina" (skips common name prefixes)
  const NAME_PREFIX = /^(muhammad|muhamad|mohd|mohamad|mohammad|mohamed|muhd|md|nur|nurul|siti|ahmad|abdul|abd|wan|nik|syed|sharifah|tengku|che|mr|mrs|ms|dr)$/i;
  function shortName(n) {
    const w = String(n).trim().split(/\s+/);
    const pick = w.length > 1 && NAME_PREFIX.test(w[0]) ? w[1] : w[0];
    return pick.length > 9 ? pick.slice(0, 8) + "…" : pick;
  }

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
      settings: { unit: "kg", theme: "auto", waterGoal: 8, gymTime: "early" },
      people: [
        { id: "p1", name: "Me", emoji: "🦁", heightCm: null, goalKg: null, sex: "m", age: null, activity: "light", paceKg: 0.5, special: "none" },
        { id: "p2", name: "Wife", emoji: "🌸", heightCm: null, goalKg: null, sex: "f", age: null, activity: "light", paceKg: 0.5, special: "none" },
      ],
      weighIns: [], // {id, date, weights: {p1: kg, p2: kg}}
      routines: { p1: defaultRoutine(), p2: defaultRoutine() },
      log: {}, // { "YYYY-MM-DD": { p1: {done: [ids], water: n, mood: i}, p2: {...} } }
      program: { p1: defaultProgram(), p2: defaultProgram() },
      food: {}, // { "YYYY-MM-DD": { p1: [ {id, meal, name, serving, qty, kcal, p, c, f, fib, sug, est} ] } }
      seenBadges: [],
    };
  }

  function mondayOf(date) { const dow = parseYmd(date).getDay(); return addDays(date, dow === 0 ? -6 : 1 - dow); }
  const defaultProgram = () => ({ on: true, start: todayStr(), adjust: 0, restDays: 1, lowImpact: null, seenLevel: null });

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
      people: Array.isArray(s.people) && s.people.length === 2 ? s.people.map((p, i) => ({ ...d.people[i], ...p })) : d.people,
      weighIns: Array.isArray(s.weighIns) ? s.weighIns : [],
      routines: s.routines && s.routines.p1 && s.routines.p2 ? s.routines : d.routines,
      log: s.log || {},
      food: s.food || {},
      program: { p1: { ...defaultProgram(), ...(s.program?.p1 || {}) }, p2: { ...defaultProgram(), ...(s.program?.p2 || {}) } },
      seenBadges: s.seenBadges || [],
    };
  }

  let state = load();

  // Restart the beginner program for both people from `date`: level 1, earlier ticks ignored,
  // and workout badges can be celebrated again. Weigh-ins, food and settings are untouched.
  function restartProgram(date) {
    for (const pid of ["p1", "p2"]) Object.assign(state.program[pid], { on: true, start: date, adjust: 0, seenLevel: null });
    const workoutBadges = ["s3", "s7", "s30", "ex50", "days20", "grad", "lvl9"];
    state.seenBadges = state.seenBadges.filter((id) => !["p1", "p2"].some((p) => workoutBadges.some((k) => id === `${p}:${k}`)) && id !== "team:t-day" && id !== "team:t-week");
    levelCache = {};
    save();
  }
  let levelCache = {};
  const save = () => {
    levelCache = {};
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { toast("⚠️ Couldn't save — storage may be full or blocked"); }
    window.CoupleSync?.localChanged(state);
  };

  const ui = { tab: "home", person: state.settings.meId || "p1", date: todayStr(), meal: null, draft: "", recent: [] };
  const TABS = ["home", "weigh", "eat", "guide", "workout", "badges", "settings"];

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
  const scheduledFor = (pid, date) => {
    if (programActive(pid, date)) return programDay(pid, date).items;
    if (prog(pid)?.on) return []; // before the program started: nothing scheduled, old ticks don't count
    return state.routines[pid].filter((r) => r.days.includes(parseYmd(date).getDay()));
  };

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
  const totalExercises = (pid) => Object.entries(state.log).reduce((n, [d, l]) => n + (prog(pid)?.on && d < prog(pid).start ? 0 : l[pid]?.done?.length || 0), 0);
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

  // ---------------------------------------------------------------- nutrition
  const ACTIVITY = {
    sedentary: [1.2, "Sedentary — desk job, little exercise"],
    light: [1.375, "Light — walks / exercise 1–3×/week"],
    moderate: [1.55, "Moderate — exercise 3–5×/week"],
    very: [1.725, "Very active — hard exercise 6–7×/week or physical job"],
  };
  const PACES = [[0.25, "Gentle · 0.25 kg/week"], [0.5, "Steady · 0.5 kg/week (recommended)"], [0.75, "Brisk · 0.75 kg/week"], [1, "Fast · 1 kg/week (max)"]];
  const MEALS = [["breakfast", "🌅", "Breakfast"], ["lunch", "☀️", "Lunch"], ["dinner", "🌙", "Dinner"], ["snack", "🍪", "Snacks"]];
  const KCAL_PER_KG = 7700;

  function weightOn(pid, date) {
    const s = series(pid);
    let w = null;
    for (const pt of s) if (pt.date <= date) w = pt.kg;
    return w ?? s[0]?.kg ?? null;
  }

  // Mifflin–St Jeor BMR × activity, minus a deficit for the chosen pace, with safety floors.
  function calcPlan(pid, date = todayStr()) {
    const p = person(pid);
    const w = weightOn(pid, date);
    const missing = [];
    if (w == null) missing.push("a weigh-in");
    if (!p.heightCm) missing.push("height");
    if (!p.age) missing.push("age");
    if (!p.sex) missing.push("sex");
    if (missing.length) return { ok: false, missing, w };
    const male = p.sex === "m";
    const bmr = 10 * w + 6.25 * p.heightCm - 5 * p.age + (male ? 5 : -161);
    const special = male ? "none" : p.special || "none";
    let tdee = bmr * (ACTIVITY[p.activity] || ACTIVITY.light)[0];
    if (special === "breastfeeding") tdee += 400;
    const reached = p.goalKg != null && w <= p.goalKg;
    let pace = special === "pregnant" || reached ? 0 : p.paceKg ?? 0.5;
    if (special === "breastfeeding") pace = Math.min(pace, 0.5);
    const floor = special === "pregnant" ? Math.round(tdee) : special === "breastfeeding" ? 1800 : male ? 1500 : 1200;
    const raw = tdee - (pace * KCAL_PER_KG) / 7;
    const target = Math.round(Math.max(floor, raw) / 10) * 10;
    const deficit = Math.max(0, Math.round(tdee - target));
    const refW = p.goalKg != null ? Math.min(p.goalKg, w) : w;
    const protein = Math.round(Math.max(1.6 * refW, 1.2 * w));
    const weeks = p.goalKg != null && !reached && deficit > 0 ? (w - p.goalKg) / ((deficit * 7) / KCAL_PER_KG) : null;
    return {
      ok: true, w, male, special, reached, pace,
      bmr: Math.round(bmr), tdee: Math.round(tdee), target, deficit, floor, capped: raw < floor && pace > 0,
      protein, fiber: male ? 30 : 25, fatMin: Math.round(0.5 * w), sugarMax: 50,
      weeks, eta: weeks ? addDays(todayStr(), Math.round(weeks * 7)) : null,
    };
  }

  const foodList = (date, pid) => state.food[date]?.[pid] || [];
  function setFoodList(date, pid, list) {
    state.food[date] = state.food[date] || {};
    state.food[date][pid] = list;
  }
  function sumFood(list) {
    const t = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0 };
    for (const i of list) for (const k in t) t[k] += (i[k] || 0) * i.qty;
    return t;
  }
  const dayTotals = (date, pid) => sumFood(foodList(date, pid));
  // A day counts as "logged" for averages once at least two different meals are in.
  const isLoggedDay = (date, pid) => new Set(foodList(date, pid).map((i) => i.meal)).size >= 2;
  function defaultMeal() {
    const h = new Date().getHours();
    return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 18 ? "snack" : "dinner";
  }
  const foodDays = (pid) => Object.keys(state.food).filter((d) => isLoggedDay(d, pid));
  function nutritionDays(pid, kind) {
    return foodDays(pid).filter((d) => {
      const pl = calcPlan(pid, d);
      if (!pl.ok) return false;
      const t = dayTotals(d, pid);
      return kind === "protein" ? t.p >= pl.protein * 0.95 : Math.abs(t.kcal - pl.target) <= pl.target * 0.1;
    }).length;
  }

  function topSugar(pid, days) {
    const m = {};
    for (const d of days) for (const i of foodList(d, pid)) if (i.sug) m[i.name] = (m[i.name] || 0) + i.sug * i.qty;
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n).join(", ") || "drinks & sweets";
  }

  function healthChecks(pid) {
    const plan = calcPlan(pid);
    const out = [];
    const add = (lvl, title, body) => out.push({ lvl, title, body });
    if (!plan.ok) {
      add("info", "Complete your plan", `Add ${plan.missing.join(", ")} in “My plan” below so we can work out your calories.`);
      return out;
    }
    if (plan.special === "pregnant") add("bad", "Pregnancy: no weight-loss deficit", "Don't diet to lose weight while pregnant. Your target is set to maintenance — focus on nourishing food and follow your doctor's advice on healthy weight gain.");
    if (plan.special === "breastfeeding") add("info", "Breastfeeding mode", "We add ~400 kcal for milk production, never go below 1,800 kcal/day and cap the pace at 0.5 kg/week to protect supply.");
    if (plan.capped) add("warn", "Target capped for safety", `Your chosen pace would mean eating under ${fmtN(plan.floor)} kcal/day, so it's capped. A slower pace or more daily movement is safer.`);

    const days = [];
    for (let i = 1; i <= 7; i++) { const d = addDays(todayStr(), -i); if (isLoggedDay(d, pid)) days.push(d); }
    if (days.length < 3) {
      add("info", "Log more for weekly checks", `${days.length} of the last 7 days have 2+ meals logged. Log at least 3 full days to unlock the weekly nutrition check (calories, protein, fibre, sugar).`);
    } else {
      const avg = (k) => days.reduce((n, d) => n + dayTotals(d, pid)[k], 0) / days.length;
      const kcal = avg("kcal"), prot = avg("p"), fib = avg("fib"), sug = avg("sug"), fat = avg("f");
      const def = plan.tdee - kcal;
      if (kcal < plan.floor) add("bad", `Eating too little — avg ${fmtN(kcal)} kcal`, `Staying under ${fmtN(plan.floor)} kcal/day causes muscle loss, tiredness, hair loss, gallstone risk, missed periods and big rebound hunger — and often stalls fat loss. Add a balanced meal or protein snack.`);
      else if (def > 1000 || def / plan.tdee > 0.35) add("warn", `Very big deficit — ${fmtN(def)} kcal/day`, "Deficits this big are hard to sustain and eat into muscle. 300–700 kcal/day is the sweet spot.");
      else if (def >= 200) add("good", `Nice deficit — about ${fmtN(def)} kcal/day`, `That's roughly ${fmtW((def * 7) / KCAL_PER_KG, 2)} of fat per week. Keep going!`);
      else if (def > -200) add("info", "Eating around maintenance", `Your average (${fmtN(kcal)} kcal) is close to what you burn (${fmtN(plan.tdee)} kcal). Good for a diet break — trim 300–500 kcal to keep losing.`);
      else add("warn", `Surplus of ~${fmtN(-def)} kcal/day`, "On average you're eating more than you burn. Sweet drinks, fried food and late snacks add up fast.");

      if (prot < plan.protein * 0.8) add("warn", `Low protein — avg ${Math.round(prot)} g of ${plan.protein} g`, "Protein protects muscle while dieting and keeps you full. Add a palm-size portion each meal: eggs, ayam/ikan bakar, tempe, tauhu, tuna, Greek yogurt, low-fat milk, dhal, or a whey shake.");
      else add("good", `Protein on point — avg ${Math.round(prot)} g`, "Great for keeping muscle and staying full.");
      if (fib < plan.fiber * 0.7) add("warn", `Low fibre — avg ${Math.round(fib)} g of ${plan.fiber} g`, "Fill half your plate with sayur, add fruit (jambu batu, betik, oren), oats, brown rice, tempe or beans.");
      if (sug > plan.sugarMax) add("warn", `High sugar — avg ${Math.round(sug)} g/day`, `WHO says under 50 g (ideally 25 g). Biggest sources: ${esc(topSugar(pid, days))}. Try “kurang manis” or “kosong”.`);
      if (fat < plan.fatMin) add("warn", `Very low fat — avg ${Math.round(fat)} g`, `Your body needs some fat (≥ ${plan.fatMin} g/day) for hormones and vitamins A, D, E, K. Add nuts, avocado, eggs or fish.`);
    }

    const s = series(pid);
    if (s.length >= 2) {
      const a = s[s.length - 2], b = s[s.length - 1];
      const span = Math.max(1, daysBetween(a.date, b.date));
      const rate = (a.kg - b.kg) / (span / 7);
      const pctW = (rate / a.kg) * 100;
      if (pctW > 1) add("warn", `Losing fast — ${fmtW(rate, 2)}/week`, "More than ~1% of body weight per week risks muscle loss and gallstones. Eat a little more, especially protein.");
      else if (pctW >= 0.2) add("good", `Healthy pace — ${fmtW(rate, 2)}/week`, "Right in the sustainable 0.25–1%-per-week zone. 👏");
      else if (rate < -0.2) add("info", "Scale went up a little", "Totally normal. Water, salt, carbs, hormones and timing move the scale 1–2 kg. Judge the trend over 4+ weeks.");
      let pdef = 0, n = 0;
      for (let d = a.date; d < b.date; d = addDays(d, 1)) {
        if (!isLoggedDay(d, pid)) continue;
        const pl = calcPlan(pid, d);
        if (pl.ok) { pdef += pl.tdee - dayTotals(d, pid).kcal; n++; }
      }
      if (n >= 5) {
        const pred = ((pdef / n) * span) / KCAL_PER_KG, real = a.kg - b.kg;
        add("info", "Food log vs. the scale", `From ${n} logged days, your deficit predicts about ${fmtW(pred)} lost between the last two weigh-ins; the scale says ${fmtW(real)}. ${real < pred - 0.6 ? "If this keeps happening, portions may be bigger than logged — cooking oil, santan, sauces and drinks are easy to miss." : "Nicely in line! 🎯"}`);
      }
    }
    if (s.length >= 3 && !plan.reached) {
      const last = s.slice(-3), ks = last.map((x) => x.kg);
      if (Math.max(...ks) - Math.min(...ks) < 0.4 && daysBetween(last[0].date, last[2].date) >= 21)
        add("info", "Plateau?", "No real change for ~4 weeks. Re-check portions, cut liquid calories, add 2,000 steps a day, sleep 7–9 h, or take a 1–2 week maintenance break, then resume.");
    }
    return out;
  }

  // ---------------------------------------------------------------- beginner program
  // A 5-phase, progressive full-body plan for beginners. You level up one step for every
  // week in which you finish at least 2 of the 3 strength sessions; otherwise you repeat the
  // level. Low-impact (knee-friendly) variants swap out jumping and jogging.
  const PHASES = [
    { n: 1, name: "Foundation", emoji: "🌱", from: 1, blurb: "Learn the moves, build the habit. Easy on purpose." },
    { n: 2, name: "Build", emoji: "🧱", from: 3, blurb: "Your kettlebell joins in: goblet squats, deadlifts and incline treadmill walks." },
    { n: 3, name: "Strength", emoji: "💪", from: 5, blurb: "KB rows and presses, wall sits and your first treadmill intervals." },
    { n: 4, name: "Level Up", emoji: "⚡", from: 9, blurb: "KB swings, harder variations, longer holds and hill walks." },
    { n: 5, name: "Athlete", emoji: "🏆", from: 13, blurb: "Real push-ups, single-leg work and continuous cardio. Keep adding reps!" },
  ];
  const MAX_LEVEL = 16;
  const phaseOf = (lvl) => [...PHASES].reverse().find((ph) => lvl >= ph.from);
  const pick = (lvl, arr) => arr[phaseOf(lvl).n - 1];
  const bump = (lvl) => (lvl - phaseOf(lvl).from) % 2; // 0 or 1: 2nd week inside a phase is slightly harder

  // Treadmill speeds are [female, male] starting points in km/h — adjust with the talk test.
  const kbLabel = (c) => (c.kb ? `${c.kb} kg KB` : "kettlebell");
  const spd = (c, pair) => pair[c.male ? 1 : 0].toFixed(1);
  const TREAD_HOW = "Start & finish with 3 min easy at 4.0 km/h, 0%. Clip on the safety key and try not to hold the handrails — it cuts the workout by up to a third.";

  const PROGRAM_EX = {
    warmup: () => ({ emoji: "🔥", name: "Warm-up", target: "5 min", how: "March on the spot, arm circles, hip circles, 10 easy bodyweight squats, 5 slow kettlebell halos." }),
    squat: (l, low, c) => {
      const v = pick(l, [["Chair squat (sit-to-stand)", 2, 8, false], ["Goblet squat", 3, 10, true], ["Goblet squat", 3, 12, true], ["Goblet squat (3 s down)", 4, 12, true], ["Goblet squat (heavier bell)", 4, 12, true]]);
      return { emoji: "🦵", name: v[0], target: `${v[1]} × ${v[2] + bump(l) * 2}${v[3] ? " · " + kbLabel(c) : ""}`, how: v[3] ? "Hold the kettlebell by the horns at your chest, sit hips down between your heels, elbows inside knees, chest proud." : "Sit down to a chair and stand straight back up without using your hands. Feet shoulder-width." };
    },
    push: (l) => {
      const v = pick(l, [["Wall push-up", 2, 8], ["Incline push-up (table/counter)", 3, 8], ["Knee push-up (on the mat)", 3, 10], ["Push-up (knees if needed)", 3, 8], ["Push-up", 4, 10]]);
      return { emoji: "🤸", name: v[0], target: `${v[1]} × ${v[2] + bump(l) * 2}`, how: "Body in a straight line, lower your chest slowly, elbows about 45° from your body." };
    },
    bridge: (l) => {
      const v = pick(l, [["Glute bridge", 2, "10"], ["Glute bridge", 3, "12"], ["Glute bridge (2 s squeeze)", 3, "15"], ["Single-leg bridge", 3, "8/leg"], ["Single-leg bridge", 3, "12/leg"]]);
      return { emoji: "🍑", name: v[0], target: `${v[1]} × ${v[2]}`, how: "On your mat, knees bent, drive through your heels and squeeze your glutes at the top." };
    },
    plank: (l) => {
      const v = pick(l, [["Knee plank", 2, 15], ["Plank", 3, 20], ["Plank", 3, 30], ["Plank", 3, 45], ["Plank", 3, 60]]);
      return { emoji: "🧘", name: v[0], target: `${v[1]} × ${v[2] + bump(l) * 5} s`, how: "Elbows under shoulders, squeeze belly and glutes, don't let the hips sag." };
    },
    press: (l, low, c) => {
      const v = pick(l, [null, null, ["Half-kneeling KB press", 3, "8/side"], ["Half-kneeling KB press", 3, "10/side"], ["Standing KB press", 4, "8/side"]]) || ["Half-kneeling KB press", 3, "8/side"];
      return { emoji: "🙋", name: v[0], target: `${v[1]} × ${v[2]} · ${kbLabel(c)}`, how: "Bell rests on the back of your wrist at the shoulder. Squeeze glutes and belly, press straight up, lower slowly." };
    },
    climber: (l, low) => low
      ? { emoji: "🧗", name: "Slow mountain climbers", target: `3 × ${20 + (l >= 13 ? 10 : 0)} s`, how: "Hands on the floor or a bench, step the knees in one at a time — no jumping." }
      : { emoji: "🧗", name: "Mountain climbers", target: `3 × ${20 + (l >= 13 ? 10 : 0)} s`, how: "Plank position, drive the knees to your chest quickly, keep hips low." },
    lunge: (l) => {
      const v = pick(l, [["Step-up (stairs)", 2, "8/leg"], ["Split squat (static)", 2, "8/leg"], ["Reverse lunge", 3, "10/leg"], ["Reverse lunge (holding KB)", 3, "10/leg"], ["Bulgarian split squat", 3, "10/leg"]]);
      return { emoji: "🚶", name: v[0], target: `${v[1]} × ${v[2]}`, how: "Long stride, torso upright, front knee over mid-foot, push back up through the front heel." };
    },
    deadlift: (l, low, c) => {
      const v = pick(l, [["KB deadlift", 2, "8"], ["KB deadlift", 3, "10"], ["KB deadlift", 3, "12"], ["KB deadlift (heavier / slow)", 4, "12"], ["Single-leg KB deadlift", 3, "8/leg"]]);
      return { emoji: "🏋️", name: v[0], target: `${v[1]} × ${v[2]} · ${kbLabel(c)}`, how: "Bell between your feet. Push hips back with a flat back, grab it, stand tall by squeezing glutes. It's a hinge, not a squat." };
    },
    row: (l, low, c) => {
      const v = pick(l, [["Superman hold", 2, "15 s", false], ["Superman", 3, "10", false], ["Single-arm KB row", 3, "10/side", true], ["Single-arm KB row", 3, "12/side", true], ["Single-arm KB row (heavier)", 4, "12/side", true]]);
      return { emoji: "🎒", name: v[0], target: `${v[1]} × ${v[2]}${v[3] ? " · " + kbLabel(c) : ""}`, how: v[3] ? "One hand on a chair/bench, flat back, pull the bell to your hip, squeeze the shoulder blade, lower slowly." : "Lie face down on the mat, lift arms, chest and legs a little, squeeze your back. Keep the neck long." };
    },
    core: (l) => {
      const v = pick(l, [["Dead bug", 2, "6/side"], ["Dead bug", 2, "8/side"], ["Dead bug", 3, "10/side"], ["Side plank", 3, "20 s/side"], ["Side plank", 3, "30 s/side"]]);
      return { emoji: "🐞", name: v[0], target: `${v[1]} × ${v[2]}`, how: "Lower back pressed into the mat; move slowly and breathe out as you reach." };
    },
    wallsit: (l) => ({ emoji: "🧱", name: "Wall sit", target: `3 × ${l >= 13 ? 60 : l >= 9 ? 45 : 30} s`, how: "Back flat on the wall, thighs as close to parallel as comfortable." }),
    swing: (l, low, c) => ({ emoji: "🔔", name: "KB swing", target: `${l >= 13 ? "4 × 15" : "3 × 12"} · ${kbLabel(c)}`, how: "Hike the bell back between your legs, then snap your hips forward so it floats to chest height. Power comes from the hips, not the arms. Learn it slowly!" }),
    cooldown: () => ({ emoji: "🙆", name: "Cool-down stretch", target: "5 min", how: "On the mat, hold each stretch 20–30 s: thighs, hips, chest, shoulders. Breathe slowly." }),
    walk: (l, low, c) => {
      const v = pick(l, [[20, [4.5, 5.0], 1], [25, [4.8, 5.3], 2], [30, [5.0, 5.5], 3], [35, [5.0, 5.5], 4], [40, [5.2, 5.8], 5]]);
      return { emoji: "🚶", name: "Easy treadmill walk", target: `${v[0]} min · ${spd(c, v[1])} km/h · ${v[2]}% incline`, how: `Easy, chatty pace — you should be able to talk in full sentences. ${TREAD_HOW}` };
    },
    mobility: () => ({ emoji: "🧘", name: "Stretch & mobility (on the mat)", target: "10 min", how: "Gentle full-body stretch or a beginner yoga video — include a butterfly stretch and a kneeling hip-flexor stretch (30 s each side) to open up the hips. Nothing should hurt." }),
    cardio: (l, low, c) => {
      const plans = low
        ? [["Brisk treadmill walk", `20 min · ${spd(c, [5.0, 5.5])} km/h · 2% incline`],
           ["Incline walk", `30 min · ${spd(c, [5.0, 5.5])} km/h · 4–5% incline`],
           ["Incline intervals", `6 × (2 min at 8% + 2 min at 3%) · ${spd(c, [4.8, 5.2])} km/h`],
           ["Hill walk", `30 min · ${spd(c, [4.8, 5.2])} km/h · 8–10% incline`],
           ["Steep hill walk (12-3-30 style)", `30 min · ${spd(c, [4.6, 4.8])} km/h · 10–12% incline`]]
        : [["Brisk treadmill walk", `20 min · ${spd(c, [5.0, 5.5])} km/h · 2% incline`],
           ["Incline walk", `30 min · ${spd(c, [5.0, 5.5])} km/h · 4–5% incline`],
           ["Walk–jog intervals", `6 × (1 min jog ${spd(c, [7.0, 7.5])} + 2 min walk ${spd(c, [5.0, 5.5])} km/h) · 1%`],
           ["Jog–walk intervals", `8 × (2 min jog ${spd(c, [7.5, 8.0])} + 1 min walk ${spd(c, [5.3, 5.5])} km/h) · 1%`],
           ["Easy treadmill jog", `20–25 min · ${spd(c, [7.5, 8.5])} km/h · 1% incline`]];
      const [name, target] = pick(l, plans);
      return { emoji: "🏃", name, target, how: `Moderate effort: you can talk but not sing. Too hard? Lower the speed or incline first. ${TREAD_HOW}` };
    },
    homeflow: (l, low, c) => {
      const [name, target] = pick(l, [
        ["Kettlebell basics together", `15 min · 3 rounds: goblet squat hold 20 s, KB deadlift × 8, halo × 5/side`],
        ["Home kettlebell circuit", `3 rounds: goblet squat × 10, KB deadlift × 10, glute bridge × 15, plank 20 s`],
        ["Home kettlebell circuit", `4 rounds: goblet squat × 12, KB row × 10/side, KB deadlift × 12, dead bug × 10`],
        ["Kettlebell & mat circuit", `4 rounds: KB swing × 15, goblet squat × 12, push-up × 8, plank 40 s`],
        ["Couple's KB challenge", `20 min: each minute alternate KB swing × 15 / goblet squat × 10 + push-up × 8`],
      ]);
      return { emoji: "🏠", name, target: `${target} · ${kbLabel(c)}`, how: "At home on your yoga mats — no crowds. Rest 60–90 s between rounds. One bell? Take turns: one works, one rests and cheers 📣" };
    },
    kegel: (l) => {
      const v = pick(l, [
        ["3 × 10 · squeeze 3 s, relax 3 s (lying down)", "Start lying down."],
        ["3 × 10 · squeeze 5 s, relax 5 s (seated)", "Now do them seated."],
        ["3 × 10 · squeeze 8 s + 10 quick pulses (standing)", "Now standing, plus quick pulses."],
        ["3 × 10 · squeeze 10 s + 10 quick pulses", "Any position — e.g. while brushing teeth or at a red light."],
        ["3 × 12 · squeeze 10 s + 15 quick pulses", "Any position, any time of day."],
      ]);
      return { emoji: "🌀", name: "Pelvic floor (Kegels)", target: v[0], how: `Gently lift and squeeze the muscles you'd use to hold in pee and wind, then fully let go — the relax is as important as the squeeze. Keep breathing; don't clench your bum, thighs or belly. ${v[1]} Don't practise while actually peeing. Great for core strength and bladder control.` };
    },
    floorpress: (l, low, c) => {
      const v = pick(l, [null, ["KB floor press", 3, "8/side"], ["KB floor press", 3, "10/side"], ["KB floor press", 3, "12/side"], ["KB floor press (heavier)", 4, "10/side"]]) || ["KB floor press", 3, "8/side"];
      return { emoji: "🫸", name: v[0], target: `${v[1]} × ${v[2]} · ${kbLabel(c)}`, how: "Lie on the mat, knees bent, bell in one hand with the elbow on the floor. Press straight up over your chest, lower slowly until the elbow touches. Builds the chest muscles that lift and support the upper body." };
    },
    yoga: () => ({ emoji: "🧘", name: "Yoga & partner stretch", target: "15 min", how: "Follow a beginner yoga video together, or partner stretches: seated forward fold, back-to-back twist, assisted hamstring stretch." }),
  };

  const DAY_TYPES = {
    A: { emoji: "💪", name: "Strength A", kind: "strength", where: "🏠 Home on the mat with your kettlebell (or the condo gym)", desc: "Full body — legs, push & core.", ex: (l) => ["warmup", "squat", "push", "bridge", "plank", ...(l >= 5 ? ["press"] : []), ...(l >= 9 ? ["climber"] : []), "cooldown", "kegel"] },
    B: { emoji: "🏋️", name: "Strength B", kind: "strength", where: "🏠 Home on the mat with your kettlebell (or the condo gym)", desc: "Full body — lunges, hinge, back & core.", ex: (l) => ["warmup", "lunge", ...(l >= 3 ? ["deadlift"] : []), "row", ...(l >= 3 ? ["floorpress"] : []), "core", ...(l >= 5 ? ["wallsit"] : []), ...(l >= 9 ? ["swing"] : []), "cooldown", "kegel"] },
    cardio: { emoji: "🏃", name: "Treadmill cardio day", kind: "light", gym: true, where: "🏢 Condo gym — treadmill", desc: "Get the heart going — moderate effort.", ex: () => ["cardio", "mobility", "kegel"] },
    light: { emoji: "🚶", name: "Light day (easy treadmill walk)", kind: "light", gym: true, where: "🏢 Condo gym — treadmill", desc: "Easy movement helps sore muscles recover. Keep it gentle!", ex: () => ["walk", "mobility", "kegel"] },
    fun: { emoji: "🏠", name: "Weekend home session together", kind: "light", where: "🏠 Home together — no crowds needed", desc: "Kettlebell circuit + yoga stretch, side by side on your mats.", ex: () => ["homeflow", "yoga", "kegel"] },
    rest: { emoji: "😴", name: "Full rest day", kind: "rest", where: "", desc: "No training today — muscles grow while you rest.", ex: () => [] },
  };
  const GYM_SLOTS = {
    early: ["🌅", "Early morning · 6:00–7:00 am", "usually the quietest time of the day"],
    pre: ["🌇", "Early evening · 5:30–6:30 pm", "before the after-work rush, which peaks around 6:30–8:30 pm"],
    late: ["🌙", "Late evening · after 9:00 pm", "quiet again once dinner time is over"],
  };
  const gymSlot = () => GYM_SLOTS[state.settings.gymTime] || GYM_SLOTS.early;
  // Sunday=0 … Saturday=6
  const WEEK_PLAN = { 1: "A", 2: "light", 3: "B", 4: "cardio", 5: "A", 6: "fun", 0: "rest" };
  const WEEK_PLAN_MORE_REST = { 1: "A", 2: "light", 3: "B", 4: "rest", 5: "A", 6: "fun", 0: "rest" };

  const prog = (pid) => state.program[pid];
  const programActive = (pid, date) => prog(pid)?.on && date >= prog(pid).start;

  function lowImpact(pid) {
    const pr = prog(pid);
    if (pr.lowImpact != null) return pr.lowImpact;
    const b = personStats(pid).bmi;
    return b != null && b >= 30; // auto knee-friendly for higher body weights
  }
  const dayTypeKey = (pid, date) => (prog(pid).restDays === 2 ? WEEK_PLAN_MORE_REST : WEEK_PLAN)[parseYmd(date).getDay()];

  const exCtx = (pid) => ({ kb: prog(pid).kbKg || null, male: person(pid).sex === "m" });
  function programItems(pid, date, lvl) {
    const low = lowImpact(pid);
    return DAY_TYPES[dayTypeKey(pid, date)].ex(lvl).map((k) => ({ id: "pg-" + k, key: k, ...PROGRAM_EX[k](lvl, low, exCtx(pid)) }));
  }

  function strengthDone(pid, weekStart, lvl) {
    let n = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart, i);
      if (d < prog(pid).start || DAY_TYPES[dayTypeKey(pid, d)].kind !== "strength") continue;
      const items = programItems(pid, d, lvl);
      const done = dayLog(d, pid).done.filter((id) => items.some((it) => it.id === id)).length;
      if (done / items.length >= 0.6) n++;
    }
    return n;
  }
  const strengthPerWeek = (pid) => [0, 1, 2, 3, 4, 5, 6].filter((d) => DAY_TYPES[(prog(pid).restDays === 2 ? WEEK_PLAN_MORE_REST : WEEK_PLAN)[d]].kind === "strength").length;

  function levelAt(pid, date) {
    const pr = prog(pid);
    if (!pr?.on || date < pr.start) return null;
    const target = mondayOf(date);
    const key = pid + "|" + target;
    if (levelCache[key] != null) return levelCache[key];
    let lvl = clamp(1 + (pr.adjust || 0), 1, MAX_LEVEL);
    const firstMon = mondayOf(pr.start);
    for (let ws = firstMon; ws < target; ws = addDays(ws, 7)) {
      if (ws > todayStr()) break;
      levelCache[pid + "|" + ws] = lvl;
      const need = ws === firstMon && pr.start !== firstMon ? 1 : 2; // short first week: 1 session is enough
      if (strengthDone(pid, ws, lvl) >= need) lvl = Math.min(MAX_LEVEL, lvl + 1);
    }
    return (levelCache[key] = lvl);
  }

  function programDay(pid, date) {
    const lvl = levelAt(pid, date);
    const type = DAY_TYPES[dayTypeKey(pid, date)];
    return { lvl, phase: phaseOf(lvl), type, items: programItems(pid, date, lvl) };
  }

  // What changed vs. the previous level (for the "new this week" message)
  function levelChanges(pid, lvl) {
    if (lvl <= 1) return [];
    const low = lowImpact(pid), out = [];
    for (const t of ["A", "B", "cardio", "light", "fun"]) {
      const now = DAY_TYPES[t].ex(lvl), before = DAY_TYPES[t].ex(lvl - 1);
      for (const k of now) {
        const c = exCtx(pid), a = PROGRAM_EX[k](lvl, low, c), b = before.includes(k) ? PROGRAM_EX[k](lvl - 1, low, c) : null;
        if (!b) out.push(`🆕 ${a.name} — ${a.target}`);
        else if (a.name !== b.name || a.target !== b.target) out.push(`⬆️ ${b.name} ${b.target} → ${a.name !== b.name ? a.name + " " : ""}${a.target}`);
      }
    }
    return [...new Set(out)];
  }

  function checkLevelUps() {
    for (const p of state.people) {
      const pr = prog(p.id);
      if (!pr?.on) continue;
      const lvl = levelAt(p.id, todayStr());
      if (pr.seenLevel == null) { pr.seenLevel = lvl; save(); continue; }
      if (lvl > pr.seenLevel) {
        const newPhase = phaseOf(lvl).n !== phaseOf(pr.seenLevel).n;
        pr.seenLevel = lvl; save();
        setTimeout(() => {
          toast(newPhase ? `🎓 ${p.name} unlocked Phase ${phaseOf(lvl).n}: ${phaseOf(lvl).name} ${phaseOf(lvl).emoji}!` : `⬆️ ${p.name} levelled up to Level ${lvl}! Workouts got a bit harder 💪`, 4000);
          confetti(newPhase ? 220 : 120);
        }, 600);
      } else if (lvl < pr.seenLevel) { pr.seenLevel = lvl; save(); }
    }
  }

  // Coach messages for the home screen: what's on today/tomorrow and what changed.
  function coachMessages() {
    const out = [];
    const t = todayStr(), tm = addDays(t, 1);
    for (const p of state.people) {
      if (!programActive(p.id, t)) continue;
      const d = programDay(p.id, t), n = programDay(p.id, tm);
      const comp = dayCompletion(p.id, t);
      let msg = `<b>${esc(p.emoji)} ${esc(p.name)} — today: ${d.type.emoji} ${d.type.name}.</b> `;
      if (d.type.kind === "rest") msg += "Totally rest today: sleep well, eat your protein, maybe a gentle stroll. ";
      else if (comp.ratio === 1) msg += "Done for today — great job! 🎉 ";
      else msg += `${d.type.desc} (${comp.done}/${comp.total} done) ${d.type.gym ? `${gymSlot()[0]} Treadmill slot: <b>${gymSlot()[1]}</b>. ` : ""}`;
      msg += `<span class="muted">Tomorrow: ${n.type.emoji} ${n.type.name}${n.type.gym ? ` — ${gymSlot()[1].split(" · ")[1]} at the gym` : ""}.</span>`;
      out.push({ pid: p.id, html: msg });
      const prev = levelAt(p.id, addDays(t, -7));
      if (prev != null && d.lvl > prev && daysBetween(mondayOf(t), t) <= 2) {
        const ch = levelChanges(p.id, d.lvl).slice(0, 3);
        out.push({ pid: p.id, html: `<b>⬆️ New this week for ${esc(p.name)} (Level ${d.lvl}):</b> ${ch.join(" · ") || "slightly harder sessions"}` });
      }
      if (prev != null && d.lvl === prev && daysBetween(mondayOf(t), t) <= 2 && d.lvl < MAX_LEVEL && t > addDays(prog(p.id).start, 6) && strengthDone(p.id, mondayOf(addDays(t, -7)), prev) < 2)
        out.push({ pid: p.id, html: `<b>🔁 ${esc(p.name)} is repeating Level ${d.lvl} this week.</b> <span class="muted">Totally fine! Finish 2 strength sessions to move up.</span>` });
    }
    const types = state.people.filter((p) => programActive(p.id, tm)).map((p) => programDay(p.id, tm).type.kind);
    if (types.length === 2 && types.every((k) => k === "rest")) out.push({ html: "😴 <b>Tomorrow is a full rest day for both of you.</b> Plan something relaxing together!" });
    return out;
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
      { key: "grad", emoji: "🎓", name: "Graduate", desc: "Finish Foundation (reach Phase 2)", got: (levelAt(pid, todayStr()) || 0) >= 3 },
      { key: "lvl9", emoji: "🚀", name: "Level Up", desc: "Reach Phase 4 of the program", got: (levelAt(pid, todayStr()) || 0) >= 9 },
      { key: "log7", emoji: "📝", name: "Food Diary", desc: "Log 2+ meals on 7 days", got: foodDays(pid).length >= 7 },
      { key: "prot5", emoji: "🍗", name: "Protein Pro", desc: "Hit your protein target 5 days", got: nutritionDays(pid, "protein") >= 5 },
      { key: "zone7", emoji: "🥗", name: "In the Zone", desc: "Within ±10% of calorie target 7 days", got: nutritionDays(pid, "zone") >= 7 },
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
    checkLevelUps();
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
    const W = clamp(($("#view")?.clientWidth || 640) - 66, 280, 900), H = W < 500 ? 220 : 280, m = { t: 16, r: 74, b: 28, l: 40 };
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
    labels = lastYs.map((l) => `<text class="axis-label" style="fill:var(--text);font-weight:800;font-size:12px" x="${l.x + 9}" y="${l.y}" dominant-baseline="central">${esc(shortName(l.p.name))}</text>`).join("");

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
        ${(() => {
          const pl = calcPlan(p.id), t = dayTotals(todayStr(), p.id);
          if (!pl.ok) return `<div class="small" style="margin-top:10px"><a href="#" data-goto="eat">🍽️ Set up your calorie plan →</a></div>`;
          const over = t.kcal > pl.target * 1.1;
          return `<div style="margin-top:10px">
            <div class="row small" style="margin-bottom:4px"><b>Calories today</b><span class="spacer"></span><span class="muted">${fmtN(t.kcal)} / ${fmtN(pl.target)} kcal</span></div>
            <div class="progress"><div style="width:0;${over ? "background:var(--bad)" : ""}" data-width="${clamp(t.kcal / pl.target, 0, 1) * 100}%"></div></div>
          </div>`;
        })()}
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
        ${connectCard()}
        <div class="card countdown ${cd.due ? "due" : ""}">
          <div class="big">${cd.big}</div>
          <div style="flex:1"><h3 style="margin:0">${cd.title}</h3><div class="small muted">${cd.sub}</div></div>
          <button class="btn sm" data-goto="weigh">Log ⚖️</button>
        </div>
        ${(() => { const cm = coachMessages(); return cm.length ? `<div class="card coach"><h2>📣 Coach says</h2>${cm.map((m) => `<div class="coach-msg" ${m.pid ? `style="${pcStyle(m.pid)}"` : ""}>${m.html}</div>`).join("")}<button class="btn sm ghost" data-goto="workout" style="margin-top:8px">See today's workout ›</button></div>` : ""; })()}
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
        return `<td class="num">${fmtW(v)}</td><td class="num small ${d < 0 ? "delta-down" : d > 0 ? "delta-up" : "muted"}">${d != null ? fmtDelta(d).replace(" " + unit(), "") : ""}</td>`;
      }).join("");
      return `<tr><td>${fmtDate(w.date, w.date.slice(0, 4) === todayStr().slice(0, 4) ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "2-digit" })}</td>${cells}<td><button class="x-btn" data-del-weigh="${w.id}" title="Delete">✕</button></td></tr>`;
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
            <thead><tr><th>Date</th>${state.people.map((p) => `<th class="num">${esc(p.emoji)} ${esc(shortName(p.name))}</th><th class="num">Δ ${unit()}</th>`).join("")}<th></th></tr></thead>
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
        <span><div class="ex-name">${esc(r.name)}</div><div class="ex-target">${esc(r.target)}</div>${r.how ? `<div class="ex-how">${esc(r.how)}</div>` : ""}</span>
        <span class="check">${done ? "✓" : ""}</span>
      </button>`;
    }).join("") : prog(pid)?.on && date < prog(pid).start ? `<div class="rest-card"><span class="e">🗓️</span><b>Before your program started</b><div class="small muted" style="text-align:center;margin-top:4px">Your program began on ${fmtDate(prog(pid).start, { weekday: "long", day: "numeric", month: "short" })}.</div></div>` : `<div class="rest-card">
        <span class="e">😴</span><b>Full rest day — no workout today.</b>
        <ul><li>Rest is when your muscles repair and get stronger.</li><li>Sleep 7–9 hours and drink your water 💧</li><li>Keep hitting your protein target 🍗</li><li>Optional: a gentle stroll or light stretch if you feel stiff — no pressure.</li></ul>
      </div>`;
    const pa = programActive(pid, date);
    const pd = pa ? programDay(pid, date) : null;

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
        ${programCard(pid)}
        <div class="card">
          <div class="date-nav">
            <button class="icon-btn" data-shift-day="-1" aria-label="Previous day">‹</button>
            <div class="date-label">${isToday ? "Today" : fmtDate(date, { weekday: "long" })}<div class="small muted">${fmtDate(date, { day: "numeric", month: "long", year: "numeric" })}</div></div>
            <button class="icon-btn" data-shift-day="1" ${isToday ? "disabled style='opacity:.3'" : ""} aria-label="Next day">›</button>
          </div>
          ${pd ? `<div class="day-banner ${pd.type.kind}"><span class="db-emoji">${pd.type.emoji}</span><div><b>${pd.type.name}</b><div class="small">${pd.type.desc}</div>${pd.type.where ? `<div class="small" style="margin-top:3px"><b>${pd.type.where}</b>${pd.type.gym ? ` · ${gymSlot()[0]} ${gymSlot()[1]} <span class="muted">(${gymSlot()[2]})</span>` : ""}</div>` : ""}</div></div>` : ""}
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
        ${prog(pid).on ? "" : `<div class="card row"><div style="flex:1"><b>🎓 Want a guided plan?</b><div class="small muted">A beginner program that gets harder as you get fitter, with rest days built in.</div></div><button class="btn sm" data-prog="on">Start program</button></div>`}
        ${prog(pid).on ? "" : `<div class="card">
          <h2>🛠️ ${esc(p.name)}'s routine</h2>
          <p class="small muted" style="margin-top:-4px">Tap the days to choose when each exercise happens.</p>
          ${routineRows || `<div class="empty">No exercises yet — add one below.</div>`}
          <form id="ex-form" class="routine-add">
            <select name="emoji" aria-label="Emoji">${EX_EMOJIS.map((e) => `<option>${e}</option>`).join("")}</select>
            <input type="text" name="name" placeholder="Exercise (e.g. Jumping jacks)" required maxlength="40"/>
            <input type="text" name="target" placeholder="Target (3 × 20)" maxlength="20"/>
            <button class="btn" type="submit">Add</button>
          </form>
        </div>`}
      </div>`;
  }

  function programCard(pid) {
    const pr = prog(pid);
    if (!pr.on) return "";
    const t = todayStr(), lvl = levelAt(pid, t), ph = phaseOf(lvl);
    const done = strengthDone(pid, mondayOf(t), lvl);
    const need = mondayOf(t) === mondayOf(pr.start) && pr.start !== mondayOf(pr.start) ? 1 : Math.min(2, strengthPerWeek(pid));
    const week = Math.floor(daysBetween(mondayOf(pr.start), t) / 7) + 1;
    const changes = levelChanges(pid, lvl);
    const week7 = [1, 2, 3, 4, 5, 6, 0].map((dow) => {
      const d = addDays(mondayOf(t), dow === 0 ? 6 : dow - 1);
      const ty = DAY_TYPES[dayTypeKey(pid, d)];
      const c = dayCompletion(pid, d);
      if (d < pr.start) return `<div class="wk-day pre" title="Before you started"><span>${DOW[dow][0]}</span><b>·</b></div>`;
      return `<div class="wk-day ${d === t ? "today" : ""} ${c.ratio === 1 ? "done" : ""} ${ty.kind}" title="${ty.name}"><span>${DOW[dow][0]}</span><b>${c.ratio === 1 ? "✓" : ty.emoji}</b></div>`;
    }).join("");
    return `<div class="card program">
      <div class="row"><h2 style="margin:0">${ph.emoji} Beginner program</h2><span class="spacer"></span><span class="pill">Week ${week} · Level ${lvl}/${MAX_LEVEL}</span></div>
      <div class="phase-bar">${PHASES.map((x) => `<div class="${x.n < ph.n ? "past" : x.n === ph.n ? "now" : ""}" title="Phase ${x.n}: ${x.name}"><span>${x.emoji}</span></div>`).join("")}</div>
      <div><b>Phase ${ph.n}: ${ph.name}</b> <span class="small muted">— ${ph.blurb}</span></div>
      <div class="wk">${week7}</div>
      <div class="small" style="margin-top:8px">${lvl >= MAX_LEVEL ? "🏆 Top level! Keep adding reps or a backpack with books for extra weight." :
        done >= need ? `✅ <b>${done} strength sessions done</b> this week — you'll level up next Monday! 🎉` :
        `💪 <b>${done}/${need} strength sessions</b> done this week. Finish ${need} to level up next Monday.`}</div>
      ${changes.length && lvl > 1 ? `<details class="changes" data-keep="lvl-changes"><summary class="small"><b>What's new at Level ${lvl}</b> (${changes.length})</summary><ul class="small">${changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></details>` : ""}
      <details class="changes" data-keep="prog-settings"><summary class="small"><b>⚙️ Program settings</b></summary>
        <div class="grid" style="margin-top:8px">
          <label class="check-row small"><input type="checkbox" id="low-impact" ${lowImpact(pid) ? "checked" : ""}/><span><b>Low-impact / knee-friendly</b> (no jumping or jogging)${pr.lowImpact == null && lowImpact(pid) ? " <span class='muted'>— auto-on based on BMI</span>" : ""}</span></label>
          <div class="grid grid-2">
            <label class="field">${esc(person(pid).name)}'s kettlebell (kg)<input type="number" id="kb-kg" min="2" max="48" step="1" inputmode="numeric" value="${pr.kbKg ?? ""}" placeholder="${person(pid).sex === "m" ? "e.g. 12" : "e.g. 8"}"/></label>
            <label class="field">Gym time (both of you)<select id="gym-time">${Object.entries(GYM_SLOTS).map(([k, v]) => `<option value="${k}" ${(state.settings.gymTime || "early") === k ? "selected" : ""}>${v[0]} ${v[1]}</option>`).join("")}</select></label>
          </div>
          <label class="field">Rest days<select id="rest-days"><option value="1" ${pr.restDays !== 2 ? "selected" : ""}>1 full rest day (Sun) + light days</option><option value="2" ${pr.restDays === 2 ? "selected" : ""}>2 full rest days (Thu + Sun)</option></select></label>
          <div class="row"><button class="btn ghost sm" data-prog="adjust:-1">😮‍💨 Too hard — go back a level</button><button class="btn ghost sm" data-prog="adjust:1">🚀 Too easy — skip ahead</button></div>
          <button class="btn ghost sm" data-prog="restart" style="justify-self:start">🔄 Restart program from today (both of us)</button>
          <button class="btn ghost sm" data-prog="off" style="justify-self:start">Switch to my own routine</button>
        </div>
      </details>
    </div>`;
  }

  function kcalRing(eaten, target, pid) {
    const r = 54, c = 2 * Math.PI * r;
    const pct = target ? eaten / target : 0;
    const over = pct > 1.05;
    const off = c * (1 - Math.min(1, pct));
    return `<svg class="ring kcal-ring" viewBox="0 0 132 132" style="${pcStyle(pid)}" role="img" aria-label="${fmtN(eaten)} of ${fmtN(target)} kcal">
      <circle class="track" cx="66" cy="66" r="${r}"></circle>
      <circle class="bar" cx="66" cy="66" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-target="${off}" transform="rotate(-90 66 66)" ${over ? 'style="stroke:var(--bad)"' : ""}></circle>
      <text x="66" y="58" text-anchor="middle" dominant-baseline="central" font-size="26">${fmtN(eaten)}</text>
      <text x="66" y="84" text-anchor="middle" dominant-baseline="central" font-size="11" style="fill:var(--muted)">${target ? `of ${fmtN(target)} kcal` : "kcal eaten"}</text>
    </svg>`;
  }

  function macroRow(label, val, goal, kind, pid) {
    // kind: "min" = reach at least goal, "max" = stay under goal
    const pct = goal ? clamp(val / goal, 0, 1) : 0;
    const bad = kind === "max" && val > goal;
    const ok = kind === "min" && val >= goal * 0.95;
    return `<div class="macro">
      <div class="row small"><b>${label}</b><span class="spacer"></span><span class="${bad ? "txt-bad" : ok ? "txt-good" : "muted"}">${Math.round(val)} g ${kind === "max" ? "≤" : "/"} ${goal} g ${bad ? "⚠️" : ok ? "✓" : ""}</span></div>
      <div class="progress thin"><div style="width:0;${bad ? "background:var(--bad)" : `background:var(--${pid})`}" data-width="${pct * 100}%"></div></div>
    </div>`;
  }

  function weekChart(pid, plan) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(todayStr(), i - 6));
    const vals = days.map((d) => ({ d, kcal: dayTotals(d, pid).kcal, n: foodList(d, pid).length }));
    if (!vals.some((v) => v.n)) return `<div class="empty"><span class="e">📊</span>Your week appears here once you log food.</div>`;
    const W = clamp(($("#view")?.clientWidth || 640) - 66, 280, 900), H = 190, m = { t: 18, r: 8, b: 26, l: 8 };
    const target = plan.ok ? plan.target : null;
    const max = Math.max(...vals.map((v) => v.kcal), target || 0) * 1.12 || 1;
    const bw = (W - m.l - m.r) / 7;
    const y = (v) => m.t + (1 - v / max) * (H - m.t - m.b);
    let bars = "";
    vals.forEach((v, i) => {
      const x = m.l + i * bw + bw * 0.2, w = bw * 0.6;
      const lbl = fmtDate(v.d, { weekday: "short" });
      if (v.n) {
        const h = Math.max(4, y(0) - y(v.kcal));
        const over = target && v.kcal > target * 1.1;
        bars += `<rect x="${x}" y="${y(0) - h}" width="${w}" height="${h}" rx="4" fill="${over ? "var(--bad)" : `var(--${pid})`}" opacity="${v.d === todayStr() ? 0.55 : 1}"><title>${lbl}: ${fmtN(v.kcal)} kcal${target ? ` (target ${fmtN(target)})` : ""}</title></rect>`;
      } else {
        bars += `<text x="${x + w / 2}" y="${y(0) - 6}" text-anchor="middle" class="axis-label">–</text>`;
      }
      bars += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle" class="axis-label" ${v.d === todayStr() ? 'style="font-weight:900;fill:var(--text)"' : ""}>${v.d === todayStr() ? "Today" : lbl}</text>`;
    });
    const tl = target ? `<line class="goal" stroke="var(--text)" x1="${m.l}" x2="${W - m.r}" y1="${y(target)}" y2="${y(target)}"/><text x="${W - m.r}" y="${y(target) - 6}" text-anchor="end" class="axis-label" style="fill:var(--text);font-weight:800">Target ${fmtN(target)}</text>` : "";
    const logged = vals.filter((v) => v.d !== todayStr() && isLoggedDay(v.d, pid));
    const avg = logged.length ? logged.reduce((n, v) => n + v.kcal, 0) / logged.length : null;
    const weekDef = plan.ok ? logged.reduce((n, v) => n + (calcPlan(pid, v.d).tdee - v.kcal), 0) : null;
    return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Calories eaten each day this week">
        <line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>${bars}${tl}</svg></div>
      <div class="stats" style="grid-template-columns:repeat(3,1fr);margin-top:10px">
        <div class="stat"><div class="v">${avg != null ? fmtN(avg) : "—"}</div><div class="l">Avg kcal/day</div></div>
        <div class="stat"><div class="v ${weekDef > 0 ? "delta-down" : ""}">${weekDef != null && logged.length ? fmtN(weekDef) : "—"}</div><div class="l">Week deficit</div></div>
        <div class="stat"><div class="v">${weekDef != null && logged.length ? fmtW(Math.max(0, weekDef) / KCAL_PER_KG, 2) : "—"}</div><div class="l">≈ Fat burned</div></div>
      </div>
      <p class="small muted" style="margin:6px 0 0">Averages use past days with 2+ meals logged. Today is shown faded until it's over.</p>`;
  }

  function planCard(pid, plan) {
    const p = person(pid);
    const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${label}</option>`;
    const results = plan.ok ? `
      <div class="plan-results">
        <div><div class="v">${fmtN(plan.bmr)}</div><div class="l">BMR (at rest)</div></div>
        <div><div class="v">${fmtN(plan.tdee)}</div><div class="l">Burn / day</div></div>
        <div><div class="v" style="color:var(--accent)">${fmtN(plan.target)}</div><div class="l">Eat / day</div></div>
        <div><div class="v">${fmtN(plan.deficit)}</div><div class="l">Deficit / day</div></div>
        <div><div class="v">${plan.protein} g</div><div class="l">Protein</div></div>
        <div><div class="v">${plan.fiber} g</div><div class="l">Fibre</div></div>
      </div>
      <p class="small" style="margin:10px 0 0">${plan.reached ? "👑 Goal reached — your target is now <b>maintenance</b>. Enjoy it!" :
        plan.eta ? `At this pace you'd reach <b>${fmtW(p.goalKg)}</b> around <b>${fmtDate(plan.eta, { day: "numeric", month: "long", year: "numeric" })}</b> (~${Math.round(plan.weeks)} weeks). 🗓️` :
        p.goalKg == null ? "Set a goal weight to see your finish-line date." : ""}
        <span class="muted">Based on your latest weigh-in (${fmtW(plan.w)}) — updates automatically every time you weigh in.</span></p>` :
      `<p class="small txt-bad" style="margin:8px 0 0">Add ${plan.missing.join(", ")} to calculate your calories.</p>`;
    return `<div class="card" style="${pcStyle(pid)}">
      <h2>🎯 ${esc(p.name)}'s plan & goals</h2>
      <form class="grid person-form" data-pid="${pid}">
        <div class="grid grid-3">
          <label class="field">Sex<select name="sex">${opt("", p.sex || "", "—")}${opt("f", p.sex, "Female")}${opt("m", p.sex, "Male")}</select></label>
          <label class="field">Age<input type="number" name="age" min="15" max="100" inputmode="numeric" value="${p.age ?? ""}" placeholder="30"/></label>
          <label class="field">Height (cm)<input type="number" name="heightCm" min="100" max="250" inputmode="decimal" value="${p.heightCm ?? ""}" placeholder="165"/></label>
        </div>
        <label class="field">Activity level<select name="activity">${Object.entries(ACTIVITY).map(([k, v]) => opt(k, p.activity || "light", v[1])).join("")}</select></label>
        <div class="grid grid-2">
          <label class="field">Goal weight (${unit()})<input type="number" name="goalKg" step="0.1" inputmode="decimal" value="${p.goalKg != null ? toDisp(p.goalKg).toFixed(1) : ""}" placeholder="${unit() === "kg" ? "60" : "130"}"/></label>
          <label class="field">Pace<select name="paceKg">${PACES.map(([v, l]) => opt(v, p.paceKg ?? 0.5, l)).join("")}</select></label>
        </div>
        ${p.sex === "f" ? `<label class="field">Special situation<select name="special">${opt("none", p.special || "none", "None")}${opt("breastfeeding", p.special, "Breastfeeding")}${opt("pregnant", p.special, "Pregnant")}</select></label>` : ""}
        <button class="btn" type="submit">Save plan</button>
      </form>
      ${results}
    </div>`;
  }

  function viewEat() {
    const pid = ui.person, p = person(pid), date = ui.date, isToday = date === todayStr();
    const other = state.people.find((x) => x.id !== pid);
    const plan = calcPlan(pid, date);
    const list = foodList(date, pid);
    const tot = sumFood(list);
    if (!ui.meal) ui.meal = defaultMeal();

    const seg = state.people.map((pp) => `<button style="${pcStyle(pp.id)}" class="${pp.id === pid ? "active" : ""}" data-person="${pp.id}">${esc(pp.emoji)} ${esc(pp.name)}</button>`).join("");

    // live status line for the day
    let status = "";
    if (plan.ok) {
      const left = plan.target - tot.kcal;
      if (!list.length) status = `<span class="muted">Nothing logged yet — you have <b>${fmtN(plan.target)} kcal</b> to enjoy today.</span>`;
      else if (left >= 0) status = `<b class="txt-good">${fmtN(left)} kcal left</b> <span class="muted">· deficit so far ≈ ${fmtN(plan.tdee - tot.kcal)} kcal</span>`;
      else if (-left <= plan.target * 0.1) status = `<b>${fmtN(-left)} kcal over</b> <span class="muted">— close enough, still a deficit of ${fmtN(plan.tdee - tot.kcal)} kcal 👍</span>`;
      else status = `<b class="txt-bad">${fmtN(-left)} kcal over target</b> <span class="muted">— one day won't undo your progress. Back on track next meal 💪</span>`;
      if (isToday && new Date().getHours() >= 20 && isLoggedDay(date, pid) && tot.kcal < plan.floor * 0.85)
        status += `<div class="alert bad" style="margin-top:8px"><b>🚨 Very low intake today (${fmtN(tot.kcal)} kcal).</b> Have a protein-rich snack — eating too little backfires.</div>`;
    } else status = `<span class="muted">Fill in <b>My plan</b> below to get a calorie target.</span>`;

    const mealChips = MEALS.map(([k, e, l]) => `<button type="button" class="chip ${ui.meal === k ? "active" : ""}" data-meal="${k}">${e} ${l}</button>`).join("");

    // recent foods for one-tap logging (both partners, last 21 days)
    const seen = new Set(); ui.recent = [];
    for (let i = 0; i < 21 && ui.recent.length < 10; i++) {
      const d = addDays(todayStr(), -i);
      for (const pp of [pid, other.id]) for (const it of [...foodList(d, pp)].reverse()) {
        if (seen.has(it.name) || ui.recent.length >= 10) continue;
        seen.add(it.name); ui.recent.push(it);
      }
    }
    const recent = ui.recent.length ? `<div class="small muted" style="margin:12px 0 6px;font-weight:800">Quick add</div><div class="chips">${ui.recent.map((it, i) => `<button class="chip" data-quick="${i}">+ ${esc(it.name)} <span class="muted">${fmtN(it.kcal)}</span></button>`).join("")}</div>` : "";

    const meals = MEALS.map(([k, e, l]) => {
      const items = list.filter((i) => i.meal === k);
      if (!items.length) return "";
      const st = sumFood(items);
      return `<div class="meal-head"><span>${e} ${l}</span><span class="spacer"></span><span class="muted">${fmtN(st.kcal)} kcal · ${Math.round(st.p)} g protein</span></div>
        ${items.map((i) => `<div class="food-item">
          <div class="fi-main">
            <div class="fi-name">${esc(i.name)} ${i.est ? `<span class="est" title="Not in our database — rough estimate. Tap ✏️ to adjust.">≈ estimate</span>` : ""}</div>
            <div class="small muted">${esc(i.serving)} · P ${Math.round(i.p * i.qty)} g · C ${Math.round(i.c * i.qty)} g · F ${Math.round(i.f * i.qty)} g</div>
          </div>
          <div class="qty"><button data-fqty="${i.id}:-1" aria-label="Less">−</button><span>${+i.qty.toFixed(2)}×</span><button data-fqty="${i.id}:1" aria-label="More">+</button></div>
          <div class="fi-kcal">${fmtN(i.kcal * i.qty)}<span class="small muted"> kcal</span></div>
          <div class="fi-actions">
            <button class="x-btn" data-fedit="${i.id}" title="Edit calories/protein">✏️</button>
            <button class="x-btn" data-fcopy="${i.id}" title="Add to ${esc(other.name)} too">${esc(other.emoji)}+</button>
            <button class="x-btn" data-fdel="${i.id}" title="Remove">✕</button>
          </div>
        </div>`).join("")}`;
    }).join("");

    const checks = healthChecks(pid);
    const icon = { good: "✅", warn: "⚠️", bad: "🚨", info: "💡" };

    return `
      <div class="grid" style="${pcStyle(pid)}">
        <div class="seg">${seg}</div>
        <div class="card">
          <div class="date-nav">
            <button class="icon-btn" data-shift-day="-1" aria-label="Previous day">‹</button>
            <div class="date-label">${isToday ? "Today" : fmtDate(date, { weekday: "long" })}<div class="small muted">${fmtDate(date, { day: "numeric", month: "long", year: "numeric" })}</div></div>
            <button class="icon-btn" data-shift-day="1" ${isToday ? "disabled style='opacity:.3'" : ""} aria-label="Next day">›</button>
          </div>
          <div class="eat-summary">
            ${kcalRing(tot.kcal, plan.ok ? plan.target : 0, pid)}
            <div class="macros">
              ${plan.ok ? macroRow("💪 Protein", tot.p, plan.protein, "min", pid) + macroRow("🥦 Fibre", tot.fib, plan.fiber, "min", pid) + macroRow("🍬 Sugar", tot.sug, plan.sugarMax, "max", pid) : ""}
              <div class="small muted" style="margin-top:4px">Carbs ${Math.round(tot.c)} g · Fat ${Math.round(tot.f)} g</div>
            </div>
          </div>
          <div class="small" style="margin-top:10px">${status}</div>
        </div>

        <div class="card">
          <h2>🍽️ What did you eat?</h2>
          <div class="chips" style="margin-bottom:10px">${mealChips}</div>
          <form id="food-form" autocomplete="off">
            <div class="food-input-wrap">
              <textarea name="text" id="food-text" rows="2" placeholder="e.g. 2 roti canai, teh tarik kurang manis">${esc(ui.draft || "")}</textarea>
              <div id="suggest" class="chips suggest"></div>
            </div>
            <button class="btn block" type="submit" style="margin-top:10px">Add to ${MEALS.find((m) => m[0] === ui.meal)[2].toLowerCase()} ✨</button>
          </form>
          <p class="small muted" style="margin:8px 0 0">Write it however you like: <i>“nasi lemak ayam + milo ais”</i>, <i>“150g chicken breast and brown rice”</i>, <i>“satay 10 cucuk”</i>, <i>“kuih x2”</i>. Words like <i>besar / kecil / kurang manis / kosong</i> adjust the numbers. Unknown foods get a smart estimate you can tweak.</p>
          ${recent}
        </div>

        <div class="card">
          <h2>📋 ${isToday ? "Today's" : "Day's"} food <span class="spacer"></span><span class="pill">${fmtN(tot.kcal)} kcal</span></h2>
          ${meals || `<div class="empty"><span class="e">🥢</span>Nothing logged ${isToday ? "yet today" : "for this day"}.</div>`}
        </div>

        <div class="card">
          <h2>🩺 Diet health check</h2>
          <div class="alerts">${checks.map((c) => `<div class="alert ${c.lvl}"><b>${icon[c.lvl]} ${c.title}</b><div>${c.body}</div></div>`).join("")}</div>
        </div>

        <div class="card">
          <h2>📊 This week</h2>
          ${weekChart(pid, calcPlan(pid))}
        </div>

        ${planCard(pid, calcPlan(pid))}

        <button class="card guide-link" data-goto="guide">
          <span style="font-size:34px">📚</span>
          <span style="flex:1;text-align:left"><b>Diet guide for the two of you</b><br><span class="small muted">Calories, protein, Malaysian food swaps, plateaus, weigh-in tips…</span></span>
          <span style="font-size:22px">›</span>
        </button>
      </div>`;
  }

  const GUIDE = [
    ["🔥", "How fat loss actually works", `
      <p>You lose fat when you eat fewer calories than you burn — a <b>calorie deficit</b>. About <b>7,700 kcal ≈ 1 kg of body fat</b>, so a 500 kcal/day deficit ≈ 0.5 kg per week.</p>
      <p>Your daily burn (TDEE) = <b>BMR</b> (what your body uses at rest, ~60–70%) + digestion (~10%) + all movement (exercise <i>and</i> everyday walking, chores, fidgeting).</p>
      <p>This app uses the <b>Mifflin-St Jeor</b> equation, the most accurate simple formula. It's still an estimate (±10%). Your real weigh-ins are the truth: if the scale isn't moving after 3–4 weeks, eat ~150–200 kcal less or move more.</p>`],
    ["🐢", "Safe pace: slow wins", `
      <ul><li>Aim for <b>0.25–1% of body weight per week</b> (about 0.25–0.75 kg for most people).</li>
      <li>Never go under <b>1,200 kcal (women) / 1,500 kcal (men)</b> without a doctor's supervision.</li>
      <li>Crash diets lose muscle and water, slow your metabolism, raise gallstone risk and almost always rebound.</li>
      <li>The closer you are to your goal, the slower it gets — that's normal, not failure.</li></ul>`],
    ["💪", "Protein: your #1 dieting tool", `
      <p>Aim for <b>1.6 g per kg</b> of goal body weight per day. Protein keeps you full, protects muscle (so the weight you lose is fat) and burns more calories to digest.</p>
      <p><b>Easy local sources (≈ protein):</b> 2 telur (13 g) · ayam bakar 1 piece (25 g) · ikan bakar (35 g) · tempe 80 g (12 g) · tauhu 100 g (15 g) · tuna can (26 g) · Greek yogurt (17 g) · susu rendah lemak 1 glass (9 g) · dhal 1 cup (18 g) · whey scoop (24 g).</p>
      <p>Tip: put a <b>palm-size</b> portion of protein on every plate, and eat it first.</p>`],
    ["🍽️", "Suku-suku separuh (the Malaysian Healthy Plate)", `
      <p>The Ministry of Health's simple rule — no counting needed:</p>
      <ul><li><b>½ plate</b> sayur + buah (vegetables & fruit)</li><li><b>¼ plate</b> protein (ayam, ikan, telur, tempe, tauhu)</li><li><b>¼ plate</b> carbs (nasi, mee, roti — choose wholegrain when you can)</li></ul>
      <p>Plus <b>plain water</b> to drink. 8 glasses a day is a good target.</p>`],
    ["🔄", "Smart Malaysian swaps", `
      <table class="swap"><tbody>
      <tr><td>Teh tarik (150 kcal)</td><td>→ Teh tarik kurang manis (~110) / Teh O kosong (3)</td></tr>
      <tr><td>Milo ais (200)</td><td>→ Milo kosong or low-fat milk (~110)</td></tr>
      <tr><td>Roti canai ×2 (600)</td><td>→ Thosai/chapati + dhal (~300)</td></tr>
      <tr><td>Nasi lemak ayam goreng (750)</td><td>→ Nasi lemak biasa + telur rebus (~520)</td></tr>
      <tr><td>Mee/kuey teow goreng (650–740)</td><td>→ Mee/kuey teow soup (~350)</td></tr>
      <tr><td>Ayam goreng (280)</td><td>→ Ayam bakar/panggang (220), skin off (~170)</td></tr>
      <tr><td>Nasi campur with kuah banjir</td><td>→ Kuah on the side, 1 scoop rice, 2 sayur</td></tr>
      <tr><td>Sirap bandung / bubble tea (180–330)</td><td>→ Air kosong, sparkling water, teh O ais limau kosong</td></tr>
      <tr><td>Kuih ×3 at tea time (~400)</td><td>→ 1 kuih + fruit (~200)</td></tr>
      </tbody></table>
      <p>Drinks are the sneakiest calories: 2 sweet drinks a day ≈ 300 kcal ≈ <b>3.5 kg a year</b>.</p>`],
    ["🥦", "Fibre, sugar & salt", `
      <ul><li><b>Fibre:</b> 25 g (women) / 30 g (men). Keeps you full and helps digestion. Sayur, buah (jambu batu, betik, oren), oats, brown rice, beans, tempe.</li>
      <li><b>Sugar:</b> under 50 g/day, ideally 25 g (~6 tsp). One can of soft drink = 35 g.</li>
      <li><b>Salt:</b> under 5 g/day (1 tsp). Kicap, sos, belacan, ikan masin and instant noodles are very salty — salt also makes the scale jump with water.</li></ul>`],
    ["🏋️", "Exercise: strength + steps", `
      <ul><li><b>Strength training 2–3× a week</b> (push-ups, squats, lunges, weights) keeps muscle so you lose fat, not shape.</li>
      <li><b>Daily steps</b> matter more than you think: 7,000–10,000 steps burns 200–400 kcal. Walk together after dinner!</li>
      <li>You can't out-train a bad diet — a 30-min jog (~300 kcal) burns less than half a plate of mee goreng (~660). Diet drives the weight; exercise drives health and shape.</li>
      <li>Don't "eat back" workout calories — your activity level already counts them.</li></ul>`],
    ["🏢", "Treadmill settings, quiet gym times & home kit", `
      <p><b>Treadmill plan</b> (starting speeds — women / men; adjust with the <i>talk test</i>):</p>
      <table class="swap"><tbody>
      <tr><td>Phase 1 🌱</td><td>Easy: 20 min · 4.5 / 5.0 km/h · 1%<br>Cardio: 20 min · 5.0 / 5.5 km/h · 2%</td></tr>
      <tr><td>Phase 2 🧱</td><td>Easy: 25 min · 4.8 / 5.3 km/h · 2%<br>Cardio: incline walk 30 min · 5.0 / 5.5 km/h · 4–5%</td></tr>
      <tr><td>Phase 3 💪</td><td>Easy: 30 min · 5.0 / 5.5 · 3%<br>Cardio: 6 × (1 min jog 7.0 / 7.5 + 2 min walk) — or knee-friendly 6 × (2 min at 8% + 2 min at 3%)</td></tr>
      <tr><td>Phase 4 ⚡</td><td>Easy: 35 min · 4%<br>Cardio: 8 × (2 min jog 7.5 / 8.0 + 1 min walk) — or hill walk 30 min at 8–10%</td></tr>
      <tr><td>Phase 5 🏆</td><td>Easy: 40 min · 5%<br>Cardio: easy jog 20–25 min · 7.5 / 8.5 km/h — or "12-3-30": 30 min at 10–12% incline, ~4.8 km/h</td></tr>
      </tbody></table>
      <ul><li><b>Incline walking is the secret weapon</b> — it burns almost as much as jogging but is far kinder to knees.</li>
      <li>Always 3 min easy (4 km/h, 0%) at the start and end. Clip on the safety key.</li>
      <li><b>Don't hold the handrails</b> — leaning on them can cut the calories burned by a third and hurts posture. Light touch for balance is fine.</li>
      <li>Talk test: easy days = chat in full sentences; cardio days = short sentences only.</li>
      <li>Feeling bored? Save a podcast or a drama episode for treadmill time only.</li></ul>
      <p><b>Beating the crowd 🕕</b> Most condo gyms are busiest on weekdays roughly 6:30–8:30 pm (after work) and on weekend mornings. Quietest: <b>6:00–7:00 am</b>, <b>5:30–6:30 pm</b> (just before the rush) or <b>after 9 pm</b>. Pick your slot in <i>Workout → Program settings</i> — the coach reminds you. Weekends are home sessions, so no crowds at all.</p>
      <p><b>Your kettlebell 🔔</b> Good starting weights: women 6–8 kg, men 10–12 kg. Time to go heavier when you can do every set with 2–3 reps "left in the tank" and perfect form. Set your weight in Program settings so each exercise shows it.</p>
      <p><b>Worth buying (in this order) 🛒</b></p>
      <ol><li><b>Mini resistance bands set</b> (≈ RM20–40) — glute activation and warm-ups; great for the weekend sessions.</li>
      <li><b>A heavier kettlebell</b> when you're ready (women 10–12 kg, men 14–16 kg; ≈ RM60–150). Two bells also means you can train at the same time.</li>
      <li><b>Foam roller</b> (≈ RM30–60) — 5–10 min on rest days for tight legs and back.</li>
      <li><b>Proper running/training shoes</b> if yours are old — important for treadmill days.</li>
      <li>Optional: a <b>smart scale</b> or <b>step-counting watch</b>. Nothing else needed — no expensive machines.</li></ol>`],
    ["⚖️", "Weigh-in tips (so the number is fair)", `
      <ul><li>Same scale, same time: <b>morning, after the toilet, before eating</b>, minimal clothing.</li>
      <li>The scale can swing <b>1–2 kg day to day</b> from water, salt, carbs, constipation and hormones.</li>
      <li>Women: weight often rises a few days before and during a period — compare with the same point in your cycle.</li>
      <li>That's why we weigh every 2 weeks and watch the trend. Also notice clothes, energy and photos!</li></ul>`],
    ["🧱", "Hit a plateau?", `
      <ol><li>Re-check portions for a week — measure rice and oil, log every drink.</li>
      <li>Your burn falls as you lose weight; the app recalculates after every weigh-in.</li>
      <li>Add 2,000 steps a day before cutting more food.</li>
      <li>Sleep 7–9 h — poor sleep raises hunger hormones.</li>
      <li>Still stuck after 4 weeks? Take a 1–2 week maintenance "diet break", then resume.</li></ol>`],
    ["😴", "Sleep, stress & hunger", `
      <ul><li>Less than 6 h of sleep makes you eat ~300 kcal more the next day.</li>
      <li>Stress raises cortisol → cravings and water retention.</li>
      <li>Hungry? Drink water first, then eat protein + fibre. Don't skip breakfast if it makes you overeat at night.</li>
      <li>Plan treats (kenduri, raya, makan-makan) instead of feeling guilty — enjoy, then back to normal next meal.</li></ul>`],
    ["💞", "Doing it as a couple", `
      <ul><li>Your numbers will differ — men usually burn more, so equal plates ≠ equal deficit. Dish out by plan, not by habit.</li>
      <li>Cook together, share a big salad or sup, split a dessert.</li>
      <li>Celebrate non-scale wins: better sleep, more energy, a longer walk, looser jeans.</li>
      <li>Cheer, don't police. A bad day for one is a hug, not a lecture. 🤗</li></ul>`],
    ["🩺", "When to talk to a doctor", `
      <p>This app gives <b>general estimates, not medical advice</b>. Please check with a doctor or dietitian first if you are pregnant or breastfeeding, have diabetes, high blood pressure, kidney, heart or thyroid conditions, a history of eating disorders, or take regular medication. Stop and get help if you feel dizzy, faint, have heart palpitations, or your periods stop.</p>`],
  ];

  function viewGuide() {
    return `<div class="grid">
      <div class="card hero"><div class="small">Diet guide</div><div class="quote">Everything we know to help you two get there 💞</div></div>
      <button class="btn ghost" data-goto="eat" style="justify-self:start">‹ Back to Eat</button>
      ${GUIDE.map(([e, t, body], i) => `<details class="card guide" ${i === 0 ? "open" : ""}><summary><span class="g-emoji">${e}</span>${t}</summary><div class="g-body">${body}</div></details>`).join("")}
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
        ${syncCard()}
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
          <h2>💾 Backup</h2>
          <p class="small muted" style="margin-top:-4px">Download a copy of all your data, or restore one.</p>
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

  // ---------------------------------------------------------------- sync
  const SYNC_LABEL = {
    off: ["⚪", "Not set up"],
    connecting: ["🟡", "Connecting…"],
    syncing: ["🟡", "Syncing…"],
    live: ["🟢", "Live — changes show on both phones within seconds"],
    offline: ["🔴", "Offline — changes are kept on this phone and sync when you're back online"],
    error: ["⚠️", "Problem"],
  };

  function syncCard() {
    const st = window.CoupleSync?.getStatus() || { on: false };
    const meSel = `<label class="field">Who uses this phone?<select id="me-sel">${state.people.map((p) => `<option value="${p.id}" ${state.settings.meId === p.id ? "selected" : ""}>${esc(p.emoji)} ${esc(p.name)}</option>`).join("")}</select></label>`;
    if (st.on) {
      const [dot, label] = SYNC_LABEL[st.state] || SYNC_LABEL.connecting;
      const link = `${location.origin}${location.pathname}#join=${CoupleSync.inviteCode()}`;
      return `<div class="card">
        <h2>🔄 Sync between phones</h2>
        <div class="sync-status ${st.state}">${dot} <b>${label}</b>${st.pending ? ` <span class="muted">(${st.pending} change${st.pending === 1 ? "" : "s"} waiting)</span>` : ""}${st.msg ? `<div class="small">${esc(st.msg)}</div>` : ""}
          <div class="small muted" style="margin-top:4px">Last synced: ${st.lastSync ? fmtAgo(st.lastSync) : "not yet"}</div></div>
        <div class="sync-code">Sync code <b>${esc(st.code)}</b><span class="small muted">Must be the same on both phones. If it's different, one phone tapped “Create sync” — disconnect it and join with the invite link instead.</span></div>
        <div class="grid" style="margin-top:12px">
          ${meSel}
          <label class="field">Invite link for the other phone<input type="text" id="invite-link" readonly value="${esc(link)}"/></label>
          <div class="row">
            <button class="btn sm" id="share-invite">📤 Share invite</button>
            <button class="btn ghost sm" id="copy-invite">📋 Copy</button>
            <button class="btn ghost sm" id="sync-now">🔁 Sync now</button>
            <span class="spacer"></span>
            <button class="btn ghost sm" id="sync-leave">Disconnect</button>
          </div>
          <p class="small muted" style="margin:0">🔒 Anyone with this link can see and change your data, so only share it with each other.</p>
          ${isIOS() && !isStandalone() ? `<p class="small" style="margin:0">📱 <b>Adding to Home Screen?</b> Do it from this page (Share → Add to Home Screen) — the new app connects itself. If it ever shows empty, paste the invite link into it once.</p>` : ""}
        </div>
      </div>`;
    }
    return `<div class="card">
      <h2>🔄 Sync between phones</h2>
      <p class="small muted" style="margin-top:-4px">Use the app on both phones with the same data, updated live. It uses a free Firebase database that you own (about 5 minutes to set up, once).</p>
      <details class="guide-steps" data-keep="sync-steps"><summary><b>📖 One-time setup (only one of you needs to do this)</b></summary>
        <ol>
          <li>Open <b>console.firebase.google.com</b> and sign in with a Google account → <b>Create a project</b> (any name, e.g. <i>diet-journey</i>; you can turn Google Analytics off).</li>
          <li>In the left menu: <b>Build → Realtime Database → Create database</b>. Pick location <b>Singapore (asia-southeast1)</b> → <b>Start in locked mode</b> → Enable.</li>
          <li>Open the <b>Rules</b> tab, replace everything with the rules below and press <b>Publish</b>:
            <pre class="code" id="rules-text">{
  "rules": {
    ".read": false,
    ".write": false,
    "rooms": {
      "$room": {
        ".read": "$room.length >= 20",
        ".write": "$room.length >= 20"
      }
    }
  }
}</pre><button class="btn ghost sm" id="copy-rules" type="button">📋 Copy rules</button></li>
          <li>Go back to the <b>Data</b> tab and copy the link at the top. It looks like <i>https://diet-journey-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app</i></li>
          <li>Paste it below and press <b>Create sync</b>. Then send the invite link to your partner and open it on their phone. Done! 🎉</li>
        </ol>
      </details>
      <form id="sync-create" class="grid" style="margin-top:12px">
        ${meSel}
        <label class="field">Firebase database URL<input type="text" name="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://….firebasedatabase.app"/></label>
        <p class="small" style="margin:0">⚠️ Only <b>one</b> phone taps Create. The other phone uses <b>Join</b> below.</p>
        <button class="btn" type="submit">✨ Create sync (I'm first)</button>
      </form>
      <div class="or">or</div>
      <form id="sync-join" class="grid">
        <p class="small muted" style="margin:0">📱 iPhone tip: the home-screen app doesn't share data with Safari. Open the app from the home screen, then paste the invite link here.</p>
        <label class="field">Got an invite from your partner? Paste the link or code<input type="text" name="code" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://…#join=…"/></label>
        <button class="btn ghost" type="submit">🤝 Join my partner</button>
      </form>
    </div>`;
  }

  function updateSyncIndicator(st) {
    const el = $("#sync-ind");
    if (!el) return;
    el.hidden = !st.on;
    const [dot] = SYNC_LABEL[st.state] || SYNC_LABEL.connecting;
    el.textContent = dot;
    el.title = "Sync: " + (SYNC_LABEL[st.state] || SYNC_LABEL.connecting)[1];
    // refresh the status line if Settings is open (don't redraw while typing)
    if (ui.tab === "settings" && !isTyping()) render();
  }

  function fmtAgo(t) {
    const s = Math.round((Date.now() - t) / 1000);
    return s < 10 ? "just now" : s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : fmtDate(ymd(new Date(t)), { day: "numeric", month: "short" });
  }
  const isTyping = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "checkbox"; };
  let pendingRemoteRender = false;
  function applyRemoteState(s) {
    state = migrate(s);
    levelCache = {};
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
    if (isTyping()) pendingRemoteRender = true; else render();
    checkNewBadges();
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (pendingRemoteRender && !isTyping()) { pendingRemoteRender = false; render(); } }, 50));

  async function doJoin(code) {
    try {
      CoupleSync.decodeInvite(code);
    } catch (e) { return toast("⚠️ " + e.message, 4000); }
    toast("Connecting…");
    try {
      await CoupleSync.join(code, state);
      toast("🤝 Connected! Your data will merge with your partner's in a moment.", 4000);
      confetti(120);
    } catch (e) { toast("⚠️ " + e.message, 5000); }
    updateInstallLink();
    render();
  }

  // ---------------------------------------------------------------- home-screen install
  // iPhones give a home-screen app its own empty storage, separate from Safari. While this
  // phone is synced we keep the sync code in the page address (and in the install manifest),
  // so an app added to the home screen from here connects itself the first time it opens.
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () => window.navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  let manifestUrl = null;
  function updateInstallLink() {
    if (!window.CoupleSync || !isIOS()) return;
    const st = CoupleSync.getStatus();
    const link = document.querySelector('link[rel="manifest"]');
    const base = location.origin + location.pathname.replace(/[^/]*$/, "");
    if (manifestUrl) { URL.revokeObjectURL(manifestUrl); manifestUrl = null; }
    if (!st.on) {
      if (link) link.setAttribute("href", "manifest.webmanifest");
      if (location.search) history.replaceState(null, "", location.pathname + location.hash);
      return;
    }
    const query = `?join=${CoupleSync.inviteCode()}&me=${state.settings.meId || "p1"}`;
    if (location.search !== query) history.replaceState(null, "", location.pathname + query + location.hash);
    if (link) {
      const m = { name: "Our Diet Journey", short_name: "Diet Journey", start_url: base + query, scope: base, display: "standalone",
        background_color: "#fff7f0", theme_color: "#ff7a59",
        icons: [{ src: base + "icon-192.png", sizes: "192x192", type: "image/png" }, { src: base + "icon-512.png", sizes: "512x512", type: "image/png" }] };
      manifestUrl = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: "application/manifest+json" }));
      link.setAttribute("href", manifestUrl);
    }
  }

  function connectCard() {
    if (!window.CoupleSync || CoupleSync.getStatus().on || !isStandalone()) return "";
    return `<div class="card connect-card">
      <h2>🔄 Connect this app to your sync</h2>
      <p class="small" style="margin-top:-4px">On iPhone, the home-screen app starts empty — it doesn't share data with Safari. Paste your invite link once to bring everything in.</p>
      <form id="sync-join" class="grid">
        <label class="field">Who uses this phone?<select name="me">${state.people.map((p) => `<option value="${p.id}" ${(state.settings.meId || "p1") === p.id ? "selected" : ""}>${esc(p.emoji)} ${esc(p.name)}</option>`).join("")}</select></label>
        <label class="field">Invite link (Safari → Settings → Sync → 📋 Copy)<input type="text" name="code" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://…#join=…"/></label>
        <button class="btn" type="submit">🤝 Connect</button>
      </form>
    </div>`;
  }

  // ---------------------------------------------------------------- render
  function render(opts = {}) {
    const view = $("#view");
    const scroll = window.scrollY;
    const fn = { home: viewHome, weigh: viewWeigh, eat: viewEat, guide: viewGuide, workout: viewWorkout, badges: viewBadges, settings: viewSettings }[ui.tab];
    const keepOpen = [...view.querySelectorAll("details[data-keep][open]")].map((d) => d.dataset.keep);
    view.innerHTML = fn();
    keepOpen.forEach((k) => view.querySelector(`details[data-keep="${k}"]`)?.setAttribute("open", ""));
    if (opts.animate) { view.classList.remove("view-enter"); void view.offsetWidth; view.classList.add("view-enter"); window.scrollTo(0, 0); }
    else window.scrollTo(0, scroll);
    document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === (ui.tab === "guide" ? "eat" : ui.tab)));

    const start = journeyStart();
    $("#day-count").textContent = start ? `Day ${daysBetween(start, todayStr()) + 1} of our journey` : "Starting today ✨";
    $("#app-title").textContent = `${state.people[0].name} & ${state.people[1].name}`;

    animateRings(view);
    if (opts.animate) countUp(view);
    wireChart(view);
  }

  function goto(tab) {
    ui.tab = tab;
    if (tab === "weigh" || tab === "workout" || tab === "eat") ui.date = todayStr();
    if (tab === "eat") ui.meal = null;
    location.hash = tab;
    render({ animate: true });
  }

  function addFoods(pid, date, items) {
    const meal = ui.meal || defaultMeal();
    const add = items.map((i, n) => ({ id: uid(), o: Date.now() + n, meal, name: i.name, serving: i.serving, qty: i.qty || 1, kcal: i.kcal, p: i.p, c: i.c, f: i.f, fib: i.fib, sug: i.sug, est: !!i.est }));
    setFoodList(date, pid, [...foodList(date, pid), ...add]);
    save();
    const kcal = sumFood(add).kcal;
    const est = add.some((i) => i.est);
    vibrate();
    render();
    const pl = calcPlan(pid, date);
    const left = pl.ok ? pl.target - dayTotals(date, pid).kcal : null;
    toast(`+${fmtN(kcal)} kcal ${add.length > 1 ? `(${add.length} items)` : `· ${add[0].name}`}${est ? " · ≈ estimated" : ""}${left != null ? ` · ${left >= 0 ? fmtN(left) + " left" : fmtN(-left) + " over"}` : ""}`, 3000);
    checkNewBadges();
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

    if (ds.prog) {
      const pr = prog(ui.person);
      const [act, val] = ds.prog.split(":");
      if (act === "adjust") {
        const before = levelAt(ui.person, todayStr());
        pr.adjust = (pr.adjust || 0) + +val;
        levelCache = {};
        const after = levelAt(ui.person, todayStr());
        if (after === before) { pr.adjust -= +val; return toast(+val < 0 ? "Already at the first level 🙂" : "Already at the top level 🏆"); }
        pr.seenLevel = after;
        save();
        toast(+val < 0 ? `Back to Level ${after}. Listen to your body — no shame in that 🤗` : `Skipped ahead to Level ${after} 🚀`, 3000);
      } else if (act === "off") {
        if (!confirm("Switch to your own custom routine? You can restart the program any time.")) return;
        pr.on = false; save(); toast("Switched to your own routine");
      } else if (act === "restart") {
        if (!confirm("Restart the beginner program from today for both of you?\n\nYou'll both be back at Week 1, Level 1 and earlier workout ticks won't count. Weigh-ins and food stay.")) return;
        restartProgram(todayStr());
        toast("🔄 Fresh start! Day 1 of your program is today 💪", 3500); confetti(120);
      } else if (act === "on") {
        Object.assign(pr, { on: true, start: todayStr(), seenLevel: null }); save();
        toast("🎓 Beginner program started! Week 1 starts now.", 3000); confetti(100);
      }
      return render();
    }
    if (ds.meal) { ui.meal = ds.meal; ui.draft = $("#food-text")?.value || ""; return render(); }
    if (ds.quick) {
      const it = ui.recent[+ds.quick];
      if (!it) return;
      addFoods(ui.person, ui.date, [{ ...it, qty: it.qty || 1 }]);
      return;
    }
    if (ds.sugg) {
      const ta = $("#food-text");
      const parts = ta.value.split(/(,|\+|\n|\bdan\b|\band\b)/i);
      const last = parts.pop() || "";
      const qty = (last.trim().match(/^(\d+(?:\.\d+)?)\s*x?\s/) || [""])[0];
      parts.push((parts.length ? " " : "") + qty + ds.sugg);
      ta.value = parts.join("") + ", ";
      ui.draft = ta.value;
      $("#suggest").innerHTML = "";
      ta.focus();
      return;
    }
    if (ds.fqty || ds.fdel || ds.fedit || ds.fcopy) {
      const pid = ui.person, date = ui.date;
      let list = [...foodList(date, pid)];
      const id = (ds.fqty || "").split(":")[0] || ds.fdel || ds.fedit || ds.fcopy;
      const it = list.find((x) => x.id === id);
      if (!it) return;
      if (ds.fqty) {
        const dir = +ds.fqty.split(":")[1];
        const step = it.qty < 1 || (it.qty === 1 && dir < 0) ? 0.25 : 0.5;
        it.qty = clamp(Math.round((it.qty + dir * step) * 100) / 100, 0.25, 50);
        vibrate(8);
      } else if (ds.fdel) {
        list = list.filter((x) => x !== it);
        toast(`Removed ${it.name}`);
      } else if (ds.fedit) {
        const k = prompt(`Calories for ONE serving of “${it.name}” (${it.serving}):`, Math.round(it.kcal));
        if (k === null) return;
        const kv = parseFloat(k);
        if (isNaN(kv) || kv < 0) return toast("Please enter a number");
        const pr = prompt(`Protein (g) for one serving of “${it.name}”:`, Math.round(it.p));
        const pv = parseFloat(pr);
        const ratio = it.kcal ? kv / it.kcal : 1;
        it.c = Math.round(it.c * ratio * 10) / 10; it.f = Math.round(it.f * ratio * 10) / 10; it.sug = Math.round(it.sug * ratio * 10) / 10;
        it.kcal = kv; if (!isNaN(pv) && pv >= 0) it.p = pv;
        it.est = false; it.serving = it.serving.replace("estimated portion", "your portion");
        toast("Updated ✏️");
      } else if (ds.fcopy) {
        const other = state.people.find((x) => x.id !== pid);
        setFoodList(date, other.id, [...foodList(date, other.id), { ...it, id: uid(), o: Date.now() }]);
        save(); toast(`Added to ${other.name}'s ${it.meal} too 💞`); checkNewBadges();
        return;
      }
      setFoodList(date, pid, list);
      save(); render();
      return checkNewBadges();
    }

    if (t.id === "sync-ind") return goto("settings");
    if (t.id === "copy-rules" || t.id === "copy-invite") {
      const text = t.id === "copy-rules" ? $("#rules-text").textContent : $("#invite-link").value;
      navigator.clipboard?.writeText(text).then(() => toast("📋 Copied!"), () => { toast("Select the text and copy it manually"); });
      return;
    }
    if (t.id === "share-invite") {
      const url = $("#invite-link").value;
      if (navigator.share) navigator.share({ title: "Our Diet Journey", text: "Open this on your phone to sync our diet journey 💞", url }).catch(() => {});
      else navigator.clipboard?.writeText(url).then(() => toast("📋 Invite link copied — send it to your partner"));
      return;
    }
    if (t.id === "sync-now") { CoupleSync.reconnect(); return toast("🔁 Syncing…"); }
    if (t.id === "sync-leave") {
      if (!confirm("Stop syncing on this phone? Your data stays on this phone and on your partner's phone.")) return;
      CoupleSync.leave(); updateInstallLink(); toast("Sync turned off on this phone"); return render();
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
      if (CoupleSync.getStatus().on) CoupleSync.leave(); // never wipe your partner's copy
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
      const targets = state.people.map((p) => { const pl = calcPlan(p.id); return pl.ok ? `${p.name} ${fmtN(pl.target)}` : null; }).filter(Boolean);
      toast((msgs.length ? msgs.join(" · ") : "Weigh-in saved! The journey begins 🚀") + (targets.length ? ` — new kcal targets: ${targets.join(" · ")}` : ""), 4200);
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

    if (f.id === "sync-create") {
      const url = String(fd.get("url") || "");
      state.settings.meId = $("#me-sel")?.value || "p1"; save();
      toast("Setting up…");
      CoupleSync.create(url, state).then(() => {
        toast("✨ Sync created! Now share the invite link with your partner.", 4000);
        updateInstallLink();
        confetti(120); render();
      }).catch((e) => toast("⚠️ " + e.message, 6000));
      return;
    }
    if (f.id === "sync-join") {
      state.settings.meId = fd.get("me") || $("#me-sel")?.value || state.settings.meId || "p2"; ui.person = state.settings.meId; save();
      return doJoin(fd.get("code"));
    }

    if (f.id === "food-form") {
      const items = FoodDB.parse(fd.get("text"));
      if (!items.length) return toast("Type what you ate 🙂");
      ui.draft = "";
      addFoods(ui.person, ui.date, items);
      return;
    }

    if (f.classList.contains("person-form")) {
      const p = person(f.dataset.pid);
      const num = (k) => { const v = parseFloat(fd.get(k)); return isNaN(v) ? null : v; };
      if (fd.has("name")) { const name = String(fd.get("name") || "").trim(); if (name) p.name = name; }
      if (fd.has("heightCm")) p.heightCm = num("heightCm");
      if (fd.has("goalKg")) { const g = num("goalKg"); p.goalKg = g == null ? null : Math.round(fromDisp(g) * 100) / 100; }
      if (fd.has("age")) p.age = num("age");
      if (fd.has("sex")) p.sex = fd.get("sex") || null;
      if (fd.has("activity")) p.activity = fd.get("activity");
      if (fd.has("paceKg")) p.paceKg = num("paceKg") ?? 0.5;
      if (fd.has("special")) p.special = fd.get("special");
      if (p.sex !== "f") p.special = "none";
      save();
      const pl = calcPlan(p.id);
      toast(pl.ok ? `Saved ✅ ${p.name}'s target: ${fmtN(pl.target)} kcal/day` : `Saved ${p.name} ✅`, 3000);
      render();
      return checkNewBadges();
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "unit-sel") { state.settings.unit = t.value; save(); return render(); }
    if (t.id === "theme-sel") { state.settings.theme = t.value; save(); applyTheme(); return render(); }
    if (t.id === "low-impact") { prog(ui.person).lowImpact = t.checked; save(); toast(t.checked ? "🦵 Knee-friendly versions on" : "Full versions on"); return render(); }
    if (t.id === "kb-kg") { const v = parseFloat(t.value); prog(ui.person).kbKg = isNaN(v) ? null : v; save(); toast(isNaN(v) ? "Kettlebell weight cleared" : `🔔 ${v} kg kettlebell saved`); return render(); }
    if (t.id === "gym-time") { state.settings.gymTime = t.value; save(); toast(`${gymSlot()[0]} Treadmill days set for ${gymSlot()[1]}`); return render(); }
    if (t.id === "rest-days") { prog(ui.person).restDays = +t.value; save(); toast(+t.value === 2 ? "😴 Thursday is now a full rest day too" : "Thursday is a cardio day again"); return render(); }
    if (t.id === "me-sel") { state.settings.meId = t.value; ui.person = t.value; save(); updateInstallLink(); return toast("👍 Saved — Eat and Workout open on your page first"); }
    if (t.id === "water-goal") { state.settings.waterGoal = clamp(parseInt(t.value) || 8, 1, 16); save(); return render(); }
    if (t.name === "date" && t.closest("#weigh-form")) { ui.date = t.value || todayStr(); return render(); }
    if (t.id === "import-file" && t.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data.people || !data.weighIns) throw new Error("bad file");
          if (!confirm(CoupleSync.getStatus().on ? "Replace the data with the backup? Because sync is on, this also updates your partner's phone." : "Replace the data on this device with the backup?")) return;
          state = migrate(data); save(); applyTheme(); toast("⬆️ Backup imported!"); confetti(80); render();
        } catch (_) { toast("⚠️ That doesn't look like a Diet Journey backup"); }
      };
      reader.readAsText(t.files[0]);
    }
  });

  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => $("#chart") && render(), 200); });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "food-text") return;
    ui.draft = e.target.value;
    const last = e.target.value.split(/,|\+|\n|\bdan\b|\band\b/i).pop().trim().replace(/^\d+(\.\d+)?\s*x?\s*/, "");
    const hits = FoodDB.search(last, 6);
    $("#suggest").innerHTML = hits.map((h) => `<button type="button" class="chip" data-sugg="${esc(h.name)}">${esc(h.name)} <span class="muted">${h.kcal} kcal · ${esc(h.serving)}</span></button>`).join("");
  });

  let lastDay = todayStr();
  const onResume = () => {
    if (document.hidden || todayStr() === lastDay) return;
    const prev = lastDay;
    lastDay = todayStr();
    if (ui.date === prev) ui.date = lastDay;
    ui.meal = null;
    levelCache = {};
    if (!isTyping()) render();
    checkLevelUps();
  };
  document.addEventListener("visibilitychange", onResume);
  window.addEventListener("focus", onResume);
  setInterval(onResume, 60000);

  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
  window.addEventListener("hashchange", () => {
    if (handleJoinHash()) return;
    const h = location.hash.slice(1);
    if (h && h !== ui.tab && TABS.includes(h)) { ui.tab = h; render({ animate: true }); }
  });

  // ---------------------------------------------------------------- boot
  const initial = location.hash.slice(1);
  if (TABS.includes(initial)) ui.tab = initial;
  // One-time: you started training for real on Friday 4 Dec 2026 — begin the program that day.
  try {
    const FLAG = "dietJourney.restart-2026-12-04";
    if (!localStorage.getItem(FLAG) && todayStr() <= "2026-12-06") {
      if (state.people.some((p) => (state.program[p.id]?.start || "") < "2026-12-04")) restartProgram("2026-12-04");
      localStorage.setItem(FLAG, "1");
    }
  } catch (_) {}
  applyTheme();
  const joinMatch = location.hash.match(/^#join=([A-Za-z0-9_-]+)/);
  if (joinMatch) ui.tab = "settings";
  render({ animate: true });
  checkLevelUps();
  window.CoupleSync?.init({ getState: () => state, applyRemote: applyRemoteState, onStatus: updateSyncIndicator });
  if (!handleJoinHash()) handleJoinQuery();
  updateInstallLink();

  function handleJoinQuery() {
    const q = new URLSearchParams(location.search);
    const code = q.get("join");
    if (!code || !window.CoupleSync || CoupleSync.getStatus().on) return;
    state.settings.meId = q.get("me") === "p2" ? "p2" : "p1";
    ui.person = state.settings.meId;
    save();
    doJoin(code);
  }

  function handleJoinHash() {
    const joinMatch = location.hash.match(/^#join=([A-Za-z0-9_-]+)/);
    if (!joinMatch) return false;
    history.replaceState(null, "", location.pathname + location.search + "#settings");
    if (ui.tab !== "settings") { ui.tab = "settings"; render({ animate: true }); }
    if (CoupleSync.getStatus().on) { toast("This phone is already synced ✅"); return true; }
    setTimeout(() => {
      const who = prompt(`Join your partner's sync on this phone?\n\nWho uses this phone? Type 1 for ${state.people[0].name} or 2 for ${state.people[1].name}.\n(Cancel to not join.)`, "2");
      if (who === null) return;
      state.settings.meId = who.trim() === "1" ? "p1" : "p2"; ui.person = state.settings.meId; save();
      doJoin(joinMatch[1]);
    }, 400);
    return true;
  }
  // Mark already-earned badges as seen on first load so we don't spam celebrations.
  if (!state.seenBadges.length) { state.seenBadges = allBadges().filter((b) => b.got).map((b) => b.id); save(); }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
