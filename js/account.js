/* Gribbler's Quest IV - sign-in, accounts and leaderboard (self-contained).
 * Load BEFORE js/game.js so the right player's progress is in localStorage when the game reads it.
 * Talks to the game only through window.GQGame (see INTEGRATE.md). */
(function () {
  "use strict";
  // ===== CONFIG: the one place the API address is set =====
  var API_BASE = window.GQ_API_BASE || "https://gribblers-quest-api.netlify.app/api";
  // ========================================================

  var SAVE_KEY = "gq4_8bit_save";
  var K = { auth: "gq4_acct_auth", owner: "gq4_acct_owner", pool: "gq4_acct_pool", slots: "gq4_acct_slots", dirty: "gq4_acct_dirty", offline: "gq4_acct_offline_ok", names: "gq4_acct_names" };
  var DEFAULT = { unlocked: 1, gribbler: false, cleared: 0, best: 0 };
  var TIMEOUT = 9000;

  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function num(v, d) { v = Math.floor(Number(v)); return isFinite(v) ? v : d; }
  function norm(p) { p = p || {}; return { unlocked: Math.max(1, Math.min(15, num(p.unlocked, 1))), gribbler: p.gribbler === true, cleared: Math.max(0, Math.min(15, num(p.cleared, 0))), best: Math.max(0, num(p.best, 0)) }; }
  function maxP(a, b) { a = norm(a); b = norm(b); var cleared = Math.max(a.cleared, b.cleared); return { unlocked: Math.max(a.unlocked, b.unlocked), cleared: cleared, best: Math.max(a.best, b.best), gribbler: (a.gribbler || b.gribbler) && cleared >= 14 }; }
  function sameP(a, b) { a = norm(a); b = norm(b); return a.unlocked === b.unlocked && a.cleared === b.cleared && a.best === b.best && a.gribbler === b.gribbler; }
  function devSave() { return lsGet(SAVE_KEY, {}) || {}; }
  function devProgress() { return norm(devSave()); }
  // write progress into the game's save (keeps device settings like muted); updates the running game if it exposes GQGame
  function writeDev(p, replace) {
    p = norm(p);
    var s = devSave();
    if (window.GQGame && window.GQGame.setProgress) { window.GQGame.setProgress(p, !!replace); return; }
    var muted = !!s.muted;
    var next = replace ? { muted: muted } : s;
    next.unlocked = p.unlocked; next.gribbler = p.gribbler; next.cleared = p.cleared; next.best = p.best; next.muted = muted;
    lsSet(SAVE_KEY, next);
  }
  function keyOf(name) { return String(name).trim().replace(/\s+/g, " ").toLowerCase(); }

  var auth = lsGet(K.auth, null);       // { name, key, token, expires }
  var owner = lsGet(K.owner, null);     // account key whose progress is in the game save; null = unclaimed device progress
  var slots = lsGet(K.slots, {}) || {}; // per-account progress on this device
  var state = { online: true, pendingReload: false, syncing: false, lastPhase: null, boardFrom: null };

  // ---------- boot: runs before game.js ----------
  (function boot() {
    var cur = devProgress();
    if (auth && auth.key) {
      if (owner !== auth.key) {
        // safety: save belongs to someone else (e.g. interrupted switch) -> stash it, load this account's slot
        if (owner) { slots[owner] = maxP(slots[owner], cur); } else { lsSet(K.pool, maxP(lsGet(K.pool, null), cur)); }
        lsSet(K.slots, slots);
        writeDev(slots[auth.key] || DEFAULT, true);
        lsSet(K.owner, auth.key); owner = auth.key;
      } else {
        slots[auth.key] = maxP(slots[auth.key], cur); lsSet(K.slots, slots);
      }
    } else if (owner) {
      // signed out earlier but the save still belongs to an account -> stash and start fresh for offline play
      slots[owner] = maxP(slots[owner], cur); lsSet(K.slots, slots);
      writeDev(DEFAULT, true); lsSet(K.owner, null); owner = null;
    }
  })();

  // ---------- network ----------
  function api(route, opts) {
    opts = opts || {};
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var t = setTimeout(function () { ctrl && ctrl.abort(); }, TIMEOUT);
    var h = { "Content-Type": "application/json" };
    if (opts.token) h.Authorization = "Bearer " + opts.token;
    return fetch(API_BASE.replace(/\/$/, "") + "/" + route, { method: opts.method || "POST", headers: h, body: opts.body ? JSON.stringify(opts.body) : undefined, signal: ctrl ? ctrl.signal : undefined, cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (r) { clearTimeout(t); state.online = true; return r; }, function (e) { clearTimeout(t); state.online = false; return { status: 0, j: {}, offline: true }; });
  }

  // ---------- sync ----------
  function localForAccount() {
    var p = slots[auth.key] || DEFAULT;
    if (owner === auth.key) p = maxP(p, devProgress());
    return norm(p);
  }
  function applyServerProgress(sp) {
    if (!auth) return;
    var merged = maxP(localForAccount(), sp);
    slots[auth.key] = merged; lsSet(K.slots, slots);
    if (owner === auth.key && !sameP(merged, devProgress())) {
      var ph = phase();
      if (window.GQGame && window.GQGame.setProgress && (ph === "title" || ph === "levels" || ph === null)) window.GQGame.setProgress(merged, false);
      else if (ph === "title" || ph === "levels" || ph === null) writeDev(merged, false);
      else state.pendingReload = true; // never reload mid-level; apply when back at the title
    }
  }
  function sync() {
    if (!auth || !auth.token || state.syncing) return Promise.resolve(false);
    state.syncing = true;
    var send = localForAccount();
    return api("save", { token: auth.token, body: { progress: send } }).then(function (r) {
      state.syncing = false;
      if (r.status === 200 && r.j.progress) {
        var dirty = lsGet(K.dirty, {}) || {};
        if (sameP(localForAccount(), send)) { delete dirty[auth.key]; lsSet(K.dirty, dirty); }
        applyServerProgress(r.j.progress);
        return true;
      }
      if (r.status === 401) { sessionExpired(); }
      return false;
    });
  }
  function markDirty() { if (!auth) return; var d = lsGet(K.dirty, {}) || {}; d[auth.key] = true; lsSet(K.dirty, d); }
  function sessionExpired() {
    if (!auth) return;
    auth.token = null; auth.expired = true; lsSet(K.auth, auth);
    toast("SIGN IN AGAIN TO SYNC");
    updateChip();
  }

  // ---------- game phase watching ----------
  function phase() { try { return window.__GQ && window.__GQ.G ? window.__GQ.G.phase : null; } catch (e) { return null; } }
  function watch() {
    var ph = phase();
    if (ph !== state.lastPhase) {
      var prev = state.lastPhase; state.lastPhase = ph;
      if (prev === "playing" && (ph === "clear" || ph === "dead" || ph === "victory")) { markDirty(); sync(); }
      if (ph === "title" && state.pendingReload) { state.pendingReload = false; var m = maxP(slots[auth && auth.key] || DEFAULT, devProgress()); writeDev(m, false); location.reload(); return; }
      updateButtons(ph);
    }
    requestAnimationFrame(watch);
  }

  // ================= UI =================
  var root, chip, lbBtn, acctBtn, toastEl;
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function buildUI() {
    var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "css/account.css?v=15"; document.head.appendChild(css);
    root = el("div", "gqa-root"); root.id = "gqa-root"; root.hidden = true;
    document.body.appendChild(root);
    chip = el("div", "gqa-chip"); chip.id = "gqa-chip"; chip.hidden = true; document.body.appendChild(chip);
    lbBtn = el("button", "gqa-float gqa-lb-btn", "RANKS"); lbBtn.id = "gqa-ranks"; lbBtn.type = "button"; lbBtn.hidden = true; document.body.appendChild(lbBtn);
    acctBtn = el("button", "gqa-float gqa-acct-btn", "ACCOUNT"); acctBtn.id = "gqa-account"; acctBtn.type = "button"; acctBtn.hidden = true; document.body.appendChild(acctBtn);
    toastEl = el("div", "gqa-toast"); toastEl.hidden = true; document.body.appendChild(toastEl);
    lbBtn.addEventListener("click", function () { openBoard("menu"); });
    acctBtn.addEventListener("click", openAccount);
    [lbBtn, acctBtn].forEach(function (b) { b.addEventListener("pointerdown", function (e) { e.stopPropagation(); }); });
    placeFloats();
    window.addEventListener("resize", placeFloats);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", fitViewport);
  }
  function placeFloats() {
    var sa = document.getElementById("screen-area"); if (!sa) return;
    var r = sa.getBoundingClientRect();
    var top = Math.max(2, r.bottom - 30);
    lbBtn.style.top = top + "px"; acctBtn.style.top = top + "px"; chip.style.top = Math.max(2, r.top + 12) + "px";
  }
  function fitViewport() {
    if (!window.visualViewport) return;
    root.style.height = window.visualViewport.height + "px";
    root.style.top = window.visualViewport.offsetTop + "px";
  }
  var toastT;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 2600); }

  function updateChip() {
    if (!chip) return;
    var ph = phase();
    var onTitle = ph === "title" || ph === "levels";
    if (auth && onTitle && root.hidden) { chip.hidden = false; chip.textContent = ""; chip.appendChild(el("span", null, auth.name.toUpperCase())); if (!auth.token) chip.appendChild(el("span", "gqa-chip-off", " OFFLINE")); }
    else if (!auth && lsGet(K.offline, false) && onTitle && root.hidden) { chip.hidden = false; chip.textContent = "OFFLINE"; }
    else chip.hidden = true;
  }
  function updateButtons(ph) {
    if (!lbBtn) return;
    var showRanks = ph === "title" || ph === "clear" || ph === "dead" || ph === "victory";
    lbBtn.hidden = !showRanks || !root.hidden;
    acctBtn.hidden = !(ph === "title") || !root.hidden;
    lbBtn.classList.toggle("gqa-low", ph === "clear" || ph === "dead" || ph === "victory");
    updateChip();
  }

  function show(node) { root.textContent = ""; root.appendChild(node); root.hidden = false; fitViewport(); lbBtn.hidden = true; acctBtn.hidden = true; chip.hidden = true; }
  function hide() { root.hidden = true; root.textContent = ""; updateButtons(phase()); placeFloats(); }

  function panel(title) {
    var p = el("div", "gqa-panel");
    var h = el("div", "gqa-title", title); p.appendChild(h);
    return p;
  }
  function btn(label, cls, fn) { var b = el("button", "gqa-btn " + (cls || ""), label); b.type = "button"; b.addEventListener("click", fn); return b; }

  // ---------- sign-in screen ----------
  function openSignIn(opts) {
    opts = opts || {};
    var p = panel("GRIBBLER'S QUEST IV");
    p.appendChild(el("div", "gqa-sub", opts.reason || "SIGN IN TO SAVE YOUR PROGRESS AND JOIN THE LEADERBOARD"));
    var f = el("form", "gqa-form"); f.autocomplete = "on"; f.noValidate = true;
    var ln = el("label", "gqa-label", "NAME"); ln.htmlFor = "gqa-name";
    var name = el("input", "gqa-input"); name.id = "gqa-name"; name.type = "text"; name.maxLength = 12; name.autocapitalize = "off"; name.autocomplete = "username"; name.spellcheck = false; name.setAttribute("autocorrect", "off"); name.enterKeyHint = "next";
    var lp = el("label", "gqa-label", "PASSCODE"); lp.htmlFor = "gqa-pass";
    var pass = el("input", "gqa-input"); pass.id = "gqa-pass"; pass.type = "password"; pass.inputMode = "numeric"; pass.setAttribute("pattern", "[0-9]*"); pass.maxLength = 8; pass.autocomplete = "current-password"; pass.enterKeyHint = "go";
    pass.addEventListener("input", function () { pass.value = pass.value.replace(/\D/g, "").slice(0, 8); });
    var names = lsGet(K.names, []) || [];
    if (opts.name) name.value = opts.name; else if (names.length) name.value = names[0];
    var err = el("div", "gqa-err"); err.id = "gqa-err"; err.setAttribute("role", "alert");
    var row = el("div", "gqa-row");
    var bNew = el("button", "gqa-btn gqa-new", "NEW PLAYER"); bNew.type = "button"; bNew.id = "gqa-new";
    var bIn = el("button", "gqa-btn gqa-in", "SIGN IN"); bIn.type = "submit"; bIn.id = "gqa-signin";
    row.appendChild(bNew); row.appendChild(bIn);
    var note = el("div", "gqa-note", "Pick a passcode you don't use anywhere else.");
    var off = btn("PLAY OFFLINE", "gqa-off", function () { lsSet(K.offline, true); hide(); }); off.id = "gqa-offline";
    f.appendChild(ln); f.appendChild(name); f.appendChild(lp); f.appendChild(pass); f.appendChild(err); f.appendChild(row);
    p.appendChild(f); p.appendChild(note); p.appendChild(off);
    if (opts.cancel) { var c = btn("BACK", "gqa-back", hide); p.appendChild(c); }

    var busy = false;
    function setErr(m, offlineOffer) { err.textContent = m || ""; off.classList.toggle("gqa-off-hot", !!offlineOffer); }
    function check() {
      var n = name.value.trim().replace(/\s+/g, " ");
      if (n.length < 2 || n.length > 12 || !/^[A-Za-z0-9][A-Za-z0-9 _\-]*$/.test(n)) { setErr("NAME: 2-12 LETTERS OR NUMBERS"); return null; }
      if (!/^\d{4,8}$/.test(pass.value)) { setErr("PASSCODE: 4-8 DIGITS"); return null; }
      return n;
    }
    function go(mode) {
      if (busy) return;
      var n = check(); if (!n) return;
      busy = true; setErr("...");
      bNew.disabled = bIn.disabled = true;
      var body = { name: n, passcode: pass.value };
      if (mode === "register") body.progress = claimableFor(keyOf(n));
      api(mode, { body: body }).then(function (r) {
        busy = false; bNew.disabled = bIn.disabled = false;
        if (r.offline) { setErr("NO CONNECTION. CHECK YOUR INTERNET, OR PLAY OFFLINE AND SIGN IN LATER.", true); return; }
        if (r.status === 200 || r.status === 201) { pass.value = ""; signedIn(r.j); return; }
        var e = r.j.error;
        if (e === "name_taken") setErr("THAT NAME IS TAKEN. PICK ANOTHER, OR TAP SIGN IN IF IT'S YOURS.");
        else if (e === "wrong_passcode") setErr("WRONG NAME OR PASSCODE. NEW HERE? TAP NEW PLAYER.");
        else if (e === "throttled") setErr((r.j.message || "TOO MANY WRONG TRIES. TRY LATER.").toUpperCase());
        else if (e === "bad_name") setErr("NAME: 2-12 LETTERS OR NUMBERS");
        else if (e === "bad_passcode") setErr("PASSCODE: 4-8 DIGITS");
        else setErr("SERVER PROBLEM. TRY AGAIN, OR PLAY OFFLINE.", true);
      });
    }
    f.addEventListener("submit", function (e) { e.preventDefault(); go("login"); });
    bNew.addEventListener("click", function () { go("register"); });
    name.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); pass.focus(); } });
    show(p);
  }

  // progress on this device that a signing-in account may take: unclaimed device progress, or its own slot
  function claimableFor(key) {
    var p = slots[key] || DEFAULT;
    if (!owner) p = maxP(p, devProgress());
    return norm(p);
  }

  function signedIn(j) {
    var key = keyOf(j.name);
    // stash whoever owned the save before
    var cur = devProgress();
    var mine = slots[key] || DEFAULT;
    if (!owner) { mine = maxP(mine, cur); lsDel(K.pool); }
    else if (owner !== key) { slots[owner] = maxP(slots[owner], cur); }
    else { mine = maxP(mine, cur); }
    mine = maxP(mine, j.progress);
    slots[key] = mine; lsSet(K.slots, slots);
    auth = { name: j.name, key: key, token: j.token, expires: j.expires }; lsSet(K.auth, auth);
    lsSet(K.owner, key); owner = key;
    lsSet(K.offline, false);
    var names = (lsGet(K.names, []) || []).filter(function (n) { return keyOf(n) !== key; }); names.unshift(j.name); lsSet(K.names, names.slice(0, 5));
    writeDev(mine, true);
    lsSet("gq4_acct_reload_msg", "HI " + j.name.toUpperCase() + "!");
    location.reload();
  }

  function signOut() {
    if (auth) { slots[auth.key] = maxP(slots[auth.key], owner === auth.key ? devProgress() : DEFAULT); lsSet(K.slots, slots); if (auth.token) api("logout", { token: auth.token }); }
    auth = null; lsDel(K.auth);
    writeDev(DEFAULT, true); lsSet(K.owner, null); owner = null;
    lsSet(K.offline, false);
    location.reload();
  }

  // ---------- account screen ----------
  function openAccount() {
    if (!auth) { openSignIn({ cancel: true }); return; }
    var p = panel("ACCOUNT");
    p.appendChild(el("div", "gqa-who", auth.name.toUpperCase()));
    var pr = localForAccount();
    p.appendChild(el("div", "gqa-stats", "BEST " + String(pr.best).padStart(6, "0")));
    p.appendChild(el("div", "gqa-stats", "LEVELS BEATEN " + pr.cleared));
    var st = el("div", "gqa-note"); p.appendChild(st);
    var d = lsGet(K.dirty, {}) || {};
    st.textContent = !auth.token ? "SIGNED OUT BY THE SERVER. SIGN IN AGAIN TO SYNC." : (d[auth.key] ? "PROGRESS WAITING TO SYNC" : "PROGRESS SYNCED");
    if (!auth.token) p.appendChild(btn("SIGN IN AGAIN", "gqa-in", function () { openSignIn({ cancel: true, name: auth.name, reason: "SIGN IN AGAIN TO SYNC YOUR PROGRESS" }); }));
    else p.appendChild(btn("SYNC NOW", "gqa-new", function () { st.textContent = "SYNCING..."; sync().then(function (ok) { st.textContent = ok ? "PROGRESS SYNCED" : "NO CONNECTION. WILL SYNC LATER."; }); }));
    p.appendChild(btn("LEADERBOARD", "gqa-new", function () { openBoard("account"); }));
    p.appendChild(btn("SIGN OUT", "gqa-out", function () {
      var d2 = lsGet(K.dirty, {}) || {};
      if (d2[auth.key] && auth.token) { st.textContent = "SYNCING BEFORE SIGN OUT..."; sync().then(function (ok) { if (ok) signOut(); else st.textContent = "NO CONNECTION. TAP SIGN OUT AGAIN TO SIGN OUT ANYWAY."; d2[auth.key] = false; }); return; }
      signOut();
    }));
    p.appendChild(btn("SWITCH PLAYER", "gqa-off", function () { openSignIn({ cancel: true, reason: "SIGN IN AS ANOTHER PLAYER" }); }));
    p.appendChild(btn("BACK", "gqa-back", hide));
    show(p);
  }

  // ---------- leaderboard ----------
  function openBoard(from) {
    state.boardFrom = from;
    var p = panel("LEADERBOARD");
    var list = el("div", "gqa-list"); list.id = "gqa-list"; p.appendChild(list);
    var msg = el("div", "gqa-msg", "LOADING..."); msg.id = "gqa-lb-msg"; list.appendChild(msg);
    var meBox = el("div", "gqa-me"); meBox.id = "gqa-me"; p.appendChild(meBox);
    var row = el("div", "gqa-row");
    row.appendChild(btn("REFRESH", "gqa-new", load));
    row.appendChild(btn("BACK", "gqa-back", hide));
    p.appendChild(row);
    show(p);
    function addRow(r, mine) {
      var d = el("div", "gqa-lrow" + (mine ? " gqa-mine" : ""));
      d.appendChild(el("span", "gqa-rank", String(r.rank)));
      d.appendChild(el("span", "gqa-name", String(r.name == null ? "?" : r.name).toUpperCase())); // textContent: names are never parsed as HTML
      d.appendChild(el("span", "gqa-score", String(num(r.best, 0)).padStart(6, "0")));
      d.appendChild(el("span", "gqa-lvl", "L" + num(r.cleared, 0)));
      return d;
    }
    function load() {
      msg.textContent = "LOADING..."; meBox.textContent = "";
      var pre = auth && auth.token ? sync() : Promise.resolve();
      pre.then(function () { return api("leaderboard", { method: "GET", token: auth && auth.token }); }).then(function (r) {
        list.textContent = "";
        if (r.offline || r.status !== 200 || !r.j.top) {
          list.appendChild(el("div", "gqa-msg", r.offline || r.status === 0 ? "NO CONNECTION. THE LEADERBOARD NEEDS INTERNET." : "LEADERBOARD UNAVAILABLE. TRY AGAIN LATER."));
          if (!auth) list.appendChild(el("div", "gqa-msg", ""));
          return;
        }
        var head = el("div", "gqa-lrow gqa-head");
        head.appendChild(el("span", "gqa-rank", "#")); head.appendChild(el("span", "gqa-name", "NAME")); head.appendChild(el("span", "gqa-score", "SCORE")); head.appendChild(el("span", "gqa-lvl", "LV"));
        list.appendChild(head);
        if (!r.j.top.length) { list.appendChild(el("div", "gqa-msg", "NO SCORES YET. BE THE FIRST!")); }
        var myName = auth ? auth.key : null;
        r.j.top.forEach(function (x) { list.appendChild(addRow(x, myName && keyOf(x.name) === myName)); });
        if (r.j.me && r.j.me.rank > r.j.top.length) { meBox.appendChild(el("div", "gqa-msg", "YOUR RANK")); meBox.appendChild(addRow(r.j.me, true)); }
        if (!auth) meBox.appendChild(btn("SIGN IN TO JOIN", "gqa-in", function () { openSignIn({ cancel: true }); }));
        else if (r.j.total) meBox.appendChild(el("div", "gqa-total", r.j.total + (r.j.total === 1 ? " PLAYER" : " PLAYERS")));
      });
    }
    load();
  }

  // ---------- start ----------
  function start() {
    buildUI();
    var msg = lsGet("gq4_acct_reload_msg", null);
    if (msg) { lsDel("gq4_acct_reload_msg"); toast(msg); }
    if (!auth && !lsGet(K.offline, false)) openSignIn();
    if (auth && auth.token) {
      // one check on launch: pulls newer progress from another device (e.g. home-screen app vs Safari) and pushes local progress
      sync();
    }
    window.addEventListener("online", function () { if (auth && auth.token) sync(); });
    document.addEventListener("visibilitychange", function () { if (document.hidden && auth && auth.token && (lsGet(K.dirty, {}) || {})[auth.key]) sync(); });
    requestAnimationFrame(watch);
    window.GQAccount = {
      openSignIn: openSignIn, openBoard: openBoard, openAccount: openAccount, signOut: signOut, sync: sync,
      info: function () { return { auth: auth ? { name: auth.name, key: auth.key, hasToken: !!auth.token } : null, owner: owner, slots: slots, pool: lsGet(K.pool, null), dev: devProgress(), api: API_BASE }; },
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
