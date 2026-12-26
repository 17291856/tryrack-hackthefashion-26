// Browser-side calls to our own API routes (which hold the Clothsy key).

export type Ref = { imageId: string } | { url: string };
export interface TryonResult {
  id: string;
  status: "success" | "failed";
  resultUrl: string | null;
  message?: string;
  /** ms from our request until the job was accepted */
  acceptMs: number;
  /** ms from our request until the final status was seen */
  totalMs: number;
  polls: number;
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

let accessCode = "";
export function setAccessCode(code: string) {
  accessCode = code;
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { ...(init.headers ?? {}), ...(accessCode ? { "x-access-code": accessCode } : {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.code ?? "HTTP_" + res.status, friendly(body.code, body.error), res.status);
  return body as T;
}

const FRIENDLY: Record<string, string> = {
  PERSON_PHOTO_REJECTED: "The try-on service couldn't find a clear person in that photo. Try a well-lit photo of you facing the camera.",
  GARMENT_REJECTED: "The garment photo was rejected. Use a product shot or flat lay of a single item.",
  IMAGE_REJECTED: "That image was rejected by the try-on service.",
  INSUFFICIENT_CREDITS: "The demo has used up its try-on credits.",
  RATE_LIMITED: "Too many try-ons at once — waiting a moment and retrying.",
  ACCESS_DENIED: "This demo needs an access code.",
  UNAVAILABLE: "Clothsy's try-on service is temporarily unavailable. Your photo and closet are saved — please try again later.",
};
function friendly(code: string | undefined, fallback: string | undefined) {
  return (code && FRIENDLY[code]) || fallback || "Something went wrong";
}

export async function status(): Promise<{ mock: boolean; accessCodeRequired: boolean }> {
  return req("/api/status");
}

export async function upload(blob: Blob): Promise<{ id: string; expiresAt: string; ms: number }> {
  const fd = new FormData();
  fd.append("file", blob, "photo.jpg");
  return req("/api/images", { method: "POST", body: fd });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Start a try-on and poll until it finishes. onTick reports elapsed ms for live timers. */
export async function runTryon(
  args: { person: Ref; garment: Ref; title?: string },
  onTick?: (elapsedMs: number) => void,
): Promise<TryonResult> {
  const t0 = performance.now();
  const idempotencyKey = crypto.randomUUID();
  let created: { id: string; status: string; resultUrl: string | null; message?: string } | null = null;
  for (let attempt = 0; !created; attempt++) {
    try {
      created = await req("/api/tryons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...args, consent: true, idempotencyKey }),
      });
    } catch (e) {
      // Same idempotency key on retry: never charged twice.
      if (e instanceof ApiError && e.code === "RATE_LIMITED" && attempt < 4) {
        await sleep(5000 * (attempt + 1));
        continue;
      }
      throw e;
    }
  }
  const acceptMs = performance.now() - t0;
  let cur = created;
  let polls = 0;
  const timer = onTick ? setInterval(() => onTick(performance.now() - t0), 100) : null;
  try {
    // Poll fast at first (most results arrive in under 30 s), then back off.
    while (cur.status === "pending") {
      if (performance.now() - t0 > 180_000) throw new ApiError("TIMEOUT", "The try-on took too long. Please try again.", 504);
      await sleep(polls < 10 ? 2100 : 3000); // API allows 30 polls/min per try-on
      polls++;
      cur = await req(`/api/tryons/${encodeURIComponent(cur.id)}`);
    }
  } finally {
    if (timer) clearInterval(timer);
  }
  return {
    id: cur.id,
    status: cur.status as "success" | "failed",
    resultUrl: cur.resultUrl,
    message: cur.message,
    acceptMs,
    totalMs: performance.now() - t0,
    polls,
  };
}
