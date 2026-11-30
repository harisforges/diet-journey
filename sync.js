/* Couple sync — keeps two phones in sync through a Firebase Realtime Database
 * using its plain REST + Server-Sent-Events API (no SDK, no login).
 *
 * The app state is split into small keyed items (one per weigh-in per person, one per
 * day's workout log, one per food entry, …). Each item carries a timestamp, so edits on
 * both phones merge item-by-item and the newest edit of the *same* item wins.
 * Data lives at  <db>/rooms/<roomId>/items/<key> = { v: JSON string | null, t: ms, d: device }
 * The room id is long and random; whoever has the invite link can read and write it.
 */
(() => {
  "use strict";
  const LS = "dietJourney.sync";
  const PIDS = ["p1", "p2"];

  let cfg = readCfg();
  let es = null, ready = false, pushTimer = null, remote = {}, hooks = null, lastSync = 0, polling = false;
  let status = { state: cfg?.room ? "connecting" : "off", msg: "" };

  function readCfg() { try { return JSON.parse(localStorage.getItem(LS)) || null; } catch (_) { return null; } }
  function persist() { try { cfg ? localStorage.setItem(LS, JSON.stringify(cfg)) : localStorage.removeItem(LS); } catch (_) {} }
  const rid = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); };
  const base = () => `${cfg.url}/rooms/${cfg.room}`;

  function setStatus(state, msg = "") {
    status = { state, msg };
    hooks?.onStatus?.(getStatus());
  }
  function getStatus() {
    return { ...status, on: !!cfg?.room, pending: cfg ? Object.keys(cfg.pending).length : 0, room: cfg?.room, url: cfg?.url, code: cfg?.room ? cfg.room.slice(-4).toUpperCase() : "", lastSync };
  }

  // ---------------------------------------------------------------- state <-> items
  function flatten(s) {
    const f = {};
    f.settings = { unit: s.settings.unit, waterGoal: s.settings.waterGoal, gymTime: s.settings.gymTime || "early" };
    for (const p of s.people) f["person_" + p.id] = p;
    for (const pid of PIDS) {
      f["routine_" + pid] = s.routines[pid];
      const { seenLevel, ...pr } = s.program?.[pid] || {}; // celebrations stay per-phone
      f["program_" + pid] = pr;
    }
    for (const w of s.weighIns) for (const [pid, kg] of Object.entries(w.weights || {})) if (kg != null) f[`weigh_${w.date}_${pid}`] = kg;
    for (const [d, byP] of Object.entries(s.log || {})) for (const [pid, l] of Object.entries(byP || {})) if (l) f[`log_${d}_${pid}`] = l;
    for (const [d, byP] of Object.entries(s.food || {}))
      for (const [pid, list] of Object.entries(byP || {})) (list || []).forEach((it, i) => { f[`food_${d}_${pid}_${it.id}`] = { ...it, o: it.o ?? i }; });
    return f;
  }

  function unflatten(f, local) {
    const s = { ...local, settings: { ...local.settings, ...(f.settings || {}) } };
    s.people = PIDS.map((pid, i) => f["person_" + pid] || local.people[i]);
    s.routines = { p1: f.routine_p1 || local.routines.p1, p2: f.routine_p2 || local.routines.p2 };
    s.program = {};
    for (const pid of PIDS) s.program[pid] = { ...(f["program_" + pid] || local.program[pid]), seenLevel: local.program?.[pid]?.seenLevel ?? null };
    const wb = {}, log = {}, food = {};
    for (const [k, v] of Object.entries(f)) {
      let m;
      if ((m = k.match(/^weigh_(\d{4}-\d{2}-\d{2})_(p[12])$/))) (wb[m[1]] = wb[m[1]] || {})[m[2]] = v;
      else if ((m = k.match(/^log_(\d{4}-\d{2}-\d{2})_(p[12])$/))) (log[m[1]] = log[m[1]] || {})[m[2]] = v;
      else if ((m = k.match(/^food_(\d{4}-\d{2}-\d{2})_(p[12])_(.+)$/))) {
        food[m[1]] = food[m[1]] || {};
        (food[m[1]][m[2]] = food[m[1]][m[2]] || []).push(v);
      }
    }
    s.weighIns = Object.keys(wb).sort().map((d) => ({ id: "w_" + d, date: d, weights: wb[d] }));
    s.log = log;
    for (const d in food) for (const pid in food[d]) food[d][pid].sort((a, b) => (a.o || 0) - (b.o || 0));
    s.food = food;
    return s;
  }

  // ---------------------------------------------------------------- local -> remote
  function localChanged(state, stamp) {
    if (!cfg?.room) return;
    const f = flatten(state);
    const now = Date.now();
    let n = 0;
    for (const k of new Set([...Object.keys(f), ...Object.keys(cfg.shadow)])) {
      const v = k in f ? JSON.stringify(f[k]) : null;
      const old = k in cfg.shadow ? cfg.shadow[k] : null;
      if (old === v) continue;
      cfg.shadow[k] = v;
      cfg.times[k] = stamp ?? Math.max(now, (cfg.times[k] || 0) + 1);
      cfg.pending[k] = 1;
      n++;
    }
    if (n) { persist(); schedulePush(400); if (ready) setStatus("syncing"); }
  }

  function schedulePush(ms) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, ms);
  }

  async function push() {
    if (!cfg?.room || !ready) return;
    const keys = Object.keys(cfg.pending).slice(0, 400);
    if (!keys.length) { setStatus("live"); return; }
    const body = {};
    for (const k of keys) body[k] = { v: cfg.shadow[k] ?? null, t: cfg.times[k], d: cfg.device };
    setStatus("syncing");
    try {
      const r = await fetch(`${base()}/items.json`, { method: "PATCH", body: JSON.stringify(body) });
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "denied" : "http " + r.status);
      for (const k of keys) if (cfg.times[k] === body[k].t) delete cfg.pending[k];
      lastSync = Date.now();
      persist();
      if (Object.keys(cfg.pending).length) schedulePush(50);
      else setStatus("live");
    } catch (e) {
      setStatus(e.message === "denied" ? "error" : "offline", e.message === "denied" ? "The database refused the write — check the Firebase rules." : "");
      schedulePush(15000);
    }
  }

  // ---------------------------------------------------------------- remote -> local
  function applyRemoteItems(items) {
    let changed = false;
    for (const [k, r] of Object.entries(items || {})) {
      if (!r || typeof r !== "object") continue;
      const t = r.t || 0;
      if (t <= (cfg.times[k] || 0)) continue; // ours is newer (or it's our own echo)
      cfg.shadow[k] = r.v ?? null;
      cfg.times[k] = t;
      delete cfg.pending[k];
      changed = true;
    }
    if (!changed) return;
    persist();
    const flat = {};
    for (const [k, v] of Object.entries(cfg.shadow)) if (v != null) { try { flat[k] = JSON.parse(v); } catch (_) {} }
    hooks.applyRemote(unflatten(flat, hooks.getState()));
  }

  // Plain one-off download of everything — a safety net in case the live stream went quiet
  // (phones often freeze connections when the app is in the background).
  async function poll() {
    if (!cfg?.room || polling) return;
    polling = true;
    try {
      const r = await fetch(`${base()}/items.json`, { cache: "no-store" });
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "denied" : "http");
      remote = (await r.json()) || {};
      applyRemoteItems(remote);
      lastSync = Date.now();
      if (!ready) { ready = true; }
      schedulePush(0);
    } catch (e) {
      if (e.message === "denied") setStatus("error", "Access denied — check the Firebase database rules (Settings → Sync → setup step 3).");
      else if (!navigator.onLine) setStatus("offline");
    } finally { polling = false; }
  }

  function onEvent(kind, e) {
    let msg;
    try { msg = JSON.parse(e.data); } catch (_) { return; }
    if (!msg) return;
    const parts = String(msg.path || "/").split("/").filter(Boolean);
    if (!parts.length) {
      if (kind === "put") {
        remote = msg.data || {};
        applyRemoteItems(remote);
        lastSync = Date.now();
        if (!ready) { ready = true; schedulePush(0); }
        if (!Object.keys(cfg.pending).length) setStatus("live");
      } else {
        Object.assign(remote, msg.data || {});
        applyRemoteItems(msg.data || {});
      }
      return;
    }
    const key = parts[0];
    if (parts.length === 1) remote[key] = kind === "put" ? msg.data : { ...(remote[key] || {}), ...(msg.data || {}) };
    else {
      remote[key] = { ...(remote[key] || {}) };
      if (msg.data === null) delete remote[key][parts[1]]; else remote[key][parts[1]] = msg.data;
    }
    applyRemoteItems({ [key]: remote[key] });
  }

  function connect() {
    if (es) es.close();
    ready = false;
    if (!cfg?.room) return setStatus("off");
    setStatus("connecting");
    es = new EventSource(`${base()}/items.json`);
    es.addEventListener("put", (e) => onEvent("put", e));
    es.addEventListener("patch", (e) => onEvent("patch", e));
    es.addEventListener("cancel", () => { setStatus("error", "Access denied — check the Firebase database rules."); es.close(); });
    es.onopen = () => { if (ready && !Object.keys(cfg.pending).length) setStatus("live"); };
    es.onerror = () => { ready = false; setStatus("offline"); };
  }

  // ---------------------------------------------------------------- setup
  function cleanUrl(u) {
    u = String(u || "").trim().replace(/\/+$/, "");
    if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)$/i.test(u))
      throw new Error("That doesn't look like a Firebase Realtime Database URL (it should look like https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app).");
    return u;
  }

  async function create(url, state) {
    url = cleanUrl(url);
    const room = rid(24);
    const r = await fetch(`${url}/rooms/${room}/meta.json`, { method: "PUT", body: JSON.stringify({ created: Date.now(), app: "diet-journey" }) }).catch(() => null);
    if (!r) throw new Error("Couldn't reach the database. Check your internet connection and the URL.");
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "The database said no — paste the rules from step 3 and press Publish." : `The database answered with an error (${r.status}).`);
    cfg = { url, room, device: rid(10), shadow: {}, times: {}, pending: {} };
    localChanged(state); // everything on this phone is the starting point
    connect();
  }

  async function join(code, state) {
    const { u, r } = decodeInvite(code);
    const url = cleanUrl(u);
    const res = await fetch(`${url}/rooms/${r}/meta.json`).catch(() => null);
    if (!res) throw new Error("Couldn't reach the database. Check your internet connection.");
    if (!res.ok) throw new Error("The database refused access — check the Firebase rules.");
    if ((await res.json()) == null) throw new Error("That invite code wasn't found. Ask your partner to copy it again.");
    cfg = { url, room: r, device: rid(10), shadow: {}, times: {}, pending: {} };
    // Mark this phone's existing data as "old": anything your partner already has wins,
    // anything only this phone has gets added.
    localChanged(state, 1);
    connect();
  }

  function leave() {
    if (es) es.close();
    es = null; ready = false; cfg = null; remote = {};
    persist();
    setStatus("off");
  }

  const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
  function inviteCode() { return cfg?.room ? b64(JSON.stringify({ u: cfg.url, r: cfg.room })) : null; }
  function decodeInvite(code) {
    code = String(code || "").trim();
    const m = code.match(/#join=([A-Za-z0-9_-]+)/);
    if (m) code = m[1];
    try {
      const o = JSON.parse(unb64(code));
      if (o.u && o.r) return o;
    } catch (_) {}
    throw new Error("That invite code doesn't look right. Paste the whole link or code.");
  }

  function init(h) {
    hooks = h;
    if (cfg?.room) connect();
    const wake = () => { if (cfg?.room && !document.hidden) { connect(); poll(); } };
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
    document.addEventListener("visibilitychange", wake);
    setInterval(() => { if (cfg?.room && !document.hidden) poll(); }, 20000);
    if (cfg?.room) poll();
    hooks.onStatus?.(getStatus());
  }

  window.CoupleSync = { init, localChanged: (s) => localChanged(s), create, join, leave, inviteCode, decodeInvite, getStatus, reconnect: () => { connect(); poll(); }, _flatten: flatten, _unflatten: unflatten };
})();
