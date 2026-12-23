import { createRequest } from "../../../lib/database";
import { badRequest, isJson, queueResponse } from "../../../lib/http";
import { validateRequest } from "../../../lib/validation";

export async function POST(request: Request) {
  if (!isJson(request)) return badRequest("Send the request as application/json.", 415);

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return badRequest("The request body must contain valid JSON.");
  }

  const result = validateRequest(input);
  if (!result.ok) {
    return Response.json({ error: result.error, fields: result.fields }, { status: 400 });
  }
  return queueResponse(() => createRequest(result.value), 201);
}
