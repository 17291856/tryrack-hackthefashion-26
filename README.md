# TryRack — see your closet on you

**Track: Styling & Wardrobe** · HackTheFashion Global'26 · built on the [Clothsy AI try-on API](https://clothsyai.fabricvton.com/docs/api/)

A quarter of the clothes in the average UK wardrobe haven't been worn for a year ([WRAP, 2022](https://www.circularonline.co.uk/?p=57037)). TryRack helps you *wear what you already own*: snap your clothes once, run client-side photo quality checks before spending an API credit, layer a full outfit inside-out, or compare up to 3 pieces in parallel.

- **Live prototype:** https://tryrack-hackthefashion-26.vercel.app
- **Judge Access Code:** `HACKFASHION26` *(protects our 100-credit hackathon quota)*
- **Demo video:** https://youtu.be/RxRPni2MabU *(Unlisted, 89s)*
- **Source code:** https://github.com/17291856/tryrack-hackthefashion-26

![TryRack sample wardrobe ready for 3-layer try-on](assets/screenshots/01-closet-ready.png)

![TryRack live try-on metrics and comparison view](assets/screenshots/03-compare-stats.png)

## Quick try for judges
1. Open https://tryrack-hackthefashion-26.vercel.app/?code=HACKFASHION26 (the link fills in the access code).
2. The page opens on a **recorded** 3-layer result from the live API (12 Dec 2026) with a before/after slider, so you can see the output even if the try-on service is unavailable.
3. Click **`Load sample closet`** in the header to load an AI-generated full-body studio model and 4 studio garments (`Indigo straight-leg denim jeans`, `Sage ribbed knit sweater`, `Blue striped Oxford shirt`, `Tan suede trucker jacket`) through the real client-side `PhotoChecks` pipeline.
4. Click **`Try on outfit (3 layers)`** (or switch to **`Compare up to 3`**) to watch live Clothsy AI rendering and inspect the Before/After slider in Lookbook.

## Project timeline
TryRack is an existing project: a first version running in mock mode (no live API) was committed on 6 December 2026, before the submission period opened on 8 December.

Added during the submission period:
- **12 Dec:** live Clothsy API integration, the AI-generated sample closet and the verified 3-layer run.
- **26 Dec:** that recorded result on the first screen; `?code=` judge link; a visible hint when the access code is missing; a clear message, with a link to the recorded result, when the try-on service is unavailable. The organisers [announced a temporary API outage](https://hackthefashion-global-26.devpost.com/updates) on 25 December.

## What it does
- **Layered outfit try-on.** Pick a bottom, a top, and outerwear. TryRack dresses you inside-out — bottoms first, then top, then jacket — feeding each Clothsy result URL into the next layer.
- **Compare up to three pieces in parallel.** Dispatch up to 3 concurrent Clothsy jobs side-by-side.
- **Shuffle an outfit.** Picks the least-worn complete outfit from your closet so forgotten pieces get worn.
- **Client-side photo pre-check before spending credits.** Measures resolution, portrait framing, brightness/exposure, Laplacian blur variance, border uniformity, and contrast in-browser before uploading.
- **Before/After slider, `AI preview` badge, 👍/👎 accuracy rating & offline Lookbook.** Results are proxied via `/api/result` and saved into browser IndexedDB so they outlive Clothsy's 24-hour signed result links.

## Verified measurements (live Clothsy API, 2026-12-12)
- **3-layer full outfit (`jeans -> sweater -> jacket`):** `15.6s + 18.0s + 24.4s = 60.7s total` (`19.3s` avg per layer, `3/3` succeeded).
- **Single-garment smoke run (`sage ribbed knit crewneck sweater`):** upload `989 ms` (person) + `606 ms` (garment), render `21.0s` (`4` polls), `119 KB` JPEG result.
- Full verification details and constraints: [FACTS.md](FACTS.md).

## Built for reliability & credit safety
| What | Why it helps |
|---|---|
| Client-side resize to max `1600 px` JPEG (`< 3.8 MB`) | Prevents `IMAGE_TOO_LARGE` and speeds up uploads |
| `img_...` ID reuse in IndexedDB (`24 h` TTL) | Skips redundant `POST /images` uploads on repeat try-ons |
| Async `POST /tryons` + adaptive polling (`2.1 s` -> `3 s`) + `Idempotency-Key` | Fits within `30/min` polling limits and prevents double charges on retry |
| Server-only `CLOTHSY_API_KEY` + `ACCESS_CODE` + per-IP/daily rate caps | Protects hackathon credits while keeping client photos strictly local |

## Run locally
```bash
npm install
cp .env.example .env.local   # add CLOTHSY_API_KEY, or leave empty for demo/mock mode
npm run dev
```

Without a `CLOTHSY_API_KEY`, TryRack runs in **demo mode** (placeholder echo results so the full UI flow works offline).

## Stack & AI Disclosure
Next.js 16.5.0 (App Router, Turbopack) · React 19 · Tailwind CSS 4 · `idb-keyval`  
Built with an AI coding agent; sample studio portraits and flat-lay garments in `public/samples/` are AI-generated.

## License
MIT
