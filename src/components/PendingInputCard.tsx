"use client";

import { useState } from "react";
import type { PendingInput } from "@/lib/types";

interface PendingInputCardProps {
  input: PendingInput;
  disabled?: boolean;
  onSubmitClarification: (
    inputRequestId: string,
    answers: Array<{
      question_id: string;
      selected_option_ids: string[];
      text?: string;
    }>
  ) => void;
  onSubmitApproval: (
    inputRequestId: string,
    decision: "approve" | "reject"
  ) => void;
}

export function PendingInputCard({
  input,
  disabled,
  onSubmitClarification,
  onSubmitApproval,
}: PendingInputCardProps) {
  const [selectedByQuestion, setSelectedByQuestion] = useState<
    Record<string, string[]>
  >({});
  const [textByQuestion, setTextByQuestion] = useState<Record<string, string>>(
    {}
  );

  if (input.kind === "approval") {
    return (
      <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <p className="text-[14px] leading-relaxed text-[var(--ink)]">
          {input.prompt || "Approve this step to continue?"}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {input.acceptedAnswers.includes("approve") && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSubmitApproval(input.id, "approve")}
              className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Approve and run
            </button>
          )}
          {input.acceptedAnswers.includes("reject") && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSubmitApproval(input.id, "reject")}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)] disabled:opacity-50"
            >
              Cancel step
            </button>
          )}
        </div>
      </div>
    );
  }

  const toggleOption = (
    questionId: string,
    optionId: string,
    multiple: boolean
  ) => {
    setSelectedByQuestion((prev) => {
      const current = prev[questionId] ?? [];
      if (multiple) {
        const exists = current.includes(optionId);
        return {
          ...prev,
          [questionId]: exists
            ? current.filter((id) => id !== optionId)
            : [...current, optionId],
        };
      }
      return {
        ...prev,
        [questionId]: current[0] === optionId ? [] : [optionId],
      };
    });
  };

  const canSubmit = input.questions.every((q) => {
    const selected = selectedByQuestion[q.id] ?? [];
    const text = (textByQuestion[q.id] ?? "").trim();
    return selected.length > 0 || text.length > 0;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || disabled) return;
    onSubmitClarification(
      input.id,
      input.questions.map((q) => ({
        question_id: q.id,
        selected_option_ids: selectedByQuestion[q.id] ?? [],
        text: (textByQuestion[q.id] ?? "").trim() || undefined,
      }))
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      {input.prompt && (
        <p className="text-[14px] text-[var(--ink-muted)]">{input.prompt}</p>
      )}

      {input.questions.map((q) => {
        const selected = selectedByQuestion[q.id] ?? [];
        return (
          <div key={q.id} className="space-y-2.5">
            <p className="text-[14px] font-medium text-[var(--ink)]">
              {q.text}
            </p>

            {q.options.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {q.options.map((opt) => {
                  const isSelected = selected.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleOption(q.id, opt.id, q.multiple)}
                      className={`rounded-lg border px-3 py-1.5 text-left text-[13px] transition-colors ${
                        isSelected
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--ink)]"
                          : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] hover:border-[#CFCBC2]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {opt.description && (
                        <span className="ml-1.5 text-[12px] text-[var(--ink-muted)]">
                          — {opt.description}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {q.allowText && (
              <input
                type="text"
                disabled={disabled}
                value={textByQuestion[q.id] ?? ""}
                onChange={(e) =>
                  setTextByQuestion((prev) => ({
                    ...prev,
                    [q.id]: e.target.value,
                  }))
                }
                placeholder="Or type your preference…"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            )}
          </div>
        );
      })}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!canSubmit || disabled}
          className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Continue
        </button>
      </div>
    </form>
  );
}
