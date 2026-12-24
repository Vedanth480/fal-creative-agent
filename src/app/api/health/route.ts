import { hasFalCredentials } from "@/lib/fal-server";

export const runtime = "nodejs";

export async function GET() {
  return Response.json({
    configured: hasFalCredentials(),
  });
}
