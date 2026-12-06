// Same-origin proxy for finished try-on images, so the browser can keep a copy
// after the 24 h result link expires. Only Clothsy result hosts are allowed.
import { checkAccess } from "@/lib/guard";

const ALLOWED = new Set(["api.clothsyai.fabricvton.com", "clothsyai.fabricvton.com"]);

export async function GET(req: Request) {
  const denied = checkAccess(req);
  if (denied) return Response.json({ error: denied }, { status: 401 });
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return Response.json({ error: "Bad url" }, { status: 400 });
  }
  if (target.protocol !== "https:" || !ALLOWED.has(target.hostname)) return Response.json({ error: "Host not allowed" }, { status: 400 });
  const upstream = await fetch(target, { redirect: "error", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!upstream?.ok) return Response.json({ error: "Upstream failed" }, { status: 502 });
  const type = upstream.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) return Response.json({ error: "Not an image" }, { status: 502 });
  return new Response(upstream.body, { headers: { "Content-Type": type, "Cache-Control": "private, max-age=86400" } });
}
