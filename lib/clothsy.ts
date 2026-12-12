// Server-only client for the Clothsy AI try-on API.
// Docs: https://clothsyai.fabricvton.com/docs/api/
// The API key never leaves the server. Without a key (or with CLOTHSY_MOCK=1)
// the client runs in mock mode so the UI can be developed without spending credits.
import "server-only";
import { randomUUID } from "node:crypto";

const BASE = process.env.CLOTHSY_BASE_URL ?? "https://api.clothsyai.fabricvton.com/api/v1";

export type ImageRef = { imageId: string } | { url: string };
export type TryonStatus = "pending" | "success" | "failed";
export interface Tryon {
  id: string;
  status: TryonStatus;
  resultUrl: string | null;
  message?: string;
}

export class ClothsyError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}

export function isMock(): boolean {
  return process.env.CLOTHSY_MOCK === "1" || !process.env.CLOTHSY_API_KEY;
}

const RETRYABLE = new Set([429, 500, 502, 503]);

async function call<T>(path: string, init: RequestInit, attempt = 0): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${process.env.CLOTHSY_API_KEY}`, ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(75_000),
      cache: "no-store",
    });
  } catch (e) {
    // Network error or timeout: retry (callers reuse the same Idempotency-Key).
    if (attempt < 3) {
      await sleep(1000 * 2 ** attempt);
      return call(path, init, attempt + 1);
    }
    throw new ClothsyError(503, "UNAVAILABLE", `Network error: ${(e as Error).message}`);
  }
  const text = await res.text();
  const body = text ? safeJson(text) : {};
  if (!res.ok) {
    const retryAfter = Number(res.headers.get("retry-after")) || undefined;
    if (RETRYABLE.has(res.status) && attempt < 3 && res.status !== 429) {
      await sleep(1000 * 2 ** attempt);
      return call(path, init, attempt + 1);
    }
    throw new ClothsyError(
      res.status,
      (body as { code?: string }).code ?? "HTTP_" + res.status,
      (body as { error?: string }).error ?? res.statusText,
      retryAfter,
    );
  }
  return body as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { error: text.slice(0, 200) };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------- mock store (dev only) ----------------
type MockImage = { dataUrl: string };
type MockTryon = { createdAt: number; person: ImageRef; garment: ImageRef; durationMs: number };
const g = globalThis as unknown as { __mockImages?: Map<string, MockImage>; __mockTryons?: Map<string, MockTryon> };
const mockImages = (g.__mockImages ??= new Map());
const mockTryons = (g.__mockTryons ??= new Map());

function mockResolve(ref: ImageRef): string | null {
  if ("url" in ref) return ref.url;
  return mockImages.get(ref.imageId)?.dataUrl ?? null;
}

// ---------------- public API ----------------
export async function uploadImage(file: Blob, filename: string): Promise<{ id: string; expiresAt: string }> {
  if (isMock()) {
    const buf = Buffer.from(await file.arrayBuffer());
    const id = "img_mock_" + randomUUID().slice(0, 8);
    mockImages.set(id, { dataUrl: `data:${file.type || "image/jpeg"};base64,${buf.toString("base64")}` });
    return { id, expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString() };
  }
  const form = new FormData();
  form.append("file", file, filename);
  return call("/images", { method: "POST", body: form });
}

export async function createTryon(args: {
  person: ImageRef;
  garment: ImageRef;
  title?: string;
  idempotencyKey?: string;
}): Promise<Tryon> {
  if (isMock()) {
    const id = "mock-" + randomUUID();
    mockTryons.set(id, { createdAt: Date.now(), person: args.person, garment: args.garment, durationMs: 2500 + Math.random() * 3000 });
    return { id, status: "pending", resultUrl: null };
  }
  const body: Record<string, unknown> = { consent: true };
  if ("imageId" in args.person) body.personImageId = args.person.imageId;
  else body.personImageUrl = args.person.url;
  if ("imageId" in args.garment) body.garmentImageId = args.garment.imageId;
  else body.garmentImageUrl = args.garment.url;
  if (args.title) body.title = args.title.slice(0, 120);
  const r = await call<{ id: string; status: TryonStatus; resultUrl?: string | null; message?: string }>("/tryons", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": args.idempotencyKey ?? randomUUID() },
    body: JSON.stringify(body),
  });
  return { id: r.id, status: r.status, resultUrl: r.resultUrl ?? null, message: r.message };
}

export async function getTryon(id: string): Promise<Tryon> {
  if (isMock()) {
    const t = mockTryons.get(id);
    if (!t) throw new ClothsyError(404, "NOT_FOUND", "Unknown try-on");
    if (Date.now() - t.createdAt < t.durationMs) return { id, status: "pending", resultUrl: null };
    // Mock "result": the person photo, so the UI flow is testable without credits.
    return { id, status: "success", resultUrl: mockResolve(t.person) };
  }
  if (!/^[A-Za-z0-9._-]{4,512}$/.test(id) || id.includes("..")) throw new ClothsyError(400, "BAD_ID", "Bad try-on id");
  const r = await call<Tryon>(`/tryons/${id}`, { method: "GET" });
  return { id: r.id, status: r.status, resultUrl: r.resultUrl ?? null, message: r.message };
}
