"use client";

import { AlertCircle, Film, Image as ImageIcon, RotateCcw } from "lucide-react";
import type { AttachmentItem, ChatTurn } from "@/lib/types";
import { MediaCard } from "./MediaCard";
import { PendingInputCard } from "./PendingInputCard";
import { ProgressCard } from "./ProgressCard";

interface MessageTurnProps {
  turn: ChatTurn;
  isBusy: boolean;
  onUseAsReference: (attachment: AttachmentItem) => void;
  onRetry?: () => void;
  onCancel?: () => void;
  onSubmitClarification: (
    responseId: string,
    inputRequestId: string,
    answers: Array<{
      question_id: string;
      selected_option_ids: string[];
      text?: string;
    }>
  ) => void;
  onSubmitApproval: (
    responseId: string,
    inputRequestId: string,
    decision: "approve" | "reject"
  ) => void;
}

export function MessageTurn({
  turn,
  isBusy,
  onUseAsReference,
  onRetry,
  onCancel,
  onSubmitClarification,
  onSubmitApproval,
}: MessageTurnProps) {
  if (turn.role === "user") {
    return (
      <div className="flex flex-col items-start gap-2.5">
        <div className="text-[12px] font-medium text-[var(--ink-muted)]">
          You
        </div>

        {turn.attachments && turn.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {turn.attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5 pr-3"
              >
                {att.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={att.url}
                    alt={att.name}
                    className="h-9 w-9 rounded object-cover bg-[#F3F2EE]"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded bg-[var(--bg)] text-[var(--ink-muted)]">
                    {att.kind === "video" ? (
                      <Film className="h-4 w-4" />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </div>
                )}
                <span className="max-w-[200px] truncate text-[13px] text-[var(--ink)]">
                  {att.name}
                </span>
              </div>
            ))}
          </div>
        )}

        {turn.text && (
          <div className="max-w-[65ch] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[15px] leading-[1.6] text-[var(--ink)] whitespace-pre-wrap">
            {turn.text}
          </div>
        )}
      </div>
    );
  }

  const isRunning =
    turn.status === "queued" ||
    turn.status === "in_progress" ||
    turn.phase === "queued" ||
    turn.phase === "running";

  const hasError =
    turn.status === "failed" ||
    turn.status === "incomplete" ||
    Boolean(turn.errorMessage);

  const visiblePendingInputs = (turn.pendingInputs ?? []).filter(
    (item) => !turn.answeredInputIds?.includes(item.id)
  );

  return (
    <div className="flex w-full flex-col items-start gap-3">
      <div className="text-[12px] font-medium text-[var(--ink-muted)]">
        Studio agent
      </div>

      {turn.text && (
        <div className="max-w-[65ch] rounded-xl bg-[var(--accent-soft)] px-4 py-3 text-[15px] leading-[1.6] text-[var(--ink)] whitespace-pre-wrap">
          {turn.text}
        </div>
      )}

      {isRunning && (
        <ProgressCard
          statusLabel={turn.statusLabel || "Working on your request…"}
          operations={turn.operations}
          onCancel={onCancel}
        />
      )}

      {turn.media &&
        turn.media.map((asset) => (
          <MediaCard
            key={asset.id}
            asset={asset}
            onUseAsReference={onUseAsReference}
          />
        ))}

      {turn.responseId &&
        visiblePendingInputs.map((pending) => (
          <PendingInputCard
            key={pending.id}
            input={pending}
            disabled={isBusy}
            onSubmitClarification={(inputRequestId, answers) =>
              onSubmitClarification(turn.responseId!, inputRequestId, answers)
            }
            onSubmitApproval={(inputRequestId, decision) =>
              onSubmitApproval(turn.responseId!, inputRequestId, decision)
            }
          />
        ))}

      {turn.status === "cancelled" && !turn.errorMessage && (
        <p className="text-[13px] text-[var(--ink-muted)]">
          Generation stopped.
        </p>
      )}

      {hasError && (
        <div className="w-full rounded-xl border border-[#E5C7C5] bg-[#FDF6F6] p-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B43C38]" />
            <div className="flex-1 space-y-1">
              <p className="text-[14px] font-medium text-[var(--ink)]">
                That generation failed — try again or rephrase your request
              </p>
              {turn.errorMessage && (
                <p className="text-[13px] text-[var(--ink-muted)]">
                  {turn.errorMessage}
                </p>
              )}
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                disabled={isBusy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--bg)] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
