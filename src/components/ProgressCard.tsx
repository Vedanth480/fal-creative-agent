"use client";

import type { OperationStatus } from "@/lib/types";

interface ProgressCardProps {
  statusLabel: string;
  operations?: OperationStatus[];
  onCancel?: () => void;
}

export function ProgressCard({
  statusLabel,
  operations,
  onCancel,
}: ProgressCardProps) {
  const activeOp = operations?.find(
    (op) => op.status === "in_progress" || op.status === "queued"
  );
  const percent = activeOp?.progressPercent;
  const detailText = activeOp?.progressText || statusLabel;

  return (
    <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" />
          </span>
          <span className="text-[14px] font-medium text-[var(--ink)]">
            {detailText}
          </span>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-[var(--border)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)]"
          >
            Stop
          </button>
        )}
      </div>

      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]">
        {typeof percent === "number" ? (
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
            style={{ width: `${Math.max(6, Math.min(100, percent))}%` }}
          />
        ) : (
          <div className="h-full w-1/2 rounded-full bg-[var(--accent)] animate-studio-progress" />
        )}
      </div>
    </div>
  );
}
