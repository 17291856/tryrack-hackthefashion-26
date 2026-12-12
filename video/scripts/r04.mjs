const L = await import("file:///C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/scripts/lib.mjs");
const task = await taskSpace(6);
const page = task.page("p1");
await page.goto("http://[::1]:3000", { timeout: 30000 });
await L.setup(page);
const lm = await page.cdp("Page.getLayoutMetrics");
console.log(JSON.stringify(lm.cssVisualViewport));
