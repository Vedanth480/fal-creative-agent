import {
  createFalClient,
  type AgentActivity,
  type AgentArtifact,
  type AgentInputRequest,
  type AgentOperation,
  type AgentResponseView,
  type FalClient,
} from "@fal-ai/client";
import type {
  AgentSnapshotDTO,
  MediaAsset,
  OperationStatus,
  PendingInput,
  StreamServerEvent,
} from "./types";

export function hasFalCredentials(): boolean {
  return Boolean(
    process.env.FAL_KEY?.trim() ||
      (process.env.FAL_KEY_ID?.trim() && process.env.FAL_KEY_SECRET?.trim())
  );
}

export function getServerFalClient(): FalClient {
  const key = process.env.FAL_KEY?.trim();
  const keyPair =
    process.env.FAL_KEY_ID?.trim() && process.env.FAL_KEY_SECRET?.trim()
      ? `${process.env.FAL_KEY_ID.trim()}:${process.env.FAL_KEY_SECRET.trim()}`
      : undefined;

  const credentials = key || keyPair;
  if (!credentials) {
    throw new Error(
      "FAL_KEY is not configured. Copy .env.example to .env, add your FAL_KEY (with the AGENT permission preset), and restart the server."
    );
  }

  return createFalClient({
    credentials,
    retry: { maxRetries: 2 },
  });
}

function inferMediaKind(
  mediaType: AgentArtifact["media_type"],
  mimeType: string
): MediaAsset["kind"] {
  if (mediaType === "image" || mimeType.startsWith("image/")) return "image";
  if (mediaType === "video" || mimeType.startsWith("video/")) return "video";
  if (mediaType === "audio" || mimeType.startsWith("audio/")) return "audio";
  if (mediaType === "3d") return "3d";
  return "file";
}

function deriveStatusLabel(
  view: AgentResponseView,
  operations: OperationStatus[]
): string {
  if (view.status === "queued" || view.fal.phase === "queued") {
    return "Queued — waiting to start…";
  }

  if (view.fal.phase === "waiting_for_input") {
    return "Waiting for your reply…";
  }

  const activeOp = operations.find(
    (op) => op.status === "in_progress" || op.status === "queued"
  );
  if (activeOp) {
    if (activeOp.progressText) return activeOp.progressText;
    const lower = `${activeOp.kind} ${activeOp.name}`.toLowerCase();
    if (lower.includes("video")) return "Generating your video…";
    if (lower.includes("edit")) return "Editing your media…";
    if (lower.includes("image")) return "Generating your image…";
    return `Running ${activeOp.name}…`;
  }

  const activities = view.fal.activities ?? [];
  const runningActivity = [...activities]
    .reverse()
    .find((a: AgentActivity) => a.status === "running");
  if (runningActivity?.label) {
    return runningActivity.label.endsWith("…")
      ? runningActivity.label
      : `${runningActivity.label}…`;
  }

  if (view.status === "in_progress" || view.fal.phase === "running") {
    return "Thinking…";
  }

  return "Done";
}

function mapOperation(op: AgentOperation): OperationStatus {
  const completed = op.progress?.completed;
  const total = op.progress?.total;
  const progressPercent =
    typeof completed === "number" && typeof total === "number" && total > 0
      ? Math.round((completed / total) * 100)
      : undefined;

  return {
    id: op.id,
    name: op.name,
    kind: op.kind,
    status: op.status,
    progressText: op.progress?.message,
    progressPercent,
    errorMessage: op.error?.message,
  };
}

function mapArtifacts(artifacts: AgentArtifact[]): MediaAsset[] {
  const assets: MediaAsset[] = [];

  for (const artifact of artifacts) {
    const files = artifact.files ?? [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file?.url) continue;

      const mimeType = file.mime_type || "application/octet-stream";
      const metadataTitle =
        typeof artifact.metadata?.title === "string"
          ? artifact.metadata.title
          : undefined;

      assets.push({
        id: files.length === 1 ? artifact.id : `${artifact.id}-${i}`,
        kind: inferMediaKind(artifact.media_type, mimeType),
        url: file.url,
        mimeType,
        title: metadataTitle,
      });
    }
  }

  return assets;
}

function mapPendingInputs(inputs: AgentInputRequest[]): PendingInput[] {
  return inputs.map((item) => {
    if (item.kind === "approval") {
      return {
        id: item.id,
        kind: "approval",
        prompt: item.prompt,
        acceptedAnswers: item.accepted_answers,
      };
    }

    return {
      id: item.id,
      kind: "clarification",
      prompt: item.prompt,
      questions: item.questions.map((q) => ({
        id: q.id,
        text: q.text,
        multiple: q.multiple,
        allowText: q.allow_text,
        options: q.options.map((opt) => ({
          id: opt.id,
          label: opt.label,
          description: opt.description,
        })),
      })),
    };
  });
}

export function serializeSnapshot(view: AgentResponseView): AgentSnapshotDTO {
  const operations = view.output
    .filter((item): item is AgentOperation => item.type === "fal.operation")
    .map(mapOperation);

  const media = mapArtifacts(view.artifacts);
  const pendingInputs = mapPendingInputs(view.pending_inputs);
  const statusLabel = deriveStatusLabel(view, operations);

  return {
    responseId: view.id,
    conversationId: view.fal.conversation_id,
    status: view.status,
    phase: view.fal.phase,
    sequenceNumber: view.fal.sequence_number,
    text: view.output_text,
    statusLabel,
    operations,
    media,
    pendingInputs,
    errorMessage: view.error?.message,
  };
}

export function formatFriendlyServerError(error: unknown): {
  message: string;
  code?: string;
} {
  if (error instanceof Error) {
    const anyErr = error as Error & { status?: number; code?: string };
    const status = anyErr.status;

    if (status === 401 || status === 403) {
      return {
        code: "auth",
        message:
          "Your fal API key was rejected. Make sure FAL_KEY in your .env file uses the AGENT permission preset.",
      };
    }
    if (status === 429) {
      return {
        code: "rate_limit",
        message: "Too many requests right now. Wait a moment and try again.",
      };
    }
    if (error.message.includes("FAL_KEY is not configured")) {
      return {
        code: "missing_key",
        message: error.message,
      };
    }

    // Keep message concise and avoid exposing stack traces or internals
    const clean = error.message.split("\n")[0].slice(0, 240);
    return {
      code: anyErr.code,
      message: clean || "Something went wrong while talking to fal Agent.",
    };
  }

  return {
    message: "Something went wrong while talking to fal Agent.",
  };
}

export function encodeSseEvent(event: StreamServerEvent): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}
