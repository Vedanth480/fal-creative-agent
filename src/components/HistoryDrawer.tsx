"use client";

import { Plus, Trash2, X } from "lucide-react";
import type { StudioConversation } from "@/lib/types";

interface HistoryDrawerProps {
  open: boolean;
  conversations: StudioConversation[];
  activeId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function HistoryDrawer({
  open,
  conversations,
  activeId,
  onClose,
  onSelect,
  onNew,
  onDelete,
}: HistoryDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1C1B19]/15"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-xs flex-col border-l border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
          <span className="text-[14px] font-medium text-[var(--ink)]">
            Past conversations
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
            aria-label="Close history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onNew();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[13px] font-medium text-[var(--ink)] transition-colors hover:border-[#CFCBC2]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
            New conversation
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {conversations.length === 0 ? (
            <p className="px-2 py-6 text-center text-[13px] text-[var(--ink-muted)]">
              No saved conversations yet.
            </p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeId;
              const mediaCount = conv.turns.reduce(
                (sum, t) => sum + (t.media?.length ?? 0),
                0
              );

              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors ${
                    isActive
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-transparent hover:border-[var(--border)] hover:bg-[var(--bg)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(conv.id);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[13px] font-medium text-[var(--ink)]">
                      {conv.title || "Untitled session"}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
                      {formatRelativeTime(conv.updatedAt)}
                      {mediaCount > 0
                        ? ` · ${mediaCount} ${mediaCount === 1 ? "result" : "results"}`
                        : ""}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(conv.id)}
                    aria-label={`Delete ${conv.title}`}
                    className="ml-2 rounded p-1 text-[var(--ink-muted)] opacity-0 transition-opacity hover:text-[#B43C38] group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
