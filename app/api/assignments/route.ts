import { runAssignment } from "../../../lib/database";
import { badRequest, queueResponse } from "../../../lib/http";

export async function POST(request: Request) {
  const body = await request.text();
  if (body && !/^\s*\{\s*\}\s*$/.test(body)) {
    return badRequest("Run assignment with an empty body or an empty JSON object.");
  }
  return queueResponse(runAssignment);
}
