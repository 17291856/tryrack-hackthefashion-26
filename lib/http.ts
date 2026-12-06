import "server-only";
import { ClothsyError } from "@/lib/clothsy";

export function errorResponse(e: unknown) {
  if (e instanceof ClothsyError)
    return Response.json(
      { error: e.message, code: e.code, retryAfter: e.retryAfter },
      { status: e.status >= 400 && e.status < 600 ? e.status : 502 },
    );
  console.error(e);
  return Response.json({ error: "Unexpected server error", code: "INTERNAL_ERROR" }, { status: 500 });
}
