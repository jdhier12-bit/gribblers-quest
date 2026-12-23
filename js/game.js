import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// ------------------------------------------------------------------ utils
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ save
const SAVE_KEY = "gq4_save_v1";
const save = Object.assign({ unlocked: 1, cleared: 0, cls: "fairy", gribbler: false, shroud: false, best: 0, music: true, endlessBest: 0 },
  (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"); } catch (e) { return {}; } })());
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

// ------------------------------------------------------------------ levels
const LEVELS = [
  { n: 1, name: "The Whispering Glen", biome: "meadow", quote: "\"Elves versus Fairies versus Gribblers…\"", len: 62,
    foes: [["goblin", -2.5, 20], ["goblin", 2.5, 24], ["goblin", 0, 38], ["gunelf", -3, 44], ["goblin", 3, 48]], pickups: [["arrows", 2, 12], ["potion", -3, 33]] },
  { n: 2, name: "The Castle Moat", biome: "castle", quote: "\"This fairy just earned his wings… I'm flyin', fool!\"", len: 72, moat: [26, 36],
    foes: [["gunelf", -3, 44], ["gunelf", 3, 47], ["goblin", 0, 52], ["gunelf", 0, 58]], pickups: [["arrows", -3, 18], ["potion", 3, 42]], castle: true },
  { n: 3, name: "Castle Courtyard", biome: "castle", quote: "\"Whoa. Who knew elves had guns?\"", len: 66, castle: true,
    foes: [["gunelf", -3.5, 18], ["gunelf", 3.5, 22], ["gunelf", 0, 34], ["goblin", -2, 40], ["gunelf", 3, 46], ["gunelf", -3, 52]], pickups: [["arrows", 0, 28], ["potion", -3.5, 44]] },
  { n: 4, name: "Goblin Hollow", biome: "forest", quote: "\"That goblin wanted some and he got some.\"", len: 66,
    foes: [["goblin", -3, 16], ["goblin", 3, 18], ["goblin", 0, 28], ["goblin", -2, 38], ["goblin", 2, 40], ["gunelf", 0, 50], ["goblin", 3, 54]], pickups: [["arrows", 3, 24], ["potion", -3, 46]] },
  { n: 5, name: "Beetle Fields", biome: "meadow", quote: "\"Oh, no! I just got hit by beetle lightning.\"", len: 68,
    foes: [["beetle", -3, 18], ["beetle", 3, 22], ["goblin", 0, 30], ["beetle", -2, 40], ["beetle", 2.5, 44], ["gunelf", 0, 54]], pickups: [["arrows", -3, 34], ["potion", 3, 50]] },
  { n: 6, name: "Ember Woods", biome: "ember", quote: "Fire imps ahead… find the shrine!", len: 70,
    foes: [["imp", -3, 18], ["imp", 3, 24], ["goblin", 0, 32], ["imp", -2, 42], ["imp", 2, 46], ["gunelf", 0, 54]], pickups: [["arrows", 3, 14], ["potion", -3, 38]], shrine: true, fires: [[-3, 28], [3, 36], [0, 50]] },
  { n: 7, name: "The Burning Bridge", biome: "ember", quote: "\"Guess what, elves? I just acquired the Shroud of Guanjaro…\"", len: 70, gaps: [[30, 38]],
    foes: [["imp", -2, 18], ["gunelf", 3, 24], ["imp", 0, 44], ["gunelf", -3, 50], ["imp", 3, 56]], pickups: [["arrows", -3, 14], ["potion", 2, 46]], fires: [[-2, 22], [2, 42], [-3, 54]], lavaGaps: true },
  { n: 8, name: "Hall of Flames", biome: "ember", quote: "\"…so, your fire can't hurt me…\"", len: 68,
    foes: [["imp", -3, 16], ["imp", 3, 18], ["imp", 0, 30], ["gunelf", -3, 38], ["gunelf", 3, 40], ["imp", 0, 52]], pickups: [["arrows", 0, 24], ["potion", 3, 46]], fires: [[-3, 22], [3, 28], [-2, 44], [2, 48]] },
  { n: 9, name: "The Golden Key", biome: "castle", quote: "\"…and I will find the key…\"", len: 70, castle: true, key: [0, 56], lockedGate: true,
    foes: [["gunelf", -3, 18], ["goblin", 3, 22], ["gunelf", 0, 32], ["beetle", -3, 40], ["gunelf", 3, 46]], pickups: [["arrows", 3, 14], ["potion", -3, 36]] },
  { n: 10, name: "The Pit of Romulese", biome: "pit", quote: "\"…and I will enter the Pit of Romulese.\"", len: 76,
    foes: [["imp", -3, 18], ["imp", 3, 22], ["goblin", 0, 32], ["imp", -2, 42], ["beetle", 3, 46], ["imp", 0, 58]], pickups: [["arrows", -3, 14], ["potion", 3, 38], ["potion", -3, 54]], fires: [[-3, 26], [3, 30], [0, 50]], lavaJets: [[-2.5, 36], [2.5, 52]] },
  { n: 11, name: "Deeper in the Pit", biome: "pit", quote: "\"Jump! Jump! Stay out of the lava!\"", len: 78, gaps: [[28, 35], [50, 57]], lavaGaps: true,
    foes: [["imp", -2, 18], ["imp", 2, 22], ["goblin", 0, 40], ["imp", -3, 43], ["imp", 0, 62], ["gunelf", 3, 66]], pickups: [["arrows", 3, 14], ["potion", -3, 44]], lavaJets: [[0, 20], [-3, 64]] },
  { n: 12, name: "Dragon's Pass", biome: "mountain", quote: "The Dragon's lair is close…", len: 72,
    foes: [["gunelf", -3, 16], ["imp", 3, 20], ["beetle", 0, 30], ["gunelf", -3, 38], ["goblin", 2, 42], ["imp", 0, 54], ["gunelf", 3, 58]], pickups: [["arrows", -3, 26], ["potion", 3, 48]] },
  { n: 13, name: "The Scorched Gate", biome: "mountain", quote: "\"I'm out of recovery potions, I'm down to my last magic arrow…\"", len: 74, gaps: [[34, 41]], lavaGaps: true, castle: true,
    foes: [["imp", -3, 16], ["gunelf", 3, 22], ["imp", 0, 28], ["gunelf", -2, 46], ["gunelf", 2, 48], ["imp", 0, 58]], pickups: [["arrows", 2, 12], ["potion", -3, 52]], fires: [[-3, 24], [3, 54]] },
  { n: 14, name: "The Dragon's Lair", biome: "lair", quote: "\"I don't need food. I need a Dragon's Tooth.\"", len: 70, boss: true,
    foes: [["imp", -3, 16], ["gunelf", 3, 20]], pickups: [["arrows", -3, 12], ["potion", 3, 14], ["potion", -3, 26], ["arrows", 3, 26]] },
  { n: 15, name: "Become a Gribbler!", biome: "grib", quote: "\"Level 15… I'll never be a Gribbler.\"", len: 84,
    foes: [["gunelf", -3, 16], ["gunelf", 3, 18], ["goblin", 0, 26], ["imp", -3, 34], ["beetle", 3, 36], ["gunelf", 0, 46], ["imp", -2, 54], ["goblin", 3, 56], ["gunelf", -3, 66], ["gunelf", 3, 68]],
    pickups: [["arrows", 0, 12], ["potion", -3, 40], ["potion", 3, 60]] },
];

const BIOMES = {
  meadow:   { ground: 0x6cc24a, ground2: 0x57ad3c, sky: 0x8fd3ff, fog: 0xbfe6ff, path: 0xd9c08a, trees: "oak", sun: 0xfff4dc },
  forest:   { ground: 0x4fae55, ground2: 0x3d9446, sky: 0x9ad7c8, fog: 0xbfe8d8, path: 0xc9b07a, trees: "pine", sun: 0xfff1d0 },
  castle:   { ground: 0x7cc35a, ground2: 0x6bb24c, sky: 0x86c8ff, fog: 0xc2e2ff, path: 0xcfc6b4, trees: "oak", sun: 0xfff4dc },
  ember:    { ground: 0xd08a48, ground2: 0xb8733a, sky: 0xffb877, fog: 0xffcf9e, path: 0x8a5a3a, trees: "dead", sun: 0xffe0b0 },
  pit:      { ground: 0xb5613c, ground2: 0x9c4e30, sky: 0xff9a5c, fog: 0xffb98a, path: 0x7a4430, trees: "dead", sun: 0xffd0a0 },
  mountain: { ground: 0x8fb56a, ground2: 0x7a9f58, sky: 0xa8c8f0, fog: 0xc8dcf5, path: 0xb9ad98, trees: "pine", sun: 0xfff4dc },
  lair:     { ground: 0xc27a45, ground2: 0xa9653a, sky: 0xffa868, fog: 0xffc494, path: 0x8a5636, trees: "dead", sun: 0xffdcb0 },
  grib:     { ground: 0x8a6fd1, ground2: 0x7659bd, sky: 0xb79cff, fog: 0xd2c2ff, path: 0xe0c878, trees: "oak", sun: 0xfff0d0 },
};

// ------------------------------------------------------------------ audio
const Audio = {
  ctx: null, master: null, sfx: null, musicGain: null, musicOn: save.music, musicTimer: null, step: 0, nextTime: 0, mode: "home",
  init() {
    if (this.ctx) { if (this.ctx.state !== "running") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 1.0; this.sfx.connect(this.master);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = this.musicOn ? 0.22 : 0; this.musicGain.connect(this.master);
    // iOS unlock: play a silent buffer
    const b = this.ctx.createBuffer(1, 1, 22050); const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    this.startMusic();
  },
  noiseBuffer() {
    if (this._nb) return this._nb;
    const len = this.ctx.sampleRate * 1.0; const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._nb = b; return b;
  },
  tone(freq, dur, type = "sine", vol = 0.3, slide = 0, delay = 0, dest = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol = 0.3, freq = 1200, type = "bandpass", delay = 0, q = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuffer();
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t); s.stop(t + dur + 0.02);
  },
  shoot(kind) {
    if (kind === "blaster") { this.tone(900, 0.12, "square", 0.16, -600); this.noise(0.06, 0.12, 3000); }
    else if (kind === "grib") { this.tone(160, 0.22, "sawtooth", 0.3, 300); this.tone(320, 0.18, "square", 0.12, 200); }
    else { this.noise(0.16, 0.22, 2400, "bandpass", 0, 2); this.tone(1400, 0.14, "sine", 0.14, -900); }
  },
  gun() { // rata-tat-tat
    for (let i = 0; i < 3; i++) { this.noise(0.07, 0.42, 900, "lowpass", i * 0.075); this.tone(220, 0.06, "square", 0.2, -120, i * 0.075); }
  },
  hit() { this.tone(180, 0.12, "triangle", 0.4, -100); this.noise(0.08, 0.25, 500, "lowpass"); },
  hurt() { this.tone(300, 0.25, "sawtooth", 0.35, -200); this.noise(0.15, 0.2, 800); },
  kill() { this.tone(520, 0.1, "square", 0.2, 300); this.tone(780, 0.16, "square", 0.18, 200, 0.07); this.noise(0.12, 0.2, 1500); },
  flutter() { for (let i = 0; i < 3; i++) this.noise(0.07, 0.16, 3500, "highpass", i * 0.08); },
  pickup() { this.tone(880, 0.08, "sine", 0.3); this.tone(1320, 0.14, "sine", 0.28, 0, 0.07); },
  potion() { this.tone(300, 0.08, "sine", 0.3, 80); this.tone(420, 0.08, "sine", 0.3, 80, 0.1); this.tone(660, 0.1, "sine", 0.3, 100, 0.2);
    [784, 988, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.22, 0, 0.3 + i * 0.06)); },
  shroud() { this.tone(110, 0.9, "sawtooth", 0.22, 60); this.tone(165, 0.9, "sine", 0.25, 80); this.tone(220, 0.8, "triangle", 0.18, 100, 0.05); this.noise(0.6, 0.1, 600, "bandpass"); },
  fire() { this.noise(0.35, 0.3, 700, "lowpass"); this.tone(120, 0.3, "sawtooth", 0.15, -60); },
  zap() { this.noise(0.18, 0.3, 4000, "highpass"); this.tone(1800, 0.15, "sawtooth", 0.15, -1400); },
  key() { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, 0.25, "triangle", 0.3, 0, i * 0.08)); },
  fanfare() { const seq = [523, 659, 784, 1047, 784, 1047]; seq.forEach((f, i) => { this.tone(f, 0.22, "square", 0.2, 0, i * 0.11); this.tone(f / 2, 0.22, "triangle", 0.18, 0, i * 0.11); }); },
  gribFanfare() {
    const seq = [[196, 0], [262, 0.15], [330, 0.3], [392, 0.45], [523, 0.7], [659, 0.85], [784, 1.0], [1047, 1.2]];
    seq.forEach(([f, t]) => { this.tone(f, 0.35, "sawtooth", 0.22, 0, t); this.tone(f * 1.5, 0.35, "square", 0.1, 0, t); this.tone(f / 2, 0.4, "triangle", 0.25, 0, t); });
    [523, 659, 784, 1047].forEach((f) => this.tone(f, 1.4, "triangle", 0.2, 0, 1.5));
    for (let i = 0; i < 8; i++) this.noise(0.05, 0.2, 5000, "highpass", 1.5 + i * 0.08);
  },
  defeat() { [392, 370, 349, 262].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.3, 0, i * 0.28)); },
  splash() { this.noise(0.3, 0.3, 900, "bandpass"); },
  roar() { this.tone(90, 0.9, "sawtooth", 0.4, 40); this.tone(140, 0.8, "square", 0.15, 30); this.noise(0.8, 0.25, 400, "lowpass"); },
  click() { this.tone(700, 0.06, "triangle", 0.25, 200); },
  setMusic(on) { this.musicOn = on; save.music = on; persist(); if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.22 : 0, this.ctx.currentTime, 0.1); },
  startMusic() {
    if (this.musicTimer) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => this.schedule(), 60);
  },
  schedule() {
    if (!this.ctx) return;
    const bpm = this.mode === "home" ? 112 : 132;
    const spb = 60 / bpm / 2; // eighth notes
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      this.playStep(this.step, this.nextTime, spb);
      this.nextTime += spb; this.step++;
    }
  },
  mnote(freq, t, dur, type, vol) {
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + dur + 0.05);
  },
  playStep(step, t, spb) {
    // upbeat medieval-arcade loop in D dorian-ish
    const mel = [74, 0, 77, 74, 72, 0, 69, 0, 70, 72, 74, 0, 77, 79, 81, 0,  79, 0, 77, 76, 74, 0, 72, 0, 69, 70, 72, 74, 69, 0, 0, 0];
    const bass = [38, 38, 45, 38, 41, 41, 48, 41, 36, 36, 43, 36, 45, 45, 43, 43];
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const i = step % 32;
    const m = mel[i];
    if (m) this.mnote(mtof(m), t, spb * 0.9, "square", 0.16);
    if (step % 2 === 0) { const b = bass[(Math.floor(step / 2)) % 16]; this.mnote(mtof(b), t, spb * 1.6, "triangle", 0.5); }
    // percussion
    if (step % 4 === 0) { const o = this.ctx.createOscillator(); const g = this.ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
      g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + 0.2); }
    if (step % 4 === 2) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuffer(); const f = this.ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 6000;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); s.connect(f); f.connect(g); g.connect(this.musicGain); s.start(t); s.stop(t + 0.06); }
  },
};

// ------------------------------------------------------------------ renderer
const canvas = $("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4dc, 2.2);
sun.position.set(-6, 14, -4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -18; sun.shadow.camera.right = 18; sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 50;
sun.shadow.bias = -0.0008;
scene.add(sun); scene.add(sun.target);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 60 : 50;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

// ------------------------------------------------------------------ assets
const models = {};
const MODEL_LIST = ["fairy", "elf", "gribbler", "gun_elf", "goblin", "imp", "beetle", "dragon", "castle", "tower", "tree", "pine",
  "key", "potion", "arrow_pickup", "dragon_tooth", "shrine", "chest"];
async function loadModels() {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(MODEL_LIST.map((n) => new Promise((res, rej) => {
    loader.load(`assets/models/${n}.glb`, (g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      models[n] = g.scene; done++;
      $("loadfill").style.width = Math.round((done / MODEL_LIST.length) * 100) + "%";
      res();
    }, undefined, rej);
  })));
}

function cloneModel(name) {
  const src = models[name];
  const c = src.clone(true);
  const map = {};
  c.traverse((o) => {
    map[o.name] = o;
    if (o.isMesh) {
      if (Array.isArray(o.material)) o.material = o.material.map((m) => m.clone()); else o.material = o.material.clone();
    }
  });
  c.userData.nodes = map;
  return c;
}

// ------------------------------------------------------------------ character rig
class Rig {
  constructor(kind) {
    this.kind = kind;
    this.root = new THREE.Group();
    this.model = cloneModel(kind);
    this.root.add(this.model);
    const n = this.model.userData.nodes;
    this.n = n;
    this.base = {};
    for (const k of ["Hips", "Torso", "Head", "ArmL", "ArmR", "ForeL", "ForeR", "LegL", "LegR", "ShinL", "ShinR", "WingL", "WingR", "Neck", "Tail"]) {
      if (n[k]) this.base[k] = { p: n[k].position.clone(), r: n[k].rotation.clone() };
    }
    this.t = Math.random() * 10;
    this.speed = 0; this.flying = false; this.shootT = 0; this.hurt = 0;
    if (kind === "fairy") this.setWings(false);
    if (kind === "elf") this.attachElfWings();
  }
  setWings(v) {
    this.hasWings = v;
    if (this.n.WingL) { this.n.WingL.visible = v; this.n.WingR.visible = v; }
    if (this.elfWings) this.elfWings.visible = v;
  }
  attachElfWings() {
    // Level 2 grants the elf a wind-glider cape shimmer + small leaf wings borrowed from the fairy, tinted green
    const f = models.fairy.userData ? null : null;
    const fairy = cloneModel("fairy");
    const g = new THREE.Group();
    for (const wn of ["WingL", "WingR"]) {
      const w = fairy.userData.nodes[wn];
      w.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(0x9dffb0); if (o.material.emissive) o.material.emissive.set(0x3fd070); } });
      g.add(w);
    }
    const torso = this.n.Torso;
    torso.add(g);
    g.position.set(0, 0.2, -0.12);
    this.elfWings = g; g.visible = false;
    this.n.WingL = g.children[0]; this.n.WingR = g.children[1];
  }
  update(dt, speed, flying, shootPulse) {
    this.t += dt * (flying ? 9 : 7 + speed * 4);
    const t = this.t;
    const n = this.n;
    const amp = clamp(speed, 0, 1);
    const sw = Math.sin(t) * 0.75 * amp;
    if (n.LegL) n.LegL.rotation.x = flying ? 0.5 : sw;
    if (n.LegR) n.LegR.rotation.x = flying ? 0.35 : -sw;
    if (n.ShinL) n.ShinL.rotation.x = flying ? 0.6 : Math.max(0, -Math.sin(t)) * 0.8 * amp;
    if (n.ShinR) n.ShinR.rotation.x = flying ? 0.6 : Math.max(0, Math.sin(t)) * 0.8 * amp;
    if (n.ArmL) { n.ArmL.rotation.x = flying ? -0.4 + Math.sin(t) * 0.15 : -sw * 0.8; n.ArmL.rotation.z = flying ? -0.9 : -0.08; }
    if (n.ArmR) {
      n.ArmR.rotation.x = shootPulse > 0 ? -1.25 : (flying ? -0.4 + Math.sin(t) * 0.15 : sw * 0.8);
      n.ArmR.rotation.z = flying ? 0.9 : 0.08;
    }
    if (n.Hips) {
      const bob = flying ? Math.sin(t * 0.5) * 0.05 : Math.abs(Math.sin(t)) * 0.07 * amp;
      n.Hips.position.y = this.base.Hips.p.y + bob;
      n.Hips.rotation.z = flying ? 0 : Math.sin(t) * 0.05 * amp;
    }
    if (n.Torso) {
      n.Torso.rotation.x = flying ? 0.55 : 0.08 * amp;
      n.Torso.rotation.y = Math.sin(t) * 0.08 * amp;
    }
    if (n.Head) n.Head.rotation.x = flying ? -0.35 : 0;
    const flap = Math.sin(t * (flying ? 1.6 : 1.2));
    if (n.WingL && n.WingL.visible) { n.WingL.rotation.y = flap * 0.55; n.WingR.rotation.y = -flap * 0.55; }
  }
}

// ------------------------------------------------------------------ world
const HALF_W = 7.0;
let world = null;

function canvasTexture(draw, size = 256, repeat = 1) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grassTexCache = {};
function groundTexture(biome) {
  if (grassTexCache[biome]) return grassTexCache[biome];
  const b = BIOMES[biome];
  const t = canvasTexture((g, s) => {
    g.fillStyle = "#" + new THREE.Color(b.ground).getHexString(); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const c = new THREE.Color(Math.random() < 0.5 ? b.ground2 : b.ground).offsetHSL(0, 0, rand(-0.06, 0.08));
      g.fillStyle = "#" + c.getHexString();
      g.beginPath(); g.ellipse(Math.random() * s, Math.random() * s, rand(2, 6), rand(1, 3), rand(0, 3), 0, TAU); g.fill();
    }
    if (biome === "meadow" || biome === "castle") {
      for (let i = 0; i < 26; i++) {
        g.fillStyle = ["#fff4fa", "#ffe066", "#ff9ad1"][i % 3];
        g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 2.2, 0, TAU); g.fill();
      }
    }
  }, 256);
  grassTexCache[biome] = t;
  return t;
}

function makeGlowSprite(color, size) {
  const t = canvasTexture((g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,.55)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
  }, 64);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.SpriteMaterial({ map: t, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1);
  return s;
}

function buildSky(biome) {
  const b = BIOMES[biome];
  scene.background = new THREE.Color(b.sky);
  scene.fog = new THREE.Fog(b.fog, 45, 120);
  sun.color.set(b.sun);
}

function buildWorld(L, endlessWave = 0) {
  if (world) { scene.remove(world.group); world.group.traverse((o) => { if (o.isMesh && o.userData.owned) { o.geometry.dispose(); } }); }
  const group = new THREE.Group(); scene.add(group);
  const biome = L.biome; const b = BIOMES[biome];
  buildSky(biome);
  const len = L.len;
  const gaps = [];
  if (L.moat) gaps.push({ a: L.moat[0], b: L.moat[1], kind: "water" });
  (L.gaps || []).forEach(([a, c]) => gaps.push({ a, b: c, kind: L.lavaGaps ? "lava" : "water" }));

  // ground segments split by gaps
  const tex = groundTexture(biome);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const cuts = [-30, ...gaps.flatMap((g) => [g.a, g.b]), len + 40].sort((x, y) => x - y);
  for (let i = 0; i < cuts.length - 1; i += 2) {
    const z0 = cuts[i], z1 = cuts[i + 1];
    if (z1 - z0 < 0.01) continue;
    const t2 = tex.clone(); t2.repeat.set(6, (z1 - z0) / 5); t2.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(90, z1 - z0), new THREE.MeshStandardMaterial({ map: t2, roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0, (z0 + z1) / 2); m.receiveShadow = true; m.userData.owned = true;
    group.add(m);
  }
  // path
  const pathMat = new THREE.MeshStandardMaterial({ color: b.path, roughness: 0.95 });
  for (let i = 0; i < cuts.length - 1; i += 2) {
    const z0 = cuts[i], z1 = cuts[i + 1];
    if (z1 - z0 < 0.01) continue;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, z1 - z0), pathMat);
    p.rotation.x = -Math.PI / 2; p.position.set(0, 0.012, (z0 + z1) / 2); p.receiveShadow = true; p.userData.owned = true;
    group.add(p);
  }
  // gap contents
  for (const g of gaps) {
    const w = g.b - g.a;
    const col = g.kind === "lava" ? 0xff6a1a : 0x2f9be0;
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(90, w), new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.1,
      emissive: g.kind === "lava" ? 0xff4a00 : 0x0a3a6a, emissiveIntensity: g.kind === "lava" ? 0.8 : 0.25 }));
    surf.rotation.x = -Math.PI / 2; surf.position.set(0, -0.9, (g.a + g.b) / 2); surf.userData.owned = true;
    group.add(surf);
    // pit walls
    const wallMat = new THREE.MeshStandardMaterial({ color: g.kind === "lava" ? 0x6e3a28 : 0x8a7a60, roughness: 0.9 });
    for (const zz of [g.a, g.b]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(90, 0.95, 0.3), wallMat);
      wall.position.set(0, -0.47, zz); wall.receiveShadow = true; wall.userData.owned = true; group.add(wall);
    }
    if (g.kind === "lava") { const gl = new THREE.PointLight(0xff6a1a, 30, 18); gl.position.set(0, 1.5, (g.a + g.b) / 2); group.add(gl); }
  }

  // scenery: trees / rocks along sides
  const decor = [];
  const treeName = b.trees === "pine" ? "pine" : "tree";
  for (let z = -10; z < len + 20; z += rand(4.5, 7.5)) {
    for (const s of [-1, 1]) {
      if (Math.random() < 0.2) continue;
      const inGap = gaps.some((g) => z > g.a - 1 && z < g.b + 1);
      if (inGap) continue;
      let obj;
      if (b.trees === "dead") {
        obj = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 10), new THREE.MeshStandardMaterial({ color: 0x4a3028, roughness: 0.9 }));
        trunk.position.y = 1.6; trunk.castShadow = true; obj.add(trunk);
        for (let k = 0; k < 3; k++) {
          const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.4, 8), trunk.material);
          br.position.set(rand(-0.4, 0.4), 2.2 + k * 0.35, rand(-0.3, 0.3)); br.rotation.z = rand(-1, 1); br.rotation.x = rand(-0.6, 0.6); obj.add(br);
        }
      } else {
        obj = cloneModel(treeName);
      }
      const sc = rand(0.8, 1.35);
      obj.scale.setScalar(sc);
      obj.position.set(s * rand(HALF_W + 2.2, HALF_W + 12), 0, z + rand(-1.5, 1.5));
      obj.rotation.y = rand(0, TAU);
      group.add(obj);
    }
  }
  // bushes / rocks
  const rockMat = new THREE.MeshStandardMaterial({ color: biome === "pit" || biome === "lair" ? 0x7a4a38 : 0x9a9a92, roughness: 0.9 });
  for (let i = 0; i < 26; i++) {
    const z = rand(-5, len + 10);
    if (gaps.some((g) => z > g.a - 1 && z < g.b + 1)) continue;
    const s = Math.random() < 0.5 ? -1 : 1;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.3, 0.7), 1), rockMat);
    r.position.set(s * rand(HALF_W + 0.4, HALF_W + 2), 0.2, z); r.rotation.set(rand(0, 3), rand(0, 3), 0); r.castShadow = true; r.userData.owned = true;
    group.add(r);
  }
  // distant hills
  const hillMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.ground2).offsetHSL(0.02, 0, 0.05), roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(rand(8, 16), 20, 12), hillMat);
    h.position.set(rand(-50, 50), -4, len + rand(25, 50)); h.scale.y = 0.5; h.userData.owned = true; group.add(h);
  }

  // castle at the end for castle levels
  let gate = null;
  if (L.castle || L.n === 2) {
    const c = cloneModel("castle");
    c.position.set(0, 0, len + 3.5);
    group.add(c);
    gate = c;
  } else if (L.n !== 14) {
    // finish arch: two towers + banner
    for (const s of [-1, 1]) { const t = cloneModel("tower"); t.position.set(s * 4.2, 0, len + 2); t.scale.setScalar(0.8); group.add(t); }
  }
  // goal portal glow
  const portal = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.16, 12, 40), new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffb020, emissiveIntensity: 1.4, roughness: 0.3 }));
  ring.position.y = 1.8; portal.add(ring);
  const glow = makeGlowSprite(0xffd060, 5); glow.position.y = 1.8; portal.add(glow);
  portal.position.set(0, 0, len - 1.5);
  if (L.n === 2 || L.castle) portal.position.z = len + 1.2;
  if (L.n !== 14) group.add(portal);

  world = { group, gaps, len, portal, ring, gate, biome, fires: [], jets: [], shrine: null, keyObj: null, gateLock: null };

  // fire hazards
  (L.fires || []).forEach(([x, z]) => addFirePit(x, z));
  (L.lavaJets || []).forEach(([x, z], i) => addLavaJet(x, z, i * 0.9));
  if (L.shrine) {
    const s = cloneModel("shrine"); s.position.set(0, 0, len - 7); group.add(s);
    const gl = makeGlowSprite(0xc070ff, 5); gl.position.set(0, 2.4, len - 7); group.add(gl);
    world.shrine = { obj: s, glow: gl, x: 0, z: len - 7, taken: false };
    portal.visible = false;
  }
  if (L.key) {
    const k = cloneModel("key"); k.position.set(L.key[0], 0.9, L.key[1]); k.scale.setScalar(1.4); group.add(k);
    const gl = makeGlowSprite(0xffd040, 2.6); gl.position.set(L.key[0], 1.2, L.key[1]); group.add(gl);
    world.keyObj = { obj: k, glow: gl, x: L.key[0], z: L.key[1], taken: false };
  }
  if (L.lockedGate) {
    // golden lock barrier in front of the castle gate
    const bar = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xaa7700, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.3, transparent: true, opacity: 0.85 });
    for (let i = -3; i <= 3; i++) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 10), m); rod.position.set(i * 0.5, 2.1, 0); bar.add(rod); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 0.18), m); top.position.y = 4.1; bar.add(top);
    bar.position.set(0, 0, len + 1.0);
    group.add(bar);
    world.gateLock = bar;
    portal.visible = false;
  }
  return world;
}

function addFirePit(x, z) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x6a5a50, roughness: 0.9 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stone);
    r.position.set(Math.cos(a) * 0.75, 0.12, Math.sin(a) * 0.75); g.add(r);
  }
  const flames = [];
  const fm = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff6a00, emissiveIntensity: 2.2, roughness: 0.4 });
  const fm2 = new THREE.MeshStandardMaterial({ color: 0xfff1a0, emissive: 0xffc040, emissiveIntensity: 2.5, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.28 - i * 0.04, 1.0 + i * 0.15, 10), i % 2 ? fm2 : fm);
    f.position.set(rand(-0.25, 0.25), 0.5, rand(-0.25, 0.25)); g.add(f); flames.push(f);
  }
  const gl = makeGlowSprite(0xff8a20, 3.2); gl.position.y = 0.8; g.add(gl);
  g.position.set(x, 0, z);
  world.group.add(g);
  world.fires.push({ x, z, r: 1.05, obj: g, flames, phase: rand(0, 6) });
}
function addLavaJet(x, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.18, 20), new THREE.MeshStandardMaterial({ color: 0x4a2a22, roughness: 0.9 }));
  base.position.y = 0.09; g.add(base);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 3.2, 16), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff4a00, emissiveIntensity: 2.0, transparent: true, opacity: 0.9 }));
  jet.position.y = 1.6; g.add(jet);
  const gl = makeGlowSprite(0xff6a1a, 3.5); gl.position.y = 1.5; g.add(gl);
  g.position.set(x, 0, z);
  world.group.add(g);
  world.jets.push({ x, z, r: 0.8, obj: g, jet, glow: gl, t: rand(0, 3), on: false });
}

// ------------------------------------------------------------------ game state
const G = {
  phase: "loading", level: 1, cls: save.cls, endless: false, wave: 0,
  score: 0, time: 0, hp: 100, maxHp: 100, arrows: 12, potions: 2,
  wings: false, shroudOwned: false, shroudOn: false, shroudT: 0,
  hasKey: false, kills: 0, paused: false, introT: 0, endT: 0, bannerT: 0,
  shake: 0, hitstop: 0, toastT: 0,
};

const player = {
  rig: null, kind: "fairy", pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, y: 0, vy: 0,
  flying: false, flyHeld: false, speed: 0, shootCd: 0, shootPulse: 0, invuln: 0, radius: 0.45, dead: false,
  fallT: 0, lastSafe: new THREE.Vector3(), walkPhase: 0, flutterT: 0,
};
let enemies = [], shots = [], pickups = [], particles = [], boss = null, tooth = null;

const CLASS_INFO = {
  fairy: { name: "Fairy", desc: "Swift and graceful — fires homing magic arrows.", hp: 100, speed: 6.4 },
  elf: { name: "Elf", desc: "Whoa, elves have guns! Rapid fantasy blaster.", hp: 115, speed: 6.0 },
  gribbler: { name: "Gribbler", desc: "OVERPOWERED! Gribbler Blast + Gribbler Stomp.", hp: 220, speed: 6.2 },
};

function hasWingsFor(level, cls) { return level >= 2 || cls === "gribbler"; }

function spawnPlayer(kind) {
  if (player.rig) scene.remove(player.rig.root);
  player.rig = new Rig(kind);
  player.kind = kind;
  scene.add(player.rig.root);
  if (!player.blob) {
    player.blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    player.blob.rotation.x = -Math.PI / 2;
    scene.add(player.blob);
  }
  if (!player.shield) {
    player.shield = new THREE.Mesh(new THREE.SphereGeometry(0.95, 28, 18), new THREE.MeshStandardMaterial({ color: 0xb060ff, emissive: 0x8a30e0, emissiveIntensity: 0.8, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.FrontSide }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffd76a }));
    rim.rotation.x = Math.PI / 2; rim.position.y = -0.85;
    player.shield.add(rim);
    player.shield.position.y = 0.9;
    player.shield.visible = false;
    player.rig.root.add(player.shield);
  } else {
    player.rig.root.add(player.shield);
  }
  player.rig.setWings(G.wings);
}

// ------------------------------------------------------------------ enemies
const FOE = {
  gunelf: { model: "gun_elf", hp: 3, speed: 2.2, r: 0.5, score: 120, scale: 1.0 },
  goblin: { model: "goblin", hp: 2, speed: 3.6, r: 0.5, score: 80, scale: 1.05 },
  imp: { model: "imp", hp: 3, speed: 2.4, r: 0.5, score: 140, scale: 1.0 },
  beetle: { model: "beetle", hp: 4, speed: 1.8, r: 0.6, score: 160, scale: 1.1 },
};

function spawnEnemy(type, x, z, levelScale = 1) {
  const def = FOE[type];
  const rig = new Rig(def.model);
  rig.root.scale.setScalar(def.scale);
  rig.root.position.set(x, 0, z);
  scene.add(rig.root);
  const e = { type, rig, pos: rig.root.position, hp: Math.round(def.hp * levelScale), maxHp: Math.round(def.hp * levelScale), speed: def.speed, r: def.r,
    cd: rand(0.6, 1.8), burst: 0, burstT: 0, hurt: 0, dead: false, active: false, home: new THREE.Vector3(x, 0, z), t: rand(0, 10), score: def.score, strafe: Math.random() < 0.5 ? 1 : -1, flash: 0 };
  enemies.push(e);
  return e;
}

function spawnDragon() {
  const m = cloneModel("dragon");
  const root = new THREE.Group(); root.add(m);
  root.scale.setScalar(1.15);
  root.position.set(0, 0, world.len - 12);
  scene.add(root);
  const n = m.userData.nodes;
  boss = { root, model: m, n, pos: root.position, hp: 40, maxHp: 40, t: 0, cd: 2.5, state: "idle", stateT: 0, hurt: 0, dead: false, breathT: 0, r: 2.2, targetX: 0, fireLine: null, roarT: 1 };
  $("boss-bar").classList.remove("hidden");
  $("boss-fill").style.width = "100%";
}

// ------------------------------------------------------------------ projectiles
const arrowGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8);
const arrowHeadGeo = new THREE.ConeGeometry(0.09, 0.22, 10);
function makeArrowMesh(color) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(arrowGeo, new THREE.MeshStandardMaterial({ color: 0xf0d9a0, roughness: 0.5 }));
  shaft.rotation.x = Math.PI / 2; g.add(shaft);
  const head = new THREE.Mesh(arrowHeadGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6 }));
  head.rotation.x = Math.PI / 2; head.position.z = 0.52; g.add(head);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.18), new THREE.MeshStandardMaterial({ color: 0xff5fa0 }));
  fl.position.z = -0.38; g.add(fl);
  const glow = makeGlowSprite(color, 0.9); glow.position.z = 0.4; g.add(glow);
  return g;
}
function makeBoltMesh(color, len = 0.6, r = 0.09) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2 }));
  m.rotation.x = Math.PI / 2; g.add(m);
  const glow = makeGlowSprite(color, 1.1); g.add(glow);
  return g;
}

function addShot(mesh, pos, dir, speed, opts) {
  mesh.position.copy(pos);
  scene.add(mesh);
  const s = Object.assign({ mesh, pos: mesh.position, vel: dir.clone().normalize().multiplyScalar(speed), life: 2.2, friendly: true, dmg: 1, r: 0.35, kind: "arrow", target: null, fire: false }, opts || {});
  shots.push(s);
  return s;
}

function nearestEnemyInFront(maxDist = 26, cone = 1.75) {
  let best = null, bestScore = Infinity;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const list = enemies.filter((e) => !e.dead);
  if (boss && !boss.dead) list.push(boss);
  for (const e of list) {
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > maxDist) continue;
    const dot = (dx * fx + dz * fz) / (d || 1);
    if (dot < Math.cos(cone)) continue;
    const score = d * (1.6 - dot);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

function playerShoot() {
  if (G.phase !== "playing" || player.dead) return;
  if (player.shootCd > 0) return;
  const kind = player.kind;
  if (kind !== "gribbler" && G.arrows <= 0) {
    toast("Out of magic arrows!"); Audio.click(); player.shootCd = 0.3; return;
  }
  const target = nearestEnemyInFront(kind === "gribbler" ? 30 : 26);
  let dir;
  if (target) {
    dir = new THREE.Vector3(target.pos.x - player.pos.x, 0, target.pos.z - player.pos.z).normalize();
    player.yaw = Math.atan2(dir.x, dir.z);
  } else dir = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  const origin = player.pos.clone(); origin.y = player.y + (kind === "gribbler" ? 1.2 : 1.05);
  origin.add(dir.clone().multiplyScalar(0.5));
  if (kind === "fairy") {
    G.arrows--;
    const m = makeArrowMesh(0x7ff0ff);
    addShot(m, origin, dir, 24, { kind: "arrow", target, dmg: 1, homing: 6 });
    Audio.shoot("arrow"); player.shootCd = 0.32;
  } else if (kind === "elf") {
    G.arrows--;
    const m = makeBoltMesh(0xffe060, 0.5, 0.08);
    addShot(m, origin, dir, 30, { kind: "bolt", dmg: 1, r: 0.3 });
    Audio.shoot("blaster"); player.shootCd = 0.17;
  } else {
    const m = makeBoltMesh(0xd070ff, 0.9, 0.28);
    addShot(m, origin, dir, 22, { kind: "grib", dmg: 3, r: 0.7, pierce: true, hitSet: new Set() });
    // side blasts
    for (const a of [-0.28, 0.28]) {
      const d2 = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      addShot(makeBoltMesh(0xffb0ff, 0.6, 0.18), origin, d2, 22, { kind: "grib", dmg: 2, r: 0.55, pierce: true, hitSet: new Set() });
    }
    Audio.shoot("grib"); player.shootCd = 0.26;
    G.shake = Math.max(G.shake, 0.12);
  }
  player.shootPulse = 0.18;
  updateHud();
}

function usePotion() {
  if (G.phase !== "playing" || player.dead) return;
  if (G.potions <= 0) { toast("No recovery potions left!"); return; }
  if (G.hp >= G.maxHp) { toast("Health is already full"); return; }
  G.potions--;
  G.hp = Math.min(G.maxHp, G.hp + Math.round(G.maxHp * 0.45));
  Audio.potion();
  burst(player.pos.clone().setY(player.y + 1), 0x6dff8a, 26, 3);
  updateHud();
}

function toggleShroud() {
  if (G.phase !== "playing" || player.dead || !G.shroudOwned) return;
  G.shroudOn = !G.shroudOn;
  Audio.shroud();
  burst(player.pos.clone().setY(player.y + 1), 0xc070ff, 22, 3);
  toast(G.shroudOn ? "Shroud of Guanjaro: fire can't hurt you!" : "Shroud lowered");
  $("btn-shroud").classList.toggle("active-on", G.shroudOn);
}

// ------------------------------------------------------------------ particles
function burst(pos, color, count = 14, speed = 3, size = 0.16) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(size * rand(0.6, 1.3), 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos);
    scene.add(m);
    const v = new THREE.Vector3(rand(-1, 1), rand(0.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1));
    particles.push({ mesh: m, vel: v, life: rand(0.35, 0.7), max: 0.7, grav: 4 });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vel.y -= p.grav * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = clamp(p.life / p.max, 0, 1);
    p.mesh.scale.setScalar(clamp(p.life / p.max, 0.05, 1));
    if (p.life <= 0) { scene.remove(p.mesh); p.mesh.geometry.dispose(); particles.splice(i, 1); }
  }
}

// ------------------------------------------------------------------ pickups
function spawnPickup(type, x, z) {
  const name = { arrows: "arrow_pickup", potion: "potion", key: "key", tooth: "dragon_tooth" }[type];
  const obj = cloneModel(name);
  obj.position.set(x, 0.5, z);
  obj.scale.setScalar(type === "tooth" ? 1.3 : 1.5);
  scene.add(obj);
  const col = { arrows: 0x7ff0ff, potion: 0xff6090, key: 0xffd040, tooth: 0xfff0c0 }[type];
  const gl = makeGlowSprite(col, 2.2); gl.position.set(x, 0.9, z); scene.add(gl);
  const p = { type, obj, glow: gl, x, z, t: rand(0, 5), taken: false };
  pickups.push(p);
  return p;
}
function clearEntities() {
  for (const e of enemies) scene.remove(e.rig.root);
  for (const s of shots) scene.remove(s.mesh);
  for (const p of pickups) { scene.remove(p.obj); scene.remove(p.glow); }
  for (const p of particles) scene.remove(p.mesh);
  if (boss) { scene.remove(boss.root); boss = null; }
  if (tooth) { scene.remove(tooth.obj); scene.remove(tooth.glow); tooth = null; }
  enemies = []; shots = []; pickups = []; particles = [];
  $("boss-bar").classList.add("hidden");
}

// ------------------------------------------------------------------ UI helpers
function show(id) { $(id).classList.remove("hidden"); }
function hide(id) { $(id).classList.add("hidden"); }
function hideAllScreens() { ["home", "levels", "intro", "clear", "defeat", "victory", "paused", "hud", "controls"].forEach(hide); }
let bannerTimer = null;
function banner(kicker, title, sub, dur = 2600) {
  $("banner-kicker").textContent = kicker || "";
  $("banner-title").textContent = title || "";
  $("banner-sub").textContent = sub || "";
  show("banner");
  $("banner").style.animation = "none"; void $("banner").offsetWidth; $("banner").style.animation = "";
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => hide("banner"), dur);
}
let toastTimer = null;
function toast(msg, dur = 1600) {
  $("toast").textContent = msg; show("toast");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => hide("toast"), dur);
}
function updateHud() {
  $("hp-fill").style.width = clamp((G.hp / G.maxHp) * 100, 0, 100) + "%";
  $("hp-fill").style.background = G.hp / G.maxHp < 0.3 ? "linear-gradient(180deg,#ff9a7a,#e23b2f)" : "linear-gradient(180deg, #7dff8a, #2fbf4f)";
  $("cnt-arrows").querySelector("b").textContent = player.kind === "gribbler" ? "∞" : G.arrows;
  $("cnt-potions").querySelector("b").textContent = G.potions;
  $("potion-n").textContent = G.potions;
  $("hud-score").textContent = G.score;
  $("btn-potion").classList.toggle("empty", G.potions <= 0);
  $("btn-shoot").classList.toggle("empty", player.kind !== "gribbler" && G.arrows <= 0);
}
function setObjective(text) {
  if (!text) { hide("objective"); return; }
  $("objective").textContent = text; show("objective");
}

// ------------------------------------------------------------------ flow
function levelScaleFor(n) { return 1 + Math.max(0, n - 4) * 0.12; }

function startLevel(n, opts = {}) {
  Audio.init();
  clearEntities();
  G.level = n; G.endless = !!opts.endless; G.wave = 0;
  const L = G.endless ? endlessLevel(1) : LEVELS[n - 1];
  G.cur = L;
  homeStage.visible = false;
  buildWorld(L);
  const cls = G.endless ? "gribbler" : (n === 15 && save.gribbler ? "gribbler" : (G.cls === "gribbler" && save.gribbler ? "gribbler" : (G.cls === "gribbler" ? "fairy" : G.cls)));
  G.wings = hasWingsFor(n, cls) || G.endless;
  G.shroudOwned = save.shroud || n >= 7 || G.endless;
  G.shroudOn = G.shroudOwned;
  const info = CLASS_INFO[cls];
  G.maxHp = info.hp; G.hp = info.hp;
  G.arrows = cls === "elf" ? 60 : 24; G.potions = n >= 13 && n <= 14 ? 1 : 2;
  G.time = 0; G.kills = 0; G.hasKey = false;
  player.pos.set(0, 0, 3); player.y = 0; player.vy = 0; player.yaw = 0; player.flying = false; player.dead = false; player.invuln = 1.0; player.fallT = 0;
  player.lastSafe.copy(player.pos);
  spawnPlayer(cls);
  player.rig.setWings(G.wings);
  // foes
  const scale = levelScaleFor(n);
  (L.foes || []).forEach(([t, x, z]) => spawnEnemy(t, x, z, scale));
  (L.pickups || []).forEach(([t, x, z]) => spawnPickup(t, x, z));
  if (L.boss) spawnDragon();
  hideAllScreens();
  show("hud"); show("controls");
  $("hud-level").textContent = G.endless ? "Endless" : `Lv ${n}`;
  $("btn-fly").classList.toggle("hidden", !G.wings);
  $("btn-shroud").classList.toggle("hidden", !G.shroudOwned);
  $("btn-shroud").classList.toggle("active-on", G.shroudOn);
  $("btn-shoot").querySelector("small").textContent = cls === "fairy" ? "ARROW" : cls === "elf" ? "BLAST" : "GRIB!";
  updateHud();
  setObjective(objectiveText());
  Audio.mode = "play";
  G.phase = "intro"; G.introT = 2.0;
  $("intro-kicker").textContent = G.endless ? "ENDLESS GRIBBLER MODE" : `LEVEL ${n}`;
  $("intro-title").textContent = L.name;
  $("intro-quote").textContent = L.quote || "";
  show("intro");
  camera.position.set(0, 5.5, -4.5);
}

function objectiveText() {
  const L = G.cur;
  if (G.endless) return `Wave ${G.wave}`;
  if (L.shrine && world.shrine && !world.shrine.taken) return "Find the Shroud of Guanjaro";
  if (L.key && !G.hasKey) return "Find the Golden Key";
  if (L.lockedGate && G.hasKey) return "Unlock the gate to the Pit!";
  if (L.boss) return boss && boss.dead ? "Grab the Dragon's Tooth!" : "Defeat the Dragon!";
  if (L.n === 2) return "Fly over the moat into the castle!";
  return "";
}

function beginPlay() {
  hide("intro");
  G.phase = "playing";
  const L = G.cur;
  if (!G.endless && L.n === 2) {
    banner("LEVEL 2", "You Earned Your Wings!", G.cls === "elf" && player.kind === "elf" ? "Glide over the moat!" : "Fly over the moat!", 3000);
    Audio.fanfare();
  } else if (!G.endless && L.n === 15) {
    banner("LEVEL 15", "YOU ARE A GRIBBLER!", "Unleash the Gribbler Blast!", 3200);
    Audio.gribFanfare();
  } else if (!G.endless && L.n === 7 && G.shroudOwned) {
    banner("SHROUD OF GUANJARO", "Your fire can't hurt you!", "Tap SHROUD to raise or lower it", 2800);
  }
}

function levelCleared() {
  if (G.phase !== "playing") return;
  G.phase = "clear";
  const n = G.level;
  const bonus = Math.max(0, Math.round(600 - G.time * 6)) + Math.round(G.hp);
  G.score += 500 + bonus;
  if (G.score > save.best) save.best = G.score;
  save.cleared = Math.max(save.cleared, n);
  save.unlocked = Math.max(save.unlocked, Math.min(15, n + 1));
  let note = "";
  if (n >= 6 && !save.shroud) { save.shroud = true; }
  if (n === 14 && !save.gribbler) { save.gribbler = true; note = "🎉 GRIBBLER UNLOCKED! Play Level 15 as the Gribbler!"; }
  if (n === 2) note = "Wings unlocked! Fly over gaps with the FLY button.";
  if (n === 6) note = "You acquired the Shroud of Guanjaro — fire can't hurt you!";
  persist();
  updateHud();
  if (n === 15 && !G.endless) {
    Audio.gribFanfare();
    setTimeout(() => {
      hideAllScreens();
      $("vic-score").textContent = G.score; $("vic-best").textContent = save.best;
      show("victory"); G.phase = "victory";
    }, 900);
    return;
  }
  Audio.fanfare();
  setTimeout(() => {
    hideAllScreens();
    $("clear-kicker").textContent = G.endless ? `WAVE ${G.wave} CLEARED!` : `LEVEL ${n} CLEAR!`;
    $("clear-title").textContent = G.cur.name;
    $("clear-score").textContent = G.score;
    $("clear-time").textContent = Math.round(G.time) + "s";
    $("clear-best").textContent = save.best;
    $("clear-unlock").textContent = note;
    $("clear-unlock").classList.toggle("hidden", !note);
    $("btn-next").textContent = G.endless ? "NEXT WAVE" : "NEXT LEVEL";
    show("clear");
  }, 700);
}

function defeat(reason) {
  if (G.phase !== "playing") return;
  G.phase = "defeat";
  player.dead = true;
  Audio.defeat();
  G.shake = 0.5;
  if (G.endless && G.score > save.endlessBest) { save.endlessBest = G.score; persist(); }
  setTimeout(() => {
    hideAllScreens();
    $("defeat-sub").textContent = reason || "";
    $("def-level").textContent = G.endless ? `Wave ${G.wave}` : G.level;
    $("def-score").textContent = G.score;
    $("def-best").textContent = G.endless ? save.endlessBest : save.best;
    show("defeat");
  }, 1100);
}

function goHome() {
  clearEntities();
  hideAllScreens();
  G.phase = "home";
  Audio.mode = "home";
  show("home");
  refreshHome();
  setupHomePreview();
}

// ------------------------------------------------------------------ endless
function endlessLevel(wave) {
  const biomes = ["grib", "castle", "ember", "meadow", "pit", "mountain"];
  const types = ["goblin", "gunelf", "imp", "beetle"];
  const len = 60 + Math.min(30, wave * 3);
  const foes = [];
  const count = Math.min(18, 4 + wave * 2);
  for (let i = 0; i < count; i++) foes.push([types[(i + wave) % types.length], rand(-4.5, 4.5), 14 + (i / count) * (len - 20) + rand(-2, 2)]);
  const pickups = [["arrows", rand(-3, 3), len * 0.4], ["potion", rand(-3, 3), len * 0.7]];
  return { n: 15, name: `Gribbler Rampage · Wave ${wave}`, biome: biomes[(wave - 1) % biomes.length], quote: "\"Yes! I'm a Gribbler!\"", len, foes, pickups, endless: true };
}

// ------------------------------------------------------------------ input
const input = { x: 0, y: 0, fly: false, keys: {} };
const stick = { id: null, ox: 0, oy: 0, active: false };
const STICK_R = 58;

function stickStart(e) {
  if (stick.id !== null) return;
  if (G.phase !== "playing" && G.phase !== "intro") return;
  stick.id = e.pointerId; stick.active = true;
  stick.ox = e.clientX; stick.oy = e.clientY;
  const s = $("stick");
  s.style.left = stick.ox + "px"; s.style.top = stick.oy + "px";
  s.classList.remove("hidden");
  stickMove(e);
  try { $("stick-zone").setPointerCapture(e.pointerId); } catch (err) {}
}
function stickMove(e) {
  if (e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
  const d = Math.hypot(dx, dy);
  // floating stick: if thumb drags beyond the radius, drag the base along (comfortable long swipes)
  if (d > STICK_R) {
    stick.ox += dx * (1 - STICK_R / d); stick.oy += dy * (1 - STICK_R / d);
    dx = e.clientX - stick.ox; dy = e.clientY - stick.oy;
    $("stick").style.left = stick.ox + "px"; $("stick").style.top = stick.oy + "px";
  }
  const m = Math.hypot(dx, dy) / STICK_R;
  const dead = 0.12;
  if (m < dead) { input.x = 0; input.y = 0; }
  else {
    const k = Math.min(1, (m - dead) / (1 - dead));
    const kk = Math.pow(k, 1.15);
    input.x = (dx / (Math.hypot(dx, dy) || 1)) * kk;
    input.y = (dy / (Math.hypot(dx, dy) || 1)) * kk;
  }
  const knob = $("stick").querySelector("i");
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
function stickEnd(e) {
  if (e.pointerId !== stick.id) return;
  stick.id = null; stick.active = false; input.x = 0; input.y = 0;
  $("stick").classList.add("hidden");
  $("stick").querySelector("i").style.transform = "";
}
{
  const zone = $("stick-zone");
  zone.addEventListener("pointerdown", (e) => { e.preventDefault(); Audio.init(); stickStart(e); });
  zone.addEventListener("pointermove", stickMove);
  zone.addEventListener("pointerup", stickEnd);
  zone.addEventListener("pointercancel", stickEnd);
  // keep tracking the stick finger at window level (capture can be dropped when a second finger lands)
  window.addEventListener("pointermove", stickMove);
  window.addEventListener("pointerup", stickEnd);
  window.addEventListener("pointercancel", stickEnd);
  // safety: if every finger is off the glass, never leave the stick stuck
  window.addEventListener("touchend", (e) => { if (e.touches.length === 0 && stick.id !== null) stickEnd({ pointerId: stick.id }); }, true);
  window.addEventListener("touchcancel", (e) => { if (e.touches.length === 0 && stick.id !== null) stickEnd({ pointerId: stick.id }); }, true);
}

function bindHold(id, onDown, onUp) {
  const el = $(id);
  const down = (e) => {
    e.preventDefault(); e.stopPropagation(); Audio.init();
    el.classList.add("pressed");
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    onDown && onDown();
  };
  const up = (e) => { e.preventDefault(); el.classList.remove("pressed"); onUp && onUp(); };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el._release = () => { if (el.classList.contains("pressed")) { el.classList.remove("pressed"); onUp && onUp(); } };
  el.addEventListener("lostpointercapture", () => { if (!navigator.maxTouchPoints) el._release(); });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}
let shootHeld = false;
bindHold("btn-shoot", () => { shootHeld = true; playerShoot(); }, () => { shootHeld = false; });
bindHold("btn-fly", () => { input.fly = true; }, () => { input.fly = false; });
bindHold("btn-shroud", () => toggleShroud());
bindHold("btn-potion", () => usePotion());

window.addEventListener("keydown", (e) => {
  input.keys[e.code] = true;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  Audio.init();
  if (e.repeat) return;
  if (e.code === "KeyJ") playerShoot();
  if (e.code === "KeyK") usePotion();
  if (e.code === "KeyL") toggleShroud();
  if (e.code === "Space") input.fly = true;
  if (e.code === "Enter" && G.phase === "home") startFromHome();
  if (e.code === "Escape" && G.phase === "playing") pauseGame();
});
window.addEventListener("keyup", (e) => { input.keys[e.code] = false; if (e.code === "Space") input.fly = false; });
function keyShootHeld() { return !!input.keys.KeyJ; }

function keyboardAxes() {
  let x = 0, y = 0;
  if (input.keys.KeyA || input.keys.ArrowLeft) x -= 1;
  if (input.keys.KeyD || input.keys.ArrowRight) x += 1;
  if (input.keys.KeyW || input.keys.ArrowUp) y -= 1;
  if (input.keys.KeyS || input.keys.ArrowDown) y += 1;
  return { x, y };
}

window.addEventListener("touchend", (e) => { if (e.touches.length === 0) document.querySelectorAll(".tbtn").forEach((b) => b._release && b._release()); }, true);
window.addEventListener("touchcancel", (e) => { if (e.touches.length === 0) document.querySelectorAll(".tbtn").forEach((b) => b._release && b._release()); }, true);

// prevent Safari gestures
["gesturestart", "gesturechange", "gestureend"].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));
document.addEventListener("dblclick", (e) => e.preventDefault());
document.addEventListener("touchmove", (e) => { if (e.touches.length > 0) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("visibilitychange", () => { if (document.hidden && G.phase === "playing") pauseGame(); });

// ------------------------------------------------------------------ damage
function hurtPlayer(dmg, opts = {}) {
  if (player.dead || G.phase !== "playing") return false;
  if (player.invuln > 0) return false;
  if (opts.fire && G.shroudOwned && G.shroudOn) {
    // shroud absorbs fire
    Audio.tone(700, 0.15, "sine", 0.2, 300);
    burst(player.pos.clone().setY(player.y + 1), 0xc070ff, 8, 2);
    player.invuln = 0.35;
    return false;
  }
  G.hp -= dmg;
  player.invuln = 0.9;
  Audio.hurt();
  G.shake = Math.max(G.shake, 0.35);
  burst(player.pos.clone().setY(player.y + 1), 0xff5060, 10, 3);
  updateHud();
  if (G.hp <= 0) { G.hp = 0; updateHud(); defeat(opts.reason || "The elves got you!"); }
  return true;
}

function damageEnemy(e, dmg, from) {
  if (e.dead) return;
  e.hp -= dmg;
  e.hurt = 0.15;
  Audio.hit();
  burst(e.pos.clone().setY(e.pos.y + 1.0), 0xfff0a0, 6, 2.5, 0.12);
  if (from) {
    const d = e.pos.clone().sub(from); d.y = 0;
    if (d.lengthSq() > 0.001 && e !== boss) e.pos.add(d.normalize().multiplyScalar(0.35));
  }
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true;
  G.kills++;
  G.score += e.score;
  Audio.kill();
  burst(e.pos.clone().setY(1.0), 0xffd060, 18, 4);
  scene.remove(e.rig.root);
  // drops
  const r = Math.random();
  if (player.kind !== "gribbler" && r < 0.6) spawnPickup("arrows", e.pos.x, e.pos.z);
  else if (r < 0.55) spawnPickup("potion", e.pos.x, e.pos.z);
  updateHud();
}

// ------------------------------------------------------------------ gaps
function gapAt(z) { return world.gaps.find((g) => z > g.a && z < g.b); }

// ------------------------------------------------------------------ update player
function updatePlayer(dt) {
  if (player.dead) {
    player.rig.root.rotation.z = damp(player.rig.root.rotation.z, 1.4, 6, dt);
    return;
  }
  const kb = keyboardAxes();
  let ix = input.x + kb.x, iy = input.y + kb.y;
  const mag = Math.hypot(ix, iy);
  if (mag > 1) { ix /= mag; iy /= mag; }
  const info = CLASS_INFO[player.kind];
  const wantFly = G.wings && input.fly;
  const spd = info.speed * (player.flying ? 1.15 : 1) * (player.kind === "gribbler" ? 1.0 : 1);
  // camera-relative: up on screen = +z (away from camera)
  const tx = ix * spd, tz = -iy * spd;
  player.vel.x = damp(player.vel.x, tx, 14, dt);
  player.vel.z = damp(player.vel.z, tz, 14, dt);
  const prevZ = player.pos.z;
  player.pos.x = clamp(player.pos.x + player.vel.x * dt, -HALF_W + 0.4, HALF_W - 0.4);
  player.pos.z = clamp(player.pos.z + player.vel.z * dt, -2, world.len + 3);
  const moveSpeed = Math.hypot(player.vel.x, player.vel.z) / spd;
  player.speed = moveSpeed;
  if (moveSpeed > 0.12) {
    const targetYaw = Math.atan2(player.vel.x, player.vel.z);
    let d = targetYaw - player.yaw;
    while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    player.yaw += d * (1 - Math.exp(-12 * dt));
  }
  // flying / height
  if (wantFly) {
    if (!player.flying) { Audio.flutter(); }
    player.flying = true;
    player.y = damp(player.y, 2.3, 5, dt);
    player.flutterT -= dt;
    if (player.flutterT <= 0) { player.flutterT = 0.32; Audio.flutter(); }
  } else {
    player.flying = false;
    if (player.y > 0) {
      player.vy -= 22 * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) { player.y = 0; player.vy = 0; }
    }
  }
  if (wantFly) player.vy = 0;
  // gaps
  const g = gapAt(player.pos.z);
  if (g) {
    if (player.y < 0.6 && !wantFly) {
      // fall in
      player.fallT += dt;
      player.y -= 4 * dt;
      if (player.fallT > 0.35) {
        player.fallT = 0;
        const lava = g.kind === "lava";
        Audio.splash();
        burst(player.pos.clone().setY(0), lava ? 0xff7a1a : 0x7fd0ff, 20, 3);
        const dmg = lava ? 25 : 15;
        player.invuln = 0;
        hurtPlayer(dmg, { fire: lava, reason: lava ? "You fell in the lava!" : "You fell in the moat!" });
        player.pos.copy(player.lastSafe);
        player.pos.z = g.a - 1.6;
        player.y = 0;
        player.invuln = 1.2;
      }
    }
  } else {
    player.fallT = 0;
    if (player.y <= 0.05) player.lastSafe.copy(player.pos);
  }

  // fire pits
  for (const f of world.fires) {
    if (Math.hypot(player.pos.x - f.x, player.pos.z - f.z) < f.r + 0.2 && player.y < 1.4) hurtPlayer(12, { fire: true, reason: "Burned by fire!" });
  }
  for (const j of world.jets) {
    if (j.on && Math.hypot(player.pos.x - j.x, player.pos.z - j.z) < j.r + 0.25 && player.y < 3.0) hurtPlayer(14, { fire: true, reason: "Caught in a lava jet!" });
  }

  // auto fire while holding shoot
  if ((shootHeld || keyShootHeld()) && player.shootCd <= 0) playerShoot();
  player.shootCd -= dt;
  player.shootPulse -= dt;
  player.invuln -= dt;

  // apply transforms
  const root = player.rig.root;
  root.position.set(player.pos.x, player.y, player.pos.z);
  root.rotation.y = player.yaw;
  root.rotation.z = damp(root.rotation.z, -ix * 0.12, 8, dt);
  player.rig.update(dt, moveSpeed, player.flying, player.shootPulse);
  // blink when invulnerable
  root.visible = true;
  const blink = player.invuln > 0 && player.invuln < 0.9 && !player.dead && Math.floor(player.invuln * 14) % 2 === 0;
  if (blink !== player._blink) {
    player._blink = blink;
    root.traverse((o) => { if (o.isMesh && o !== player.shield && !o.parent?.isMesh) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => { if (!m.emissive) return; if (blink) { m.userData.e0 = m.emissive.getHex(); m.emissive.setHex(0xff4040); m.userData.ei0 = m.emissiveIntensity; m.emissiveIntensity = 0.6; } else if (m.userData.e0 !== undefined) { m.emissive.setHex(m.userData.e0); m.emissiveIntensity = m.userData.ei0; } });
    } });
  }
  player.blob.position.set(player.pos.x, 0.02, player.pos.z);
  player.blob.material.opacity = 0.25 * (1 - clamp(player.y / 3, 0, 0.7));
  if (player.shield) {
    player.shield.visible = G.shroudOwned && G.shroudOn;
    player.shield.rotation.y += dt * 1.5;
    player.shield.material.opacity = 0.17 + Math.sin(G.time * 4) * 0.04;
  }
}

// ------------------------------------------------------------------ update enemies
function enemyShoot(e, kind) {
  const origin = e.pos.clone(); origin.y = e.type === "beetle" ? 0.5 : 1.1;
  const dir = new THREE.Vector3(player.pos.x - e.pos.x, 0, player.pos.z - e.pos.z).normalize();
  origin.add(dir.clone().multiplyScalar(0.6));
  if (kind === "bullet") {
    addShot(makeBoltMesh(0xfff08a, 0.45, 0.07), origin, dir, 13, { friendly: false, dmg: 8, r: 0.3, kind: "bullet", life: 3 });
  } else if (kind === "fire") {
    const m = makeBoltMesh(0xff7a1a, 0.3, 0.22);
    addShot(m, origin, dir, 9, { friendly: false, dmg: 12, r: 0.4, kind: "fireball", fire: true, life: 3.5 });
    Audio.fire();
  } else if (kind === "zap") {
    addShot(makeBoltMesh(0x8fd8ff, 0.8, 0.1), origin, dir, 15, { friendly: false, dmg: 10, r: 0.35, kind: "zap", life: 3 });
    Audio.zap();
  }
}

function updateEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) continue;
    e.t += dt;
    const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z;
    const dist = Math.hypot(dx, dz);
    if (!e.active) {
      if (dist < 24 && e.pos.z - player.pos.z < 26) e.active = true;
      else { e.rig.update(dt, 0, false, 0); continue; }
    }
    const nx = dx / (dist || 1), nz = dz / (dist || 1);
    let vx = 0, vz = 0;
    if (e.type === "goblin") {
      if (dist > 1.1) { vx = nx * e.speed; vz = nz * e.speed; }
      e.cd -= dt;
      if (dist < 1.35 && e.cd <= 0) { e.cd = 1.0; hurtPlayer(10, { reason: "Bonked by a goblin!" }); }
    } else {
      const prefer = e.type === "gunelf" ? 9 : e.type === "imp" ? 8 : 7;
      if (dist > prefer + 1.5) { vx = nx * e.speed; vz = nz * e.speed; }
      else if (dist < prefer - 2) { vx = -nx * e.speed * 0.8; vz = -nz * e.speed * 0.8; }
      // strafe
      vx += -nz * e.strafe * 1.2; vz += nx * e.strafe * 1.2;
      if (Math.random() < dt * 0.4) e.strafe *= -1;
      if (e.type === "gunelf") {
        if (e.burst > 0) {
          e.burstT -= dt;
          if (e.burstT <= 0) { e.burst--; e.burstT = 0.09; enemyShoot(e, "bullet"); if (e.burst === 2) Audio.gun(); }
        } else {
          e.cd -= dt;
          if (e.cd <= 0 && dist < 20) { e.cd = rand(1.8, 2.6); e.burst = 3; e.burstT = 0; }
        }
      } else if (e.type === "imp") {
        e.cd -= dt;
        if (e.cd <= 0 && dist < 18) { e.cd = rand(2.0, 2.8); enemyShoot(e, "fire"); }
      } else if (e.type === "beetle") {
        e.cd -= dt;
        if (e.cd <= 0 && dist < 18) { e.cd = rand(2.2, 3.0); enemyShoot(e, "zap"); }
      }
    }
    const px = e.pos.x, pz = e.pos.z;
    e.pos.x = clamp(e.pos.x + vx * dt, -HALF_W + 0.3, HALF_W - 0.3);
    e.pos.z += vz * dt;
    if (gapAt(e.pos.z)) e.pos.z = pz; // enemies don't walk into gaps
    // separation
    for (const o of enemies) {
      if (o === e || o.dead) continue;
      const sx = e.pos.x - o.pos.x, sz = e.pos.z - o.pos.z;
      const sd = Math.hypot(sx, sz);
      if (sd < 1.0 && sd > 0.001) { e.pos.x += (sx / sd) * (1.0 - sd) * 0.5; e.pos.z += (sz / sd) * (1.0 - sd) * 0.5; }
    }
    const moved = Math.hypot(e.pos.x - px, e.pos.z - pz) / dt;
    e.rig.root.rotation.y = Math.atan2(dx, dz);
    const hover = e.type === "imp" ? 0.6 + Math.sin(e.t * 3) * 0.15 : 0;
    e.rig.root.position.y = hover;
    if (e.type === "beetle") e.rig.root.position.y = Math.abs(Math.sin(e.t * 8)) * 0.05;
    e.rig.update(dt * (e.type === "imp" ? 1.2 : 1), clamp(moved / 3, 0, 1), e.type === "imp", 0);
    if (e.hurt > 0) {
      e.hurt -= dt;
      e.rig.root.scale.setScalar(FOE[e.type].scale * (1 + e.hurt * 0.8));
    } else e.rig.root.scale.setScalar(FOE[e.type].scale);
  }
}

// ------------------------------------------------------------------ boss
function updateBoss(dt) {
  if (!boss || boss.dead) return;
  const b = boss;
  b.t += dt;
  const n = b.n;
  // wing flap & idle
  if (n.WingL) { const f = Math.sin(b.t * 3.2) * 0.35; n.WingL.rotation.z = f; n.WingR.rotation.z = -f; }
  if (n.Tail) n.Tail.rotation.y = Math.sin(b.t * 1.8) * 0.25;
  b.root.position.y = Math.sin(b.t * 2) * 0.08;
  if (b.hurt > 0) { b.hurt -= dt; b.root.scale.setScalar(1.15 * (1 + b.hurt * 0.3)); } else b.root.scale.setScalar(1.15);
  // face player
  const dx = player.pos.x - b.pos.x, dz = player.pos.z - b.pos.z;
  const targetYaw = Math.atan2(dx, dz) + Math.PI; // dragon model faces -Z? check
  b.yaw = b.yaw === undefined ? Math.PI : b.yaw;
  let d = targetYaw - b.yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
  b.yaw += d * (1 - Math.exp(-3 * dt));
  b.root.rotation.y = b.yaw;

  b.stateT += dt;
  if (b.state === "idle") {
    // strafe sideways
    b.pos.x = Math.sin(b.t * 0.6) * 3.5;
    b.cd -= dt;
    if (b.cd <= 0) {
      const r = Math.random();
      if (r < 0.45) { b.state = "fireballs"; b.stateT = 0; b.shotsLeft = 3; b.shotT = 0.4; Audio.roar(); }
      else if (r < 0.8) { b.state = "breathWarn"; b.stateT = 0; showBreathWarn(); }
      else { b.state = "summon"; b.stateT = 0; }
    }
  } else if (b.state === "fireballs") {
    b.shotT -= dt;
    if (b.shotT <= 0 && b.shotsLeft > 0) {
      b.shotsLeft--; b.shotT = 0.55;
      const origin = new THREE.Vector3(b.pos.x, 3.2, b.pos.z - 3.2);
      const dir = new THREE.Vector3(player.pos.x - origin.x, 0, player.pos.z - origin.z).normalize();
      addShot(makeBoltMesh(0xff6a1a, 0.5, 0.38), origin, dir, 10, { friendly: false, dmg: 14, r: 0.55, kind: "fireball", fire: true, life: 4 });
      Audio.fire();
    }
    if (b.shotsLeft <= 0 && b.shotT <= 0) { b.state = "idle"; b.cd = rand(1.6, 2.4); }
  } else if (b.state === "breathWarn") {
    if (b.breathWarn) { b.breathWarn.position.x = damp(b.breathWarn.position.x, player.pos.x, 3, dt); b.breathWarn.material.opacity = 0.35 + Math.sin(b.t * 20) * 0.15; }
    if (b.stateT > 1.3) {
      b.state = "breath"; b.stateT = 0;
      if (b.breathWarn) { scene.remove(b.breathWarn); b.breathWarn = null; }
      startBreath();
    }
  } else if (b.state === "breath") {
    updateBreath(dt);
    if (b.stateT > 1.6) { endBreath(); b.state = "idle"; b.cd = rand(1.8, 2.6); }
  } else if (b.state === "summon") {
    Audio.roar();
    const alive = enemies.filter((e) => !e.dead).length;
    if (alive < 4) { spawnEnemy("imp", -4, b.pos.z - 6, 1.2); spawnEnemy(Math.random() < 0.5 ? "gunelf" : "goblin", 4, b.pos.z - 7, 1.2); }
    b.state = "idle"; b.cd = rand(2.0, 3.0);
  }
}
function showBreathWarn() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 22), new THREE.MeshBasicMaterial({ color: 0xff4020, transparent: true, opacity: 0.4, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(boss.pos.x, 0.05, boss.pos.z - 13);
  scene.add(m);
  boss.breathWarn = m;
  Audio.roar();
}
function startBreath() {
  const g = new THREE.Group();
  for (let i = 0; i < 26; i++) {
    const s = makeGlowSprite(i % 2 ? 0xffb020 : 0xff5a10, rand(1.6, 2.8));
    s.position.set(rand(-1.1, 1.1), rand(0.4, 1.6), -3 - i * 0.7);
    g.add(s);
  }
  const x = boss.breathX !== undefined ? boss.breathX : boss.pos.x;
  g.position.set(boss.breathTargetX ?? boss.pos.x, 0, boss.pos.z);
  scene.add(g);
  boss.breath = g;
  Audio.fire();
}
function updateBreath(dt) {
  const g = boss.breath; if (!g) return;
  g.children.forEach((s, i) => { s.scale.setScalar((1.6 + (i % 3) * 0.5) * (1 + Math.sin(boss.t * 15 + i) * 0.15)); });
  if (Math.abs(player.pos.x - g.position.x) < 1.7 && player.pos.z < boss.pos.z - 2 && player.y < 3.2) hurtPlayer(16, { fire: true, reason: "Roasted by dragon fire!" });
  if (Math.random() < dt * 6) Audio.noise(0.2, 0.15, 600, "lowpass");
}
function endBreath() { if (boss.breath) { scene.remove(boss.breath); boss.breath = null; } }

function damageBoss(dmg) {
  if (!boss || boss.dead) return;
  boss.hp -= dmg;
  boss.hurt = 0.15;
  Audio.hit();
  $("boss-fill").style.width = clamp((boss.hp / boss.maxHp) * 100, 0, 100) + "%";
  burst(new THREE.Vector3(boss.pos.x + rand(-1, 1), 2.5, boss.pos.z - 2.5), 0xfff0a0, 6, 3, 0.14);
  if (boss.hp <= 0) {
    boss.dead = true;
    G.score += 1500;
    Audio.roar();
    burst(new THREE.Vector3(boss.pos.x, 2.5, boss.pos.z - 1), 0xffd060, 50, 6, 0.25);
    endBreath();
    if (boss.breathWarn) { scene.remove(boss.breathWarn); boss.breathWarn = null; }
    // dragon falls over and fades
    boss.dying = 0;
    const t = spawnPickup("tooth", boss.pos.x * 0.3, boss.pos.z - 7);
    t.obj.scale.setScalar(1.8);
    tooth = t;
    banner("THE DRAGON IS DEFEATED!", "Grab the Dragon's Tooth!", "", 2600);
    setObjective(objectiveText());
    $("boss-bar").classList.add("hidden");
  }
}

// ------------------------------------------------------------------ shots
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.life -= dt;
    if (s.friendly && s.homing && s.target && !s.target.dead) {
      const tp = s.target.pos;
      const want = new THREE.Vector3(tp.x - s.pos.x, 0, tp.z - s.pos.z).normalize();
      const sp = s.vel.length();
      s.vel.lerp(want.multiplyScalar(sp), 1 - Math.exp(-s.homing * dt)).normalize().multiplyScalar(sp);
    }
    s.pos.addScaledVector(s.vel, dt);
    s.mesh.rotation.y = Math.atan2(s.vel.x, s.vel.z);
    let remove = s.life <= 0 || Math.abs(s.pos.x) > HALF_W + 6;
    if (s.friendly) {
      for (const e of enemies) {
        if (e.dead) continue;
        const rr = e.r + s.r;
        if (Math.hypot(e.pos.x - s.pos.x, e.pos.z - s.pos.z) < rr && Math.abs((e.rig.root.position.y + 0.9) - s.pos.y) < 2.2) {
          if (s.pierce) { if (s.hitSet.has(e)) continue; s.hitSet.add(e); damageEnemy(e, s.dmg, s.pos); }
          else { damageEnemy(e, s.dmg, s.pos); remove = true; break; }
        }
      }
      if (!remove && boss && !boss.dead) {
        if (Math.hypot(boss.pos.x - s.pos.x, (boss.pos.z - 1.5) - s.pos.z) < boss.r + s.r + 0.6) {
          if (s.pierce) { if (!s.hitSet.has(boss)) { s.hitSet.add(boss); damageBoss(s.dmg); } }
          else { damageBoss(s.dmg); remove = true; }
        }
      }
    } else {
      const pr = 0.5 + s.r;
      if (Math.hypot(player.pos.x - s.pos.x, player.pos.z - s.pos.z) < pr && Math.abs((player.y + 0.9) - s.pos.y) < 1.8) {
        hurtPlayer(s.dmg, { fire: s.fire, reason: s.fire ? "Hit by fire!" : s.kind === "zap" ? "Hit by beetle lightning!" : "Shot by an elf with a gun!" });
        remove = true;
      }
    }
    if (remove) { scene.remove(s.mesh); shots.splice(i, 1); }
  }
}

// ------------------------------------------------------------------ pickups
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    p.obj.rotation.y += dt * 2;
    p.obj.position.y = 0.5 + Math.sin(p.t * 3) * 0.15;
    if (p.type === "tooth") {
      // magnet toward the player when close
      const dd = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
      if (dd < 6) { p.x += (player.pos.x - p.x) * Math.min(1, dt * 3); p.z += (player.pos.z - p.z) * Math.min(1, dt * 3); p.obj.position.x = p.x; p.obj.position.z = p.z; p.glow.position.x = p.x; p.glow.position.z = p.z; }
    }
    if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < (p.type === "tooth" ? 2.0 : 1.1)) {
      if (p.type === "arrows") { G.arrows += player.kind === "elf" ? 12 : 6; Audio.pickup(); toast("+ Magic Arrows"); }
      else if (p.type === "potion") { G.potions++; Audio.pickup(); toast("+ Recovery Potion"); }
      else if (p.type === "tooth") {
        Audio.key(); G.score += 1000;
        banner("DRAGON'S TOOTH!", "Level 14 Complete", "", 1800);
        scene.remove(p.obj); scene.remove(p.glow); pickups.splice(i, 1);
        setTimeout(() => levelCleared(), 1200);
        continue;
      }
      burst(p.obj.position.clone(), 0xffffff, 12, 2.5);
      scene.remove(p.obj); scene.remove(p.glow); pickups.splice(i, 1);
      updateHud();
    }
  }
  // shrine
  const sh = world.shrine;
  if (sh && !sh.taken) {
    sh.glow.material.opacity = 0.6 + Math.sin(G.time * 3) * 0.3;
    if (Math.hypot(player.pos.x - sh.x, player.pos.z - sh.z) < 2.2) {
      sh.taken = true;
      G.shroudOwned = true; G.shroudOn = true; save.shroud = true; persist();
      Audio.shroud();
      banner("SHROUD OF GUANJARO", "Acquired!", "Your fire can't hurt you!", 3200);
      $("btn-shroud").classList.remove("hidden");
      $("btn-shroud").classList.add("active-on");
      burst(new THREE.Vector3(sh.x, 2, sh.z), 0xc070ff, 40, 4);
      world.portal.visible = true;
      setObjective(objectiveText());
    }
  }
  const k = world.keyObj;
  if (k && !k.taken) {
    k.obj.rotation.y += dt * 2; k.obj.position.y = 0.9 + Math.sin(G.time * 3) * 0.15;
    if (Math.hypot(player.pos.x - k.x, player.pos.z - k.z) < 1.3) {
      k.taken = true; G.hasKey = true;
      scene.remove(k.obj); scene.remove(k.glow);
      Audio.key();
      banner("THE GOLDEN KEY!", "Now unlock the gate", "and enter the Pit of Romulese!", 2800);
      setObjective(objectiveText());
    }
  }
}

// ------------------------------------------------------------------ world anim & goal
function updateWorld(dt) {
  if (world.ring) world.ring.rotation.z += dt * 1.2;
  for (const f of world.fires) {
    f.phase += dt;
    f.flames.forEach((fl, i) => { fl.scale.set(1 + Math.sin(f.phase * 9 + i) * 0.15, 1 + Math.sin(f.phase * 11 + i * 2) * 0.2, 1 + Math.sin(f.phase * 9 + i) * 0.15); });
  }
  for (const j of world.jets) {
    j.t += dt;
    const cyc = j.t % 3.2;
    const on = cyc > 1.6;
    j.on = on && cyc > 1.9;
    const h = on ? clamp((cyc - 1.6) / 0.3, 0, 1) * (cyc > 2.9 ? clamp((3.2 - cyc) / 0.3, 0, 1) : 1) : 0.05 + (cyc > 1.2 ? (cyc - 1.2) * 0.3 : 0);
    j.jet.scale.y = Math.max(0.05, h);
    j.jet.position.y = 1.6 * Math.max(0.05, h);
    j.glow.material.opacity = 0.4 + h * 0.6;
  }
  if (boss && boss.dead && boss.dying !== undefined && boss.dying < 1) {
    boss.dying += dt * 0.8;
    boss.root.rotation.z = boss.dying * 1.4;
    boss.root.position.y = -boss.dying * 0.6;
    if (boss.dying >= 1) { scene.remove(boss.root); }
  }
}

function checkGoal() {
  if (G.phase !== "playing") return;
  const L = G.cur;
  const endZ = world.portal.position.z - 0.5;
  if (player.pos.z < endZ) return;
  if (L.shrine && world.shrine && !world.shrine.taken) { player.pos.z = endZ - 0.1; toast("Grab the Shroud of Guanjaro first!"); return; }
  if (L.lockedGate && !G.hasKey) { player.pos.z = endZ - 0.1; toast("The gate is locked — find the Golden Key!"); return; }
  if (L.boss) return; // must grab tooth
  if (L.lockedGate && world.gateLock) { world.gateLock.visible = false; }
  if (G.endless) {
    G.wave++;
    G.score += 300;
    startEndlessWave();
    return;
  }
  levelCleared();
}

function startEndlessWave() {
  const w = G.wave;
  clearEntities();
  const L = endlessLevel(w);
  G.cur = L;
  buildWorld(L);
  const scale = 1 + w * 0.15;
  L.foes.forEach(([t, x, z]) => spawnEnemy(t, x, z, scale));
  L.pickups.forEach(([t, x, z]) => spawnPickup(t, x, z));
  G.hp = Math.min(G.maxHp, G.hp + 40);
  G.potions += 1;
  player.pos.set(0, 0, 3); player.y = 0;
  $("hud-level").textContent = `Endless Gribbler · Wave ${w}`;
  banner(`WAVE ${w}`, "Gribbler Rampage!", "", 1800);
  setObjective(objectiveText());
  updateHud();
}

// ------------------------------------------------------------------ camera
const camTarget = new THREE.Vector3();
function updateCamera(dt, snap = false) {
  const portrait = camera.aspect < 0.8;
  let cx, cy, cz, lx, ly, lz;
  if (G.phase === "home" || G.phase === "levels") {
    // handled separately
    return;
  }
  const back = portrait ? 5.0 : 6.6;
  cx = player.pos.x * 0.7;
  cy = 3.7 + player.y * 0.6;
  cz = player.pos.z - back;
  lx = player.pos.x * 0.85; ly = 1.1 + player.y * 0.6; lz = player.pos.z + (portrait ? 6.5 : 5.0);
  if (boss && !boss.dead) { lz = lerp(lz, boss.pos.z - 4, 0.35); cy += 0.8; }
  if (snap) camera.position.set(cx, cy, cz);
  else {
    camera.position.x = damp(camera.position.x, cx, 6, dt);
    camera.position.y = damp(camera.position.y, cy, 5, dt);
    camera.position.z = damp(camera.position.z, cz, 8, dt);
  }
  if (G.shake > 0) {
    G.shake = Math.max(0, G.shake - dt * 1.5);
    camera.position.x += rand(-1, 1) * G.shake * 0.5;
    camera.position.y += rand(-1, 1) * G.shake * 0.5;
  }
  camTarget.set(lx, ly, lz);
  camera.lookAt(camTarget);
  sun.position.set(player.pos.x - 6, 14, player.pos.z - 4);
  sun.target.position.set(player.pos.x, 0, player.pos.z + 3);
}

// ------------------------------------------------------------------ home
let homeRig = null;
let homeCls = save.cls;
const homeStage = new THREE.Group();
scene.add(homeStage);
{
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 0.4, 48), new THREE.MeshStandardMaterial({ color: 0xf3d38a, roughness: 0.6 }));
  disc.position.y = -0.2; disc.receiveShadow = true; homeStage.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.06, 10, 60), new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 0.8, roughness: 0.3, emissive: 0x664400, emissiveIntensity: 0.3 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.0; homeStage.add(rim);
  homeStage.visible = false;
}
function setupHomePreview() {
  if (world) world.group.visible = false;
  homeStage.visible = true;
  buildSky("grib");
  scene.background = new THREE.Color(0x8f6fd6);
  scene.fog = new THREE.Fog(0x9f80e0, 30, 90);
  setHomeClass(homeCls);
}
function setHomeClass(cls) {
  if (cls === "gribbler" && !save.gribbler) cls = homeCls === "gribbler" ? "fairy" : homeCls;
  homeCls = cls; G.cls = cls; save.cls = cls; persist();
  if (homeRig) homeStage.remove(homeRig.root);
  homeRig = new Rig(cls);
  homeRig.setWings(cls !== "elf" ? true : true);
  if (cls === "fairy") homeRig.setWings(true);
  homeStage.add(homeRig.root);
  document.querySelectorAll(".class-tab").forEach((b) => b.classList.toggle("active", b.dataset.cls === cls));
  $("class-desc").textContent = CLASS_INFO[cls].desc;
}
let homeT = 0;
let extraDt = 0;
function updateHome(dt) {
  homeT += dt;
  if (homeRig) {
    homeRig.root.rotation.y = Math.sin(homeT * 0.4) * 0.35; // mostly from behind, gentle sway
    homeRig.update(dt, 0.0, false, 0);
  }
  homeStage.position.y = Math.sin(homeT * 1.5) * 0.04;
  const portrait = camera.aspect < 0.8;
  camera.position.set(portrait ? 1.6 : 2.2, portrait ? 2.5 : 2.4, portrait ? -4.6 : -5.4);
  camera.lookAt(0, portrait ? 1.25 : 1.2, 0);
  sun.position.set(-5, 10, -6); sun.target.position.set(0, 1, 0);
}
function refreshHome() {
  const g = document.querySelector('.class-tab[data-cls="gribbler"]');
  g.classList.toggle("locked", !save.gribbler);
  $("grib-lock").textContent = save.gribbler ? "UNLOCKED!" : "REACH LEVEL 15 TO UNLOCK";
  const next = Math.min(save.unlocked, 15);
  $("progress-line").textContent = save.gribbler ? `Best score ${save.best} · Gribbler unlocked · Endless best ${save.endlessBest}` : (save.unlocked > 1 ? `Continue from Level ${next} · Best score ${save.best}` : "Pick Fairy or Elf, then tap START");
  $("btn-start").textContent = save.unlocked > 1 && save.cleared < 15 ? `START · LV ${next}` : "START";
  $("btn-music").classList.toggle("off", !save.music);
  if (homeCls === "gribbler" && !save.gribbler) homeCls = "fairy";
}
function buildLevelGrid() {
  const grid = $("level-grid"); grid.innerHTML = "";
  const short = ["Glen", "Moat", "Castle", "Goblins", "Beetles", "Shroud", "Bridge", "Flames", "Key", "Pit", "Lava", "Pass", "Gate", "Dragon", "Gribbler"];
  for (let i = 1; i <= 15; i++) {
    const b = document.createElement("button");
    const unlocked = i <= save.unlocked || (i === 15 && save.gribbler);
    b.className = "lv" + (unlocked ? "" : " locked") + (save.cleared >= i ? " done" : "") + (i === 15 ? " grib" : "");
    b.innerHTML = `${unlocked ? i : "🔒"}<small>${short[i - 1]}</small>`;
    b.addEventListener("click", () => {
      Audio.init(); Audio.click();
      if (!unlocked) { toast(i === 15 ? "Beat Level 14 to unlock!" : "Locked — beat earlier levels first"); return; }
      if (i === 15 && !save.gribbler) { toast("Beat Level 14 to unlock the Gribbler!"); return; }
      G.score = 0;
      hide("levels");
      startLevel(i);
    });
    grid.appendChild(b);
  }
  $("btn-endless").classList.toggle("hidden", !save.gribbler);
}
function startFromHome() {
  Audio.init(); Audio.click();
  G.score = 0;
  const next = save.cleared >= 15 ? 1 : Math.min(save.unlocked, 15);
  startLevel(next);
}
function startEndless() {
  Audio.init();
  G.score = 0; G.endless = true; G.wave = 1;
  clearEntities();
  const L = endlessLevel(1);
  G.cur = L; G.level = 15;
  homeStage.visible = false;
  buildWorld(L);
  G.wings = true; G.shroudOwned = true; G.shroudOn = true;
  G.maxHp = CLASS_INFO.gribbler.hp; G.hp = G.maxHp; G.potions = 3; G.arrows = 99; G.time = 0;
  player.pos.set(0, 0, 3); player.y = 0; player.dead = false; player.yaw = 0;
  spawnPlayer("gribbler"); player.rig.setWings(false);
  L.foes.forEach(([t, x, z]) => spawnEnemy(t, x, z, 1.1));
  L.pickups.forEach(([t, x, z]) => spawnPickup(t, x, z));
  hideAllScreens(); show("hud"); show("controls");
  $("hud-level").textContent = "Endless Gribbler · Wave 1";
  $("btn-fly").classList.remove("hidden"); $("btn-shroud").classList.remove("hidden");
  $("btn-shoot").querySelector("small").textContent = "GRIB!";
  updateHud(); setObjective(objectiveText());
  G.phase = "intro"; G.introT = 1.8;
  $("intro-kicker").textContent = "ENDLESS GRIBBLER MODE"; $("intro-title").textContent = L.name; $("intro-quote").textContent = L.quote;
  show("intro");
}
function pauseGame() {
  if (G.phase !== "playing") return;
  G.phase = "paused";
  hide("controls");
  show("paused");
  input.x = 0; input.y = 0; input.fly = false; shootHeld = false;
}

// buttons
$("btn-start").addEventListener("click", startFromHome);
$("btn-levels").addEventListener("click", () => { Audio.init(); Audio.click(); buildLevelGrid(); show("levels"); G.phase = "levels"; });
$("btn-levels-close").addEventListener("click", () => { Audio.click(); hide("levels"); G.phase = "home"; });
$("btn-endless").addEventListener("click", startEndless);
$("btn-music").addEventListener("click", () => { Audio.init(); Audio.setMusic(!Audio.musicOn); $("btn-music").classList.toggle("off", !Audio.musicOn); });
document.querySelectorAll(".class-tab").forEach((b) => b.addEventListener("click", () => {
  Audio.init(); Audio.click();
  const cls = b.dataset.cls;
  if (cls === "gribbler" && !save.gribbler) { toast("Reach Level 15 to unlock the Gribbler!"); return; }
  setHomeClass(cls);
}));
$("btn-next").addEventListener("click", () => {
  Audio.click();
  if (G.endless) { hide("clear"); show("hud"); show("controls"); G.phase = "playing"; G.wave++; startEndlessWave(); return; }
  startLevel(Math.min(15, G.level + 1));
});
$("btn-clear-home").addEventListener("click", () => { Audio.click(); goHome(); });
$("btn-retry").addEventListener("click", () => { Audio.click(); if (G.endless) startEndless(); else startLevel(G.level); });
$("btn-def-home").addEventListener("click", () => { Audio.click(); goHome(); });
$("btn-vic-endless").addEventListener("click", startEndless);
$("btn-vic-home").addEventListener("click", () => { Audio.click(); goHome(); });
$("btn-pause").addEventListener("click", () => pauseGame());
$("btn-resume").addEventListener("click", () => { Audio.click(); hide("paused"); show("controls"); G.phase = "playing"; });
$("btn-pause-retry").addEventListener("click", () => { Audio.click(); if (G.endless) startEndless(); else startLevel(G.level); });
$("btn-pause-home").addEventListener("click", () => { Audio.click(); goHome(); });

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const rdt = Math.min(clock.getDelta(), 0.1);
  let dt = rdt;
  if (rdt > 0.05 && G.phase === "playing") {
    // slow frames (low-end phones): run a second physics slice so gameplay keeps real-time speed
    extraDt = rdt - 0.05;
  } else extraDt = 0;
  if (G.phase === "home" || G.phase === "levels") {
    updateHome(dt);
  } else if (G.phase === "intro") {
    G.introT -= clock.getDelta() * 0 + Math.min((performance.now() - (G._lastIntro || performance.now())) / 1000, 0.5); G._lastIntro = performance.now();
    player.rig.update(dt, 0, false, 0);
    updateWorld(dt);
    updateCamera(dt);
    if (G.introT <= 0) beginPlay();
  } else if (G.phase === "playing") {
    G.time += rdt;
    updatePlayer(dt);
    updateEnemies(dt);
    updateBoss(dt);
    updateShots(dt);
    updatePickups(dt);
    updateWorld(dt);
    updateCamera(dt);
    checkGoal();
  } else if (G.phase === "defeat" || G.phase === "clear" || G.phase === "victory" || G.phase === "paused") {
    if (G.phase === "defeat") updatePlayer(dt);
    updateParticles(dt * 0.3);
    updateCamera(dt);
  }
  if (G.phase !== "paused") updateParticles(dt);
  renderer.render(scene, camera);
}

// ------------------------------------------------------------------ boot
async function boot() {
  try {
    await loadModels();
  } catch (e) {
    $("loadtext").textContent = "Couldn't load: " + (e && e.message ? e.message : e);
    console.error(e);
    return;
  }
  hide("loader");
  goHome();
  frame();
}
boot();

// debug / testing hooks
window.__GQ = {
  G, player, input,
  get enemies() { return enemies; },
  get world() { return world; },
  get boss() { return boss; },
  startLevel, startEndless, goHome,
  setStick(x, y) { input.x = x; input.y = y; },
  fly(v) { input.fly = v; },
  shoot: playerShoot,
  skipIntro() { if (G.phase === "intro") beginPlay(); },
  teleport(x, z) { player.pos.set(x, player.y, z); },
  unlockAll() { save.unlocked = 15; save.gribbler = true; save.shroud = true; save.cleared = 14; persist(); refreshHome(); },
  killAll() { enemies.forEach((e) => { if (!e.dead) killEnemy(e); }); if (boss && !boss.dead) damageBoss(999); },
  state() { return { phase: G.phase, level: G.level, hp: G.hp, arrows: G.arrows, potions: G.potions, x: player.pos.x, y: player.y, z: player.pos.z, kind: player.kind, wings: G.wings, flying: player.flying, shroud: G.shroudOn, enemies: enemies.filter((e) => !e.dead).length, score: G.score }; },
};
