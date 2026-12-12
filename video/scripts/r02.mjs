const L = await import("file:///C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/scripts/lib.mjs");
const fs = await import("node:fs/promises");
const task = await taskSpace(6);
const page = task.page("p1");
await L.setup(page);
// Backup real IndexedDB data (meta + person + look blobs) — read only
const dump = await page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => res(r.result); r.onerror = rej; });
  const all = await new Promise((res) => { const out = {}; const tx = db.transaction("keyval"); const st = tx.objectStore("keyval"); const c = st.openCursor(); c.onsuccess = () => { const cur = c.result; if (!cur) return res(out); out[cur.key] = cur.value; cur.continue(); }; });
  const toData = (b) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
  const res = {};
  for (const [k, v] of Object.entries(all)) res[k] = v instanceof Blob ? { blob: await toData(v), type: v.type, size: v.size } : v;
  return res;
});
const keys = Object.keys(dump);
for (const k of keys) {
  const v = dump[k];
  if (v && v.blob) { await fs.writeFile(`C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/public/real/${k.replace(/[^\w-]/g, "_")}.jpg`, Buffer.from(v.blob.split(",")[1], "base64")); delete v.blob; }
}
await fs.writeFile("C:/Users/Ivan/Desktop/黑客松/進行中/tryrack/video/scripts/idb-meta-backup.json", JSON.stringify(dump, (k, v) => (typeof v === "string" && v.startsWith("data:") ? v.slice(0, 40) + "…" : v), 1));
console.log(keys, JSON.stringify(dump).slice(0, 1500));
const h = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: innerWidth, dpr: devicePixelRatio }));
console.log(h);

