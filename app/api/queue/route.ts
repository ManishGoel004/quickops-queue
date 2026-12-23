import { getQueue } from "../../../lib/database";
import { queueResponse } from "../../../lib/http";

export const dynamic = "force-dynamic";

export function GET() {
  return queueResponse(getQueue);
}
