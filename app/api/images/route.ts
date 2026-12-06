import { uploadImage } from "@/lib/clothsy";
import { checkAccess } from "@/lib/guard";
import { errorResponse } from "@/lib/http";

const MAX = 4 * 1024 * 1024;

export async function POST(req: Request) {
  const denied = checkAccess(req);
  if (denied) return Response.json({ error: denied, code: "ACCESS_DENIED" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob)) return Response.json({ error: "Missing file", code: "NO_FILE" }, { status: 400 });
  if (!["image/jpeg", "image/png"].includes(file.type))
    return Response.json({ error: "Use a JPEG or PNG image", code: "UNSUPPORTED_IMAGE" }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: "Image is over 4 MB", code: "IMAGE_TOO_LARGE" }, { status: 413 });
  const t0 = Date.now();
  try {
    const r = await uploadImage(file, file.type === "image/png" ? "upload.png" : "upload.jpg");
    return Response.json({ ...r, ms: Date.now() - t0 });
  } catch (e) {
    return errorResponse(e);
  }
}
