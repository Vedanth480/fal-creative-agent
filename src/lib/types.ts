export type AttachmentKind = "image" | "video" | "file";

export interface AttachmentItem {
  id: string;
  kind: AttachmentKind;
  url: string;
  name: string;
  mimeType?: string;
  /** Present when referencing a generated fal artifact directly. */
  artifactId?: string;
}

export interface MediaAsset {
  id: string;
  kind: "image" | "video" | "audio" | "3d" | "file";
  url: string;
  mimeType: string;
  title?: string;
}

export interface PendingQuestion {
  id: string;
  text: string;
  multiple: boolean;
  allowText: boolean;
  options: Array<{
    id: string;
    label: string;
    description?: string;
  }>;
}

export type PendingInput =
  | {
      id: string;
      kind: "clarification";
      prompt: string;
      questions: PendingQuestion[];
    }
  | {
      id: string;
      kind: "approval";
      prompt: string;
      acceptedAnswers: Array<"approve" | "reject">;
    };

export interface OperationStatus {
  id: string;
  name: string;
  kind: string;
  status: "queued" | "in_progress" | "completed" | "failed" | "cancelled";
  progressText?: string;
  progressPercent?: number;
  errorMessage?: string;
}

export interface AgentSnapshotDTO {
  responseId: string;
  conversationId: string;
  status:
    | "queued"
    | "in_progress"
    | "completed"
    | "incomplete"
    | "failed"
    | "cancelled";
  phase:
    | "queued"
    | "running"
    | "waiting_for_input"
    | "cancelling"
    | "finished";
  sequenceNumber: number;
  text: string;
  statusLabel: string;
  operations: OperationStatus[];
  media: MediaAsset[];
  pendingInputs: PendingInput[];
  errorMessage?: string;
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  createdAt: number;
  text: string;
  attachments?: AttachmentItem[];
  /** Assistant-specific structured state */
  responseId?: string;
  status?: AgentSnapshotDTO["status"];
  phase?: AgentSnapshotDTO["phase"];
  statusLabel?: string;
  operations?: OperationStatus[];
  media?: MediaAsset[];
  pendingInputs?: PendingInput[];
  answeredInputIds?: string[];
  errorMessage?: string;
}

export interface StudioConversation {
  id: string;
  title: string;
  /** Server-side fal conversation ID returned after the first agent turn. */
  falConversationId?: string;
  updatedAt: number;
  turns: ChatTurn[];
}

export type StreamServerEvent =
  | { type: "snapshot"; snapshot: AgentSnapshotDTO }
  | { type: "error"; message: string; code?: string }
  | { type: "done" };
