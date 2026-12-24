import { NextRequest } from "next/server";
import type {
  AgentInputContent,
  AgentResponseView,
} from "@fal-ai/client";
import {
  encodeSseEvent,
  formatFriendlyServerError,
  getServerFalClient,
  serializeSnapshot,
} from "@/lib/fal-server";
import type { AttachmentItem } from "@/lib/types";

export const runtime = "nodejs";

interface AgentPostBody {
  prompt?: string;
  attachments?: AttachmentItem[];
  conversationId?: string;
}

export async function POST(request: NextRequest) {
  let body: AgentPostBody;
  try {
    body = (await request.json()) as AgentPostBody;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const prompt = (body.prompt ?? "").trim();
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];

  if (!prompt && attachments.length === 0) {
    return Response.json(
      { error: "Please enter a prompt or attach a file." },
      { status: 400 }
    );
  }

  const content: AgentInputContent[] = [];

  for (const att of attachments) {
    if (att.artifactId) {
      content.push({
        type: "fal.input_artifact",
        artifact_id: att.artifactId,
        revision: 1,
      });
    } else if (att.kind === "image") {
      content.push({
        type: "input_image",
        image_url: att.url,
      });
    } else {
      content.push({
        type: "input_file",
        file_url: att.url,
        ...(att.mimeType ? { mime_type: att.mimeType } : {}),
      });
    }
  }

  if (prompt) {
    content.push({
      type: "input_text",
      text: prompt,
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const fal = getServerFalClient();
        const agentStream = fal.agent.stream(
          {
            input: [{ role: "user", content }],
            ...(body.conversationId
              ? { conversation: body.conversationId }
              : {}),
          },
          {
            signal: request.signal,
          }
        );

        for await (const view of agentStream) {
          controller.enqueue(
            encodeSseEvent({
              type: "snapshot",
              snapshot: serializeSnapshot(view as AgentResponseView),
            })
          );
        }

        controller.enqueue(encodeSseEvent({ type: "done" }));
      } catch (error) {
        if (!request.signal.aborted) {
          const friendly = formatFriendlyServerError(error);
          controller.enqueue(
            encodeSseEvent({
              type: "error",
              message: friendly.message,
              code: friendly.code,
            })
          );
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}


