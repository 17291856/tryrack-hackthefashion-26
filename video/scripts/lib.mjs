const fs = await import("node:fs/promises");
export const OUT = "C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/public/rec";
export const MAN = "C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/scripts/manifest";
export async function setup(page) {
  const z = (await page.cdp("Page.getLayoutMetrics")).cssVisualViewport.zoom || 1;
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: Math.round(1440 * z), height: Math.round(810 * z), deviceScaleFactor: 3 / z, mobile: false });
  await page.waitForTimeout(400);
  const v = (await page.cdp("Page.getLayoutMetrics")).cssVisualViewport;
  console.log("viewport css", v.clientWidth, v.clientHeight, "zoom", v.zoom);
}
// center of the first element matching css (optionally containing text), viewport coords
export async function center(page, css, text) {
  return page.evaluate(({ css, text }) => {
    const els = [...document.querySelectorAll(css)].filter((e) => !text || e.textContent.includes(text));
    const e = els[0];
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, { css, text });
}
export async function rect(page, css, text) {
  return page.evaluate(({ css, text }) => {
    const e = [...document.querySelectorAll(css)].filter((e) => !text || e.textContent.includes(text))[0];
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
  }, { css, text });
}
const entries = [];
export async function shot(page, name, cursor = null, extra = {}) {
  await page.waitForTimeout(250);
  const r = await page.cdp("Page.captureScreenshot", { format: "jpeg", quality: 90 });
  await fs.writeFile(`${OUT}/${name}.jpg`, Buffer.from(r.data, "base64"));
  const sy = await page.evaluate(() => scrollY);
  entries.push({ name, cursor, sy, ...extra });
}
export async function saveManifest(round) {
  await fs.mkdir(MAN, { recursive: true });
  await fs.writeFile(`${MAN}/${round}.json`, JSON.stringify(entries, null, 1));
  return entries.map((e) => e.name).join(",");
}
export async function clean(page) {
  await page.evaluate(() => { const s = document.createElement("style"); s.textContent = "html{scrollbar-width:none}::-webkit-scrollbar{display:none}*{caret-color:transparent}"; document.head.appendChild(s); });
}
export async function clickAt(page, css, text, label) {
  const c = await center(page, css, text);
  if (!c) throw new Error("no target " + css + " " + text);
  await page.mouse.click(c.x, c.y, { label });
  return c;
}
