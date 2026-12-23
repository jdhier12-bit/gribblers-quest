// Gribbler's Quest IV - NES APU-style 8-bit sound engine + music loader (Suno MP3 slot with chiptune fallback)
"use strict";
const SFX = (() => {
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false, unlocked = false;
  const MUSIC_VOL = 0.28, SFX_VOL = 1.0;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
    // gentle limiter so loud SFX stay punchy without crackling on phone speakers
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.12;
    master.connect(lim); lim.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_VOL; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_VOL; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.0, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // NES-like metallic noise: 15-bit LFSR feel approximated by random bits
    let lfsr = 1;
    for (let i = 0; i < d.length; i++) { const bit = ((lfsr ^ (lfsr >> 1)) & 1); lfsr = (lfsr >> 1) | (bit << 14); d[i] = (lfsr & 1) ? 0.6 : -0.6; }
  }
  // iOS Safari: start a silent <audio> element inside the gesture so the page uses the "playback"
  // audio session (WebAudio alone can stay silent when the ring/silent switch is on in some iOS versions).
  let silentEl = null;
  function unlockHtmlAudio() {
    try {
      if (!silentEl) {
        silentEl = new Audio("data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==");
        silentEl.setAttribute("playsinline", ""); silentEl.preload = "auto"; silentEl.loop = true; silentEl.volume = 0.01;
      }
      const p = silentEl.play(); if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  function unlock() {
    init();
    unlockHtmlAudio();
    if (!ctx) return;
    if (ctx.state !== "running") { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
    // play a 1-sample silent buffer: fully unlocks the output on iOS
    try { const b = ctx.createBuffer(1, 1, 22050); const src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(0); } catch (e) {}
    unlocked = true;
  }
  const now = () => ctx.currentTime;

  // pulse/triangle tone with optional pitch slide
  function tone(o) {
    if (!ctx || muted) return;
    const t0 = now() + (o.delay || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || "square";
    osc.frequency.setValueAtTime(o.f0, t0);
    if (o.f1) { if (o.exp === false) osc.frequency.linearRampToValueAtTime(o.f1, t0 + o.dur); else osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + o.dur); }
    const g = ctx.createGain();
    const v = o.vol == null ? 0.25 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(v, t0 + 0.005);
    if (o.hold) g.gain.setValueAtTime(v, t0 + o.dur * o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t0); osc.stop(t0 + o.dur + 0.02);
  }
  function noise(o) {
    if (!ctx || muted) return;
    const t0 = now() + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    src.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter(); f.type = o.filter || "bandpass"; f.frequency.value = o.freq || 2000; f.Q.value = o.q || 0.8;
    if (o.freq1) f.frequency.exponentialRampToValueAtTime(o.freq1, t0 + o.dur);
    const g = ctx.createGain(); const v = o.vol == null ? 0.4 : o.vol;
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    src.start(t0); src.stop(t0 + o.dur + 0.02);
  }
  const N = { C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77,
    C6: 1046.5, D6: 1174.66, E6: 1318.5, G6: 1567.98, A6: 1760 };

  const api = {
    unlock,
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 1; if (htmlAudio) htmlAudio.muted = m; },
    get ctx() { return ctx; },

    arrow() { tone({ f0: 1400, f1: 500, dur: 0.11, vol: 0.31 }); tone({ type: "triangle", f0: 700, f1: 250, dur: 0.1, vol: 0.35 }); },
    blast() { tone({ f0: 300, f1: 1200, dur: 0.16, vol: 0.35 }); tone({ type: "sawtooth", f0: 150, f1: 600, dur: 0.18, vol: 0.17 }); noise({ dur: 0.12, freq: 3000, vol: 0.28 }); },
    gun() { // rata-tat-tat
      for (let i = 0; i < 3; i++) { noise({ delay: i * 0.07, dur: 0.05, freq: 1800, rate: 1.6, vol: 0.77, filter: "highpass" }); tone({ delay: i * 0.07, f0: 220, f1: 90, dur: 0.05, vol: 0.25 }); }
    },
    flap() { [660, 880, 1100].forEach((f, i) => tone({ delay: i * 0.045, f0: f, dur: 0.08, vol: 0.40 })); noise({ dur: 0.12, freq: 900, vol: 0.24 }); },
    shroud() { [N.C5, N.E5, N.G5, N.C6, N.G6].forEach((f, i) => tone({ delay: i * 0.06, f0: f, dur: 0.18, vol: 0.25 })); },
    potion() { [N.G4, N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone({ delay: i * 0.07, f0: f, dur: 0.14, vol: 0.28, type: "square" })); },
    hit() { noise({ dur: 0.10, freq: 2400, freq1: 600, vol: 0.90 }); tone({ f0: 520, f1: 160, dur: 0.10, vol: 0.40 }); },
    kill() { noise({ dur: 0.22, freq: 1800, freq1: 200, vol: 0.77 }); tone({ f0: 700, f1: 120, dur: 0.22, vol: 0.28 }); },
    hurt() { tone({ type: "sawtooth", f0: 300, f1: 80, dur: 0.3, vol: 0.39 }); noise({ dur: 0.25, freq: 700, vol: 0.49 }); },
    pickup() { tone({ f0: N.B5, dur: 0.07, vol: 0.28 }); tone({ f0: N.E6, dur: 0.16, vol: 0.28, delay: 0.07 }); },
    fanfare() { const seq = [[N.G4, 0], [N.C5, 0.1], [N.E5, 0.2], [N.G5, 0.3], [N.E5, 0.42], [N.G5, 0.5]]; seq.forEach(([f, d]) => { tone({ delay: d, f0: f, dur: d > 0.45 ? 0.5 : 0.12, vol: 0.31 }); tone({ delay: d, type: "triangle", f0: f / 2, dur: 0.14, vol: 0.42 }); }); },
    roar() { tone({ type: "sawtooth", f0: 90, f1: 55, dur: 0.9, vol: 0.49 }); tone({ type: "square", f0: 140, f1: 70, dur: 0.8, vol: 0.21 }); noise({ dur: 0.9, freq: 500, freq1: 150, vol: 0.70 }); },
    fire() { noise({ dur: 0.35, freq: 1200, freq1: 300, vol: 0.42 }); },
    clear() { const seq = [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6]; seq.forEach((f, i) => { tone({ delay: i * 0.11, f0: f, dur: i === 5 ? 0.6 : 0.12, vol: 0.31 }); tone({ delay: i * 0.11, type: "triangle", f0: f / 2, dur: 0.14, vol: 0.42 }); }); },
    gameover() { const seq = [N.E5, N.D5, N.C5, N.B4, N.A4, N.E4]; seq.forEach((f, i) => { tone({ delay: i * 0.16, f0: f, dur: i === 5 ? 0.7 : 0.17, vol: 0.31, type: "triangle" }); tone({ delay: i * 0.16, f0: f / 2, dur: 0.17, vol: 0.17 }); }); },
    select() { tone({ f0: N.E5, dur: 0.05, vol: 0.25 }); tone({ f0: N.A5, dur: 0.08, vol: 0.25, delay: 0.05 }); },
    start() { [N.C5, N.G5, N.C6].forEach((f, i) => tone({ delay: i * 0.06, f0: f, dur: 0.1, vol: 0.28 })); },
    checkpoint() { [N.C5, N.G5, N.C6, N.E6].forEach((f, i) => tone({ delay: i * 0.07, f0: f, dur: i === 3 ? 0.3 : 0.09, vol: 0.32 })); tone({ type: "triangle", delay: 0.21, f0: N.C5, dur: 0.3, vol: 0.35 }); },
    gate() { tone({ type: "square", f0: 180, f1: 320, dur: 0.18, vol: 0.3 }); tone({ f0: N.G5, f1: N.C6, dur: 0.14, vol: 0.26, delay: 0.12 }); },
    wingWarn() { tone({ type: "square", f0: 1250, f1: 1150, dur: 0.06, vol: 0.30 }); },
    deny() { tone({ f0: 160, f1: 110, dur: 0.18, vol: 0.31 }); },
    splash() { noise({ dur: 0.25, freq: 900, freq1: 300, vol: 0.42 }); },
    bossHit() { noise({ dur: 0.12, freq: 1200, freq1: 300, vol: 0.70 }); tone({ f0: 200, f1: 80, dur: 0.12, vol: 0.35 }); },
  };

  // ---------------- MUSIC ----------------
  // Suno MP3s: probed through a generated manifest (assets/music-manifest.js) so missing files never 404.
  const files = (window.GQ_MUSIC_FILES || []);
  let htmlAudio = null, currentTrack = null, mp3Tracks = {};
  let chipTimer = null, chipStep = 0, chipNext = 0, chipSong = null, musicWanted = null, mp3Mode = false;

  async function tryLoadMp3(name) {
    if (!files.includes(name)) return null;
    try {
      const res = await fetch("./assets/" + name);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      init();
      if (!ctx) return null;
      const ab = await ctx.decodeAudioData(buf);
      normalize(ab);
      return ab;
    } catch (e) { return null; }
  }
  // even out Suno track loudness so SFX always sit clearly on top (target RMS ~0.16)
  function normalize(ab) {
    let sum = 0, n = 0;
    for (let c = 0; c < ab.numberOfChannels; c++) { const d = ab.getChannelData(c); for (let i = 0; i < d.length; i += 4) { sum += d[i] * d[i]; n++; } }
    const rms = Math.sqrt(sum / Math.max(1, n));
    if (!rms) return;
    let k = 0.16 / rms; k = Math.max(0.4, Math.min(2.0, k));
    for (let c = 0; c < ab.numberOfChannels; c++) { const d = ab.getChannelData(c); for (let i = 0; i < d.length; i++) { d[i] = Math.tanh(d[i] * k); } }
  }
  let mp3Source = null, mp3Gain = null, mp3Playing = null, mp3StartedAt = 0, mp3Loops = 0;
  function playBufferLoop(buf, name) {
    stopMp3();
    mp3Playing = name; mp3StartedAt = ctx.currentTime; mp3Loops = 0;
    mp3Source = ctx.createBufferSource(); mp3Source.buffer = buf; mp3Source.loop = true;
    mp3Gain = ctx.createGain(); mp3Gain.gain.value = 1.0;
    mp3Source.connect(mp3Gain); mp3Gain.connect(musicBus);
    mp3Source.start();
  }
  function stopMp3() { if (mp3Source) { try { mp3Source.stop(); } catch (e) {} mp3Source = null; } mp3Playing = null; }

  // chiptune songs: 16th-note steps
  const SONGS = {
    title: { bpm: 150, lead: "E5 . G5 . B5 . G5 . A5 . G5 . E5 . D5 . E5 . . . D5 . E5 . G5 . E5 . D5 . B4 . D5 . . .", bass: "E3 . E3 . B3 . B3 . A3 . A3 . B3 . B3 . C4 . C4 . G3 . G3 . A3 . A3 . B3 . B3 ." },
    field: { bpm: 168, lead: "A4 A4 C5 E5 . E5 D5 C5 D5 . E5 . C5 . A4 . G4 G4 B4 D5 . D5 C5 B4 C5 . D5 . B4 . G4 . A4 C5 E5 A5 . G5 E5 G5 . E5 D5 C5 . D5 E5 . F5 E5 D5 C5 B4 . G4 . A4 . . .",
             bass: "A3 . E3 . A3 . E3 . A3 . E3 . A3 . E3 . G3 . D3 . G3 . D3 . G3 . D3 . G3 . D3 . A3 . E3 . A3 . E3 . C4 . G3 . C4 . G3 . F3 . C3 . G3 . E3 . A3 . E3 . A3 . . ." },
    castle: { bpm: 156, lead: "D5 . F5 . A5 . F5 . E5 . D5 . C5 . D5 . A4 . C5 . E5 . C5 . D5 . E5 . F5 . . . G5 . F5 . E5 . D5 . C5 . D5 . E5 . C5 . D5 . . . A4 . . . D5 . . .",
              bass: "D3 . D3 . A3 . A3 . G3 . G3 . A3 . A3 . F3 . F3 . C4 . C4 . A3 . A3 . D3 . D3 . G3 . G3 . D3 . D3 . A3 . A3 . F3 . F3 . G3 . G3 . A3 . A3 . D3 . D3 ." },
    pit: { bpm: 140, lead: "E5 . . Eb5 . . E5 . B4 . . C5 . . B4 . E5 . . Eb5 . . F5 . E5 . D5 . C5 . B4 . A4 . . Bb4 . . A4 . E5 . . D5 . . C5 . B4 . . . E4 . . .",
           bass: "E3 E3 E3 E3 Eb3 Eb3 Eb3 Eb3 E3 E3 E3 E3 B2 B2 B2 B2 A2 A2 A2 A2 Bb2 Bb2 Bb2 Bb2 E3 E3 D3 D3 C3 C3 B2 B2" },
    boss: { bpm: 184, lead: "A4 A4 C5 A4 Eb5 A4 C5 A4 D5 A4 C5 A4 Eb5 D5 C5 B4 A4 A4 C5 A4 Eb5 A4 C5 A4 E5 Eb5 D5 C5 B4 C5 D5 Eb5",
            bass: "A2 A2 A3 A2 A2 A2 A3 A2 G2 G2 G3 G2 G2 G2 G3 G2 F2 F2 F3 F2 F2 F2 F3 F2 E2 E2 E3 E2 Eb2 Eb2 Eb3 Eb2" },
  };
  const FLAT = { Eb5: 622.25, Eb3: 155.56, Bb4: 466.16, Bb2: 116.54, Eb2: 77.78 };
  const freq = (n) => FLAT[n] || N[n] || 0;

  function chipStart(songName) {
    chipStop();
    chipSong = SONGS[songName] || SONGS.field;
    chipSong._lead = chipSong.lead.split(/\s+/); chipSong._bass = chipSong.bass.split(/\s+/);
    chipStep = 0; chipNext = now() + 0.05;
    chipTimer = setInterval(chipSchedule, 40);
  }
  function chipStop() { if (chipTimer) { clearInterval(chipTimer); chipTimer = null; } }
  function chipSchedule() {
    if (!ctx || !chipSong) return;
    const spb = 60 / chipSong.bpm / 4;
    while (chipNext < now() + 0.2) {
      const L = chipSong._lead, B = chipSong._bass;
      const ln = L[chipStep % L.length], bn = B[chipStep % B.length];
      const delay = Math.max(0, chipNext - now());
      if (ln && ln !== "." && freq(ln)) tone({ delay, f0: freq(ln), dur: spb * 0.9, vol: 0.16, bus: musicBus, type: "square" });
      if (bn && bn !== "." && freq(bn)) tone({ delay, f0: freq(bn), dur: spb * 0.95, vol: 0.32, bus: musicBus, type: "triangle" });
      if (chipStep % 2 === 1) noise({ delay, dur: 0.03, freq: 6000, filter: "highpass", vol: 0.06, bus: musicBus });
      else if (chipStep % 4 === 2) noise({ delay, dur: 0.06, freq: 1800, vol: 0.08, bus: musicBus });
      chipNext += spb; chipStep++;
    }
  }

  // track: "title" | "field" | "castle" | "pit" | "boss" | null (stop)
  api.music = async function (track) {
    if (musicWanted === track) return;
    musicWanted = track;
    chipStop(); stopMp3();
    if (!track) return;
    init(); if (!ctx) return;
    const mp3Name = (track === "boss") ? "music-boss.mp3" : "music-theme.mp3";
    let buf = mp3Tracks[mp3Name];
    if (buf === undefined) { buf = await tryLoadMp3(mp3Name); if (!buf && mp3Name === "music-boss.mp3") buf = await tryLoadMp3("music-theme.mp3") || null; mp3Tracks[mp3Name] = buf; }
    if (musicWanted !== track) return;
    if (buf) { mp3Mode = true; playBufferLoop(buf, mp3Name); }
    else { mp3Mode = false; mp3Playing = null; chipStart(track === "boss" ? "boss" : track); }
  };
  api.musicInfo = () => {
    const dur = mp3Source && mp3Source.buffer ? mp3Source.buffer.duration : 0;
    const el = mp3Source ? ctx.currentTime - mp3StartedAt : 0;
    return { wanted: musicWanted, mp3: mp3Mode, chip: !!chipTimer, files, file: mp3Mode ? mp3Playing : null,
      ctxState: ctx ? ctx.state : "none", duration: +dur.toFixed(2), position: dur ? +(el % dur).toFixed(2) : 0,
      loops: dur ? Math.floor(el / dur) : 0, musicVol: musicBus ? musicBus.gain.value : null, sfxVol: sfxBus ? sfxBus.gain.value : null, muted };
  };
  return api;
})();
