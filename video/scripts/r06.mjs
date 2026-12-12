const L = await import("file:///C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/scripts/lib.mjs");
const task = await taskSpace(6);
const page = task.page("p1");
await page.goto("http://localhost:3000", { timeout: 30000 });
await L.setup(page);
await page.waitForSelector("text=Lookbook");
await L.clean(page);
await page.evaluate(() => window.scrollTo(0, 0));
const r = await page.evaluate(() => {
  const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top + scrollY, b.right, b.bottom + scrollY].map(Math.round); };
  const q = (s, t) => [...document.querySelectorAll(s)].find((e) => !t || e.textContent.includes(t));
  return {
    header: R(q("header")), loadBtn: R(q("button", "Load sample closet")), live: R(q("header span", "Live")),
    closetUl: R(q("ul.grid")), photo: R(q("section img")), stats: R(q("dl")),
    trySec: R(q("section#try-h") || document.getElementById("try-h").closest("section")), tablist: R(q("[role=tablist]")),
    shuffle: R(q("button", "Shuffle an outfit")), addClothes: R(q("label", "Add clothes") || q("button", "Add clothes")),
    tryP: R(document.getElementById("try-h").closest("section").querySelector("p")),
    tryBtn: R(document.getElementById("try-h").closest("section").querySelector("button[class*=px-5]")),
    look: R(document.getElementById("looks-h").closest("section").querySelector("li")),
    lookTiming: R(document.getElementById("looks-h").closest("section").querySelectorAll("li p")[1]),
    lookImg: R(document.getElementById("looks-h").closest("section").querySelector("input[type=range]")),
    aiBadge: R(q("span", "AI preview")), rateRow: R(document.getElementById("looks-h").closest("section").querySelector("li div.mt-2")),
    cards: [...document.querySelectorAll("ul.grid > li")].map(R), docH: document.documentElement.scrollHeight,
  };
});
console.log(JSON.stringify(r));
