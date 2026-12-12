import { createTryon, isMock, type ImageRef } from "@/lib/clothsy";
import { checkAccess, takeTryonSlot } from "@/lib/guard";
import { errorResponse } from "@/lib/http";


function parseRef(v: unknown): ImageRef | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.imageId === "string" && /^img_[A-Za-z0-9._-]{2,512}$/.test(o.imageId) && !o.imageId.includes("..")) {
    return { imageId: o.imageId };
  }
  if (typeof o.url === "string" && /^https:\/\/[^\s]+$/.test(o.url) && o.url.length < 2048) return { url: o.url };
  if (typeof o.url === "string" && o.url.startsWith("data:") && isMock()) return { url: o.url };
  return null;
}

export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return Response.json({ error: denied, code: "ACCESS_DENIED" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Bad JSON", code: "BAD_REQUEST" }, { status: 400 });
  if (body.consent !== true)
    return Response.json({ error: "Consent is required for every try-on.", code: "CONSENT_REQUIRED" }, { status: 403 });
  const person = parseRef(body.person);
  const garment = parseRef(body.garment);
  if (!person || !garment) return Response.json({ error: "Need a person and a garment image", code: "BAD_REQUEST" }, { status: 400 });
  const key = typeof body.idempotencyKey === "string" && /^[\w-]{8,128}$/.test(body.idempotencyKey) ? body.idempotencyKey : undefined;
  const throttled = takeTryonSlot(req);
  if (throttled) return Response.json({ error: throttled, code: "BUDGET" }, { status: 429 });
  try {
    const t = await createTryon({
      person,
      garment,
      title: typeof body.title === "string" ? body.title : undefined,
      idempotencyKey: key,
    });
    return Response.json(t, { status: 202 });
  } catch (e) {
    return errorResponse(e);
  }
}
