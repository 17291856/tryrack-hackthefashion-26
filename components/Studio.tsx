"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { prepareImage, worstLevel, type PhotoCheck, type PreparedImage } from "@/lib/client/image";
import { runTryon, setAccessCode, status as fetchStatus, ApiError, type Ref } from "@/lib/client/api";
import {
  SLOT_LABEL,
  SLOT_ORDER,
  blobThumb,
  delBlob,
  emptyMeta,
  ensureRef,
  fetchResult,
  getBlob,
  loadMeta,
  putBlob,
  saveMeta,
  type Garment,
  type Look,
  type Meta,
  type Slot,
} from "@/lib/client/store";
import { PhotoChecks } from "./PhotoChecks";
import { CompareSlider } from "./CompareSlider";
import { RecordedRun } from "./RecordedRun";

type Job = {
  id: string;
  label: string;
  stage: string;
  elapsed: number;
  done?: boolean;
  error?: string;
  lookId?: string;
};
type Pending = { prep: PreparedImage; title: string; slot: Slot; name: string };

const fmt = (ms: number) => (ms / 1000).toFixed(1) + "s";
const uid = () => crypto.randomUUID();
// Event-time helpers (kept out of render so the React compiler stays happy).
const clock = (): number => performance.now();
const wall = () => Date.now();
const coin = () => Math.random() - 0.5;

function guessSlot(name: string): Slot {
  const n = name.toLowerCase();
  if (/(dress|jumpsuit|romper|gown|overall)/.test(n)) return "dress";
  if (/(jean|pant|trouser|skirt|short|legging|chino|cargo)/.test(n)) return "bottom";
  if (/(coat|jacket|blazer|parka|cardigan|trench|puffer|vest)/.test(n)) return "outer";
  return "top";
}
function titleFromFile(name: string) {
  const t = name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return t.length > 2 && !/^(img|dsc|photo|image)\s?\d*/i.test(t) ? t.slice(0, 60) : "";
}

export default function Studio() {
  const [meta, setMeta] = useState<Meta>(emptyMeta);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"compare" | "outfit">("outfit");
  const [mock, setMock] = useState<boolean | null>(null);
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");
  const [personPrep, setPersonPrep] = useState<PreparedImage | null>(null);
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [personFull, setPersonFull] = useState<string | null>(null);
  const metaRef = useRef(meta);

  useEffect(() => {
    loadMeta().then((m) => {
      metaRef.current = m;
      setMeta(m);
      setReady(true);
      // A link such as /?code=XXXX fills the access code, so invited testers don't have to type it.
      const saved = new URLSearchParams(window.location.search).get("code") || sessionStorage.getItem("tryrack-code");
      if (saved) {
        sessionStorage.setItem("tryrack-code", saved);
        setCode(saved);
        setAccessCode(saved);
      }
    });
    fetchStatus()
      .then((s) => {
        setMock(s.mock);
        setNeedCode(s.accessCodeRequired);
      })
      .catch(() => setMock(null));
  }, []);

  // Full-size person photo for before/after (thumb is too small).
  useEffect(() => {
    let url: string | null = null;
    if (meta.person)
      getBlob(meta.person.key).then((b) => {
        if (b) {
          url = URL.createObjectURL(b);
          setPersonFull(url);
        }
      });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [meta.person]);

  const commit = useCallback(async (next: Meta) => {
    metaRef.current = next;
    setMeta({ ...next });
    await saveMeta(next);
  }, []);

  const busy = jobs.some((j) => !j.done);
  const patchJob = (id: string, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...p } : j)));

  // ---------- person photo ----------
  async function onPersonFile(f: File | undefined) {
    if (!f) return;
    setMsg(null);
    try {
      setPersonPrep(await prepareImage(f, "person"));
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  async function savePerson() {
    if (!personPrep) return;
    const m = metaRef.current;
    if (m.person) await delBlob(m.person.key);
    const key = "person-" + uid();
    await putBlob(key, personPrep.blob);
    await commit({ ...m, person: { key, thumb: personPrep.thumb } });
    setPersonPrep(null);
  }

  // ---------- closet ----------
  async function onGarmentFiles(files: FileList | null) {
    if (!files) return;
    setMsg(null);
    const out: Pending[] = [];
    for (const f of Array.from(files).slice(0, 8)) {
      try {
        const prep = await prepareImage(f, "garment");
        const title = titleFromFile(f.name);
        out.push({ prep, title, slot: guessSlot(title), name: f.name });
      } catch (e) {
        setMsg(`${f.name}: ${(e as Error).message}`);
      }
    }
    setPending((p) => [...p, ...out]);
  }
  async function addPending(i: number) {
    const p = pending[i];
    if (!p.title.trim()) return setMsg("Give the garment a short name, like “cropped denim jacket”. It improves placement.");
    const key = "garment-" + uid();
    await putBlob(key, p.prep.blob);
    const g: Garment = { key, thumb: p.prep.thumb, title: p.title.trim(), slot: p.slot, wears: 0, addedAt: wall() };
    const m = metaRef.current;
    await commit({ ...m, closet: [g, ...m.closet] });
    setPending((ps) => ps.filter((_, j) => j !== i));
  }
  async function removeGarment(key: string) {
    const m = metaRef.current;
    await delBlob(key);
    setSelected((s) => s.filter((k) => k !== key));
    await commit({ ...m, closet: m.closet.filter((g) => g.key !== key) });
  }

  function toggle(g: Garment) {
    setMsg(null);
    setSelected((sel) => {
      if (sel.includes(g.key)) return sel.filter((k) => k !== g.key);
      if (mode === "compare") return sel.length >= 3 ? [...sel.slice(1), g.key] : [...sel, g.key];
      // Outfit: one item per slot; a dress replaces top + bottom and vice versa.
      const closet = metaRef.current.closet;
      const slotOf = (k: string) => closet.find((x) => x.key === k)?.slot;
      return [
        ...sel.filter((k) => {
          const s = slotOf(k);
          if (s === g.slot) return false;
          if (g.slot === "dress" && (s === "top" || s === "bottom")) return false;
          if ((g.slot === "top" || g.slot === "bottom") && s === "dress") return false;
          return true;
        }),
        g.key,
      ];
    });
  }

  /** "Wear what you own": pick the least-worn complete outfit. */
  function shuffleOutfit() {
    const c = metaRef.current.closet;
    const pick = (slot: Slot) =>
      c
        .filter((g) => g.slot === slot)
        .sort((a, b) => a.wears - b.wears || coin())[0];
    const dress = pick("dress"),
      top = pick("top"),
      bottom = pick("bottom"),
      outer = pick("outer");
    const useDress = dress && (!top || !bottom || dress.wears < Math.min(top.wears, bottom.wears));
    const chosen = (useDress ? [dress, outer] : [bottom, top, outer]).filter(Boolean) as Garment[];
    if (!chosen.length) return setMsg("Add a few pieces to your closet first.");
    setMode("outfit");
    setSelected(chosen.map((g) => g.key));
  }

  /** One-click studio wardrobe for judges & first-time visitors (synthetic AI photos, zero user PII). */
  async function loadSampleCloset() {
    if (loadingSample || busy) return;
    setLoadingSample(true);
    setMsg(null);
    try {
      const m = metaRef.current;
      const toFile = async (url: string, name: string) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Could not load sample asset ${name}`);
        const blob = await res.blob();
        return new File([blob], name, { type: "image/jpeg" });
      };
      const personFile = await toFile("/samples/model-studio.jpg", "model-studio.jpg");
      const prepPerson = await prepareImage(personFile, "person");
      if (m.person) await delBlob(m.person.key);
      const personKey = "person-" + uid();
      await putBlob(personKey, prepPerson.blob);

      const sampleSpecs: Array<{ url: string; file: string; title: string; slot: Slot; defaultPick: boolean }> = [
        { url: "/samples/blue-denim-jeans.jpg", file: "blue-denim-jeans.jpg", title: "Indigo straight-leg denim jeans", slot: "bottom", defaultPick: true },
        { url: "/samples/sage-knit-sweater.jpg", file: "sage-knit-sweater.jpg", title: "Sage ribbed knit sweater", slot: "top", defaultPick: true },
        { url: "/samples/striped-oxford-shirt.jpg", file: "striped-oxford-shirt.jpg", title: "Blue striped Oxford shirt", slot: "top", defaultPick: false },
        { url: "/samples/tan-suede-jacket.jpg", file: "tan-suede-jacket.jpg", title: "Tan suede trucker jacket", slot: "outer", defaultPick: true },
      ];

      const added: Garment[] = [];
      const defaultSelected: string[] = [];
      for (const spec of sampleSpecs) {
        const f = await toFile(spec.url, spec.file);
        const prep = await prepareImage(f, "garment");
        const key = "garment-" + uid();
        await putBlob(key, prep.blob);
        added.push({ key, thumb: prep.thumb, title: spec.title, slot: spec.slot, wears: 0, addedAt: wall() });
        if (spec.defaultPick) defaultSelected.push(key);
      }

      setConsent(true);
      setPersonPrep(null);
      setPending([]);
      await commit({
        ...m,
        person: { key: personKey, thumb: prepPerson.thumb },
        closet: [...added, ...m.closet],
      });
      setMode("outfit");
      setSelected(defaultSelected);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setLoadingSample(false);
    }
  }

  const selectedGarments = useMemo(
    () => selected.map((k) => meta.closet.find((g) => g.key === k)).filter(Boolean) as Garment[],
    [selected, meta.closet],
  );

  // ---------- try-on ----------
  async function saveLook(resultUrl: string, garments: Garment[], totalMs: number, steps: Look["steps"]) {
    const blob = await fetchResult(resultUrl);
    const key = "look-" + uid();
    await putBlob(key, blob);
    const look: Look = {
      id: uid(),
      key,
      thumb: await blobThumb(blob),
      garmentKeys: garments.map((g) => g.key),
      titles: garments.map((g) => g.title),
      totalMs,
      steps,
      createdAt: wall(),
    };
    const m = metaRef.current;
    const closet = m.closet.map((g) => (look.garmentKeys.includes(g.key) ? { ...g, wears: g.wears + 1 } : g));
    await commit({ ...m, closet, looks: [look, ...m.looks].slice(0, 60) });
    return look;
  }

  function recordStats(ok: boolean, ms: number) {
    const m = metaRef.current;
    m.stats.tryons++;
    if (ok) {
      m.stats.ok++;
      m.stats.msTotal += ms;
    } else m.stats.failed++;
  }

  function explain(e: unknown) {
    if (e instanceof ApiError && e.code === "ACCESS_DENIED") setNeedCode(true);
    return e instanceof Error ? e.message : String(e);
  }

  async function runCompare() {
    const m = metaRef.current;
    if (!m.person) return;
    const items = selectedGarments.slice(0, 3);
    const batch: Job[] = items.map((g) => ({ id: uid(), label: g.title, stage: "Preparing", elapsed: 0 }));
    setJobs(batch);
    let personRef: Ref;
    try {
      personRef = await ensureRef(m.person, m.stats);
    } catch (e) {
      const err = explain(e);
      batch.forEach((j) => patchJob(j.id, { done: true, error: err }));
      return;
    }
    await Promise.all(
      items.map(async (g, i) => {
        const job = batch[i];
        try {
          patchJob(job.id, { stage: "Uploading garment" });
          const garmentRef = await ensureRef(g, m.stats);
          patchJob(job.id, { stage: "Rendering" });
          const r = await runTryon({ person: personRef, garment: garmentRef, title: g.title }, (ms) =>
            patchJob(job.id, { elapsed: ms }),
          );
          recordStats(r.status === "success", r.totalMs);
          if (r.status !== "success" || !r.resultUrl) throw new Error(r.message ?? "Try-on failed. Your credit was returned.");
          patchJob(job.id, { stage: "Saving", elapsed: r.totalMs });
          const look = await saveLook(r.resultUrl, [g], r.totalMs, [{ title: g.title, ms: r.totalMs }]);
          patchJob(job.id, { done: true, stage: "Done", lookId: look.id });
        } catch (e) {
          patchJob(job.id, { done: true, error: explain(e) });
        }
      }),
    );
    await commit(metaRef.current);
  }

  async function runOutfit() {
    const m = metaRef.current;
    if (!m.person) return;
    // Dress or bottoms first, then tops, then outerwear: each layer goes on top of the last result.
    const layers = [...selectedGarments].sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]);
    const job: Job = { id: uid(), label: layers.map((g) => g.title).join(" + "), stage: "Preparing", elapsed: 0 };
    setJobs([job]);
    const t0 = clock();
    const steps: Look["steps"] = [];
    try {
      let person: Ref = await ensureRef(m.person, m.stats);
      let lastUrl: string | null = null;
      for (const [i, g] of layers.entries()) {
        patchJob(job.id, { stage: `Layer ${i + 1}/${layers.length}: ${g.title}` });
        const garmentRef = await ensureRef(g, m.stats);
        const r = await runTryon({ person, garment: garmentRef, title: g.title }, () =>
          patchJob(job.id, { elapsed: clock() - t0 }),
        );
        recordStats(r.status === "success", r.totalMs);
        if (r.status !== "success" || !r.resultUrl) throw new Error(`${g.title}: ${r.message ?? "try-on failed. Your credit was returned."}`);
        steps.push({ title: g.title, ms: r.totalMs });
        lastUrl = r.resultUrl;
        person = { url: r.resultUrl };
      }
      const total = clock() - t0;
      patchJob(job.id, { stage: "Saving", elapsed: total });
      const look = await saveLook(lastUrl!, layers, total, steps);
      patchJob(job.id, { done: true, stage: "Done", lookId: look.id });
    } catch (e) {
      patchJob(job.id, { done: true, error: explain(e) });
    }
    await commit(metaRef.current);
  }

  async function rateLook(id: string, rating: 1 | -1) {
    const m = metaRef.current;
    await commit({ ...m, looks: m.looks.map((l) => (l.id === id ? { ...l, rating: l.rating === rating ? undefined : rating } : l)) });
  }
  async function deleteLook(id: string) {
    const m = metaRef.current;
    const l = m.looks.find((x) => x.id === id);
    if (l) await delBlob(l.key);
    await commit({ ...m, looks: m.looks.filter((x) => x.id !== id) });
  }
  async function downloadLook(l: Look) {
    const b = await getBlob(l.key);
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `tryrack-${l.titles.join("-").replace(/[^\w-]+/g, "-").slice(0, 60)}.jpg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const s = meta.stats;
  const canRun = !!meta.person && selected.length > 0 && !busy && (mock !== false || !needCode || !!code);
  const outfitHint =
    mode === "outfit" && selectedGarments.length
      ? [...selectedGarments].sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]).map((g) => SLOT_LABEL[g.slot]).join(" → ")
      : "";

  if (!ready) return <p className="p-8 text-stone-500">Loading your closet…</p>;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-stone-300 pb-5">
        <div>
          <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">TryRack</h1>
          <p className="mt-1 max-w-xl text-stone-600">
            Style the clothes you already own. Snap your closet, build an outfit, and see it on you — layer by layer — before you get dressed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={loadSampleCloset}
            disabled={loadingSample || busy}
            className="rounded-full border border-stone-300 bg-white px-3 py-1 font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-40"
            title="Load a studio demo model and 4 garments ready for 3-layer try-on"
          >
            {loadingSample ? "Loading samples…" : "Load sample closet"}
          </button>
          {mock !== null && (
            <span className={`rounded-full px-2.5 py-1 ${mock ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>
              {mock ? "Demo mode (no API key): results are placeholders" : "Live · Clothsy AI try-on"}
            </span>
          )}
          {needCode && (
            <label className="flex items-center gap-1.5">
              <span className="text-stone-600">Access code</span>
              <input
                value={code}
                placeholder="See Devpost / README"
                aria-label="Access code"
                onChange={(e) => {
                  setCode(e.target.value);
                  setAccessCode(e.target.value);
                  sessionStorage.setItem("tryrack-code", e.target.value);
                }}
                className="w-36 rounded border border-stone-300 bg-white px-2 py-1"
              />
            </label>
          )}
        </div>
      </header>

      <RecordedRun />

      {msg && (
        <div role="alert" className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {msg}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        {/* ---------- 1. You ---------- */}
        <section aria-labelledby="you-h" className="space-y-4">
          <h2 id="you-h" className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
            1 · Your photo
          </h2>
          {personPrep ? (
            <div className="space-y-3 rounded-xl border border-stone-300 bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={personPrep.thumb} alt="Your new photo" className="mx-auto max-h-72 rounded-lg" />
              <PhotoChecks checks={personPrep.checks} />
              <CheckVerdict checks={personPrep.checks} />
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
                <span>This is me, or I have this person&apos;s permission. They are an adult.</span>
              </label>
              <div className="flex gap-2">
                <button
                  onClick={savePerson}
                  disabled={!consent || worstLevel(personPrep.checks) === "fail"}
                  className="rounded-full bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-40"
                >
                  Use this photo
                </button>
                <button onClick={() => setPersonPrep(null)} className="rounded-full px-4 py-2 text-sm text-stone-600 hover:bg-stone-100">
                  Cancel
                </button>
              </div>
            </div>
          ) : meta.person ? (
            <div className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={meta.person.thumb} alt="Your photo" className="w-full rounded-xl object-cover" />
              <FileButton label="Change photo" accept="image/*" onFiles={(f) => onPersonFile(f?.[0])} subtle />
            </div>
          ) : (
            <div className="rounded-xl border-2 border-dashed border-stone-300 p-6 text-center">
              <p className="mb-3 text-sm text-stone-600">
                A well-lit, front-facing photo from the knees up works best. We check it before any credit is spent.
              </p>
              <FileButton label="Add your photo" accept="image/*" onFiles={(f) => onPersonFile(f?.[0])} />
            </div>
          )}

          <Stats stats={s} />
        </section>

        <div className="space-y-10">
          {/* ---------- 2. Closet ---------- */}
          <section aria-labelledby="closet-h">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="closet-h" className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                2 · Your closet <span className="font-normal normal-case tracking-normal">({meta.closet.length})</span>
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={shuffleOutfit}
                  disabled={!meta.closet.length}
                  className="rounded-full border border-stone-300 px-3 py-1.5 text-sm hover:bg-white disabled:opacity-40"
                  title="Picks the pieces you have worn least"
                >
                  Shuffle an outfit
                </button>
                <FileButton label="Add clothes" accept="image/*" multiple onFiles={onGarmentFiles} />
              </div>
            </div>

            {pending.length > 0 && (
              <div className="mb-4 space-y-3">
                {pending.map((p, i) => (
                  <div key={p.name + i} className="flex flex-col gap-4 rounded-xl border border-stone-300 bg-white p-4 sm:flex-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.prep.thumb} alt={p.name} className="h-40 w-32 rounded-lg object-cover" />
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <input
                          value={p.title}
                          placeholder="Name it, e.g. cropped denim jacket"
                          aria-label="Garment name"
                          maxLength={80}
                          onChange={(e) =>
                            setPending((ps) => ps.map((x, j) => (j === i ? { ...x, title: e.target.value, slot: x.title ? x.slot : guessSlot(e.target.value) } : x)))
                          }
                          className="min-w-0 flex-1 rounded border border-stone-300 px-2 py-1.5 text-sm"
                        />
                        <select
                          value={p.slot}
                          aria-label="Garment type"
                          onChange={(e) => setPending((ps) => ps.map((x, j) => (j === i ? { ...x, slot: e.target.value as Slot } : x)))}
                          className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                        >
                          {(Object.keys(SLOT_LABEL) as Slot[]).map((k) => (
                            <option key={k} value={k}>
                              {SLOT_LABEL[k]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <PhotoChecks checks={p.prep.checks} />
                      <div className="flex gap-2">
                        <button
                          onClick={() => addPending(i)}
                          disabled={worstLevel(p.prep.checks) === "fail"}
                          className="rounded-full bg-stone-900 px-4 py-1.5 text-sm text-white disabled:opacity-40"
                        >
                          Add to closet
                        </button>
                        <button
                          onClick={() => setPending((ps) => ps.filter((_, j) => j !== i))}
                          className="rounded-full px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
                        >
                          Discard
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {meta.closet.length === 0 && pending.length === 0 ? (
              <p className="rounded-xl border-2 border-dashed border-stone-300 p-6 text-sm text-stone-600">
                Photograph a few pieces flat on a bed or hanging on a plain wall — a top, a bottom, maybe a jacket. Product photos from
                a shop work too.
              </p>
            ) : (
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {meta.closet.map((g) => {
                  const on = selected.includes(g.key);
                  return (
                    <li key={g.key} className="group relative">
                      <button
                        onClick={() => toggle(g)}
                        aria-pressed={on}
                        className={`block w-full overflow-hidden rounded-lg border-2 bg-white text-left transition ${on ? "border-stone-900" : "border-transparent hover:border-stone-300"}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={g.thumb} alt="" className="aspect-[3/4] w-full object-cover" />
                        <span className="block truncate px-1.5 pt-1 text-xs font-medium">{g.title}</span>
                        <span className="block px-1.5 pb-1.5 text-[11px] text-stone-500">
                          {SLOT_LABEL[g.slot]} · worn {g.wears}×
                        </span>
                      </button>
                      {on && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-stone-900 px-1.5 text-[11px] text-white">
                          {selected.indexOf(g.key) + 1}
                        </span>
                      )}
                      <button
                        onClick={() => removeGarment(g.key)}
                        aria-label={`Remove ${g.title}`}
                        className="absolute right-1.5 top-1.5 hidden h-6 w-6 rounded-full bg-white/90 text-xs shadow group-hover:block group-focus-within:block"
                      >
                        ✕
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* ---------- 3. Try on ---------- */}
          <section aria-labelledby="try-h" className="rounded-2xl bg-stone-900 p-5 text-stone-100">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="try-h" className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">
                3 · Try it on
              </h2>
              <div role="tablist" className="flex rounded-full bg-stone-800 p-0.5 text-sm">
                {(["outfit", "compare"] as const).map((k) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={mode === k}
                    onClick={() => {
                      setMode(k);
                      setSelected([]);
                    }}
                    className={`rounded-full px-3 py-1 ${mode === k ? "bg-stone-100 text-stone-900" : "text-stone-300"}`}
                  >
                    {k === "outfit" ? "Full outfit (layered)" : "Compare up to 3"}
                  </button>
                ))}
              </div>
            </div>
            <p className="mb-4 text-sm text-stone-400">
              {mode === "outfit"
                ? "Pick one piece per type. We dress you from the inside out: bottoms, then the top, then outerwear — each layer rendered on the last."
                : "Pick up to three pieces. They render side by side in parallel, so you can decide between them."}
              {outfitHint && <span className="mt-1 block text-stone-200">Order: {outfitHint}</span>}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={mode === "outfit" ? runOutfit : runCompare}
                disabled={!canRun}
                className="rounded-full bg-white px-5 py-2.5 text-sm font-medium text-stone-900 disabled:opacity-40"
              >
                {busy ? "Working…" : mode === "outfit" ? `Try on outfit (${selected.length} layer${selected.length === 1 ? "" : "s"})` : `Compare ${selected.length || ""}`}
              </button>
              {!meta.person && <span className="text-sm text-stone-400">Add your photo first.</span>}
              {meta.person && !selected.length && <span className="text-sm text-stone-400">Select clothes from your closet.</span>}
              {mock === false && needCode && !code && (
                <span className="text-sm text-amber-300">Enter the access code at the top of the page to run a live try-on.</span>
              )}
            </div>

            {jobs.length > 0 && (
              <ul className={`mt-5 grid gap-3 ${jobs.length > 1 ? "sm:grid-cols-3" : ""}`} aria-live="polite">
                {jobs.map((j) => {
                  const look = j.lookId ? meta.looks.find((l) => l.id === j.lookId) : undefined;
                  return (
                    <li key={j.id} className="rounded-xl bg-stone-800 p-3">
                      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                        <span className="truncate">{j.label}</span>
                        <span className="tabular-nums text-stone-400">{fmt(j.elapsed)}</span>
                      </div>
                      {look && personFull ? (
                        <LookImage look={look} before={personFull} />
                      ) : j.error ? (
                        <p className="text-sm text-rose-300">
                          {j.error}{" "}
                          <a href="#recorded-run" className="underline">
                            See a recorded result
                          </a>
                        </p>
                      ) : (
                        <div className="flex aspect-[3/4] items-center justify-center rounded-lg bg-stone-700/50 text-sm text-stone-300">
                          <span className="animate-pulse">{j.stage}…</span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* ---------- 4. Lookbook ---------- */}
          <section aria-labelledby="looks-h">
            <h2 id="looks-h" className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
              4 · Lookbook <span className="font-normal normal-case tracking-normal">({meta.looks.length})</span>
            </h2>
            {meta.looks.length === 0 ? (
              <p className="text-sm text-stone-500">Your saved looks appear here and stay on this device.</p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                {meta.looks.map((l) => (
                  <li key={l.id} className="rounded-xl border border-stone-200 bg-white p-2">
                    {personFull ? <LookImage look={l} before={personFull} /> : null}
                    <p className="mt-2 px-1 text-sm font-medium leading-snug">{l.titles.join(" + ")}</p>
                    <p className="px-1 text-xs text-stone-500">
                      {fmt(l.totalMs)} total
                      {l.steps.length > 1 && ` · ${l.steps.map((st) => fmt(st.ms)).join(" + ")}`} ·{" "}
                      {new Date(l.createdAt).toLocaleDateString()}
                    </p>
                    <div className="mt-2 flex items-center gap-1 px-1 text-sm">
                      <span className="mr-auto text-xs text-stone-500">Accurate?</span>
                      <IconBtn label="Looks right" on={l.rating === 1} onClick={() => rateLook(l.id, 1)}>
                        👍
                      </IconBtn>
                      <IconBtn label="Looks wrong" on={l.rating === -1} onClick={() => rateLook(l.id, -1)}>
                        👎
                      </IconBtn>
                      <IconBtn label="Download" onClick={() => downloadLook(l)}>
                        ⤓
                      </IconBtn>
                      <IconBtn label="Delete look" onClick={() => deleteLook(l.id)}>
                        ✕
                      </IconBtn>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      <footer className="mt-16 border-t border-stone-300 pt-4 text-xs text-stone-500">
        Your photos and closet stay in this browser. Images are sent only to the Clothsy AI try-on API to render a look. Don&apos;t upload
        photos of other people without their consent, or of anyone under 18.
      </footer>
    </div>
  );
}

function LookImage({ look, before }: { look: Look; before: string }) {
  const [src, setSrc] = useState<string>(look.thumb);
  useEffect(() => {
    let url: string | null = null;
    getBlob(look.key).then((b) => {
      if (b) {
        url = URL.createObjectURL(b);
        setSrc(url);
      }
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [look.key]);
  return <CompareSlider before={before} after={src} alt={`You wearing ${look.titles.join(" and ")}`} />;
}

function CheckVerdict({ checks }: { checks: PhotoCheck[] }) {
  const w = worstLevel(checks);
  const text =
    w === "pass"
      ? "Looks great — ready for an accurate try-on."
      : w === "warn"
        ? "Usable, but the result may be less accurate. A better photo is worth it."
        : "This photo is likely to be rejected or render poorly. Please pick another.";
  return <p className={`text-sm ${w === "fail" ? "text-rose-700" : w === "warn" ? "text-amber-700" : "text-emerald-700"}`}>{text}</p>;
}

function Stats({ stats }: { stats: Meta["stats"] }) {
  const avg = stats.ok ? stats.msTotal / stats.ok : 0;
  const totalRefs = stats.uploads + stats.reused;
  return (
    <dl className="grid grid-cols-2 gap-2 rounded-xl border border-stone-200 bg-white p-3 text-sm">
      <Stat k="Try-ons" v={String(stats.tryons)} />
      <Stat k="Success" v={stats.tryons ? Math.round((stats.ok / stats.tryons) * 100) + "%" : "—"} />
      <Stat k="Avg. render" v={avg ? fmt(avg) : "—"} />
      <Stat k="Uploads skipped" v={totalRefs ? Math.round((stats.reused / totalRefs) * 100) + "%" : "—"} />
    </dl>
  );
}
function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wider text-stone-500">{k}</dt>
      <dd className="font-serif text-xl tabular-nums">{v}</dd>
    </div>
  );
}

function IconBtn({ label, on, onClick, children }: { label: string; on?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={on}
      className={`h-8 w-8 rounded-full ${on ? "bg-stone-900 text-white" : "hover:bg-stone-100"}`}
    >
      {children}
    </button>
  );
}

function FileButton({
  label,
  accept,
  multiple,
  onFiles,
  subtle,
}: {
  label: string;
  accept: string;
  multiple?: boolean;
  onFiles: (f: FileList | null) => void;
  subtle?: boolean;
}) {
  return (
    <label
      className={`inline-flex cursor-pointer items-center rounded-full px-4 py-1.5 text-sm focus-within:ring-2 focus-within:ring-stone-500 ${subtle ? "text-stone-600 hover:bg-stone-100" : "bg-stone-900 text-white"}`}
    >
      {label}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </label>
  );
}
