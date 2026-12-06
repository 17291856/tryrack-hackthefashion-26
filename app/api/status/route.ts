import { connection } from "next/server";
import { isMock } from "@/lib/clothsy";

export async function GET() {
  await connection(); // read env at request time, not build time
  return Response.json({ mock: isMock(), accessCodeRequired: Boolean(process.env.ACCESS_CODE) });
}
