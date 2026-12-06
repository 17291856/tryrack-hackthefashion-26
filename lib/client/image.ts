// Browser-side photo preparation: quality checks before spending a credit,
// and resizing so uploads are small (faster) but still detailed (accurate).

export type CheckLevel = "pass" | "warn" | "fail";
export interface PhotoCheck {
  id: string;
  label: string;
  level: CheckLevel;
  detail: string;
}
export interface PreparedImage {
  blob: Blob;
  width: number;
  height: number;
  thumb: string; // small data URL for the UI
  checks: PhotoCheck[];
  originalBytes: number;
}

export const MAX_SIDE = 1600;
const MAX_BYTES = 3.8 * 1024 * 1024;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image"));
    img.src = src;
  });
}

function canvasFor(img: HTMLImageElement, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff"; // flatten PNG transparency onto white for JPEG
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return { c, ctx, w, h };
}

function toBlob(c: HTMLCanvasElement, q: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), "image/jpeg", q));
}

/** Grayscale stats on a small copy: brightness, contrast, sharpness, border uniformity. */
function analyse(img: HTMLImageElement) {
  const { ctx, w, h } = canvasFor(img, 256);
  const d = ctx.getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    const v = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    gray[i] = v;
    sum += v;
  }
  const mean = sum / (w * h);
  let varSum = 0;
  for (let i = 0; i < gray.length; i++) varSum += (gray[i] - mean) ** 2;
  const std = Math.sqrt(varSum / gray.length);
  // Variance of the Laplacian: a standard blur measure.
  let lapSum = 0,
    lapSq = 0,
    n = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      lapSum += l;
      lapSq += l * l;
      n++;
    }
  const lapVar = lapSq / n - (lapSum / n) ** 2;
  // Border uniformity: std of the outer 6% frame (product shots want a clean background).
  const bw = Math.max(2, Math.round(w * 0.06));
  const bh = Math.max(2, Math.round(h * 0.06));
  const border: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (x < bw || x >= w - bw || y < bh || y >= h - bh) border.push(gray[y * w + x]);
  const bMean = border.reduce((a, b) => a + b, 0) / border.length;
  const bStd = Math.sqrt(border.reduce((a, b) => a + (b - bMean) ** 2, 0) / border.length);
  return { mean, std, lapVar, bStd };
}

export async function prepareImage(file: File, kind: "person" | "garment"): Promise<PreparedImage> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && file.type !== "")
    throw new Error("Please choose a photo (JPEG, PNG or WebP).");
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const checks = runChecks(img, kind);
    const { c } = canvasFor(img, MAX_SIDE);
    let q = 0.9;
    let blob = await toBlob(c, q);
    while (blob.size > MAX_BYTES && q > 0.5) {
      q -= 0.1;
      blob = await toBlob(c, q);
    }
    const t = canvasFor(img, 360);
    return { blob, width: c.width, height: c.height, thumb: t.c.toDataURL("image/jpeg", 0.8), checks, originalBytes: file.size };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function runChecks(img: HTMLImageElement, kind: "person" | "garment"): PhotoCheck[] {
  const W = img.naturalWidth,
    H = img.naturalHeight;
  const { mean, std, lapVar, bStd } = analyse(img);
  const out: PhotoCheck[] = [];
  const short = Math.min(W, H);
  out.push({
    id: "res",
    label: "Resolution",
    level: short >= 768 ? "pass" : short >= 512 ? "warn" : "fail",
    detail: `${W}×${H}px${short < 768 ? " — higher resolution gives more accurate fabric detail" : ""}`,
  });
  if (kind === "person") {
    const ratio = H / W;
    out.push({
      id: "frame",
      label: "Framing",
      level: ratio >= 1.15 ? "pass" : ratio >= 0.9 ? "warn" : "fail",
      detail:
        ratio >= 1.15
          ? "Portrait framing — good for a half or full body shot"
          : "Use a portrait photo that shows your torso (and legs for bottoms)",
    });
  }
  out.push({
    id: "light",
    label: "Lighting",
    level: mean >= 60 && mean <= 210 ? "pass" : mean >= 35 && mean <= 235 ? "warn" : "fail",
    detail: mean < 60 ? "Too dark — face a window or turn on a light" : mean > 210 ? "Overexposed — move out of direct light" : "Even exposure",
  });
  out.push({
    id: "sharp",
    label: "Sharpness",
    level: lapVar >= 120 ? "pass" : lapVar >= 45 ? "warn" : "fail",
    detail: lapVar >= 120 ? "Sharp" : "Looks blurry — hold still or tap to focus",
  });
  if (kind === "garment")
    out.push({
      id: "bg",
      label: "Background",
      level: bStd <= 28 ? "pass" : bStd <= 50 ? "warn" : "fail",
      detail: bStd <= 28 ? "Clean background — the garment is easy to isolate" : "Busy background — a flat lay on a plain surface works best",
    });
  out.push({
    id: "contrast",
    label: "Contrast",
    level: std >= 30 ? "pass" : std >= 18 ? "warn" : "fail",
    detail: std >= 30 ? "Good contrast" : "Low contrast — the subject blends into the background",
  });
  return out;
}

export function worstLevel(checks: PhotoCheck[]): CheckLevel {
  if (checks.some((c) => c.level === "fail")) return "fail";
  if (checks.some((c) => c.level === "warn")) return "warn";
  return "pass";
}
