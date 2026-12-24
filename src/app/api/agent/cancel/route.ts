import { NextRequest } from "next/server";
import {
  formatFriendlyServerError,
  getServerFalClient,
  serializeSnapshot,
} from "@/lib/fal-server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: { responseId?: string };
  try {
    body = (await request.json()) as { responseId?: string };
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  if (!body.responseId) {
    return Response.json({ error: "Missing responseId." }, { status: 400 });
  }

  try {
    const fal = getServerFalClient();
    const cancelled = await fal.agent.responses.cancel(body.responseId);
    return Response.json({ snapshot: serializeSnapshot(cancelled) });
  } catch (error) {
    const friendly = formatFriendlyServerError(error);
    return Response.json({ error: friendly.message }, { status: 500 });
  }
}
