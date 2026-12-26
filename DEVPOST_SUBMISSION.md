# HackTheFashion Global'26 — Devpost Submission Draft (TryRack)

**Title:** TryRack — see your closet on you
**Tagline:** Style the clothes you already own. Layered outfit try-on and 3-way parallel comparison powered by Clothsy AI, with client-side photo checks.
**Track:** Styling & Wardrobe

## Built With
`nextjs`, `react`, `typescript`, `tailwindcss`, `clothsy-ai`, `indexeddb`

## Links
- **Live URL:** https://tryrack-hackthefashion-26.vercel.app *(Judge Access Code: `HACKFASHION26`)*
- **GitHub Repo:** https://github.com/17291856/tryrack-hackthefashion-26
- **Demo Video:** https://youtu.be/RxRPni2MabU *(89s Unlisted YouTube demo)*

## Inspiration
A quarter of the clothes in the average UK wardrobe haven't been worn for a year ([WRAP, 2022](https://www.circularonline.co.uk/?p=57037)), and it's hard to visualize how individual items layer together before getting dressed. Existing virtual try-on demos usually wrap a single call to replace a t-shirt and fail silently on blurry or dark photos.

## What it does
TryRack is a local-first virtual wardrobe and styling studio built around the **Clothsy AI Virtual Try-On API**:
1. **Studio Photo Pre-Check (zero wasted credits):** Checks resolution, framing ratio, exposure, sharpness (Laplacian variance), border cleanliness, and contrast in the browser before any upload.
2. **Inside-Out Layered Outfit Chaining:** Combines bottoms -> top -> outerwear sequentially, passing each rendered `resultUrl` as the input to the next layer.
3. **3-Way Parallel Compare & Least-Worn Shuffle:** Renders up to 3 candidate pieces concurrently and tracks wear counts in IndexedDB to suggest forgotten items.
4. **Same-Origin Lookbook Persistence:** Proxies Clothsy's 24-hour signed result images through `/api/result` into IndexedDB alongside before/after comparison sliders, `AI preview` badges, per-layer render timings, and 👍/👎 feedback.
5. **One-Click Judge Demo:** `Load sample closet` loads an AI-generated full-body studio portrait and 4 flat-lay studio garments right in the browser.

## How we built it
- **Frontend:** Next.js 16.5 (App Router, Turbopack), React 19, Tailwind CSS 4, `idb-keyval` (IndexedDB storage), HTML5 Canvas photo analysis.
- **Backend / Credit Guards:** Next.js Route Handlers hold `CLOTHSY_API_KEY` strictly server-side, verify `consent: true`, enforce `ACCESS_CODE` + per-IP/hourly and daily quotas, pass garment `title` hints + `Idempotency-Key` headers, and allowlist Clothsy hosts on `/api/result`.

## Verified Live API Metrics (2026-12-12)
- End-to-end 3-layer chained outfit (`indigo jeans -> sage knit sweater -> tan suede jacket`): **60.7s total** (`15.6s + 18.0s + 24.4s`, `19.3s` avg per layer, 3/3 succeeded).
- Single-garment smoke run: `989 ms` + `606 ms` uploads, `21.0s` render (`4` polls).

## Challenges we ran into
- Real Clothsy `POST /api/v1/images` returns 162-character signed `img_<payload>.<sig>` identifiers containing `.` — our initial 80-character `[\w-]+` validator blocked live try-ons during E2E testing until fixed.
- Designing safe client-side image compression and `img_*` 24-hour ID caching so chained layers don't re-upload static assets.

## Accomplishments & What we learned
- Caught and resolved real API contract differences via live E2E browser testing before deployment.
- Built a complete wardrobe workflow around Clothsy AI rather than a thin single-image wrapper.

## What's next
- Record and attach a 1–3 minute walkthrough video, then submit to HackTheFashion Global'26 before Dec 31.
- Mobile camera capture polish and seasonal capsule-wardrobe presets.

## AI Disclosure
Built with an AI coding agent; sample demo portraits and garment images in `public/samples/` are AI-generated studio assets.
