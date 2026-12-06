// Protects the limited try-on credits on a public deployment:
// an optional access code (shared with judges) plus simple in-memory limits.
import "server-only";

const g = globalThis as unknown as { __hits?: Map<string, number[]>; __day?: { day: string; count: number } };
const hits = (g.__hits ??= new Map());

export function checkAccess(req: Request): string | null {
  const code = process.env.ACCESS_CODE;
  if (!code) return null;
  return req.headers.get("x-access-code") === code ? null : "Access code required. Ask the team or see the Devpost submission.";
}

/** Returns an error message when the caller should be throttled, else null. */
export function takeTryonSlot(req: Request): string | null {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const perHour = Number(process.env.TRYONS_PER_IP_PER_HOUR ?? 20);
  const list = (hits.get(ip) ?? []).filter((t: number) => now - t < 3600_000);
  if (list.length >= perHour) return `Hourly try-on limit (${perHour}) reached for this visitor.`;

  const day = new Date().toISOString().slice(0, 10);
  if (!g.__day || g.__day.day !== day) g.__day = { day, count: 0 };
  const perDay = Number(process.env.TRYONS_PER_DAY ?? 40);
  if (g.__day.count >= perDay) return `Daily try-on budget (${perDay}) reached. Please come back tomorrow.`;

  list.push(now);
  hits.set(ip, list);
  g.__day.count++;
  return null;
}
