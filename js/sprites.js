// Gribbler's Quest IV - hand-made 8-bit pixel art (NES/GBC style)
"use strict";
const PAL = {
  K: "#0c0c14", W: "#fcfcfc", S: "#fcbc8c", s: "#c87848", H: "#f8d030", h: "#b07810",
  P: "#f878b8", p: "#b82878", B: "#3cbcfc", b: "#0058f8", N: "#1c2c8c",
  G: "#58d854", g: "#0c7c1c", d: "#084c10", L: "#b8f818", E: "#58a838",
  R: "#f83800", r: "#a81000", O: "#fc9838", o: "#d06810", Y: "#fce0a0",
  U: "#a858f8", u: "#6818b0", V: "#3c1068", M: "#8c5028", m: "#5c3010",
  A: "#bcbcbc", a: "#7c7c7c", Z: "#3c3c4c", C: "#78d8f8", c: "#2090d0",
  T: "#f8b8f8", I: "#d8d8e8", F: "#fc7460", Q: "#fff8b0", y: "#f8e870",
};

function makeSprite(rows, pal, flip) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d");
  const P = Object.assign({}, PAL, pal || {});
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      g.fillStyle = P[ch] || "#ff00ff";
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  }
  cv.w = w; cv.h = h;
  return cv;
}
function recolor(rows, map) { return rows.map((r) => r.replace(/./g, (ch) => map[ch] || ch)); }

const SPR = {}; // name -> canvas
function outlineSprite(src, color) {
  const cv = document.createElement("canvas"); cv.width = src.w + 2; cv.height = src.h + 2;
  const g = cv.getContext("2d");
  const sil = document.createElement("canvas"); sil.width = src.w; sil.height = src.h;
  const sg = sil.getContext("2d"); sg.drawImage(src, 0, 0); sg.globalCompositeOperation = "source-in"; sg.fillStyle = color; sg.fillRect(0, 0, src.w, src.h);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2]]) g.drawImage(sil, dx, dy);
  g.drawImage(src, 1, 1);
  cv.w = cv.width; cv.h = cv.height; return cv;
}
const RAW = {};

// ---------------- PLAYER: FAIRY ----------------
RAW.fairy_d0 = [
  "....KKKKKK......",
  "...KHHHHHHK.....",
  "..KHHHHHHHHK....",
  ".CBKHHHHHHKBBC..",
  "CBBKSSSSSSKBBC..",
  "CWBKSKSSKSKBBWC.",
  ".CBKSSSSSSKBBC..",
  ".CB.KSSSSK.BBC..",
  "CBBKPPPPPPKBBC..",
  "CWBKPWPPWPKBBWC.",
  ".CBKPPPPPPKBBC..",
  "..CKPPPPPPKC....",
  "....KPPPPK......",
  "....KSKKSK......",
  "....KKK.KKK.....",
  "................",
];
RAW.fairy_d1 = [
  "................",
  "....KKKKKK......",
  "...KHHHHHHK.....",
  "..KHHHHHHHHK....",
  ".CBKHHHHHHK.BC..",
  "CCBKSSSSSSKBCC..",
  "CWBKSKSSKSKBWC..",
  ".CBKSSSSSSKBC...",
  "CBB.KSSSSK.BBC..",
  "CW.KPPPPPPK.WC..",
  "..KPPPPPPPPK....",
  ".CBKPPPPPPKBC...",
  "CBBKPPPPPPKBBC..",
  "....KSKKSK......",
  "...KKK..KKK.....",
  "................",
];
RAW.fairy_u0 = [
  "....KKKKKK......",
  "...KHHHHHHK.....",
  "..KHHHHHHHHK....",
  ".CBKHHHHHHKBBC..",
  "CBBKHHHHHHKBBC..",
  "CWBKHHHHHHKBBWC.",
  ".CBKHHHHHHKBBC..",
  ".CB.KHHHHK.BBC..",
  "CBBKPPPPPPKBBC..",
  "CWBKPPPPPPKBBWC.",
  ".CBKPPPPPPKBBC..",
  "..CKPPPPPPKC....",
  "....KPPPPK......",
  "....KSKKSK......",
  "....KKK.KKK.....",
  "................",
];
RAW.fairy_u1 = [
  "................",
  "....KKKKKK......",
  "...KHHHHHHK.....",
  "..KHHHHHHHHK....",
  ".CBKHHHHHHK.BC..",
  "CCBKHHHHHHKBCC..",
  "CWBKHHHHHHKBWC..",
  ".CBKHHHHHHKBC...",
  "CBB.KHHHHK.BBC..",
  "CW.KPPPPPPK.WC..",
  "..KPPPPPPPPK....",
  ".CBKPPPPPPKBC...",
  "CBBKPPPPPPKBBC..",
  "....KSKKSK......",
  "...KKK..KKK.....",
  "................",
];
RAW.fairy_s0 = [
  "................",
  ".....KKKKK......",
  "....KHHHHHK.....",
  "...KHHHHHHHKK...",
  "..CBKHHHHHHHK...",
  ".CBBKSSSSSSSK...",
  ".CWBKSSKSSSSK...",
  "..CBKSSSSSSK....",
  "..CB.KSSSSK.....",
  ".CBBKPPPPPPK....",
  ".CWBKPPPPPPK....",
  "..CBKPPPPPPK....",
  "...CKPPPPPPK....",
  ".....KSSKSK.....",
  ".....KKK.KKK....",
  "................",
];
RAW.fairy_s1 = [
  "................",
  ".....KKKKK......",
  "....KHHHHHK.....",
  "...KHHHHHHHKK...",
  "..KHHHHHHHHK....",
  ".CBKSSSSSSSK....",
  "CBBKSSKSSSSK....",
  "CWBKSSSSSSK.....",
  ".CBKSKSSSK......",
  ".CBBKPPPPPPK....",
  "..CBKPPPPPPPK...",
  "..CCKPPPPPPK....",
  "...CKPPPPPPK....",
  "....KSK.KSK.....",
  "...KKK...KKK....",
  "................",
];

// ---------------- PLAYER: ELF ----------------
const ELF_PAL = { P: "#3c78d8", p: "#1c3c90" };
RAW.elf_d0 = [
  ".......KK.......",
  "......KGGK......",
  ".....KGGGGK.....",
  "....KGGGGGGK....",
  "...KKKKKKKKKK...",
  "..KHHSSSSSSHHK..",
  ".KH.KSKSSKSK.HK.",
  "....KSSSSSSK....",
  ".....KSSSSK.KK..",
  "...KKGGGGGGKZaK.",
  "..KSKGGLLGGKZZK.",
  "..KSKGGGGGGKKK..",
  "...KKGGGGGGK....",
  "....KMmKKmMK....",
  "....KKK.KKK.....",
  "................",
];
RAW.elf_d1 = [
  ".......KK.......",
  "......KGGK......",
  ".....KGGGGK.....",
  "....KGGGGGGK....",
  "...KKKKKKKKKK...",
  "..KHHSSSSSSHHK..",
  ".KH.KSKSSKSK.HK.",
  "....KSSSSSSK....",
  ".....KSSSSK.KK..",
  "...KKGGGGGGKZaK.",
  "..KSKGGLLGGKZZK.",
  "..KSKGGGGGGKKK..",
  "...KKGGGGGGK....",
  "...KMmK..KmMK...",
  "...KKK....KKK...",
  "................",
];
RAW.elf_u0 = [
  ".......KK.......",
  "......KGGK......",
  ".....KGGGGK.....",
  "....KGGGGGGK....",
  "...KKKKKKKKKK...",
  "..KHHHHHHHHHHK..",
  ".KH.KHHHHHHK.HK.",
  "....KHHHHHHK....",
  ".....KHHHHK.....",
  "...KKGGGGGGKK...",
  "..KSKGGGGGGKSK..",
  "..KSKGGGGGGKaK..",
  "...KKGGGGGGKZK..",
  "....KMmKKmMKZK..",
  "....KKK.KKK.KK..",
  "................",
];
RAW.elf_s0 = [
  "................",
  "........KK......",
  ".......KGGK.....",
  "......KGGGGK....",
  ".....KGGGGGGK...",
  "....KKKKKKKKKK..",
  "...KHHHSSSSSSK..",
  "..KH.KSSKSSSSK..",
  "...K.KSSSSSSK...",
  ".....KSSSSK.....",
  "....KGGGGGGKKKK.",
  "...KSGGGLGGKZaK.",
  "...KKGGGGGGKZZK.",
  "....KGGGGGGK....",
  "....KMmKKMmK....",
  "....KKK..KKK....",
];
RAW.elf_s1 = [
  "................",
  "........KK......",
  ".......KGGK.....",
  "......KGGGGK....",
  ".....KGGGGGGK...",
  "....KKKKKKKKKK..",
  "...KHHHSSSSSSK..",
  "..KH.KSSKSSSSK..",
  "...K.KSSSSSSK...",
  ".....KSSSSK.....",
  "....KGGGGGGKKKK.",
  "...KSGGGLGGKZaK.",
  "...KKGGGGGGKZZK.",
  "....KGGGGGGK....",
  "...KMmK..KMmK...",
  "...KKK....KKK...",
];

// ---------------- PLAYER: GRIBBLER ----------------
RAW.grib_d0 = [
  "..KK........KK..",
  ".KWWK......KWWK.",
  ".KWWWK....KWWWK.",
  "..KUUUKKKKUUUK..",
  "..KUUUUUUUUUUK..",
  ".KUUUUUUUUUUUUK.",
  ".KUWKUUUUUUKWUK.",
  ".KUKKUUUUUUKKUK.",
  ".KUUUUUUUUUUUUK.",
  ".KUWKWKWKWKWKUK.",
  "..KUUUUUUUUUUK..",
  ".KUuUUUUUUUUuUK.",
  "KUUKUUuuuuUUKUUK",
  "KUuKUUUUUUUUKuUK",
  ".KK.KUU..UUK.KK.",
  "....KKK..KKK....",
];
RAW.grib_d1 = [
  "..KK........KK..",
  ".KWWK......KWWK.",
  ".KWWWK....KWWWK.",
  "..KUUUKKKKUUUK..",
  "..KUUUUUUUUUUK..",
  ".KUUUUUUUUUUUUK.",
  ".KUWKUUUUUUKWUK.",
  ".KUKKUUUUUUKKUK.",
  ".KUUUUUUUUUUUUK.",
  ".KUWKWKWKWKWKUK.",
  "..KUUUUUUUUUUK..",
  "KUUuUUUUUUUUuUUK",
  "KUuKUUuuuuUUKUUK",
  ".KK.UUUUUUUU.KK.",
  "...KUU....UUK...",
  "...KKK....KKK...",
];
RAW.grib_u0 = [
  "..KK........KK..",
  ".KWWK......KWWK.",
  ".KWWWK....KWWWK.",
  "..KUUUKKKKUUUK..",
  "..KUUUUUUUUUUK..",
  ".KUUUUUUUUUUUUK.",
  ".KUUUUUUUUUUUUK.",
  ".KUUuUUUUUUuUUK.",
  ".KUUUUUUUUUUUUK.",
  ".KUuUUUUUUUUuUK.",
  "..KUUUUUUUUUUK..",
  ".KUuUUUUUUUUuUK.",
  "KUUKUUuuuuUUKUUK",
  "KUuKUUUUUUUUKuUK",
  ".KK.KUU..UUK.KK.",
  "....KKK..KKK....",
];
RAW.grib_s0 = [
  "................",
  ".....KK.....KK..",
  "....KWWK...KWWK.",
  "....KWWKKKKWWK..",
  "...KUUUUUUUUUUK.",
  "..KUUUUUUUUUUUUK",
  "..KUUUUKWUUUUUUK",
  "..KUUUUKKUUUUUUK",
  "VVKUUUUUUUUUUWWK",
  ".VKUUUUUUUUUUKWK",
  "..KUUUUUUUUUUUK.",
  "..KUuUUUUUUUuUK.",
  ".KUUKUUuuuUUUUK.",
  ".KUuKUUUUUUUKuUK",
  "..KK.KUU.KUUKKK.",
  ".....KKK..KKK...",
];

// ---------------- ENEMY: GUN-TOTING ELF ----------------
const GUNELF = { G: "#d84838", g: "#8c1818", L: "#f8d030", E: "#f87858" };
RAW.gunelf_d0 = recolor(RAW.elf_d0, {});
RAW.gunelf_d1 = recolor(RAW.elf_d1, {});
// give the gun elf a bigger blunderbuss pointing at the player
RAW.gunelf_d0 = RAW.gunelf_d0.map((r, i) => i === 10 ? "..KSKGGLLGGKZZZZ" : i === 11 ? "..KSKGGGGGGKZaZK" : r);
RAW.gunelf_d1 = RAW.gunelf_d1.map((r, i) => i === 10 ? "..KSKGGLLGGKZZZZ" : i === 11 ? "..KSKGGGGGGKZaZK" : r);
RAW.gunelf_s0 = RAW.elf_s0.map((r, i) => i === 11 ? "...KSGGGLGGKZaZZ" : r);

// ---------------- ENEMY: GOBLIN ----------------
RAW.goblin_d0 = [
  "................",
  ".K............K.",
  ".EK...KKKK...KE.",
  ".EEK.KEEEEK.KEE.",
  "..EEKEEEEEEKEE..",
  "...KEEWEEWEEK...",
  "...KEEKEEKEEK...",
  "...KEEEEEEEEK...",
  "....KEWKWKEK....",
  "..KKMMMMMMMMKK..",
  ".KEKMMMmmMMKEK..",
  ".KK.MMMMMMMMKK..",
  "....MMMMMMMMK...",
  "....KmMKKmMK....",
  "....KKK..KKK....",
  "................",
];
RAW.goblin_d1 = RAW.goblin_d0.map((r, i) => i === 13 ? "...KmMK..KmMK..." : i === 14 ? "...KKK....KKK..." : r);

// ---------------- ENEMY: BEETLE ----------------
RAW.beetle_d0 = [
  "................",
  "..K..........K..",
  "...K........K...",
  "....KKKKKKKK....",
  "...KZZZZZZZZK...",
  "..KZBBZZZZBBZK..",
  ".KZZZZKZZKZZZZK.",
  ".KZbZZZZZZZZbZK.",
  "K.KZZZKZZKZZZK.K",
  "..KZbZZZZZZbZK..",
  ".K.KZZKZZKZZK.K.",
  "...KZZZZZZZZK...",
  "....KKKKKKKK....",
  "...K...KK...K...",
  "................",
  "................",
];
RAW.beetle_d1 = RAW.beetle_d0.map((r, i) => i === 13 ? "..K....KK....K.." : r);
RAW.spark = [
  "..Q..",
  "QYQYQ",
  ".YBY.",
  "QYQYQ",
  "..Q..",
];

// ---------------- ENEMY: FIRE IMP ----------------
RAW.imp_d0 = [
  "......KK........",
  ".....KRRK.......",
  "....KRRRRK..K...",
  ".K..KRHHHHRKOK..",
  "KRK.KRHKHKHRKROK",
  ".KRKKRRRRRRKKOK.",
  "..KKRRRRRRRRKOK.",
  "...KRRWKWRRK.K..",
  "...KRRRRRRRK....",
  "..KRrRRRRRRrK...",
  ".KRKrRRRRRRrKRK.",
  "..KKRRrrrrRRKK..",
  "...KRRRRRRRRK...",
  "....KrRKKrRK....",
  "....KKK..KKK....",
  "................",
];
RAW.imp_d1 = RAW.imp_d0.map((r, i) => i === 0 ? "........KK......" : i === 1 ? ".......KRRK....." : i === 13 ? "...KrRK..KrRK..." : i === 14 ? "...KKK....KKK..." : r);

// ---------------- DRAGON BOSS (facing the player) 48x44 ----------------
RAW.dragon = [
  "....KK....................................KK....",
  "...KRRK..................................KRRK...",
  "...KRRRK............KKKKKKKK............KRRRK...",
  "....KRRK.........KKKRRRRRRRRKKK.........KRRK....",
  "....KRRRK......KKRRRRRRRRRRRRRRKK......KRRRK....",
  ".....KRRRK...KKRRRRRRRRRRRRRRRRRRKK...KRRRK.....",
  ".....KRRRRKKKRRRRRRRRRRRRRRRRRRRRRRKKKRRRRK......",
  "......KRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRK.......",
  "..KKKK.KRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRK.KKKK..",
  ".KRrRRKKRRRRRRRKRRRRRRRRRRRRRRKRRRRRRRRRKKRRrRK.",
  ".KRrrRRKRRRRRRKRRRRRRRRRRRRRRRRKRRRRRRRRKRrrRRK.",
  "KRrrrRRKRRRRRKRRRRRRRRRRRRRRRRRRKRRRRRRRKRrrrRK.",
  "KRrrrRRKRRRRKRRRKKKKRRRRRRKKKKRRRKRRRRRRKRrrrRK.",
  "KRrrRRRKRRRRKRRKHHHHKRRRRKHHHHKRRKRRRRRRKRrrrRK.",
  ".KRrRRRKRRRRKRKHKKWWHKRRKHWKKHKRKRRRRRRRKRRRrRK.",
  ".KRRRRRKRRRRKRKHKWKWHKRRKHWKWHKRKRRRRRRRKRRRRRK.",
  "..KRRRRKRRRRKRRKHHHHKRRRRKHHHHKRRKRRRRRRKRRRRK..",
  "..KRRRK.KRRRKRRRKKKKRRRRRRKKKKRRRKRRRRK.KRRRK...",
  "...KKK..KRRRKRRRRRRRRRRRRRRRRRRRRKRRRK...KKK....",
  "........KRRRRKRRRRRRRRRRRRRRRRRRKRRRRK..........",
  ".........KRRRRKRRRKRRRRRRRRKRRRKRRRRK...........",
  "..........KRRRRKRRKKRRRRRRKKRRKRRRRK............",
  "...........KRRRRKRRRRRRRRRRRRKRRRRK.............",
  "..........KKRRRRRKRRRKKKKRRRKRRRRRKK............",
  ".........KRRKRRRRRKRRRRRRRRKRRRRRKRRK...........",
  ".........KRRKKRRRRRRRRRRRRRRRRRRKKRRK...........",
  ".........KRRRKRRROOOOOOOOOOOORRKRRRRK...........",
  "..........KKKRRROOWWWWWWWWOOORRRKKK.............",
  "............KRROOWWWWWWWWWWWOORRK...............",
  "............KRROWWKKWWWWKKWWWORRK...............",
  "............KRROOWWWWWWWWWWWOORRK...............",
  ".............KRRROOOOWWWWOOOORRRK...............",
  ".............KRRRRROOOOOOOORRRRRK...............",
  "..............KKRRRRRRRRRRRRRRKK................",
  "................KKKRRRRRRRRKKK..................",
  "....KKKKKKKKKKKKKKKRRRRRRRRKKKKKKKKKKKKKK.......",
  "..KKOOOOOOOOOOOOOOOORRRRRROOOOOOOOOOOOOOKK......",
  ".KOOOOOOOOOOOOOOOOOOORRRROOOOOOOOOOOOOOOOOK.....",
  ".KOoOOOOOoOOOOOoOOOOORRRROOOOoOOOOOoOOOOOoOK....",
  ".KOOOOOOOOOOOOOOOOOOORRRROOOOOOOOOOOOOOOOOOK....",
  "..KOOOOOOOOOOOOOOOOORRRRRROOOOOOOOOOOOOOOOK.....",
  "...KKOOOOOOOOOOOOOORRRRRRRROOOOOOOOOOOOOKK......",
  ".....KKKKOOOOOOOOKKRRRRRRRRKKOOOOOOOOKKK........",
  ".........KKKKKKKK..KKKKKKKK..KKKKKKKK...........",
];


// ---------------- PICKUPS ----------------
RAW.arrows = [
  "......KWK.......",
  ".....KWOWK......",
  "....K.KOK.K.....",
  "......KOK.......",
  "..KWK.KOK..KWK..",
  ".KWOWKKOK.KWOWK.",
  "K.KOK.KOK.KOK.K.",
  "..KOK.KOK.KOK...",
  "..KOK.KOK.KOK...",
  "..KOKKKOKKKOK...",
  "..KMMMMMMMMMK...",
  "..KMmMMMMMmMK...",
  "..KMMMMMMMMMK...",
  "..KMmMMMMMmMK...",
  "..KKKKKKKKKKK...",
  "................",
];
RAW.potion = [
  "......KKKK......",
  "......KmmK......",
  "......KWWK......",
  ".....KKWWKK.....",
  ".....KWWWWK.....",
  "....KWWWWWWK....",
  "...KWPPPPPPWK...",
  "...KWPPWWPPPK...",
  "...KPPPPPPPPK...",
  "...KPPWPPPPPK...",
  "...KPPPPPPPPK...",
  "....KPPPPPPK....",
  ".....KKKKKK.....",
  "................",
  "................",
  "................",
];
RAW.wings = [
  "................",
  "..KKK......KKK..",
  ".KCCCK....KCCCK.",
  "KCWCWCK..KCWCCK.",
  "KCWCCWCKKCWCCWCK",
  "KCCWCCWCCWCCWCCK",
  ".KCCWCCWWCCWCCK.",
  ".KcCCWCCCCWCCCK.",
  "..KcCCWCCWCCCK..",
  "...KcCCWWCCCK...",
  "....KcCCCCCK....",
  ".....KcCCCK.....",
  "......KCCK......",
  ".......KK.......",
  "................",
  "................",
];
RAW.shroud = [
  ".....KKKKKK.....",
  "...KKUUUUUUKK...",
  "..KUUUUTTUUUUK..",
  ".KUUUT....TUUUK.",
  ".KUUT.KKKK.TUUK.",
  "KUUT.KuuuuK.TUUK",
  "KUUTKuuUUuUKTUUK",
  "KUUTKuUUUUuKTUUK",
  "KUUTuUUUUUUuTUUK",
  ".KUUuUUUUUUuUUK.",
  ".KUUUuUUUUuUUUK.",
  "..KUUUuuuuUUUK..",
  "...KKUUUUUUKK...",
  ".....KKKKKK.....",
  "................",
  "................",
];
RAW.key = [
  "................",
  ".....KKKK.......",
  "....KHHHHK......",
  "...KHHKKHHK.....",
  "...KHK..KHK.....",
  "...KHHKKHHK.....",
  "....KHHHHK......",
  ".....KHHKKKKK...",
  ".....KHHHHHHHK..",
  ".....KHHKKHHKK..",
  ".....KHHK.KHHK..",
  ".....KKKK.KKKK..",
  "................",
  "................",
  "................",
  "................",
];
RAW.tooth = [
  "................",
  "..KKKKKKKKKKK...",
  ".KWWWWWWWWWWWK..",
  ".KWWWWWWWWWWWK..",
  "..KWWWWWWWWWK...",
  "..KWWWWWWWWK....",
  "...KWWWWWWK.....",
  "...KWWWWWWK.....",
  "....KWWWWK......",
  "....KWWWWK......",
  ".....KWWK.......",
  ".....KWWK.......",
  "......KK........",
  "................",
  "................",
  "................",
];
RAW.heart_full = [
  ".KKK..KKK.",
  "KRRRKKRRRK",
  "KRWRRRRRRK",
  "KRRRRRRRRK",
  ".KRRRRRRK.",
  "..KRRRRK..",
  "...KRRK...",
  "....KK....",
];
RAW.heart_half = [
  ".KKK..KKK.",
  "KRRRKKaaaK",
  "KRWRRRaaaK",
  "KRRRRRaaaK",
  ".KRRRRaaK.",
  "..KRRRaK..",
  "...KRaK...",
  "....KK....",
];
RAW.heart_empty = [
  ".KKK..KKK.",
  "KaaaKKaaaK",
  "KaaaaaaaaK",
  "KaaaaaaaaK",
  ".KaaaaaaK.",
  "..KaaaaK..",
  "...KaaK...",
  "....KK....",
];
RAW.heart_pickup = [
  "..KKK..KKK..",
  ".KRRRKKRRRK.",
  "KRRWRRRRRRRK",
  "KRRRRRRRRRRK",
  ".KRRRRRRRRK.",
  "..KRRRRRRK..",
  "...KRRRRK...",
  "....KRRK....",
  ".....KK.....",
];

// ---------------- PROJECTILES ----------------
RAW.arrow_u = [
  "..KK..",
  ".KWWK.",
  "KWYYWK",
  "KKYYKK",
  ".KMMK.",
  ".KMMK.",
  ".KMMK.",
  "KPMMK.",
  "KPPMK.",
  ".KPPK.",
];
RAW.arrow_d = RAW.arrow_u.slice().reverse();
RAW.bullet = [
  ".KK.",
  "KYYK",
  "KYQK",
  ".KK.",
];
RAW.fireball0 = [
  "...KKK....",
  "..KRRRK...",
  ".KROORRK..",
  "KROYYOORK.",
  "KROYQYOORK",
  ".KROYYORRK",
  "..KRROORRK",
  "...KRRRRK.",
  "....KKKK..",
  "..........",
];
RAW.fireball1 = [
  "..........",
  "...KKK....",
  "..KRRRK...",
  ".KROORRK..",
  "KROYYOORK.",
  "KROYQYORRK",
  ".KROYYORRK",
  "..KRROORRK",
  "...KRRRRK.",
  "....KKKK..",
];
RAW.blast0 = [
  "...KKKK...",
  "..KUUUUK..",
  ".KUTTTUK..",
  "KUTWWWTUK.",
  "KUTWWWTUK.",
  ".KUTTTUUK.",
  "..KUUUUK..",
  "...KKKK...",
];
RAW.ebolt = [
  ".KK.",
  "KUUK",
  "KTUK",
  ".KK.",
];

// ---------------- EFFECTS ----------------
RAW.poof0 = [
  "................",
  "................",
  "......KKKK......",
  "....KKWWWWKK....",
  "...KWWWWWWWWK...",
  "...KWWWWWWWWK...",
  "....KKWWWWKK....",
  "......KKKK......",
  "................",
  "................",
];
RAW.poof1 = [
  "..KK........KK..",
  ".KWWK..KK..KWWK.",
  ".KWWKKKWWKKKWWK.",
  "..KWWWWWWWWWWK..",
  "KKWWWWWWWWWWWWKK",
  "KWWWWWWWWWWWWWWK",
  ".KKWWWWWWWWWWKK.",
  ".KWWKKWWWWKKWWK.",
  ".KWWK..KK..KWWK.",
  "..KK........KK..",
];
RAW.poof2 = [
  "KK....KKKK....KK",
  "WWK..KWWWWK..KWW",
  ".KK.KWWKKWWK.KK.",
  "...KWWK..KWWK...",
  "KK.KWK....KWK.KK",
  "WW.KWK....KWK.WW",
  "...KWWK..KWWK...",
  ".KK.KWWKKWWK.KK.",
  "WWK..KWWWWK..KWW",
  "KK....KKKK....KK",
];
RAW.muzzle = [
  "..Q..",
  ".QYQ.",
  "QYWYQ",
  ".QYQ.",
  "..Q..",
];

// ---------------- TILES 16x16 ----------------
function grassBase(seed) {
  const rows = [];
  for (let y = 0; y < 16; y++) { let r = ""; for (let x = 0; x < 16; x++) r += "E"; rows.push(r.split("")); }
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let i = 0; i < 5; i++) { const x = rnd(14) + 1, y = rnd(14) + 1; rows[y][x] = "G"; if (rnd(2)) rows[y + 1][x] = "g"; else rows[y][x + 1] = "G"; }
  for (let i = 0; i < 3; i++) { const x = rnd(15), y = rnd(15); rows[y][x] = "g"; }
  return rows.map((r) => r.join(""));
}
RAW.grass0 = grassBase(7); RAW.grass1 = grassBase(99); RAW.grass2 = grassBase(4242);
RAW.flower = RAW.grass1.map((r, i) => {
  const a = r.split("");
  if (i === 4) { a[4] = "W"; a[5] = "P"; }
  if (i === 5) { a[3] = "P"; a[4] = "H"; a[5] = "P"; a[6] = "W"; }
  if (i === 6) { a[4] = "P"; a[5] = "W"; }
  if (i === 10) { a[11] = "W"; a[12] = "H"; }
  if (i === 11) { a[10] = "H"; a[11] = "W"; a[12] = "H"; }
  return a.join("");
});
RAW.tree = RAW.grass0.map((r, i) => {
  const T = [
    ".....KKKKKK.....",
    "...KKddddddKK...",
    "..KdggggggggdK..",
    ".KdggGGggggggdK.",
    ".KdgGGggGGgggdK.",
    "KdggGgggGGggggdK",
    "KdgggggGGgggGgdK",
    "KdggGgggggggGgdK",
    "KdGGggggGGggggdK",
    ".KdgggGGggGGgdK.",
    ".KddggggggggddK.",
    "..KKddggggddKK..",
    "....KKmMMmKK....",
    ".....KMMMmK.....",
    ".....KmMMmK.....",
    "....KKKKKKKK....",
  ];
  return T[i];
});
RAW.bush = RAW.grass2.map((r, i) => [
  "................",
  ".....KKKKK......",
  "...KKgggggKK....",
  "..KggGGgggggK...",
  ".KggGGggGGgggK..",
  ".KgGGgggGGggggK.",
  "KggggGgggggGGgK.",
  "KgggggggggggggK.",
  ".KgggGGggGGggK..",
  "..KKgggggggKK...",
  "....KKKKKKK.....",
  "................",
  "................",
  "................",
  "................",
  "................",
][i]);

// castle stone floor
function stoneFloor(seed, base, line, dot) {
  const rows = [];
  for (let y = 0; y < 16; y++) {
    let r = "";
    for (let x = 0; x < 16; x++) {
      const yy = y % 8, xx = (x + (y >= 8 ? 4 : 0)) % 8;
      r += (yy === 0 || xx === 0) ? line : base;
    }
    rows.push(r);
  }
  return rows;
}
RAW.stone = stoneFloor(1, "A", "a", "");
RAW.stone2 = RAW.stone.map((r, i) => i === 3 ? r.slice(0, 5) + "I" + r.slice(6) : i === 11 ? r.slice(0, 12) + "a" + r.slice(13) : r);
RAW.castlewall = [
  "ZZZZZZZZZZZZZZZZ",
  "ZAAAAAAAZAAAAAAZ",
  "ZAAAAAAAZAAAAAAZ",
  "ZAAAAAAAZAAAAAAZ",
  "ZaaaaaaaZaaaaaaZ",
  "ZZZZZZZZZZZZZZZZ",
  "ZAAAZAAAAAAAZAAZ",
  "ZAAAZAAAAAAAZAAZ",
  "ZAAAZAAAAAAAZAAZ",
  "ZaaaZaaaaaaaZaaZ",
  "ZZZZZZZZZZZZZZZZ",
  "ZAAAAAAAZAAAAAAZ",
  "ZAAAAAAAZAAAAAAZ",
  "ZAAAAAAAZAAAAAAZ",
  "ZaaaaaaaZaaaaaaZ",
  "KKKKKKKKKKKKKKKK",
];
RAW.castlewall_top = RAW.castlewall.map((r, i) => i === 0 ? "AAAAAAAAAAAAAAAA" : r);
RAW.hedge = RAW.tree;

// water frames
function water(frame, lava) {
  const rows = [];
  for (let y = 0; y < 16; y++) {
    let r = "";
    for (let x = 0; x < 16; x++) {
      let ch = lava ? "R" : "b";
      const ph = (x + frame * 2) % 8;
      if ((y === 3 || y === 11) && ph < 3) ch = lava ? "O" : "C";
      if ((y === 4 || y === 12) && ph >= 1 && ph < 3) ch = lava ? "O" : "B";
      if ((y === 7 || y === 15) && ((x + 4 + frame * 2) % 8) < 3) ch = lava ? "O" : "C";
      if (lava && (y === 3 || y === 11) && ph === 1) ch = "Y";
      if (lava && (y === 8) && ((x + frame) % 8) === 4) ch = "O";
      r += ch;
    }
    rows.push(r);
  }
  return rows;
}
RAW.water0 = water(0); RAW.water1 = water(1); RAW.water2 = water(2); RAW.water3 = water(3);
RAW.lava0 = water(0, true); RAW.lava1 = water(1, true); RAW.lava2 = water(2, true); RAW.lava3 = water(3, true);
RAW.bridge = [
  "mMmMmMmMmMmMmMmM",
  "mMMMMMMMMMMMMMMm",
  "mMmmmmmmmmmmmmMm",
  "mMMMMMMMMMMMMMMm",
  "mMmMmMmMmMmMmMmM",
  "mMMMMMMMMMMMMMMm",
  "mMmmmmmmmmmmmmMm",
  "mMMMMMMMMMMMMMMm",
  "mMmMmMmMmMmMmMmM",
  "mMMMMMMMMMMMMMMm",
  "mMmmmmmmmmmmmmMm",
  "mMMMMMMMMMMMMMMm",
  "mMmMmMmMmMmMmMmM",
  "mMMMMMMMMMMMMMMm",
  "mMmmmmmmmmmmmmMm",
  "mMMMMMMMMMMMMMMm",
];
RAW.shore_s = RAW.water0.map((r, i) => i < 3 ? (i === 0 ? "YYYYYYYYYYYYYYYY" : i === 1 ? "YhYhYhYhYhYhYhYh" : "hhhhhhhhhhhhhhhh") : r);
RAW.shore_n = RAW.shore_s.slice().reverse();

// pit / volcanic
function pitFloor(seed) {
  const rows = [];
  let s = seed;
  const rnd = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s % n; };
  for (let y = 0; y < 16; y++) rows.push(new Array(16).fill("Z"));
  for (let i = 0; i < 4; i++) { const x = rnd(14), y = rnd(14); rows[y][x] = "a"; if (rnd(2)) rows[y][x + 1] = "a"; }
  for (let i = 0; i < 3; i++) { const x = rnd(15), y = rnd(15); rows[y][x] = "K"; }
  if (seed % 3 === 0) { rows[6][8] = "r"; rows[7][8] = "R"; rows[7][9] = "r"; }
  return rows.map((r) => r.join(""));
}
RAW.pit0 = pitFloor(3); RAW.pit1 = pitFloor(11); RAW.pit2 = pitFloor(30);
RAW.rockwall = [
  "KKKKKKKKKKKKKKKK",
  "KaaaaaaKKaaaaaaK",
  "KaAaaAaKKaAaaAaK",
  "KaaaaaaKKaaaaaaK",
  "KaZZaaaKKaaaZZaK",
  "KKKKKKKKKKKKKKKK",
  "KaaaKKaaaaaaaaaK",
  "KaAaKKaaAaaaaAaK",
  "KaaaKKaaaaaaaaaK",
  "KaZaKKaaaaZZaaaK",
  "KKKKKKKKKKKKKKKK",
  "KaaaaaaKKaaaaaaK",
  "KaAaaAaKKaAaaAaK",
  "KaaaaaaKKaaaaaaK",
  "KaaaZZaKKaaZZaaK",
  "KKKKKKKKKKKKKKKK",
];
RAW.ember = RAW.grass0.map((r) => r.replace(/E/g, "o").replace(/G/g, "O").replace(/g/g, "M"));
RAW.ember_tree = RAW.tree.map((r) => r.replace(/d/g, "m").replace(/g/g, "o").replace(/G/g, "O"));
RAW.lavashore = RAW.lava0.map((r, i) => i < 2 ? (i === 0 ? "aaaaaaaaaaaaaaaa" : "aZaaZZaaaZaaZZaa") : r);

// torches
RAW.torch0 = [
  "................",
  "......KKKK......",
  ".....KRYYRK.....",
  ".....KRYQYK.....",
  ".....KRQQRK.....",
  "......KOOK......",
  "......KmmK......",
  "......KMmK......",
  ".....KKMMKK.....",
  ".....KMMMMK.....",
  "......KMMK......",
  "......KmmK......",
  "......KmmK......",
  ".....KKmmKK.....",
  ".....KKKKKK.....",
  "................",
];
RAW.torch1 = RAW.torch0.map((r, i) => [".......KK.......", "......KRRK......", ".....KRYYR......", ".....KYQYR......", ".....KRQQRK....."][i] || r);

// gates / doors
RAW.door_open = [
  "KKKKKKKKKKKKKKKK",
  "KmmmmmmmmmmmmmmK",
  "KmMMMMMMMMMMMMmK",
  "KmMKKKKKKKKKKMmK",
  "KmMKZZZZZZZZKMmK",
  "KmMKZKKKKKKZKMmK",
  "KmMKZKZZZZKZKMmK",
  "KmMKZKZKKZKZKMmK",
  "KmMKZKZKZZKZKMmK",
  "KmMKZKZKKKKZKMmK",
  "KmMKZKZZZZZZKMmK",
  "KmMKZKKKKKKKKMmK",
  "KmMKZZZZZZZZKMmK",
  "KmMKKKKKKKKKKMmK",
  "KmMMMMMMMMMMMMmK",
  "KmmmmmmmmmmmmmmK",
];
RAW.gate_locked = RAW.castlewall.map((r, i) => {
  if (i >= 3 && i <= 13) { const a = r.split(""); for (let x = 3; x <= 12; x++) a[x] = (x === 3 || x === 12 || i === 3 || i === 13) ? "K" : ((x % 3 === 0 || i % 4 === 0) ? "A" : "Z"); if (i === 8 && (x => true)) { a[7] = "H"; a[8] = "H"; } return a.join(""); }
  return r;
});
RAW.shrine = [
  ".....KKKKKK.....",
  "....KAAAAAAK....",
  "...KAAAAAAAAK...",
  "..KKKKKKKKKKKK..",
  "...KAaAAAAaAK...",
  "...KAaAAAAaAK...",
  "...KAaAUUAaAK...",
  "...KAaATUAaAK...",
  "...KAaAUUAaAK...",
  "...KAaAAAAaAK...",
  "...KAaAAAAaAK...",
  "..KKAAAAAAAAKK..",
  ".KAAAAAAAAAAAAK.",
  ".KaaaaaaaaaaaaK.",
  ".KKKKKKKKKKKKKK.",
  "................",
];
RAW.chest = [
  "................",
  "..KKKKKKKKKKKK..",
  ".KMMMMMMMMMMMMK.",
  ".KMmmmmmmmmmmMK.",
  ".KMMMMMMHHMMMMK.",
  ".KKKKKKKKKKKKKK.",
  ".KMMMMMMHKMMMMK.",
  ".KMmmmmmHHmmmMK.",
  ".KMMMMMMHHMMMMK.",
  ".KMMMMMMMMMMMMK.",
  ".KmmmmmmmmmmmmK.",
  "..KKKKKKKKKKKK..",
  "................",
  "................",
  "................",
  "................",
];

// build sprite map
function build() {
  for (const k in RAW) SPR[k] = makeSprite(RAW[k]);
  for (const k of ["grib_d0", "grib_d1", "grib_u0", "grib_s0", "grib_s0L"]) SPR[k] = outlineSprite(makeSprite(RAW[k.replace(/L$/, "")], { U: "#c888fc", u: "#8c38d8", V: "#5c1898" }, k.endsWith("L")), "#f0d8ff");
  SPR.dragon_hurt = makeSprite(RAW.dragon, { R: "#fcfcfc", r: "#f8b8b8", O: "#fce0a0" });
  // side views mirrored for left
  for (const k of ["fairy_s0", "fairy_s1", "elf_s0", "elf_s1", "grib_s0", "gunelf_s0"]) SPR[k + "L"] = makeSprite(RAW[k], null, true);
  for (const k of ["gunelf_d0", "gunelf_d1", "gunelf_s0", "gunelf_s0L"]) SPR[k] = makeSprite(RAW[k.replace("L", "")], GUNELF, k.endsWith("L"));
  for (const k of ["elf_d0", "elf_d1", "elf_u0", "elf_s0", "elf_s1", "elf_s0L", "elf_s1L"]) SPR[k] = makeSprite(RAW[k.replace(/L$/, "")], ELF_PAL, k.endsWith("L"));
  SPR.arrow_r = makeSprite(RAW.arrow_u); // rotated at draw time instead
  // rotated arrows
  SPR.arrow_r = rotate(SPR.arrow_u, 1);
  SPR.arrow_l = rotate(SPR.arrow_u, 3);
  // diagonal arrows
  SPR.arrow_ur = rotateFree(SPR.arrow_u, Math.PI / 4);
  SPR.arrow_ul = rotateFree(SPR.arrow_u, -Math.PI / 4);
  SPR.arrow_dr = rotateFree(SPR.arrow_u, 3 * Math.PI / 4);
  SPR.arrow_dl = rotateFree(SPR.arrow_u, -3 * Math.PI / 4);
}
function rotate(src, q) { // quarter turns clockwise
  const w = src.w, h = src.h;
  const cv = document.createElement("canvas");
  cv.width = q % 2 ? h : w; cv.height = q % 2 ? w : h;
  const g = cv.getContext("2d");
  g.translate(cv.width / 2, cv.height / 2); g.rotate(q * Math.PI / 2); g.drawImage(src, -w / 2, -h / 2);
  cv.w = cv.width; cv.h = cv.height; return cv;
}
function rotateFree(src, ang) {
  const s = Math.ceil(Math.hypot(src.w, src.h));
  const cv = document.createElement("canvas"); cv.width = s; cv.height = s;
  const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
  g.translate(s / 2, s / 2); g.rotate(ang); g.drawImage(src, -src.w / 2, -src.h / 2);
  // threshold alpha to keep pixels crisp
  const d = g.getImageData(0, 0, s, s); const p = d.data;
  for (let i = 3; i < p.length; i += 4) p[i] = p[i] > 110 ? 255 : 0;
  g.putImageData(d, 0, 0);
  cv.w = s; cv.h = s; return cv;
}
