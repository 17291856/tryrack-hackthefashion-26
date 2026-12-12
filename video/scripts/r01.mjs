const task = await taskSpace("TryRack demo capture");
const page = task.page("p1");
await page.goto("http://localhost:3000", { timeout: 30000 });
await page.waitForTimeout(2500);
const info = await page.evaluate(async () => {
  const dbs = await indexedDB.databases();
  return { dbs, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, text: document.body.innerText.slice(0, 1500) };
});
console.log({ space: task.spaceId, ...info });
