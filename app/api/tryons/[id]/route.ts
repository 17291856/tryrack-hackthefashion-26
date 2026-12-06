import { getTryon } from "@/lib/clothsy";
import { checkAccess } from "@/lib/guard";
import { errorResponse } from "@/lib/http";


export async function GET(req: Request, ctx: RouteContext<"/api/tryons/[id]">) {
  const denied = checkAccess(req);
  if (denied) return Response.json({ error: denied, code: "ACCESS_DENIED" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    return Response.json(await getTryon(id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
