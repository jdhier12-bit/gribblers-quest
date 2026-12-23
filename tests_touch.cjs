const { chromium } = require("/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core");
const URL = process.env.GQ_URL || "http://127.0.0.1:8777/";
(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("CONSOLE " + m.text()); });
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__GQ && window.__GQ.G.phase === "home", { timeout: 30000 });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const st = () => page.evaluate(() => window.__GQ.state());
  const log = (...a) => console.log(...a);

  // home: choose elf via tap, then fairy
  await page.tap('.class-tab[data-cls="elf"]');
  log("class after elf tap:", await page.evaluate(() => window.__GQ.G.cls));
  await page.tap('.class-tab[data-cls="fairy"]');
  await page.tap("#btn-levels");
  log("levels drawer visible:", await page.isVisible("#levels"));
  await page.tap("#btn-levels-close");
  await page.tap("#btn-start");
  await page.waitForFunction(() => window.__GQ.G.phase === "intro" || window.__GQ.G.phase === "playing");
  await page.evaluate(() => window.__GQ.skipIntro());
  await page.waitForTimeout(500);
  let s0 = await st(); log("start", JSON.stringify(s0));

  // 1) floating stick: touch left side, drag up => move forward (+z)
  await touch("touchStart", [{ x: 90, y: 600, id: 1 }]);
  await touch("touchMove", [{ x: 90, y: 540, id: 1 }]);
  log("stick visible:", await page.isVisible("#stick"));
  await page.waitForTimeout(1500);
  let s1 = await st(); log("after stick up", JSON.stringify(s1), "dz=", (s1.z - s0.z).toFixed(2));
  // drag right
  await touch("touchMove", [{ x: 150, y: 600, id: 1 }]);
  await page.waitForTimeout(1000);
  let s2 = await st(); log("after stick right dx=", (s2.x - s1.x).toFixed(2));

  // 2) multi-touch: keep stick held, press shoot simultaneously
  const before = (await st()).arrows;
  const sb = await page.locator("#btn-shoot").boundingBox();
  await touch("touchStart", [{ x: 150, y: 600, id: 1 }, { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2, id: 2 }]);
  await page.waitForTimeout(1500);
  const s3 = await st();
  log("multitouch: arrows", before, "->", s3.arrows, "x", s2.x.toFixed(2), "->", s3.x.toFixed(2), "shoot pressed class:", await page.evaluate(() => document.getElementById("btn-shoot").className));
  await page.screenshot({ path: "/workspace/gribblers-quest/shots/_touch_multi.png" });
  // release shoot only
  await touch("touchEnd", [{ x: sb.x + sb.width / 2, y: sb.y + sb.height / 2, id: 2 }]);
  await page.waitForTimeout(300);
  log("stick still active after shoot release?", await page.isVisible("#stick"));
  // release stick
  await touch("touchEnd", []);
  await page.waitForTimeout(600);
  log("stick hidden after release:", !(await page.isVisible("#stick")), "input", JSON.stringify(await page.evaluate(() => window.__GQ.input)));
  const s4 = await st();
  await page.waitForTimeout(800);
  const s5 = await st();
  log("stopped moving after release:", Math.hypot(s5.x - s4.x, s5.z - s4.z).toFixed(3));

  // 3) potion
  await page.evaluate(() => { window.__GQ.G.hp = 40; });
  await page.tap("#btn-potion");
  await page.waitForTimeout(300);
  const s6 = await st(); log("potion: hp", s6.hp, "potions", s6.potions);

  // 4) level 2: fly button
  await page.evaluate(() => { window.__GQ.startLevel(2); window.__GQ.skipIntro(); });
  await page.waitForTimeout(500);
  const fb = await page.locator("#btn-fly").boundingBox();
  await touch("touchStart", [{ x: 90, y: 600, id: 1 }, { x: fb.x + fb.width / 2, y: fb.y + fb.height / 2, id: 3 }]);
  await touch("touchMove", [{ x: 90, y: 540, id: 1 }, { x: fb.x + fb.width / 2, y: fb.y + fb.height / 2, id: 3 }]);
  await page.waitForTimeout(1500);
  const s7 = await st(); log("fly held + stick: flying", s7.flying, "y", s7.y.toFixed(2), "z", s7.z.toFixed(2));
  await touch("touchEnd", [{ x: fb.x + fb.width / 2, y: fb.y + fb.height / 2, id: 3 }]);
  await page.waitForTimeout(1500);
  const s8 = await st(); log("fly released: flying", s8.flying, "y", s8.y.toFixed(2));
  await touch("touchEnd", []);

  // 5) shroud toggle on level 7
  await page.evaluate(() => { window.__GQ.startLevel(7); window.__GQ.skipIntro(); });
  await page.waitForTimeout(400);
  const sh0 = (await st()).shroud;
  await page.tap("#btn-shroud");
  await page.waitForTimeout(300);
  log("shroud", sh0, "->", (await st()).shroud);

  // 6) pause
  await page.tap("#btn-pause");
  log("paused:", await page.evaluate(() => window.__GQ.G.phase));
  await page.tap("#btn-resume");
  log("resumed:", await page.evaluate(() => window.__GQ.G.phase));

  // page scroll check
  log("scrollY", await page.evaluate(() => window.scrollY), "touch-action", await page.evaluate(() => getComputedStyle(document.body).touchAction));
  log("errors:", errors.length ? errors.join("\n") : "none");
  
  // extra control checks: auto-aim lock, 3-finger multitouch, slide-off, gesture CSS
  {
    await page.evaluate(() => { window.__GQ.startLevel(3); window.__GQ.skipIntro(); });
    await page.waitForTimeout(400);
    const aim = await page.evaluate(() => {
      const Q = window.__GQ; const p = Q.player;
      // place an enemy ahead-left of the player and face forward
      const e = Q.enemies ? Q.enemies.find(e => !e.dead) : null;
      if (!e) return "no enemy";
      p.yaw = 0;
      e.pos.set(p.pos.x - 3, e.pos.y, p.pos.z + 6);
      const before = Q.state().arrows;
      Q.shoot();
      const shot = Q.shots ? Q.shots[Q.shots.length - 1] : null;
      const want = Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
      return JSON.stringify({ yawAfter: +p.yaw.toFixed(2), wantYaw: +want.toFixed(2), shotDir: shot ? [+shot.dir.x.toFixed(2), +shot.dir.z.toFixed(2)] : null });
    });
    log("auto-aim (enemy ahead-left):", aim);
    const css = await page.evaluate(() => ["html","body","canvas","#stick-zone","#btn-shoot","#btn-fly"].map(s => { const el = document.querySelector(s); const c = getComputedStyle(el); return s + ":" + c.touchAction + "/" + c.userSelect; }));
    log("css", css.join("  "));
    // three fingers: stick + shoot + fly
    await page.evaluate(() => { window.__GQ.startLevel(2); window.__GQ.skipIntro(); });
    await page.waitForTimeout(400);
    const c = async (id) => { const b = await page.locator(id).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const S = await c("#btn-shoot"), F = await c("#btn-fly"), P = await c("#btn-potion");
    const a0 = (await st()).arrows;
    await touch("touchStart", [{ x: 90, y: 620, id: 1 }]);
    await touch("touchMove", [{ x: 90, y: 560, id: 1 }]);
    await touch("touchStart", [{ x: 90, y: 560, id: 1 }, { ...S, id: 2 }]);
    await touch("touchStart", [{ x: 90, y: 560, id: 1 }, { ...S, id: 2 }, { ...F, id: 3 }]);
    await page.waitForTimeout(900);
    // slide the stick thumb far to the right, beyond the left half zone
    await touch("touchMove", [{ x: 300, y: 520, id: 1 }, { ...S, id: 2 }, { ...F, id: 3 }]);
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => JSON.stringify({ st: window.__GQ.state(), input: window.__GQ.input, stick: !document.getElementById("stick").classList.contains("hidden"), shootPressed: document.getElementById("btn-shoot").classList.contains("pressed"), flyPressed: document.getElementById("btn-fly").classList.contains("pressed") }));
    log("3-finger stick+shoot+fly, stick slid right:", m, "arrows", a0, "->", (await st()).arrows);
    await page.screenshot({ path: "/workspace/gribblers-quest/shots/_touch_3finger.png" });
    await touch("touchEnd", [{ ...F, id: 3 }]);
    await page.waitForTimeout(200);
    log("after fly lift:", await page.evaluate(() => JSON.stringify({ input: window.__GQ.input, stick: !document.getElementById("stick").classList.contains("hidden"), shootPressed: document.getElementById("btn-shoot").classList.contains("pressed") })));
    await touch("touchEnd", []);
    await page.waitForTimeout(300);
    log("after all lift:", await page.evaluate(() => JSON.stringify({ input: window.__GQ.input, stick: !document.getElementById("stick").classList.contains("hidden"), pressed: [...document.querySelectorAll(".tbtn.pressed")].length })));
  }
  await browser.close();
})();
