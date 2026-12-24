import { NextRequest } from "next/server";
import { isAgentStopped, type AgentAnswer } from "@fal-ai/client";
import {
  encodeSseEvent,
  formatFriendlyServerError,
  getServerFalClient,
  serializeSnapshot,
} from "@/lib/fal-server";

export const runtime = "nodejs";

interface AnswerPostBody {
  responseId?: string;
  inputRequestId?: string;
  answer?: AgentAnswer;
}

export async function POST(request: NextRequest) {
  let body: AnswerPostBody;
  try {
    body = (await request.json()) as AnswerPostBody;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  if (!body.responseId || !body.inputRequestId || !body.answer) {
    return Response.json(
      { error: "Missing responseId, inputRequestId, or answer." },
      { status: 400 }
    );
  }

  const { responseId, inputRequestId, answer } = body;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const fal = getServerFalClient();
        const updated = await fal.agent.responses.answer(
          responseId,
          {
            input_request_id: inputRequestId,
            answer,
          },
          { signal: request.signal }
        );

        controller.enqueue(
          encodeSseEvent({
            type: "snapshot",
            snapshot: serializeSnapshot(updated),
          })
        );

        if (!isAgentStopped(updated)) {
          for await (const view of fal.agent.responses.stream(responseId, {
            signal: request.signal,
          })) {
            controller.enqueue(
              encodeSseEvent({
                type: "snapshot",
                snapshot: serializeSnapshot(view),
              })
            );
          }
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
