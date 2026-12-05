import { evaluateLiveMlpPayload } from "../lib/titanServerCore.mjs";

export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const result = await evaluateLiveMlpPayload(body);
  return Response.json(result.body, { status: result.status });
}
