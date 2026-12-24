import type { StreamServerEvent } from "./types";

/**
 * Reads an SSE response stream and dispatches parsed JSON events cleanly.
 * Handles partial chunks across network reads without losing frames.
 */
export async function consumeSseStream(
  response: Response,
  onEvent: (event: StreamServerEvent) => void
): Promise<void> {
  if (!response.body) {
    throw new Error("The server response did not include a stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        const line = frame
          .split("\n")
          .find((l) => l.startsWith("data:"));
        if (!line) continue;

        const payload = line.slice(5).trim();
        if (!payload) continue;

        try {
          const parsed = JSON.parse(payload) as StreamServerEvent;
          onEvent(parsed);
        } catch {
          // Ignore malformed keepalive or partial lines
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
