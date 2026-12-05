import { getConfigPayload } from "../lib/titanServerCore.mjs";

export async function GET() {
  return Response.json(getConfigPayload());
}
