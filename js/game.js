// Gribbler's Quest IV: Elves vs. Fairies vs. Gribblers - 8-bit edition
"use strict";
(() => {
const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
ctx.imageSmoothingEnabled = false;
const W = 192, HUD = 24, T = 16, COLS = 12;
let H = 216; // logical height grows with the phone so the screen fills ~70% of the viewport
let PLAY_H = H - HUD;

// ---------------- canvas scaling (integer when possible) ----------------
function fitCanvas() {
  const con = document.getElementById("console");
  const deck = document.getElementById("deck");
  const bzTop = document.getElementById("bezel-top");
  const vw = con.clientWidth;
  const vh = con.clientHeight;
  // reserve room for the controller deck: D-pad / A-B cluster plus a small margin
  const short = vh < 700;
  const deckH = short ? 190 : 240;
  deck.style.height = deckH + "px";
  const chrome = (bzTop ? bzTop.offsetHeight + 2 : 11) + 4 + 4; // bezel label strip + bezel padding + bottom shadow
  const availH = vh - deckH - chrome;
  // full width: scale to the viewport width, then choose a logical height that fills the remaining space
  let s = vw / W;
  let newH = Math.floor(availH / s);
  newH = Math.max(216, Math.min(400, newH));
  if (newH !== H) {
    H = newH; PLAY_H = H - HUD;
    cv.height = H;
    // boss arena is part of the level map now
    if (map) cam = Math.max(0, Math.min(Math.max(0, map.h * T - PLAY_H), player.y - PLAY_H * 0.62));
  }
  cv.style.width = Math.round(W * s) + "px";
  cv.style.height = Math.floor(H * s) + "px";
}
// the dragon arena is one screen tall: size it to the visible play area
function fitBossArena() {
  if (!map) return;
  const want = Math.max(12, Math.ceil(PLAY_H / T));
  if (map.h === want) return;
  const L = LEVELS[13];
  const oldH = map.h;
  map = buildMap(Object.assign({}, L, { len: want }));
  (L.pickups || []).forEach(([type, tx, ty]) => { const p = pickups.find((q) => q.type === type && Math.abs(q.x - (tx * T + 8)) < 1); if (p) p.y = (ty + (want - oldH)) * T + 8; });
  player.y = Math.min(player.y + (want - oldH) * T, (map.h - 1) * T - 8);
}
window.addEventListener("resize", fitCanvas);
window.addEventListener("orientationchange", () => setTimeout(fitCanvas, 200));

// ---------------- bitmap-ish text ----------------
let fontReady = false;
if (document.fonts && document.fonts.load) document.fonts.load('8px "PressStart"').then(() => { fontReady = true; }).catch(() => {});
function text(str, x, y, color, align, size) {
  ctx.font = (size || 8) + 'px "PressStart", "Courier New", monospace';
  ctx.textAlign = align || "left"; ctx.textBaseline = "top";
  ctx.fillStyle = color || "#fcfcfc";
  ctx.fillText(String(str), Math.round(x), Math.round(y));
}
function textShadow(str, x, y, color, shadow, align, size) {
  text(str, x + 1, y + 1, shadow || "#0c0c14", align, size);
  text(str, x, y, color, align, size);
}
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function draw(name, x, y) { const s = SPR[name]; if (s) ctx.drawImage(s, Math.round(x), Math.round(y)); }
function drawC(name, cx, cy) { const s = SPR[name]; if (s) ctx.drawImage(s, Math.round(cx - s.w / 2), Math.round(cy - s.h / 2)); }

// ---------------- save ----------------
let audioReady = false;
const SAVE_KEY = "gq4_8bit_save";
let save = { unlocked: 1, gribbler: false, cleared: 0, best: 0, muted: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

// ---------------- levels ----------------
const LEVELS = GQ_LEVELS;

// ---------------- map generation ----------------
let map = null; // {rows: [string], h, biome, level, gates, cps, secs, divRows}
function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const MARKERS = "gebiapWhSfj*KW";
const FOE_OF = { g: "goblin", e: "gunelf", b: "beetle", i: "imp" };

// builds a level from its section strings (top section first); returns the map plus spawn lists
function buildMap(L) {
  const rnd = mulberry(L.n * 7919 + 17);
  const biome = L.biome;
  const ground = (biome === "pit" || biome === "lair") ? "p" : (biome === "castle" ? "s" : (biome === "ember" ? "e" : "."));
  const wall = (biome === "pit" || biome === "lair") ? "R" : (biome === "castle" ? "C" : (biome === "ember" ? "Y" : "T"));
  const deco = () => { const q = rnd();
    if (ground === ".") return q < 0.08 ? "," : (q < 0.11 ? "u" : ".");
    if (ground === "e") return q < 0.06 ? "u" : "e";
    if (ground === "s") return q < 0.1 ? "S" : "s";
    return q < 0.3 ? (q < 0.15 ? "P" : "Q") : "p"; };
  const rows = [], gates = [], cps = [], secs = [], divRows = [], spawns = { foes: [], pickups: [], fires: [], jets: [] };
  const nSec = L.sections.length;
  const top = Array(COLS).fill(wall); if (!L.boss) { top[5] = "D"; top[6] = "D"; } rows.push(top);
  if (L.lockedGate && !L.boss) { const r = Array(COLS).fill(ground); r[0] = wall; r[COLS - 1] = wall; r[4] = wall; r[7] = wall; r[5] = "L"; r[6] = "L"; rows.push(r); }
  L.sections.forEach((sec, k) => {
    if (k > 0) {
      // divider wall with a gate in the middle; the gate belongs to the section below it
      const y = rows.length, r = Array(COLS).fill(wall); r[5] = "X"; r[6] = "X"; rows.push(r); divRows.push(y);
      gates.push({ y, sec: nSec - 1 - k, open: false });
    }
    const y0 = rows.length;
    sec.forEach((line) => {
      const y = rows.length, r = [];
      for (let x = 0; x < COLS; x++) {
        const ch = line[x];
        let t;
        if (x === 0 || x === COLS - 1) t = wall;
        else if (ch === "#") t = wall;
        else if (ch === "o") t = (biome === "forest" || biome === "meadow" || biome === "grib") ? "B" : wall;
        else if (ch === "~") t = "w";
        else if (ch === "^") t = "l";
        else if (ch === "=") t = "b";
        else t = deco();
        r.push(t);
        if (MARKERS.includes(ch) && x > 0 && x < COLS - 1) {
          const sIdx = nSec - 1 - k;
          if (FOE_OF[ch]) spawns.foes.push({ type: FOE_OF[ch], x, y, sec: sIdx });
          else if (ch === "a") spawns.pickups.push({ type: "arrows", x, y });
          else if (ch === "p") spawns.pickups.push({ type: "potion", x, y });
          else if (ch === "h") spawns.pickups.push({ type: "heart", x, y });
          else if (ch === "W") spawns.pickups.push({ type: "wings", x, y });
          else if (ch === "S") spawns.pickups.push({ type: "shroud", x, y });
          else if (ch === "K") spawns.pickups.push({ type: "key", x, y });
          else if (ch === "f") spawns.fires.push({ x, y });
          else if (ch === "j") spawns.jets.push({ x, y });
          else if (ch === "*") cps.push({ x: 5, y, on: false });
        }
      }
      rows.push(r);
    });
    secs[nSec - 1 - k] = { y0, y1: rows.length - 1 };
  });
  rows.push(Array(COLS).fill(wall));
  // torches on the side walls
  if (biome !== "forest" && biome !== "meadow") for (let y = 4; y < rows.length - 2; y += 7) { rows[y][0] = "t"; if (y + 3 < rows.length - 1) rows[y + 3][COLS - 1] = "t"; }
  // clear the spawn area at the bottom
  const h = rows.length;
  for (let y = h - 4; y < h - 1; y++) for (let x = 4; x <= 7; x++) if (rows[y][x] !== "w" && rows[y][x] !== "l") rows[y][x] = ground;
  const clearSpot = (x, y) => { if (rows[y] && "TCRYBu".includes(rows[y][x])) rows[y][x] = ground; };
  spawns.foes.forEach((f) => clearSpot(f.x, f.y)); spawns.pickups.forEach((f) => clearSpot(f.x, f.y));
  // checkpoint flags stand just inside the entrance (bottom) of each section after the first
  // one checkpoint flag just inside the entrance (bottom) of every section except the starting one
  cps.length = 0;
  for (let i = 1; i < secs.length; i++) { const c = { x: 5, y: secs[i].y1, on: false };
    const wet = (y) => "wl".includes(rows[y][c.x]) || "wl".includes(rows[y][c.x + 1]);
    if (wet(c.y)) { let found = -1; for (let y = c.y; y >= secs[i].y0; y--) if (!wet(y)) { found = y; break; } if (found < 0) continue; c.y = found; }
    cps.push(c); clearSpot(c.x, c.y); clearSpot(c.x + 1, c.y); }
  // boss arena: plain floor, dragon at the top
  return { rows: rows.map((r) => r.join("")), h, biome, ground, wall, gates, cps, secs, divRows, spawns };
}

const SOLID = "TCRYBuR";
function tileAt(px, py) {
  const tx = Math.floor(px / T), ty = Math.floor(py / T);
  if (!map) return "C";
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= map.h) return "C";
  return map.rows[ty][tx];
}
function gateAt(px, py) { const ty = Math.floor(py / T); return map && map.gates ? map.gates.find((g) => g.y === ty) : null; }
function isSolid(px, py, flying) {
  const t = tileAt(px, py);
  if ("TCRYuBt".includes(t)) return true; // "t" = wall torch set into the side walls; it is solid like the wall
  if (t === "X") { const g = gateAt(px, py); return !(g && g.open); }
  if (t === "L" && !gateOpen) return true;
  if (t === "w" && !flying) return true;
  if (t === "l" && !flying) return false; // lava walkable but hurts
  return false;
}
function boxBlocked(x, y, w, h, flying) {
  return isSolid(x, y, flying) || isSolid(x + w - 1, y, flying) || isSolid(x, y + h - 1, flying) || isSolid(x + w - 1, y + h - 1, flying);
}
// enemies never cross section dividers, so whatever is left to beat is always in the section you are in
function enemyBlocked(x, y, w, h) {
  if (boxBlocked(x, y, w, h, false)) return true;
  const y0 = Math.floor(y / T), y1 = Math.floor((y + h - 1) / T);
  return map.divRows.includes(y0) || map.divRows.includes(y1);
}
function sectionOfRow(ty) { for (let i = 0; i < map.secs.length; i++) if (ty >= map.secs[i].y0 - 1 && ty <= map.secs[i].y1 + 1) return i; return 0; }

// ---------------- state ----------------
const G = {
  phase: "title", // title, levels, intro, playing, paused, clear, dead, victory
  level: 1, cls: "fairy", score: 0, hp: 6, maxhp: 6, arrows: 12, potions: 2,
  wings: false, shroudOwned: false, shroudOn: false, shroudT: 0, key: false, tooth: false,
  time: 0, frame: 0, fromSelect: false, banner: null, bannerT: 0, shake: 0, endless: false, wave: 0,
  menuIdx: 0, levelIdx: 0, introT: 0, hurtFlash: 0, msgLock: 0,
};
const player = { x: 0, y: 0, dir: "u", face: [0, -1], moving: false, anim: 0, flying: false, flyAnim: 0, shootCd: 0, inv: 0, dash: 0, dashDir: [0, 0], dead: false, walkT: 0, flyLeft: 3, flyRe: 0, flyLock: false, flyBeep: 0, safeX: 96, safeY: 0, fallT: 0 };
let enemies = [], shots = [], pickups = [], fx = [], fires = [], jets = [], boss = null, gateOpen = false, cam = 0, exitOpen = false, checkpoint = null;
const input = { up: false, down: false, left: false, right: false, a: false, b: false, aPressed: false, bPressed: false };

const START_ARROWS = 40, ARROW_PICKUP = 12, ARROW_DROP = 8, MAX_ARROWS = 99;
const CLASSES = {
  fairy: { name: "FAIRY", speed: 62, desc: "SWIFT MAGIC ARROWS" },
  elf: { name: "ELF", speed: 58, desc: "RAPID-FIRE BLASTER" },
  gribbler: { name: "GRIBBLER", speed: 60, desc: "SPREAD BLAST X3" },
};

function banner(kicker, title, sub, t) { G.banner = { kicker, title, sub }; G.bannerT = t || 2.2; }
function toast(s, t) { G.toast = s; G.toastT = t || 1.6; }

// ---------------- level setup ----------------
function grantForLevel(n) {
  G.wings = n >= 3; G.shroudOwned = n >= 7; G.key = n >= 10;
  G.shroudOn = false; G.shroudT = 0;
}
// difficulty curve: everything ramps gently from level 1 to level 15
function diffFor(n) {
  const t = (n - 1) / 14;
  return {
    hp: n >= 14 ? 3 : n >= 11 ? 2 : n >= 6 ? 1 : 0,   // extra HP per enemy
    spd: 1 + 0.45 * t,                                  // enemy move speed
    fire: 1 - 0.35 * t,                                 // enemy shot interval multiplier
    shot: 0.9 + 0.4 * t,                                // enemy shot speed (L1 slower than before, L15 faster but dodgeable)
  };
}
let DIFF = diffFor(1);
function startLevel(n, opts) {
  opts = opts || {};
  const L = LEVELS[n - 1];
  G.level = n; G.phase = "intro"; G.introT = 0; G.time = 0; G.deathT = 0; G.deaths = 0;
  DIFF = diffFor(n);
  if (opts.fresh !== false) { G.hp = G.maxhp; G.arrows = Math.max(G.arrows, START_ARROWS); G.potions = Math.max(G.potions, 2); }
  if (opts.grant !== false) grantForLevel(n);
  if (n === 15 && save.gribbler) { /* keep choice */ }
  map = buildMap(L);
  G.killN = 0; enemies = []; shots = []; pickups = []; fx = []; fires = []; jets = []; boss = null; gateOpen = !L.lockedGate || G.key; exitOpen = false;
  checkpoint = null;
  const sp = map.spawns;
  sp.foes.forEach((f) => { const e = makeEnemy(f.type, f.x * T + 8, f.y * T + 8); e.sec = f.sec; enemies.push(e); });
  sp.pickups.forEach((p) => {
    if (p.type === "wings" && G.wings) return;
    if (p.type === "shroud" && G.shroudOwned) return;
    if (p.type === "key" && G.key) return;
    pickups.push({ type: p.type, x: p.x * T + 8, y: p.y * T + 8, got: false });
  });
  sp.fires.forEach((f) => fires.push({ x: f.x * T + 8, y: f.y * T + 8, t: Math.random() * 3 }));
  sp.jets.forEach((f) => jets.push({ x: f.x * T + 8, y: f.y * T + 8, t: Math.random() * 3 }));
  map.gates.forEach((g) => { g.open = !gatesLock(); });
  if (L.boss) { boss = { x: 96, y: 52, hp: 48, maxhp: 48, t: 0, state: "idle", st: 0, flash: 0, dead: false, dir: 1, fireT: 1.5, swoopT: 5, homeY: 52, roar: false, phase: 1, minions: 0 }; SFX.roar(); }
  player.x = 96; player.y = (map.h - 2) * T - 4; player.dir = "u"; player.face = [0, -1]; player.flying = false; player.inv = 0; player.dead = false; player.dash = 0;
  player.flyLeft = FLY_TIME; player.flyRe = 0; player.flyLock = false; player.flyBeep = 0; player.fallT = 0; player.safeX = player.x; player.safeY = player.y;
  cam = Math.max(0, Math.min(map.h * T - PLAY_H, player.y - PLAY_H * 0.62));
  updateButtons();
  if (audioReady) SFX.music(L.boss || n === 15 ? "boss" : (L.biome === "pit" || L.biome === "lair" || L.biome === "ember") ? "pit" : (L.biome === "castle" ? "castle" : "field"));
}
// from level 3 on, section gates (and the exit) stay shut until that section's enemies are beaten
function gatesLock() { return G.level >= 3; }
function sectionLeft(s) { return enemies.filter((e) => !e.dead && e.sec === s).length; }
function makeEnemy(type, x, y) {
  const base = { goblin: { hp: 2, sp: 26 }, gunelf: { hp: 3, sp: 18 }, beetle: { hp: 2, sp: 22 }, imp: { hp: 3, sp: 24 } }[type];
  return { type, x, y, hx: x, hy: y, hp: base.hp + DIFF.hp, maxhp: base.hp + DIFF.hp, sp: base.sp * DIFF.spd, t: Math.random() * 5, shootT: 1 + Math.random() * 2, dead: false, flash: 0, kx: 0, ky: 0, face: "d", anim: 0, sec: 0 };
}

function beginPlay() { if (G.phase === "intro") { G.phase = "playing"; } }


// ---------------- combat ----------------
function facingVec() { return player.face; }
const AIM_CONE = Math.cos(35 * Math.PI / 180); // aim assist only helps within 35 degrees of where the D-pad points
function nearestEnemyInFront() {
  const cands = enemies.filter((e) => !e.dead);
  if (boss && !boss.dead) cands.push({ x: boss.x, y: boss.y + 8 });
  const fl = Math.hypot(player.face[0], player.face[1]) || 1, fx0 = player.face[0] / fl, fy0 = player.face[1] / fl;
  let best = null, bd = 120;
  for (const c of cands) {
    const dx = c.x - player.x, dy = c.y - player.y, d = Math.hypot(dx, dy);
    if (d >= bd) continue;
    if (d > 1 && (dx * fx0 + dy * fy0) / d < AIM_CONE) continue;
    bd = d; best = c;
  }
  return best;
}
function playerShoot() {
  if (G.phase !== "playing" || player.dead) return;
  if (player.shootCd > 0) return;
  const grib = G.cls === "gribbler";
  if (!grib && G.arrows <= 0) { SFX.deny(); toast("NO MAGIC ARROWS!"); player.shootCd = 0.3; return; }
  let dx = player.face[0], dy = player.face[1];
  const tgt = nearestEnemyInFront();
  if (tgt) { const d = Math.hypot(tgt.x - player.x, tgt.y - player.y) || 1; dx = (tgt.x - player.x) / d; dy = (tgt.y - player.y) / d; }
  const sp = 170;
  if (grib) {
    for (const a of [-0.32, 0, 0.32]) { const c = Math.cos(a), s = Math.sin(a); shots.push({ kind: "blast", x: player.x, y: player.y - 4, vx: (dx * c - dy * s) * 150, vy: (dx * s + dy * c) * 150, life: 1.2, friendly: true }); }
    SFX.blast(); player.shootCd = 0.34;
  } else {
    G.arrows--;
    shots.push({ kind: G.cls === "elf" ? "elfshot" : "arrow", x: player.x + dx * 4, y: player.y - 4 + dy * 4, vx: dx * sp, vy: dy * sp, life: 1.3, friendly: true });
    SFX.arrow(); player.shootCd = G.cls === "elf" ? 0.2 : 0.26;
  }
  updateHudDom();
}
const FLY_TIME = 3.0, FLY_RECHARGE = 1.0, FLY_WARN = 0.8;
function overHazard() { // feet over water, or over lava without the shroud
  const pts = [[player.x, player.y + 2], [player.x - 3, player.y + 2], [player.x + 3, player.y + 2], [player.x, player.y - 2]];
  return pts.some(([x, y]) => { const t = tileAt(x, y); return t === "w" || (t === "l" && !G.shroudOn); });
}
function onSolidGround() { return !overHazard() && player.dash <= 0; }
function useFly(pressed) {
  if (!pressed || G.phase !== "playing") return;
  if (!G.wings) { SFX.deny(); toast("FIND THE FAIRY WINGS!"); return; }
  if (!player.flying && (player.flyRe > 0 || !onSolidGround())) return; // wings still recharging
  // wing dash in facing/move direction
  let dx = 0, dy = 0;
  if (input.up) dy -= 1; if (input.down) dy += 1; if (input.left) dx -= 1; if (input.right) dx += 1;
  if (!dx && !dy) { dx = player.face[0]; dy = player.face[1]; }
  const d = Math.hypot(dx, dy) || 1;
  player.dash = 0.28; player.dashDir = [dx / d, dy / d];
  SFX.flap();
}
function toggleShroud() {
  if (G.phase !== "playing") return;
  if (!G.shroudOwned) { SFX.deny(); toast("SHROUD OF GUANJARO: LV 6"); return; }
  if (G.shroudOn) { G.shroudOn = false; SFX.select(); }
  else if (G.shroudT > 0) { SFX.deny(); }
  else { G.shroudOn = true; G.shroudLeft = 8; SFX.shroud(); toast("SHROUD OF GUANJARO!"); }
  updateButtons();
}
function usePotion() {
  if (G.phase !== "playing") return;
  if (G.potions <= 0) { SFX.deny(); toast("NO POTIONS!"); return; }
  if (G.hp >= G.maxhp) { SFX.deny(); toast("HEALTH IS FULL"); return; }
  G.potions--; G.hp = Math.min(G.maxhp, G.hp + 3); SFX.potion();
  fx.push({ kind: "sparkle", x: player.x, y: player.y - 8, t: 0 });
  updateHudDom();
}
function hurtPlayer(dmg, fire) {
  if (player.inv > 0 || player.dead || G.phase !== "playing") return;
  if (fire && G.shroudOn) { fx.push({ kind: "sparkle", x: player.x, y: player.y - 8, t: 0 }); return; }
  G.hp -= dmg; player.inv = 1.2; G.shake = 4; SFX.hurt();
  if (G.hp <= 0) { G.hp = 0; player.dead = true; G.deathT = 0.9; G.deaths = (G.deaths || 0) + 1; SFX.music(null); }
  updateHudDom();
}
function gameOver() { if (G.phase !== "playing") return; G.phase = "dead"; SFX.gameover(); if (G.score > save.best) { save.best = G.score; persist(); } }
function killEnemy(e) {
  e.dead = true; G.score += { goblin: 100, gunelf: 150, beetle: 120, imp: 180 }[e.type] || 100;
  fx.push({ kind: "poof", x: e.x, y: e.y, t: 0 }); SFX.kill();
  if (Math.random() < 0.28) pickups.push({ type: Math.random() < 0.6 ? "arrows" : (Math.random() < 0.7 ? "heart" : "potion"), x: e.x, y: e.y, got: false, drop: true });
  // arrow supply: every kill drops a small bundle of magic arrows where the enemy fell
  G.killN = (G.killN || 0) + 1;
  if (G.cls !== "gribbler") pickups.push({ type: "arrows", small: true, x: e.x, y: e.y, got: false, drop: true });
  updateHudDom();
}
function damageBoss(d) {
  if (!boss || boss.dead) return;
  boss.hp -= d; boss.flash = 0.15; SFX.bossHit();
  if (boss.hp <= 0) { boss.hp = 0; boss.dead = true; G.score += 2000; SFX.roar(); fx.push({ kind: "poof", x: boss.x, y: boss.y, t: 0, big: true });
    pickups.push({ type: "tooth", x: boss.x, y: boss.y + 30, got: false }); banner("", "DRAGON DEFEATED!", "GRAB THE DRAGON'S TOOTH", 2.5); }
}

// ---------------- update ----------------
function update(dt) {
  G.frame++;
  if (G.bannerT > 0) G.bannerT -= dt;
  if (G.toastT > 0) G.toastT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 20);
  if (G.phase === "intro") { G.introT += dt; if (G.introT > 2.6 || input.aPressed) beginPlay(); input.aPressed = false; return; }
  if (G.phase !== "playing") { input.aPressed = false; input.bPressed = false; return; }
  if (player.dead) { // death pause, then respawn at the checkpoint or game over
    G.deathT -= dt; input.aPressed = false; input.bPressed = false;
    for (const f of fx) f.t += dt;
    if (G.deathT <= 0) { if (checkpoint) respawnAtCheckpoint(); else gameOver(); }
    return;
  }
  G.time += dt;
  const L = LEVELS[G.level - 1];
  if (G.toothT > 0) { G.toothT -= dt; if (G.toothT <= 0) { levelClear(); return; } }

  // player movement
  let dx = 0, dy = 0;
  if (input.up) dy -= 1; if (input.down) dy += 1; if (input.left) dx -= 1; if (input.right) dx += 1;
  if (input.bPressed && (player.flying || onSolidGround())) useFly(true);
  input.bPressed = false;
  // wings: 3 seconds of flight at a time; afterwards you must be on solid ground and let the wings recharge (~1 s)
  if (!input.b) player.flyLock = false;
  if (player.flyRe > 0 && onSolidGround()) player.flyRe = Math.max(0, player.flyRe - dt);
  let flying = G.wings && input.b && !player.flyLock && player.flyLeft > 0 && (player.flying || (player.flyRe <= 0 && !overHazard()));
  if (flying && !player.flying) SFX.flap();
  if (flying) {
    player.flyLeft -= dt;
    if (player.flyLeft <= FLY_WARN) { player.flyBeep -= dt; if (player.flyBeep <= 0) { player.flyBeep = 0.22; SFX.wingWarn(); } }
    if (player.flyLeft <= 0) { player.flyLeft = 0; flying = false; player.flyLock = true; player.flyRe = FLY_RECHARGE; }
  }
  if (!flying && player.flying) { // landed: wings need a recharge on the ground
    player.flyRe = FLY_RECHARGE;
    if (input.b) player.flyLock = true;
  }
  player.flying = flying;
  if (player.fallT > 0) player.fallT -= dt;
  if (player.dash > 0) { player.dash -= dt; dx = player.dashDir[0]; dy = player.dashDir[1]; }
  player.moving = !!(dx || dy);
  if (dx || dy) {
    const d = Math.hypot(dx, dy); dx /= d; dy /= d;
    if (player.dash <= 0) {
      if (Math.abs(dx) > Math.abs(dy)) { player.dir = dx > 0 ? "r" : "l"; player.face = [Math.sign(dx), 0]; }
      else { player.dir = dy > 0 ? "d" : "u"; player.face = [0, Math.sign(dy)]; }
      if (dx && dy) player.face = [dx, dy];
    }
    let sp = CLASSES[G.cls].speed * (flying ? 1.25 : 1) * (player.dash > 0 ? 2.6 : 1);
    const nx = player.x + dx * sp * dt, ny = player.y + dy * sp * dt;
    const bw = 8, bh = 6;
    const canFly = flying || player.dash > 0 && G.wings;
    if (!boxBlocked(nx - bw / 2, player.y - bh + 4, bw, bh, canFly)) player.x = nx;
    if (!boxBlocked(player.x - bw / 2, ny - bh + 4, bw, bh, canFly)) player.y = ny;
    player.walkT += dt * (flying ? 14 : 9);
  }
  player.x = Math.max(8, Math.min(COLS * T - 8, player.x));
  player.y = Math.max(8, Math.min(map.h * T - 8, player.y));
  if (player.shootCd > 0) player.shootCd -= dt;
  // out of arrows: the quiver slowly refills to 5 so a level can always be finished
  if (G.arrows < 5) { G.refillT = (G.refillT || 0) + dt; if (G.refillT >= 1.2) { G.refillT = 0; G.arrows++; } } else G.refillT = 0;
  if (input.a) playerShoot();
  input.aPressed = false;
  if (player.inv > 0) player.inv -= dt;

  // hazards under player
  const under = tileAt(player.x, player.y + 2);
  const airborne = player.flying || player.dash > 0;
  if (under === "l" && !airborne && !G.shroudOn) { hurtPlayer(1, true); }
  if (!airborne && player.fallT <= 0) {
    if (under === "w") fallIn(false);
    else if (!overHazard()) { player.safeX = player.x; player.safeY = player.y; if (player.flyLeft < FLY_TIME && player.flyRe <= 0) player.flyLeft = FLY_TIME; }
  }

  // shroud timer
  if (G.shroudOn) { G.shroudLeft -= dt; if (G.shroudLeft <= 0) { G.shroudOn = false; G.shroudT = 4; updateButtons(); } }
  else if (G.shroudT > 0) { G.shroudT -= dt; if (G.shroudT <= 0) updateButtons(); }

  // fires & jets
  for (const f of fires) { f.t += dt; if (Math.hypot(f.x - player.x, f.y - player.y) < 9 && !airborne) hurtPlayer(1, true); }
  for (const j of jets) { j.t += dt; const on = (j.t % 3) > 1.8; j.on = on; if (on && Math.hypot(j.x - player.x, j.y - player.y) < 10 && !airborne) hurtPlayer(1, true); }

  // pickups
  for (const p of pickups) {
    if (p.got) continue;
    // dropped arrow bundles drift toward the player when close, so kills keep the quiver supplied
    if (p.drop && p.type === "arrows" && !player.dead) { const ddx = player.x - p.x, ddy = player.y - 2 - p.y, dd = Math.hypot(ddx, ddy); if (dd < 44 && dd > 1) { const mv = Math.min(dd, 70 * dt); p.x += ddx / dd * mv; p.y += ddy / dd * mv; } }
    if (Math.hypot(p.x - player.x, p.y - player.y + 2) < 11) {
      p.got = true;
      if (p.type === "arrows") { const amt = p.small ? ARROW_DROP : ARROW_PICKUP; G.arrows = Math.min(MAX_ARROWS, G.arrows + amt); SFX.pickup(); toast("+" + amt + " MAGIC ARROWS"); }
      else if (p.type === "potion") { G.potions++; SFX.pickup(); toast("+1 RECOVERY POTION"); }
      else if (p.type === "heart") { G.hp = Math.min(G.maxhp, G.hp + 1); SFX.pickup(); }
      else if (p.type === "wings") { G.wings = true; SFX.fanfare(); banner("ITEM GET!", "FAIRY WINGS", "HOLD B TO FLY OVER THE MOAT", 3); }
      else if (p.type === "shroud") { G.shroudOwned = true; G.shroudOn = true; G.shroudLeft = 10; SFX.fanfare(); banner("ITEM GET!", "SHROUD OF GUANJARO", "FIRE CAN'T HURT YOU NOW", 3); }
      else if (p.type === "key") { G.key = true; gateOpen = true; SFX.fanfare(); banner("ITEM GET!", "THE KEY", "THE GATE IS OPEN", 2.5); }
      else if (p.type === "tooth") { G.tooth = true; SFX.fanfare(); banner("ITEM GET!", "DRAGON'S TOOTH", "", 2); G.toothT = 1.4; }
      fx.push({ kind: "sparkle", x: p.x, y: p.y, t: 0 });
      updateHudDom(); updateButtons();
    }
  }

  // enemies
  for (const e of enemies) {
    if (e.dead) continue;
    e.t += dt; if (e.flash > 0) e.flash -= dt;
    const pdx = player.x - e.x, pdy = player.y - e.y, pd = Math.hypot(pdx, pdy);
    let mx = 0, my = 0;
    if (e.type === "goblin" || e.type === "imp") {
      if (pd < 90) { mx = pdx / pd; my = pdy / pd; } else { mx = Math.cos(e.t * 0.9); my = Math.sin(e.t * 0.7); }
      if (e.type === "imp" && pd < 100 && pd > 40) { e.shootT -= dt; if (e.shootT <= 0) { e.shootT = 2.4 * DIFF.fire; shots.push({ kind: "efire", x: e.x, y: e.y, vx: pdx / pd * 70 * DIFF.shot, vy: pdy / pd * 70 * DIFF.shot, life: 2.2, fire: true }); } }
    } else if (e.type === "beetle") {
      mx = Math.cos(e.t * 1.3); my = Math.sin(e.t * 0.8) * 0.6;
      e.shootT -= dt; if (e.shootT <= 0 && pd < 110) { e.shootT = 2.6 * DIFF.fire; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + e.t; shots.push({ kind: "spark", x: e.x, y: e.y, vx: Math.cos(a) * 60 * DIFF.shot, vy: Math.sin(a) * 60 * DIFF.shot, life: 1.6 }); } }
    } else if (e.type === "gunelf") {
      // keep distance, strafe
      if (pd < 60) { mx = -pdx / pd; my = -pdy / pd; } else if (pd > 100) { mx = pdx / pd; my = pdy / pd; } else { mx = Math.cos(e.t * 1.5) * 0.8; my = 0; }
      e.shootT -= dt;
      if (e.shootT <= 0 && pd < 130) { e.shootT = 2.8 * DIFF.fire; e.burst = 3; e.burstT = 0; }
      if (e.burst > 0) { e.burstT -= dt; if (e.burstT <= 0) { e.burst--; e.burstT = 0.12; const dd = Math.hypot(player.x - e.x, player.y - e.y) || 1; shots.push({ kind: "bullet", x: e.x, y: e.y - 2, vx: (player.x - e.x) / dd * 95 * DIFF.shot, vy: (player.y - e.y) / dd * 95 * DIFF.shot, life: 2 }); if (e.burst === 2) SFX.gun(); } }
      e.face = pdx < 0 ? "l" : "r";
    }
    const sp = e.sp;
    const nx = e.x + mx * sp * dt, ny = e.y + my * sp * dt;
    if (!enemyBlocked(nx - 5, e.y - 3, 10, 7) && tileAt(nx, ny) !== "l" && tileAt(nx, ny) !== "w") e.x = nx;
    if (!enemyBlocked(e.x - 5, ny - 3, 10, 7) && tileAt(e.x, ny) !== "l" && tileAt(e.x, ny) !== "w") e.y = ny;
    e.anim += dt * 6;
    if (Math.abs(pdy) > Math.abs(pdx)) e.face = pdy > 0 ? "d" : "u"; 
    // contact damage
    if (pd < 11 && !airborne) hurtPlayer(1, e.type === "imp");
  }

  // boss
  if (boss && !boss.dead) updateBoss(dt);

  // shots
  for (const s of shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    const t = tileAt(s.x, s.y);
    if ("TCRYuBLt".includes(t) || t === "C") s.life = 0;
    if (t === "X") { const g = gateAt(s.x, s.y); if (!(g && g.open)) s.life = 0; }
    if (s.friendly) {
      for (const e of enemies) { if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < 9) { e.hp -= 1; e.flash = 0.12; s.life = 0; if (e.hp <= 0) killEnemy(e); else SFX.hit(); break; } }
      if (boss && !boss.dead && s.life > 0 && Math.abs(boss.x - s.x) < 20 && Math.abs(boss.y + 4 - s.y) < 20) { damageBoss(1); s.life = 0; }
    } else {
      if (Math.hypot(player.x - s.x, player.y - 3 - s.y) < 8) { hurtPlayer(1, !!s.fire); s.life = 0; }
    }
  }
  shots = shots.filter((s) => s.life > 0);
  for (const f of fx) f.t += dt;
  fx = fx.filter((f) => f.t < 0.6);

  // section gates + checkpoints
  updateGatesAndChecks(dt);

  // exit
  if (!L.boss) {
    const alive = enemies.filter((e) => !e.dead).length;
    const needClear = G.level >= 3;
    const canExit = gateOpen && (!needClear || alive === 0);
    if (player.y < T + 6 && player.x > 4 * T && player.x < 8 * T) {
      if (canExit) levelClear();
      else if (!gateOpen) { if (G.msgLock <= 0) { toast("THE GATE IS LOCKED - FIND THE KEY"); SFX.deny(); G.msgLock = 2; } player.y = T + 8; }
      else { if (G.msgLock <= 0) { toast(alive + (alive === 1 ? " ENEMY LEFT HERE!" : " ENEMIES LEFT HERE!")); SFX.deny(); G.msgLock = 2; } player.y = T + 8; }
    }
  } else if (boss && boss.dead && G.tooth) { /* tooth pickup ends level */ }
  if (G.msgLock > 0) G.msgLock -= dt;

  // camera
  const target = Math.max(0, Math.min(map.h * T - PLAY_H, player.y - PLAY_H * 0.62));
  cam += (target - cam) * Math.min(1, dt * 6);
  if (map.h * T <= PLAY_H) cam = map.h * T - PLAY_H;
}

function updateBoss(dt) {
  const b = boss; b.t += dt; b.st += dt; if (b.flash > 0) b.flash -= dt;
  // three phases: 1 = fire breath + swoops, 2 = calls imp minions, 3 = faster, adds fire rings
  const ph = b.hp > b.maxhp * 0.66 ? 1 : b.hp > b.maxhp * 0.33 ? 2 : 3;
  if (ph !== b.phase) {
    b.phase = ph; SFX.roar();
    if (ph === 2) { banner("", "DRAGON PHASE 2", "IT CALLS FIRE IMPS!", 2); spawnBossMinions(2); }
    else { banner("", "DRAGON PHASE 3", "FIRE RINGS! KEEP MOVING", 2); spawnBossMinions(2); }
  }
  if (b.state === "idle") {
    const sp = b.phase === 3 ? 1.6 : b.phase === 2 ? 1.3 : 1.1;
    b.x = 96 + Math.sin(b.t * sp) * 44; b.y = b.homeY + Math.sin(b.t * 3) * 3;
    b.fireT -= dt;
    if (b.fireT <= 0) {
      b.fireT = b.phase === 3 ? 1.2 : b.phase === 2 ? 1.5 : 1.9;
      b.ring = b.phase === 3 && !b.ring;
      b.state = "breathe"; b.st = 0; SFX.fire();
    }
    b.swoopT -= dt;
    if (b.swoopT <= 0) { b.swoopT = b.phase === 3 ? 4.5 : b.phase === 2 ? 5.5 : 7; b.state = "swoop"; b.st = 0; b.sx = b.x; b.sy = b.y; b.tx = player.x; b.ty = player.y; SFX.roar(); }
  } else if (b.state === "breathe") {
    if (b.st > 0.35 && !b.fired) {
      b.fired = true;
      if (b.ring) { // ring of fire with one gap to slip through
        const gap = Math.floor(Math.random() * 12);
        for (let k = 0; k < 12; k++) { if (k === gap || k === (gap + 1) % 12) continue; const a = k * Math.PI / 6; shots.push({ kind: "fireball", x: b.x, y: b.y + 16, vx: Math.cos(a) * 62, vy: Math.sin(a) * 62, life: 3.2, fire: true }); }
      } else {
        const n = b.phase === 3 ? 5 : b.phase === 2 ? 4 : 3;
        const d = Math.atan2(player.y - b.y, player.x - b.x);
        for (let k = 0; k < n; k++) { const aa = d + (k - (n - 1) / 2) * 0.26; shots.push({ kind: "fireball", x: b.x, y: b.y + 20, vx: Math.cos(aa) * 75, vy: Math.sin(aa) * 75, life: 3, fire: true }); }
      }
    }
    if (b.st > 0.8) { b.state = "idle"; b.fired = false; }
  } else if (b.state === "swoop") {
    const dur = b.phase === 3 ? 1.3 : 1.6;
    const p = Math.min(1, b.st / dur);
    const low = Math.min(b.ty + 10, map.h * T - 30);
    if (p < 0.5) { const q = p * 2; b.x = b.sx + (b.tx - b.sx) * q; b.y = b.sy + (low - b.sy) * q; }
    else { const q = (p - 0.5) * 2; b.x = b.tx + (96 - b.tx) * q; b.y = low + (b.homeY - low) * q; }
    if (Math.hypot(player.x - b.x, player.y - b.y - 8) < 18) hurtPlayer(1, true);
    if (p >= 1) { b.state = "idle"; }
  }
}
function spawnBossMinions(n) {
  const arena = map.secs[map.secs.length - 1];
  for (let k = 0; k < n; k++) {
    const e = makeEnemy(k % 2 ? "gunelf" : "imp", (k % 2 ? 10 : 2) * T + 8, (arena.y1 - 2) * T + 8);
    e.sec = map.secs.length - 1; e.minion = true; enemies.push(e);
    fx.push({ kind: "poof", x: e.x, y: e.y, t: 0 });
  }
}

// ---------------- section gates & checkpoints ----------------
function updateGatesAndChecks(dt) {
  const L = LEVELS[G.level - 1];
  // open a section's gate once its enemies are beaten
  for (const g of map.gates) {
    if (g.open) continue;
    if (!gatesLock() || sectionLeft(g.sec) === 0) { g.open = true; SFX.gate(); toast("GATE OPEN!"); fx.push({ kind: "sparkle", x: 96, y: g.y * T + 8, t: 0 }); }
  }
  // bumping a closed gate tells you how many are left in this section
  const headY = player.y - 8;
  for (const g of map.gates) {
    if (g.open) continue;
    if (headY < (g.y + 1) * T + 3 && player.y > g.y * T && player.x > 4 * T && player.x < 8 * T) {
      const left = sectionLeft(g.sec);
      if (G.msgLock <= 0) { toast(left + (left === 1 ? " ENEMY LEFT HERE!" : " ENEMIES LEFT HERE!")); SFX.deny(); G.msgLock = 2; }
    }
  }
  // checkpoints
  for (const c of map.cps) {
    if (c.on) continue;
    if (Math.abs(c.x * T + 8 - player.x) < 22 && Math.abs(c.y * T + 8 - player.y) < 12) {
      map.cps.forEach((q) => { q.on = false; });
      c.on = true; checkpoint = c;
      SFX.checkpoint(); toast("CHECKPOINT!", 1.8);
      fx.push({ kind: "sparkle", x: c.x * T + 8, y: c.y * T + 4, t: 0 });
    }
  }
}
// dropped into the moat (flight ran out or wings released over water): splash, lose a heart, back to the last safe spot
function fallIn(lava) {
  player.fallT = 0.6; SFX.splash();
  fx.push({ kind: "sparkle", x: player.x, y: player.y, t: 0 });
  player.flying = false; player.dash = 0; player.flyLeft = FLY_TIME; player.flyRe = 0; player.flyLock = true;
  const sx = player.safeX, sy = player.safeY;
  hurtPlayer(1, false);
  player.x = sx; player.y = sy;
  if (!player.dead) { player.inv = Math.max(player.inv, 1.5); toast(lava ? "FELL IN!" : "SPLASH! BACK TO SHORE", 1.4); }
}
function respawnAtCheckpoint() {
  const c = checkpoint;
  player.dead = false; G.deathT = 0;
  // stand just below the flag, nudged sideways if something blocks it
  let rx = c.x * T + 8, ry = (c.y + 1) * T + 8;
  const sec = map.secs[sectionOfRow(c.y)];
  if (sec && Math.floor(ry / T) > sec.y1) ry = c.y * T + 8;
  const bad = (x, y) => boxBlocked(x - 4, y - 2, 8, 6, false) || tileAt(x, y + 2) === "l" || "wl".includes(tileAt(x, y));
  if (bad(rx, ry)) { for (const ox of [16, -16, 32, -32]) { if (!bad(rx + ox, ry)) { rx += ox; break; } } }
  player.x = rx; player.y = ry; player.dir = "u"; player.face = [0, -1]; player.flying = false; player.dash = 0; player.inv = 2.5; player.flyLeft = FLY_TIME; player.flyRe = 0; player.flyLock = false; player.safeX = rx; player.safeY = ry;
  G.hp = Math.max(4, Math.min(G.maxhp, G.hp));
  if (G.cls !== "gribbler") G.arrows = Math.max(G.arrows, 10);
  shots = [];
  // push enemies in this section away from the respawn spot so you don't land on top of one
  enemies.forEach((e) => {
    if (e.dead || Math.hypot(e.x - rx, e.y - ry) >= 40) return;
    // push it up, but never into a wall, a closed gate, water or lava; if straight up is blocked, try nearby spots
    const top = map.secs[e.sec].y0 * T + 8;
    const ok = (x, y) => !enemyBlocked(x - 5, y - 3, 10, 7) && !"wl".includes(tileAt(x, y)) && !"wl".includes(tileAt(x, y + 3));
    const spots = [[e.x, Math.max(top, e.y - 48)], [e.x - 24, e.y], [e.x + 24, e.y], [e.x - 24, Math.max(top, e.y - 32)], [e.x + 24, Math.max(top, e.y - 32)], [e.x, Math.min(map.secs[e.sec].y1 * T + 8, e.y + 40)]];
    for (const [x, y] of spots) { if (ok(x, y)) { e.x = x; e.y = y; break; } }
  });
  if (boss && !boss.dead) { boss.state = "idle"; boss.st = 0; boss.fireT = 2; boss.swoopT = 5; }
  cam = Math.max(0, Math.min(map.h * T - PLAY_H, player.y - PLAY_H * 0.62));
  const L = LEVELS[G.level - 1];
  if (audioReady) SFX.music(L.boss || G.level === 15 ? "boss" : (L.biome === "pit" || L.biome === "lair" || L.biome === "ember") ? "pit" : (L.biome === "castle" ? "castle" : "field"));
  banner("", "CHECKPOINT", "BACK IN THE FIGHT!", 1.4);
  updateHudDom();
}

function levelClear() {
  if (G.phase !== "playing") return;
  G.score += Math.max(0, 500 - Math.floor(G.time) * 5);
  if (G.score > save.best) save.best = G.score;
  save.cleared = Math.max(save.cleared, G.level);
  save.unlocked = Math.max(save.unlocked, Math.min(15, G.level + 1));
  if (G.level >= 14) save.gribbler = true;
  persist();
  SFX.music(null); SFX.clear();
  G.phase = G.level >= 15 ? "victory" : "clear";
  G.menuIdx = 0;
  if (G.level >= 14 && G.cls !== "gribbler") { /* unlocked */ }
}

// ---------------- rendering ----------------
const animT = () => G.frame;
function groundUnder(x, y, biome) {
  if (biome === "castle") draw("stone", x, y);
  else if (biome === "pit" || biome === "lair") draw("pit0", x, y);
  else if (biome === "ember") draw("ember", x, y);
  else draw("grass0", x, y);
}
function drawTile(ch, x, y, biome) {
  const f = Math.floor(G.frame / 12) % 4;
  switch (ch) {
    case ".": draw("grass0", x, y); break;
    case ",": draw("flower", x, y); break;
    case "u": groundUnder(x, y, biome); draw("bush", x, y); break;
    case "T": groundUnder(x, y, biome); draw(biome === "ember" ? "ember_tree" : "tree", x, y); break;
    case "Y": groundUnder(x, y, biome); draw("ember_tree", x, y); break;
    case "B": groundUnder(x, y, biome); draw("bush", x, y); break;
    case "e": draw("ember", x, y); break;
    case "s": draw("stone", x, y); break;
    case "S": draw("stone2", x, y); break;
    case "C": draw("castlewall", x, y); break;
    case "p": draw("pit0", x, y); break;
    case "P": draw("pit1", x, y); break;
    case "Q": draw("pit2", x, y); break;
    case "R": draw("rockwall", x, y); break;
    case "w": draw("water" + f, x, y); break;
    case "l": draw("lava" + f, x, y); break;
    case "b": draw("bridge", x, y); break;
    case "t": groundUnder(x, y, biome); draw(Math.floor(G.frame / 8) % 2 ? "torch1" : "torch0", x, y); break;
    case "D": groundUnder(x, y, biome); draw("door_open", x, y); break;
    case "L": groundUnder(x, y, biome); if (gateOpen) draw("door_open", x, y); else draw("gate_locked", x, y); break;
    case "X": { groundUnder(x, y, biome); const gy = Math.round((y - HUD + Math.round(cam)) / T); const g = map.gates.find((q) => q.y === gy);
      if (g && g.open) draw("door_open", x, y); else draw("gate_locked", x, y); break; }
    default: draw("grass0", x, y);
  }
}
function drawMap() {
  const y0 = Math.floor(cam / T), y1 = Math.min(map.h - 1, Math.ceil((cam + PLAY_H) / T));
  for (let ty = y0; ty <= y1; ty++) for (let tx = 0; tx < COLS; tx++) drawTile(map.rows[ty][tx], tx * T, HUD + ty * T - Math.round(cam), map.biome);
}
const sy = (y) => HUD + y - Math.round(cam);

function playerSprite() {
  const fr = player.moving || player.flying ? Math.floor(player.walkT) % 2 : 0;
  const c = G.cls;
  if (c === "gribbler") {
    if (player.dir === "u") return "grib_u0";
    if (player.dir === "l") return "grib_s0L";
    if (player.dir === "r") return "grib_s0";
    return "grib_d" + fr;
  }
  const pre = c === "elf" ? "elf" : "fairy";
  if (player.dir === "u") return pre + "_u" + (pre === "elf" ? 0 : fr);
  if (player.dir === "l") return pre + "_s" + fr + "L";
  if (player.dir === "r") return pre + "_s" + fr;
  return pre + "_d" + fr;
}
function enemySprite(e) {
  const fr = Math.floor(e.anim) % 2;
  if (e.type === "goblin") return "goblin_d" + fr;
  if (e.type === "beetle") return "beetle_d" + fr;
  if (e.type === "imp") return "imp_d" + fr;
  if (e.type === "gunelf") { if (e.face === "l") return "gunelf_s0L"; if (e.face === "r") return "gunelf_s0"; return "gunelf_d" + fr; }
  return "goblin_d0";
}
function drawShadow(x, y, w) { ctx.globalAlpha = 0.3; rect(x - w / 2, y + 5, w, 3, "#0c0c14"); ctx.globalAlpha = 1; }

function drawWorld() {
  drawMap();
  const L = LEVELS[G.level - 1];
  // shrine decoration
  if (L.shrine) { const p = pickups.find((q) => q.type === "shroud"); if (p && !p.got) draw("shrine", p.x - 8, sy(p.y) - 20); }
  // checkpoint flags
  for (const c of map.cps || []) {
    const x = c.x * T + 4, yb = sy(c.y * T + 14);
    rect(x, yb - 15, 2, 16, "#3c3c4c"); rect(x, yb - 15, 1, 16, "#bcbcbc");
    const wave = c.on ? 0 : Math.floor(G.frame / 10) % 2;
    const col = c.on ? "#58d854" : "#f8d030", dk = c.on ? "#0c7c1c" : "#b07810";
    rect(x + 2, yb - 15, 8, 6, col); rect(x + 2, yb - 10, 8, 1, dk); rect(x + 9 - wave, yb - 14, 1 + wave, 4, dk);
    rect(x - 2, yb, 7, 2, "#7c7c7c");
  }
  // fires / jets
  for (const f of fires) { const fr = Math.floor(G.frame / 6) % 2; drawC(fr ? "fireball1" : "fireball0", f.x, sy(f.y)); }
  for (const j of jets) { if (j.on) { const fr = Math.floor(G.frame / 5) % 2; drawC(fr ? "fireball1" : "fireball0", j.x, sy(j.y)); drawC(fr ? "fireball0" : "fireball1", j.x, sy(j.y) - 6); } else { rect(j.x - 4, sy(j.y) - 1, 8, 3, "#a81000"); } }
  // pickups
  for (const p of pickups) {
    if (p.got) continue;
    const bob = Math.round(Math.sin(G.frame / 10 + p.x) * 1.5);
    drawShadow(p.x, sy(p.y) - 4, 10);
    if (p.type === "heart") drawC("heart_pickup", p.x, sy(p.y) + bob - 4); else drawC(p.type, p.x, sy(p.y) + bob - 4);
  }
  // draw entities sorted by y
  const ents = [];
  for (const e of enemies) if (!e.dead) ents.push({ y: e.y, e });
  if (!player.dead || Math.floor(G.frame / 4) % 2) ents.push({ y: player.y, p: true });
  ents.sort((a, b) => a.y - b.y);
  for (const en of ents) {
    if (en.p) drawPlayer();
    else { const e = en.e; drawShadow(e.x, sy(e.y), 10); if (e.flash > 0 && Math.floor(G.frame / 2) % 2) ctx.globalAlpha = 0.4; drawC(enemySprite(e), e.x, sy(e.y) - 3); ctx.globalAlpha = 1; }
  }
  if (boss) drawBoss();
  // shots
  for (const s of shots) {
    if (s.kind === "arrow" || s.kind === "elfshot") {
      const a = Math.atan2(s.vy, s.vx); const deg = Math.round(a / (Math.PI / 4));
      const nm = { "-2": "arrow_u", "-1": "arrow_ur", 0: "arrow_r", 1: "arrow_dr", 2: "arrow_d", "-3": "arrow_ul", 3: "arrow_dl", 4: "arrow_l", "-4": "arrow_l" }[String(deg)] || "arrow_u";
      drawC(nm, s.x, sy(s.y));
      if (s.kind === "elfshot") { rect(s.x - 1, sy(s.y) - 1, 3, 3, "#f8d030"); }
    } else if (s.kind === "blast") drawC("blast0", s.x, sy(s.y));
    else if (s.kind === "bullet") drawC("bullet", s.x, sy(s.y));
    else if (s.kind === "spark") drawC("spark", s.x, sy(s.y));
    else if (s.kind === "efire" || s.kind === "fireball") drawC(Math.floor(G.frame / 5) % 2 ? "fireball1" : "fireball0", s.x, sy(s.y));
  }
  // fx
  for (const f of fx) {
    if (f.kind === "poof") { const i = Math.min(2, Math.floor(f.t / 0.15)); drawC("poof" + i, f.x, sy(f.y) - 3); if (f.big) { drawC("poof" + i, f.x - 14, sy(f.y) + 6); drawC("poof" + i, f.x + 14, sy(f.y) + 6); } }
    else { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + f.t * 6; rect(f.x + Math.cos(a) * (4 + f.t * 14), sy(f.y) + Math.sin(a) * (4 + f.t * 14), 2, 2, k % 2 ? "#fce0a0" : "#fcfcfc"); } }
  }
}
function drawPlayer() {
  const airborne = player.flying || player.dash > 0;
  const lift = airborne ? 6 + Math.round(Math.sin(G.frame / 4) * 1.5) : 0;
  if (player.inv > 0 && Math.floor(G.frame / 3) % 2) return;
  drawShadow(player.x, sy(player.y) - (airborne ? 0 : 0), airborne ? 8 : 10);
  if (G.shroudOn) { // pixel aura ring around the hero
    const cx = player.x, cy = sy(player.y) - 4 - lift;
    for (let a = 0; a < 12; a++) { const an = a / 12 * Math.PI * 2 + G.frame / 25; const px = cx + Math.cos(an) * 12, py = cy + Math.sin(an) * 13; rect(px - 1, py - 1, 3, 3, "#3c1068"); rect(px - 1, py - 1, 2, 2, a % 2 ? "#c888fc" : "#f8d0ff"); }
  }
  const s = SPR[playerSprite()];
  if (s) ctx.drawImage(s, Math.round(player.x - s.w / 2), Math.round(sy(player.y) - s.h + 6 - lift));
  if (airborne && Math.floor(G.frame / 4) % 2) { drawC("muzzle", player.x - 9, sy(player.y) - 6 - lift); drawC("muzzle", player.x + 9, sy(player.y) - 6 - lift); }
}
function drawBoss() {
  const b = boss;
  if (b.dead) return;
  drawShadow(b.x, sy(b.y) + 18, 36);
  const s = b.flash > 0 ? SPR.dragon_hurt : SPR.dragon;
  const flap = Math.round(Math.sin(G.frame / 6) * 2);
  ctx.drawImage(s, Math.round(b.x - s.w / 2), Math.round(sy(b.y) - s.h / 2 + flap));
  if (b.state === "breathe" && b.st < 0.35) drawC("fireball0", b.x, sy(b.y) + 18);
}

function drawHud() {
  rect(0, 0, W, HUD, "#0c0c14");
  rect(0, HUD - 2, W, 2, "#fcfcfc");
  for (let i = 0; i < 3; i++) {
    const v = G.hp - i * 2;
    draw(v >= 2 ? "heart_full" : v === 1 ? "heart_half" : "heart_empty", 3 + i * 11, 2);
  }
  text("L" + String(G.level).padStart(2, "0"), 3, 13, "#bcbcbc");
  // arrows icon (small) + count
  rect(34, 14, 2, 7, "#8c5028"); rect(33, 12, 4, 3, "#fcfcfc"); rect(34, 11, 2, 1, "#fcfcfc"); rect(32, 20, 2, 2, "#f878b8"); rect(36, 20, 2, 2, "#f878b8");
  text(String(G.arrows).padStart(2, "0"), 40, 13, G.arrows <= 2 ? "#f83800" : "#fcfcfc");
  // potion icon
  rect(61, 12, 3, 2, "#8c5028"); rect(60, 15, 5, 6, "#f878b8"); rect(61, 14, 3, 1, "#fcfcfc");
  text(String(G.potions), 67, 13, "#fcfcfc");
  // item flags
  if (G.wings) { rect(78, 15, 3, 4, "#78d8f8"); rect(82, 15, 3, 4, "#78d8f8"); rect(81, 16, 1, 3, "#fcfcfc"); }
  if (G.shroudOwned) { rect(88, 13, 6, 7, G.shroudOn ? "#f8b8f8" : "#6818b0"); rect(90, 15, 2, 3, "#a858f8"); }
  if (G.key) { rect(97, 14, 3, 3, "#f8d030"); rect(98, 17, 1, 4, "#f8d030"); rect(99, 19, 2, 1, "#f8d030"); }
  text(String(G.score).padStart(6, "0"), 36, 3, "#f8d030");
  // sound icon
  const mx = 90;
  rect(mx, 6, 2, 4, "#fcfcfc"); rect(mx + 2, 4, 2, 8, "#fcfcfc"); rect(mx + 4, 3, 1, 10, "#fcfcfc");
  if (SFX.muted) { for (let i = 0; i < 5; i++) { rect(mx + 6 + i, 5 + i, 1, 1, "#f83800"); rect(mx + 10 - i, 5 + i, 1, 1, "#f83800"); } }
  else { rect(mx + 6, 6, 1, 4, "#58d854"); rect(mx + 8, 4, 1, 8, "#58d854"); }
  if (G.phase === "paused") text("PAUSE", 186, 13, "#fcfcfc", "right");

  if (boss && !boss.dead && (G.phase === "playing" || G.phase === "intro")) {
    rect(20, HUD + 4, 152, 12, "#0c0c14"); rect(22, HUD + 6, 148, 8, "#3c3c4c");
    rect(22, HUD + 6, Math.round(148 * boss.hp / boss.maxhp), 8, "#f83800");
    textShadow("DRAGON", W / 2, HUD + 18, "#fcfcfc", "#0c0c14", "center");
  }
  if (G.wings && (player.flying || player.flyRe > 0 || player.flyLeft < FLY_TIME) && (G.phase === "playing" || G.phase === "paused")) {
    const low = player.flying && player.flyLeft <= FLY_WARN;
    const blink = low && Math.floor(G.frame / 4) % 2;
    const bx = 128, by = 14;
    // tiny wing icon + meter
    rect(bx - 9, by + 1, 3, 4, blink ? "#f83800" : "#78d8f8"); rect(bx - 5, by + 1, 3, 4, blink ? "#f83800" : "#78d8f8"); rect(bx - 6, by + 2, 1, 3, "#fcfcfc");
    rect(bx, by, 56, 6, "#0c0c14"); rect(bx + 1, by + 1, 54, 4, "#3c3c4c");
    if (player.flyRe > 0 && !player.flying) {
      rect(bx + 1, by + 1, Math.round(54 * (1 - player.flyRe / FLY_RECHARGE)), 4, "#f8d030");
    } else {
      rect(bx + 1, by + 1, Math.round(54 * player.flyLeft / FLY_TIME), 4, blink ? "#f83800" : low ? "#fc9838" : "#78d8f8");
    }
  }
  if (G.toastT > 0 && G.toast) {
    const w = G.toast.length * 8 + 8;
    rect((W - w) / 2, H - 16, w, 12, "#0c0c14");
    text(G.toast, W / 2, H - 14, "#fcfcfc", "center");
  }
}

// ---------------- screens ----------------
let titleT = 0;
function drawFrame(x, y, w, h, fill, border) {
  rect(x, y, w, h, border || "#fcfcfc"); rect(x + 2, y + 2, w - 4, h - 4, fill || "#0c0c14");
}
function drawTitle() {
  titleT += 1 / 60;
  rect(0, 0, W, H, "#0c0c14");
  // starfield / sparkles
  for (let i = 0; i < 24 + (H - 216) / 4; i++) { const x = (i * 53) % W, y = (i * 31 + Math.floor(titleT * 6)) % (H - 40); rect(x, y, 1, 1, i % 3 ? "#3c3c4c" : "#fcfcfc"); }
  // castle silhouette band
  for (let y = H - 16; y < H; y += 16) for (let x = 0; x < W; x += 16) draw(x % 32 ? "castlewall" : "grass0", x, y);
  textShadow("GRIBBLER'S", W / 2, 14, "#f8d030", "#a81000", "center", 16);
  textShadow("QUEST IV", W / 2, 34, "#f83800", "#5c1c00", "center", 16);
  text("ELVES VS. FAIRIES", W / 2, 58, "#fcfcfc", "center");
  text("VS. GRIBBLERS", W / 2, 68, "#fcfcfc", "center");
  // characters
  const opts = ["fairy", "elf", "gribbler"];
  opts.forEach((c, i) => {
    const cx = 36 + i * 60, cy = TY.chars;
    const sel = G.cls === c;
    if (sel) { drawFrame(cx - 24, cy - 22, 48, 50, "#1c2c8c", "#f8d030"); }
    const locked = c === "gribbler" && !save.gribbler;
    const nm = c === "fairy" ? (Math.floor(titleT * 6) % 2 ? "fairy_d1" : "fairy_d0") : c === "elf" ? "elf_d0" : "grib_d0";
    const s = SPR[nm];
    ctx.save();
    ctx.translate(cx - 16, cy - 16); ctx.scale(2, 2); ctx.imageSmoothingEnabled = false;
    if (locked) ctx.globalAlpha = 0.35;
    ctx.drawImage(s, 0, 0);
    ctx.restore();
    if (locked) { rect(cx - 4, cy - 2, 9, 7, "#f8d030"); rect(cx - 3, cy - 6, 7, 5, "#0c0c14"); rect(cx - 2, cy - 5, 5, 4, "#f8d030"); rect(cx - 1, cy - 4, 3, 3, "#0c0c14"); }
    text(c.toUpperCase(), cx, cy + 32, sel ? "#f8d030" : "#bcbcbc", "center");
  });
  // "GRIBBLER: UNLOCK AT LV 15" is 25 chars = 200px at 8px, wider than the 192px screen, so draw it at 6px (150px)
  if (!save.gribbler) textShadow("GRIBBLER: UNLOCK AT LV 15", W / 2, TY.unlock, "#c888ff", "#2a0c48", "center", 6);
  else textShadow("GRIBBLER UNLOCKED!", W / 2, TY.unlock, "#c888ff", "#2a0c48", "center");
  if (Math.floor(titleT * 2) % 2 === 0) text("PRESS START", W / 2, TY.start, "#fcfcfc", "center");
  drawFrame(56, TY.levels, 80, 14, "#0c0c14", "#3cbcfc");
  text("LEVELS", W / 2, TY.levels + 3, "#3cbcfc", "center");
  // BEST sits on a dark plate above the brick strip so it stays crisp and readable
  const bs = "BEST " + String(save.best).padStart(6, "0");
  rect(W / 2 - 48, TY.best - 3, 96, 13, "#0c0c14");
  textShadow(bs, W / 2, TY.best, "#f8f8f8", "#000000", "center");
}
// title layout adapts to the taller full-screen canvas (designed at H = 216)
const TY = new Proxy({}, { get(_, k) {
  const e = H - 216;
  // bottom block is anchored to the bottom of the screen so nothing overlaps on shorter phones
  return { chars: Math.min(112 + Math.round(e * 0.42), H - 86 - 44), unlock: H - 86, start: H - 68, levels: H - 48, best: H - 27 }[k];
} });
const LVY = (row) => 42 + row * Math.round(34 + (H - 216) / 3 * 0.9);
function isUnlocked(n) { return n <= Math.max(1, save.unlocked || 1); }
function openLevels() { G.phase = "levels"; G.levelIdx = Math.max(1, Math.min(15, save.unlocked || 1)) - 1; SFX.select(); }
function playPicked() { if (!isUnlocked(G.levelIdx + 1)) { SFX.deny(); return; } SFX.start(); startGame(G.levelIdx + 1, true); }
function drawLevels() {
  drawTitle();
  rect(0, 0, W, H, "rgba(0,0,0,0.55)");
  rect(0, 0, W, 16, "#0c0c14"); // hide the title logo peeking above the panel
  drawFrame(8, 16, W - 16, H - 32, "#0c0c14", "#fcfcfc");
  text("CHOOSE A LEVEL", W / 2, 24, "#f8d030", "center");
  for (let i = 0; i < 15; i++) {
    const col = i % 5, row = Math.floor(i / 5);
    const x = 18 + col * 32, y = LVY(row);
    const un = isUnlocked(i + 1); // a level opens once the one before it is passed
    const sel = G.levelIdx === i;
    drawFrame(x, y, 28, 28, sel ? "#1c2c8c" : "#1c1c24", sel ? "#f8d030" : "#7c7c7c");
    if (un) text(String(i + 1), x + 14, y + 10, i + 1 <= save.cleared ? "#58d854" : "#fcfcfc", "center");
    else { const lc = sel ? "#bcbcbc" : "#585860"; rect(x + 10, y + 7, 8, 2, lc); rect(x + 10, y + 7, 2, 6, lc); rect(x + 16, y + 7, 2, 6, lc); rect(x + 8, y + 12, 12, 9, lc); rect(x + 13, y + 15, 2, 3, "#0c0c14"); }
  }
  const L = LEVELS[G.levelIdx];
  const open = isUnlocked(G.levelIdx + 1);
  text(open ? L.name : "LOCKED", W / 2, LVY(3) + 4, open ? "#fcfcfc" : "#f83800", "center");
  text(open ? "A: PLAY   B: BACK" : "BEAT LEVEL " + G.levelIdx + " FIRST", W / 2, LVY(3) + 20, "#bcbcbc", "center");
  text("D-PAD: CHOOSE", W / 2, LVY(3) + 34, "#7c7c7c", "center");
}
let OY = 0; // vertical offset that centers menu boxes on the taller full-screen canvas
function drawIntro() {
  drawWorld(); drawHud();
  ctx.save(); ctx.translate(0, OY);
  const L = LEVELS[G.level - 1];
  drawFrame(8, 70, W - 16, 76, "#0c0c14", "#fcfcfc");
  text("LEVEL " + L.n, W / 2, 80, "#f8d030", "center");
  text(L.name, W / 2, 94, "#fcfcfc", "center");
  wrapText(L.quote, W / 2, 110, 22, "#bcbcbc");
  ctx.restore();
}
function wrapText(str, cx, y, maxChars, color) {
  const words = str.split(" "); let line = ""; const lines = [];
  for (const w of words) { if ((line + " " + w).trim().length > maxChars) { lines.push(line.trim()); line = w; } else line += " " + w; }
  lines.push(line.trim());
  lines.forEach((l, i) => text(l, cx, y + i * 10, color, "center"));
}
function drawBanner() {
  if (G.bannerT <= 0 || !G.banner) return;
  ctx.save(); ctx.translate(0, OY);
  const b = G.banner;
  drawFrame(8, 44, W - 16, 46, "#0c0c14", "#f8d030");
  if (b.kicker) text(b.kicker, W / 2, 50, "#f8d030", "center");
  text(b.title, W / 2, b.kicker ? 62 : 56, "#fcfcfc", "center");
  if (b.sub) text(b.sub.length > 23 ? b.sub.slice(0, 23) : b.sub, W / 2, 76, "#bcbcbc", "center");
  ctx.restore();
}
function drawClear() {
  drawWorld(); drawHud();
  rect(0, 0, W, H, "rgba(0,0,0,0.5)");
  ctx.save(); ctx.translate(0, OY);
  drawFrame(12, 50, W - 24, 116, "#0c0c14", "#fcfcfc");
  text("LEVEL " + G.level + " CLEAR!", W / 2, 60, "#f8d030", "center");
  text(LEVELS[G.level - 1].name, W / 2, 74, "#fcfcfc", "center");
  text("SCORE " + String(G.score).padStart(6, "0"), W / 2, 92, "#fcfcfc", "center");
  text("BEST  " + String(save.best).padStart(6, "0"), W / 2, 104, "#bcbcbc", "center");
  if (G.level === 14) text("GRIBBLER UNLOCKED!", W / 2, 118, "#a858f8", "center");
  text("A: NEXT LEVEL", W / 2, 134, Math.floor(G.frame / 20) % 2 ? "#fcfcfc" : "#7c7c7c", "center");
  text("START: NEXT  B: HOME", W / 2, 150, "#7c7c7c", "center");
  ctx.restore();
}
function drawDead() {
  drawWorld(); drawHud();
  rect(0, 0, W, H, "rgba(0,0,0,0.6)");
  ctx.save(); ctx.translate(0, OY);
  drawFrame(12, 50, W - 24, 110, "#0c0c14", "#f83800");
  text("GAME OVER", W / 2, 62, "#f83800", "center", 16);
  text("LEVEL " + G.level, W / 2, 88, "#fcfcfc", "center");
  text("SCORE " + String(G.score).padStart(6, "0"), W / 2, 100, "#fcfcfc", "center");
  text("BEST  " + String(save.best).padStart(6, "0"), W / 2, 112, "#bcbcbc", "center");
  text("A: RETRY  B: HOME", W / 2, 136, Math.floor(G.frame / 20) % 2 ? "#fcfcfc" : "#7c7c7c", "center");
  ctx.restore();
}
function drawVictory() {
  rect(0, 0, W, H, "#0c0c14");
  ctx.save(); ctx.translate(0, OY);
  for (let i = 0; i < 30; i++) { const x = (i * 47) % W, y = (i * 29 + Math.floor(G.frame / 3)) % H; rect(x, y, 2, 2, ["#f8d030", "#f878b8", "#3cbcfc", "#58d854"][i % 4]); }
  text("LEVEL 15 COMPLETE", W / 2, 30, "#f8d030", "center");
  const s = SPR["grib_d" + (Math.floor(G.frame / 10) % 2)];
  ctx.save(); ctx.translate(W / 2 - 24, 50); ctx.scale(3, 3); ctx.drawImage(s, 0, 0); ctx.restore();
  text('"YES! I WON!', W / 2, 110, "#fcfcfc", "center");
  text("I'M A GRIBBLER!\"", W / 2, 122, "#fcfcfc", "center");
  text("SCORE " + String(G.score).padStart(6, "0"), W / 2, 146, "#fcfcfc", "center");
  text("BEST  " + String(save.best).padStart(6, "0"), W / 2, 158, "#bcbcbc", "center");
  text("A: HOME", W / 2, 184, Math.floor(G.frame / 20) % 2 ? "#fcfcfc" : "#7c7c7c", "center");
  ctx.restore();
}
function drawPaused() {
  drawWorld(); drawHud();
  rect(0, 0, W, H, "rgba(0,0,0,0.55)");
  ctx.save(); ctx.translate(0, OY);
  drawFrame(24, 64, W - 48, 80, "#0c0c14", "#fcfcfc");
  text("PAUSED", W / 2, 74, "#f8d030", "center");
  text("START: RESUME", W / 2, 94, "#fcfcfc", "center");
  text("A: RESTART LEVEL", W / 2, 108, "#fcfcfc", "center");
  text("B: HOME", W / 2, 122, "#fcfcfc", "center");
  ctx.restore();
}

function render() {
  OY = Math.round((H - 216) / 2);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (G.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * G.shake), Math.round((Math.random() - 0.5) * G.shake));
  switch (G.phase) {
    case "title": drawTitle(); break;
    case "levels": drawLevels(); break;
    case "intro": drawIntro(); break;
    case "playing": drawWorld(); drawHud(); drawBanner(); break;
    case "paused": drawPaused(); break;
    case "clear": drawClear(); break;
    case "dead": drawDead(); break;
    case "victory": drawVictory(); break;
  }
  ctx.restore();
}

// ---------------- flow helpers ----------------
function goHome() { G.phase = "title"; if (audioReady) SFX.music("title"); updateButtons(); }
function startGame(n, fromSelect) {
  G.score = 0; G.arrows = START_ARROWS; G.potions = 2; G.hp = G.maxhp; G.fromSelect = !!fromSelect;
  if (n === 15 && save.gribbler) G.cls = "gribbler";
  if (G.cls === "gribbler" && !save.gribbler) G.cls = "fairy";
  startLevel(n);
}
function nextLevel() {
  if (G.level >= 15) { goHome(); return; }
  const n = G.level + 1;
  if (n === 15 && save.gribbler) { G.cls = "gribbler"; toast(""); }
  startLevel(n, { grant: false });
}
function chooseClass(c) {
  if (c === "gribbler" && !save.gribbler) { SFX.deny(); return; }
  G.cls = c; SFX.select();
}

// ---------------- DOM controls ----------------
const $ = (id) => document.getElementById(id);
function updateHudDom() { $("potion-badge").textContent = String(G.potions); updateButtons(); }
function updateButtons() {
  $("potion-badge").textContent = String(G.potions);
  const sb = $("btn-shroud");
  sb.classList.toggle("locked", !G.shroudOwned);
  sb.classList.toggle("cooldown", G.shroudOwned && !G.shroudOn && G.shroudT > 0);
  $("shroud-badge").textContent = !G.shroudOwned ? "-" : G.shroudOn ? Math.ceil(G.shroudLeft) + "" : G.shroudT > 0 ? Math.ceil(G.shroudT) + "" : "OK";
  $("btn-b").classList.toggle("locked", !G.wings && G.phase !== "title");
  $("b-label").textContent = (G.phase === "title" || G.phase === "levels") ? "BACK" : "FLY";
  $("a-label").textContent = (G.phase === "title" || G.phase === "levels" || G.phase === "clear" || G.phase === "dead" || G.phase === "victory") ? "OK" : "SHOOT";
  $("btn-potion").classList.toggle("locked", G.potions <= 0);
}

// menu navigation via dpad (edge-triggered)
const menuPrev = { up: false, down: false, left: false, right: false };
function menuNav() {
  const edge = (k) => { const v = input[k] && !menuPrev[k]; menuPrev[k] = input[k]; return v; };
  const up = edge("up"), down = edge("down"), left = edge("left"), right = edge("right");
  if (G.phase === "title") {
    const opts = ["fairy", "elf", "gribbler"];
    let i = opts.indexOf(G.cls);
    if (left) { i = (i + 2) % 3; if (opts[i] === "gribbler" && !save.gribbler) i = (i + 2) % 3; chooseClass(opts[i]); }
    if (right) { i = (i + 1) % 3; if (opts[i] === "gribbler" && !save.gribbler) i = (i + 1) % 3; chooseClass(opts[i]); }
    if (down || up) { openLevels(); }
  } else if (G.phase === "levels") {
    if (left) G.levelIdx = (G.levelIdx + 14) % 15;
    if (right) G.levelIdx = (G.levelIdx + 1) % 15;
    if (down) G.levelIdx = (G.levelIdx + 5) % 15;
    if (up) G.levelIdx = (G.levelIdx + 10) % 15;
    if (left || right || up || down) SFX.select();
  }
}

function markAudio() { if (!audioReady) { audioReady = true; if (G.phase === "title" || G.phase === "levels") SFX.music("title"); } }
function pressA() {
  SFX.unlock(); markAudio();
  if (G.phase === "title") { SFX.start(); startGame(1); }
  else if (G.phase === "levels") playPicked();
  else if (G.phase === "intro") beginPlay();
  else if (G.phase === "playing") { input.a = true; input.aPressed = true; }
  else if (G.phase === "clear") nextLevel();
  else if (G.phase === "dead") startLevel(G.level, { grant: false });
  else if (G.phase === "victory") goHome();
  else if (G.phase === "paused") { startLevel(G.level, { grant: false }); }
}
function releaseA() { input.a = false; }
function pressB() {
  SFX.unlock(); markAudio();
  if (G.phase === "levels") { G.phase = "title"; SFX.select(); }
  else if (G.phase === "playing") { input.b = true; input.bPressed = true; }
  else if (G.phase === "clear" || G.phase === "dead" || G.phase === "victory" || G.phase === "paused") goHome();
}
function releaseB() { input.b = false; }
function pressStart() {
  SFX.unlock(); markAudio();
  if (G.phase === "title") { SFX.start(); startGame(1); }
  else if (G.phase === "levels") playPicked();
  else if (G.phase === "intro") beginPlay();
  else if (G.phase === "playing") { G.phase = "paused"; }
  else if (G.phase === "paused") { G.phase = "playing"; }
  else if (G.phase === "clear") nextLevel();
  else if (G.phase === "dead") startLevel(G.level, { grant: false });
  else if (G.phase === "victory") goHome();
}
function pressSelect() {
  SFX.unlock(); markAudio();
  if (G.phase === "title") { openLevels(); }
  else if (G.phase === "levels") { G.phase = "title"; }
  else { SFX.setMuted(!SFX.muted); save.muted = SFX.muted; persist(); }
}

// --- D-pad: pointer tracking with slide ---
const dpad = $("dpad");
let dpadPointer = null;
function dpadFromPoint(cx, cy) {
  const r = dpad.getBoundingClientRect();
  const x = cx - (r.left + r.width / 2), y = cy - (r.top + r.height / 2);
  const dist = Math.hypot(x, y);
  input.up = input.down = input.left = input.right = false;
  if (dist > r.width * 0.1) {
    const ang = Math.atan2(y, x); // -PI..PI, 0 = right
    const deg = ang * 180 / Math.PI;
    // 8 sectors of 45 degrees, diagonals allowed
    if (deg > -157.5 && deg < -22.5) input.up = true;
    if (deg < 157.5 && deg > 22.5) input.down = true;
    if (deg > 112.5 || deg < -112.5) input.left = true;
    if (deg < 67.5 && deg > -67.5) input.right = true;
  }
  showDpad();
}
function showDpad() {
  dpad.querySelector(".up").classList.toggle("on", input.up);
  dpad.querySelector(".down").classList.toggle("on", input.down);
  dpad.querySelector(".left").classList.toggle("on", input.left);
  dpad.querySelector(".right").classList.toggle("on", input.right);
}
function clearDpad() { input.up = input.down = input.left = input.right = false; dpadPointer = null; showDpad(); }
dpad.addEventListener("pointerdown", (e) => { e.preventDefault(); SFX.unlock(); markAudio(); dpadPointer = e.pointerId; try { dpad.setPointerCapture(e.pointerId); } catch (err) {} dpadFromPoint(e.clientX, e.clientY); });
dpad.addEventListener("pointermove", (e) => { if (dpadPointer === e.pointerId) { e.preventDefault(); dpadFromPoint(e.clientX, e.clientY); } });
const dpadUp = (e) => { if (dpadPointer === e.pointerId) clearDpad(); };
dpad.addEventListener("pointerup", dpadUp);
dpad.addEventListener("pointercancel", dpadUp);
dpad.addEventListener("lostpointercapture", dpadUp);

function bindButton(id, down, up) {
  const el = $(id); let pid = null;
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); pid = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (err) {} el.classList.add("on"); down(); });
  const end = (e) => { if (pid === e.pointerId) { pid = null; el.classList.remove("on"); if (up) up(); } };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}
bindButton("btn-a", pressA, releaseA);
bindButton("btn-b", pressB, releaseB);
bindButton("btn-start", pressStart);
bindButton("btn-select", pressSelect);
bindButton("btn-shroud", () => { SFX.unlock(); toggleShroud(); });
bindButton("btn-potion", () => { SFX.unlock(); usePotion(); });
document.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
document.addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("dblclick", (e) => e.preventDefault());

// --- touch on the screen itself for menus ---
cv.addEventListener("pointerdown", (e) => {
  e.preventDefault(); SFX.unlock(); markAudio();
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  if (G.phase === "title") {
    if (y >= TY.chars - 26 && y <= TY.chars + 34) { const i = Math.floor(x / 64); chooseClass(["fairy", "elf", "gribbler"][Math.max(0, Math.min(2, i))]); return; }
    if (y >= TY.levels - 4 && y <= TY.levels + 18 && x >= 50 && x <= 142) { openLevels(); return; }
    if (y >= TY.start - 8 && y < TY.levels - 4) { SFX.start(); startGame(1); return; }
  } else if (G.phase === "levels") {
    for (let i = 0; i < 15; i++) { const col = i % 5, row = Math.floor(i / 5); const bx = 18 + col * 32, by = LVY(row); if (x >= bx && x <= bx + 28 && y >= by && y <= by + 28) { if (G.levelIdx === i) playPicked(); else { G.levelIdx = i; SFX.select(); } return; } }
    if (y > H - 16 || y < 16) G.phase = "title";
  } else if (G.phase === "playing" || G.phase === "paused") {
    if (y < HUD && x > 170) { pressSelect(); return; }
    if (G.phase === "paused") { G.phase = "playing"; return; }
  } else if (G.phase === "intro") beginPlay();
  else if (G.phase === "clear") nextLevel();
  else if (G.phase === "dead") startLevel(G.level, { grant: false });
  else if (G.phase === "victory") goHome();
});

// --- keyboard ---
const keys = {};
const typing = (e) => !!(e.target && e.target.closest && e.target.closest("input, textarea, [contenteditable]"));
window.addEventListener("keydown", (e) => {
  if (typing(e)) return;
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (e.repeat) return;
  SFX.unlock();
  if (k === "arrowup" || k === "w") input.up = true;
  if (k === "arrowdown" || k === "s") input.down = true;
  if (k === "arrowleft" || k === "a") input.left = true;
  if (k === "arrowright" || k === "d") input.right = true;
  if (k === "z" || k === " ") pressA();
  if (k === "x" || k === "shift") pressB();
  if (k === "c") toggleShroud();
  if (k === "v") usePotion();
  if (k === "enter") pressStart();
  if (k === "m") pressSelect();
  showDpad();
});
window.addEventListener("keyup", (e) => {
  if (typing(e)) return;
  const k = e.key.toLowerCase();
  if (k === "arrowup" || k === "w") input.up = false;
  if (k === "arrowdown" || k === "s") input.down = false;
  if (k === "arrowleft" || k === "a") input.left = false;
  if (k === "arrowright" || k === "d") input.right = false;
  if (k === "z" || k === " ") releaseA();
  if (k === "x" || k === "shift") releaseB();
  showDpad();
});

// ---------------- main loop ----------------
let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  menuNav();
  update(dt);
  render();
  if (G.frame % 10 === 0) updateButtons();
  requestAnimationFrame(frame);
}

// unlock audio on the very first touch/click anywhere (iOS Safari needs a user gesture)
["touchstart", "touchend", "pointerdown", "mousedown", "click", "keydown"].forEach((ev) =>
  window.addEventListener(ev, () => { SFX.unlock(); markAudio(); }, { capture: true, passive: true }));
document.addEventListener("visibilitychange", () => { if (!document.hidden && audioReady) SFX.unlock(); });

build();
SFX.setMuted(!!save.muted);
fitCanvas();
goHome();
requestAnimationFrame(frame);

// debug / testing hooks
window.__GQ = {
  G, player, input,
  get enemies() { return enemies; }, get shots() { return shots; }, get pickups() { return pickups; }, get boss() { return boss; }, get map() { return map; },
  startLevel: (n) => startGame(n, true), goHome, nextLevel,
  skipIntro() { beginPlay(); },
  teleport(x, y) { player.x = x; player.y = y; cam = Math.max(0, Math.min(map.h * T - PLAY_H, player.y - PLAY_H * 0.62)); },
  unlockAll() { save.unlocked = 15; save.gribbler = true; save.cleared = 14; persist(); },
  giveWings() { G.wings = true; updateButtons(); },
  giveShroud() { G.shroudOwned = true; updateButtons(); },
  killAll() { enemies.forEach((e) => { if (!e.dead) killEnemy(e); }); },
  hurtBoss(d) { damageBoss(d); },
  musicInfo: () => SFX.musicInfo(),
  step(dt) { update(dt); },
  potion() { usePotion(); }, shroudBtn() { toggleShroud(); },
  get gates() { return map ? map.gates : []; }, get cps() { return map ? map.cps : []; }, get checkpoint() { return checkpoint; }, get fires() { return fires; }, get jets() { return jets; },
  state() { return { phase: G.phase, moatDbg: 0, level: G.level, hp: G.hp, arrows: G.arrows, potions: G.potions, x: player.x, y: player.y, cls: G.cls, wings: G.wings, flying: player.flying, shroud: G.shroudOn, enemies: enemies.filter((e) => !e.dead).length, score: G.score, cam, deaths: G.deaths || 0, time: G.time, dead: player.dead, checkpoint: !!checkpoint, key: G.key, gateOpen, input: { ...input } }; },
};

// --- account hook (added for sign-in / leaderboard) ---
window.GQGame = {
  getProgress() { return { unlocked: save.unlocked || 1, gribbler: !!save.gribbler, cleared: save.cleared || 0, best: save.best || 0 }; },
  setProgress(p, replace) {
    if (replace) { save.unlocked = 1; save.gribbler = false; save.cleared = 0; save.best = 0; }
    save.unlocked = Math.max(save.unlocked || 1, p.unlocked || 1);
    save.cleared = Math.max(save.cleared || 0, p.cleared || 0);
    save.best = Math.max(save.best || 0, p.best || 0);
    save.gribbler = !!(save.gribbler || p.gribbler);
    persist();
  },
};
})();
