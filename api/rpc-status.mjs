import { getRpcStatusPayload } from "../lib/titanServerCore.mjs";

export async function GET() {
  return Response.json(await getRpcStatusPayload());
}
