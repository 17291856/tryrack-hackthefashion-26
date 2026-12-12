# TryRack — Verified Facts (every number in README / Devpost traces here)

Verified 2026-12-12 against live Clothsy AI API (`https://api.clothsyai.fabricvton.com/api/v1`) and local production build (`next build` + `next start`).

## Build & Lint
- `npm run lint` (`eslint`): exit 0.
- `npm run build` (`next build`, Next.js `16.5.0` Turbopack): exit 0.
  - Static: `/`, `/_not-found`
  - Dynamic routes: `/api/images`, `/api/result`, `/api/status`, `/api/tryons`, `/api/tryons/[id]`

## Live Clothsy AI API Smoke Check (1 credit)
- Account credits: `100` -> `99`.
- Model upload (`public/samples/model-studio.jpg`, `864x1152` JPEG): `989 ms`.
- Garment upload (`public/samples/sage-knit-sweater.jpg`, `864x1152` JPEG): `606 ms`.
- Single try-on (`Sage ribbed knit crewneck sweater`, `consent: true`): `status: "success"`, `4` polls, `21,004 ms` (`21.0s`), JPEG `119,131` bytes from `api.clothsyai.fabricvton.com` (HTTP 200).
- Live bug caught & fixed during E2E: Clothsy returns signed `img_...` IDs containing `.` (~162 chars). Tightened validation regex in `app/api/tryons/route.ts` and `lib/clothsy.ts` (`<= 512` chars allowing `.`, blocking `..` traversal).

## Live 3-Layer E2E Run in Browser (`ego-browser`, Chromium, `next start`)
- Sample studio wardrobe (`Load sample closet` -> IndexedDB + real client-side `PhotoChecks`): 1 full-body studio model + 4 garments (`864x1152` JPEGs, AI-generated studio assets, zero real user PII).
- 3-layer chained outfit (`Indigo straight-leg denim jeans` -> `Sage ribbed knit sweater` -> `Tan suede trucker jacket`):
  - Credits: `99` -> `96` (3 credits used).
  - Layer timings: `15.6s` + `18.0s` + `24.4s` = `60.7s total`.
  - Session stats reported in UI: `Try-ons: 3`, `Success: 100%`, `Avg. render: 19.3s`.
  - Result fetched via same-origin `/api/result` proxy and persisted into IndexedDB Lookbook (`4 · Lookbook (1)`).
  - Captured console/page errors: `0`. Horizontal overflow on desktop (`1320px`) & mobile (`390px` viewport): `false`.

## Security & Credit Guards
- `CLOTHSY_API_KEY` stored only in server environment variables (`.env.local` gitignored; Vercel production env).
- Public deployment enforces `ACCESS_CODE`, `TRYONS_PER_IP_PER_HOUR`, and `TRYONS_PER_DAY` across `/api/images`, `/api/tryons`, `/api/tryons/[id]`, and `/api/result` (returns `401 ACCESS_DENIED` without header).

## AI Disclosure
Built with an AI coding agent; sample demo model and sample garment images in `public/samples/` are AI-generated studio assets.
