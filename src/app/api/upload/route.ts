import { NextRequest } from "next/server";
import {
  formatFriendlyServerError,
  getServerFalClient,
  hasFalCredentials,
} from "@/lib/fal-server";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(request: NextRequest) {
  if (!hasFalCredentials()) {
    return Response.json(
      {
        error:
          "FAL_KEY is not configured. Add FAL_KEY to .env to upload files, or paste a public media URL instead.",
      },
      { status: 400 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return Response.json(
        { error: "Please select an image or video file to upload." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return Response.json(
        { error: "File is larger than 50 MB. Try a smaller image or video." },
        { status: 400 }
      );
    }

    const fal = getServerFalClient();
    const url = await fal.storage.upload(file);

    return Response.json({
      url,
      name: file.name,
      mimeType: file.type || "application/octet-stream",
    });
  } catch (error) {
    const friendly = formatFriendlyServerError(error);
    return Response.json({ error: friendly.message }, { status: 500 });
  }
}
