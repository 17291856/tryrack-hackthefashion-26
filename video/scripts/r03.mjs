const L = await import("file:///C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/scripts/lib.mjs");
const task = await taskSpace(6);
const page = task.page("p1");
await page.goto("http://[::1]:3000", { timeout: 30000 });
await L.setup(page);
await page.waitForSelector("text=Load sample closet");
await L.clean(page);
const st = await page.evaluate(() => document.body.innerText.includes("YOUR CLOSET (0)"));
if (!st) { console.log("origin not empty!", await page.evaluate(() => document.body.innerText.slice(0, 600))); process.exit(0); }
await L.shot(page, "a01");
let c = await L.clickAt(page, "button", "Load sample closet", "Load sample closet");
await page.waitForTimeout(150);
await L.shot(page, "a02", c);
await page.waitForFunction(() => document.body.innerText.includes("YOUR CLOSET (4)") && document.body.innerText.includes("Order:"), undefined, { timeout: 20000 });
await page.waitForTimeout(800);
await L.shot(page, "a03", c);
// photo pre-check through the real Change photo flow
await page.setInputFiles("input[type=file] >> nth=0", ["C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/public/samples/model-studio.jpg"]);
await page.waitForSelector("text=Use this photo");
await page.waitForTimeout(600);
c = await L.clickAt(page, "input[type=checkbox]", null, "Untick consent");
await page.waitForTimeout(300);
await L.shot(page, "a04", null);
c = await L.clickAt(page, "input[type=checkbox]", null, "Confirm adult consent");
await L.shot(page, "a05", c);
c = await L.clickAt(page, "button", "Use this photo", "Use this photo");
await page.waitForFunction(() => !document.body.innerText.includes("Use this photo"));
await page.waitForTimeout(500);
await L.shot(page, "a06", c);
// garment pre-check
await page.setInputFiles("input[type=file] >> nth=1", ["C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/public/samples/tan-suede-jacket.jpg"]);
await page.waitForSelector("text=Add to closet");
await page.waitForTimeout(600);
await L.shot(page, "a07", null);
c = await L.clickAt(page, "button", "Discard", "Discard duplicate");
await page.waitForTimeout(400);
await L.shot(page, "a08", c);
console.log(await L.saveManifest("r03"));
console.log(await page.evaluate(() => document.body.innerText.slice(0, 900)));
