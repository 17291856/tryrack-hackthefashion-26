# TryRack — see your closet on you

**Track: Styling & Wardrobe** · HackTheFashion Global'26 · built on the [Clothsy AI try-on API](https://clothsyai.fabricvton.com/docs/api/)

Most of us wear 20% of our closet. TryRack helps you *wear what you already own*: photograph your clothes once, then build an outfit and see it on you before you get dressed.

## What it does

- **Layered outfit try-on.** Pick a bottom, a top and a jacket. TryRack dresses you from the inside out — bottoms, then the top, then outerwear — feeding each rendered result into the next try-on. One tap gives a full outfit, not a single garment.
- **Compare up to three pieces in parallel.** Can't decide between two shirts? They render side by side at the same time.
- **Shuffle an outfit.** Picks the pieces you have worn least, so forgotten clothes get a turn.
- **Photo pre-check before any credit is spent.** Resolution, framing, lighting, sharpness, contrast and (for garments) background are measured in the browser, with plain advice ("too dark — face a window"). Bad photos are the main reason try-ons get rejected or look wrong.
- **Before/after slider and 👍/👎 accuracy rating** on every look.
- **Lookbook that outlives the 24 h result link.** Results are copied into the browser (IndexedDB), with per-layer timing.

## Built for speed and accuracy

| What | Why it helps |
|---|---|
| Client-side resize to 1600 px JPEG (< 4 MB) | Smaller uploads, no `IMAGE_TOO_LARGE`, enough detail for fabric |
| Upload once, reuse the `img_…` id for 24 h (auto re-upload near expiry) | Skips the upload on repeat try-ons — the "Uploads skipped" stat shows the hit rate |
| Async create + polling (2.1 s, then 3 s; inside the 30/min limit) | Live timer per job instead of a frozen 45 s request |
| Parallel jobs in Compare mode | Three looks in about the time of one |
| `title` sent with every garment ("cropped denim jacket") | The API uses it to place the garment better |
| Idempotency key per job, reused on retry | A retried request is never charged twice |

## Privacy and safety

- Photos stay in your browser; they are sent only to the Clothsy API to render a look.
- Consent checkbox before a person photo is used (and the API's `consent: true` is sent only after it).
- The API key lives only on the server. Optional access code plus per-visitor and daily caps protect the demo's credits.

## Run it

```bash
npm install
cp .env.example .env.local   # add CLOTHSY_API_KEY, or leave empty for demo mode
npm run dev
```

Without a key the app runs in **demo mode**: the full flow works, but the "result" is your own photo.

## Stack

Next.js 16 (App Router, route handlers as the API proxy) · React 19 · Tailwind CSS 4 · idb-keyval

## License

MIT
