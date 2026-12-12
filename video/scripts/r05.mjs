const L = await import("file:///C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/scripts/lib.mjs");
const fs = await import("node:fs/promises");
const task = await taskSpace(6);
const page = task.page("p1");
await page.goto("http://localhost:3000", { timeout: 30000 });
await L.setup(page);
await page.waitForSelector("text=Lookbook");
await L.clean(page);
await page.waitForTimeout(800);
const lm = await page.cdp("Page.getLayoutMetrics");
console.log("vv", JSON.stringify(lm.cssVisualViewport));
const P = async (c) => ({ x: c.x, y: c.y + (await page.evaluate(() => scrollY)) });
await page.mouse.move(900, 700);
await L.shot(page, "b01");
let c;
c = await L.clickAt(page, "ul li button[aria-pressed]", "Indigo", "Select jeans"); await L.shot(page, "b02", await P(c));
c = await L.clickAt(page, "ul li button[aria-pressed]", "Sage", "Select sweater"); await L.shot(page, "b03", await P(c));
c = await L.clickAt(page, "ul li button[aria-pressed]", "Tan suede", "Select jacket"); await L.shot(page, "b04", await P(c));
c = await L.center(page, "button", "Try on outfit"); await page.mouse.move(c.x, c.y, { label: "Hover try-on button" }); await page.waitForTimeout(200);
await L.shot(page, "b05", await P(c));
const maxY = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
for (let i = 1; i <= 5; i++) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), (maxY * i) / 5);
  await L.shot(page, "k0" + i, i === 1 ? await P(c) : null);
}
// scroll to the lookbook
await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
await page.waitForTimeout(500);
const sy = await page.evaluate(() => scrollY);
const card = await L.rect(page, "input[type=range]");
console.log("sy", sy, "card", card);
const setPos = (v) => page.evaluate((v) => {
  const el = document.querySelector("input[type=range]");
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  set.call(el, String(v)); el.dispatchEvent(new Event("input", { bubbles: true }));
}, v);
const yMid = (card[1] + card[3]) / 2;
const vals = [50, 40, 30, 20, 12, 20, 32, 46, 60, 72, 84, 90, 82, 70, 60, 50];
for (let i = 0; i < vals.length; i++) {
  const v = vals[i];
  const x = card[0] + ((card[2] - card[0]) * v) / 100;
  await page.mouse.move(x, yMid);
  await setPos(v);
  await L.shot(page, "s" + String(i + 1).padStart(2, "0"), { x, y: yMid + sy }, { slider: v });
}
await page.mouse.move(1300, 500);
c = await L.clickAt(page, "button[aria-label='Looks right']", null, "Rate look accurate");
await page.waitForTimeout(300);
await L.shot(page, "b07", await P(c));
const meta = await page.evaluate(() => ({ card: [...document.querySelectorAll("section")].map((s) => s.querySelector("h2")?.textContent) }));
// back to top: shuffle and compare
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await page.mouse.move(900, 700);
await page.waitForTimeout(300);
await L.shot(page, "c01");
c = await L.clickAt(page, "button", "Shuffle an outfit", "Shuffle least-worn outfit"); await L.shot(page, "c02", await P(c));
c = await L.clickAt(page, "button[role=tab]", "Compare up to 3", "Switch to compare"); await L.shot(page, "c03", await P(c));
c = await L.clickAt(page, "ul li button[aria-pressed]", "Sage", "Pick sweater"); await L.shot(page, "c04", await P(c));
c = await L.clickAt(page, "ul li button[aria-pressed]", "Blue striped", "Pick shirt"); await L.shot(page, "c05", await P(c));
c = await L.clickAt(page, "ul li button[aria-pressed]", "Tan suede", "Pick jacket"); await L.shot(page, "c06", await P(c));
c = await L.center(page, "button", "Compare 3"); await page.mouse.move(c.x, c.y, { label: "Hover compare" }); await page.waitForTimeout(200);
await L.shot(page, "c07", await P(c));
console.log(await L.saveManifest("r05"));
// restore rating (it was unrated) — no capture
await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
await L.clickAt(page, "button[aria-label='Looks right']", null, "Undo rating");
console.log(await page.evaluate(() => document.body.innerText.slice(0, 1200)));
