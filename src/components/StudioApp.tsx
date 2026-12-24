"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { History, Plus } from "lucide-react";
import { consumeSseStream } from "@/lib/sse-client";
import {
  createConversation,
  deriveTitle,
  getConversationsServerSnapshot,
  getConversationsSnapshot,
  setStoredConversations,
  subscribeConversations,
} from "@/lib/storage";
import type {
  AgentSnapshotDTO,
  AttachmentItem,
  ChatTurn,
  StudioConversation,
} from "@/lib/types";
import { Composer } from "./Composer";
import { HistoryDrawer } from "./HistoryDrawer";
import { MessageTurn } from "./MessageTurn";

const STARTER_PROMPTS = [
  "Create a studio product photograph of a matte ceramic pour-over kettle on warm travertine stone",
  "Generate a 5-second slow camera pan video of morning mist drifting through a cedar forest",
  "Make a warm editorial portrait illustration of an architect sketching at a sunlit wooden desk",
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function StudioApp() {
  const conversations = useSyncExternalStore(
    subscribeConversations,
    getConversationsSnapshot,
    getConversationsServerSnapshot
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fallbackDraft] = useState<StudioConversation>(() =>
    createConversation()
  );

  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [falConfigured, setFalConfigured] = useState<boolean | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  // Check if FAL_KEY is configured on the server
  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        setFalConfigured(Boolean(data.configured));
      })
      .catch(() => {
        setFalConfigured(null);
      });
  }, []);

  const activeConversation = useMemo(() => {
    if (selectedId) {
      const match = conversations.find((c) => c.id === selectedId);
      if (match) return match;
    }
    return conversations[0] ?? fallbackDraft;
  }, [conversations, selectedId, fallbackDraft]);

  // Keep latest turn visible as updates stream in
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeConversation.turns]);

  const updateConversation = useCallback(
    (
      conv: StudioConversation,
      updater: (target: StudioConversation) => StudioConversation
    ) => {
      setStoredConversations((prev) => {
        const exists = prev.some((c) => c.id === conv.id);
        const base = exists ? prev : [conv, ...prev];
        return base.map((c) => (c.id === conv.id ? updater(c) : c));
      });
    },
    []
  );

  const applySnapshot = useCallback(
    (
      conv: StudioConversation,
      assistantTurnId: string,
      snap: AgentSnapshotDTO
    ) => {
      updateConversation(conv, (current) => ({
        ...current,
        falConversationId: snap.conversationId || current.falConversationId,
        updatedAt: Date.now(),
        turns: current.turns.map((t) =>
          t.id === assistantTurnId
            ? {
                ...t,
                responseId: snap.responseId,
                status: snap.status,
                phase: snap.phase,
                statusLabel: snap.statusLabel,
                text: snap.text || t.text,
                operations: snap.operations,
                media: snap.media,
                pendingInputs: snap.pendingInputs,
                errorMessage: snap.errorMessage,
              }
            : t
        ),
      }));
    },
    [updateConversation]
  );

  const markTurnError = useCallback(
    (conv: StudioConversation, assistantTurnId: string, message: string) => {
      updateConversation(conv, (current) => ({
        ...current,
        updatedAt: Date.now(),
        turns: current.turns.map((t) =>
          t.id === assistantTurnId
            ? {
                ...t,
                status: "failed",
                phase: "finished",
                errorMessage: message,
              }
            : t
        ),
      }));
    },
    [updateConversation]
  );

  const sendPrompt = useCallback(
    async (overridePrompt?: string, overrideAttachments?: AttachmentItem[]) => {
      if (isStreaming) return;

      const textToSend = (overridePrompt ?? prompt).trim();
      const filesToSend = overrideAttachments ?? attachments;
      if (!textToSend && filesToSend.length === 0) return;

      const targetConv = activeConversation;
      const existingFalConvId = targetConv.falConversationId;

      const userTurn: ChatTurn = {
        id: makeId("user"),
        role: "user",
        createdAt: Date.now(),
        text: textToSend,
        attachments: filesToSend.length > 0 ? filesToSend : undefined,
      };

      const assistantTurnId = makeId("assistant");
      const assistantPlaceholder: ChatTurn = {
        id: assistantTurnId,
        role: "assistant",
        createdAt: Date.now(),
        text: "",
        status: "in_progress",
        phase: "running",
        statusLabel: "Starting…",
      };

      if (overridePrompt === undefined) {
        setPrompt("");
        setAttachments([]);
      }

      setSelectedId(targetConv.id);
      updateConversation(targetConv, (current) => ({
        ...current,
        title:
          current.turns.length === 0 && textToSend
            ? deriveTitle(textToSend)
            : current.title,
        updatedAt: Date.now(),
        turns: [...current.turns, userTurn, assistantPlaceholder],
      }));

      setIsStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: textToSend,
            attachments: filesToSend,
            conversationId: existingFalConvId,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            errData.error || "Could not reach the creative agent."
          );
        }

        await consumeSseStream(res, (event) => {
          if (event.type === "snapshot") {
            applySnapshot(targetConv, assistantTurnId, event.snapshot);
          } else if (event.type === "error") {
            markTurnError(targetConv, assistantTurnId, event.message);
          }
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          markTurnError(
            targetConv,
            assistantTurnId,
            err instanceof Error
              ? err.message
              : "Something went wrong while running this request."
          );
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      activeConversation,
      applySnapshot,
      attachments,
      isStreaming,
      markTurnError,
      prompt,
      updateConversation,
    ]
  );

  const handleAnswer = useCallback(
    async (
      assistantTurnId: string,
      responseId: string,
      inputRequestId: string,
      answer:
        | {
            kind: "answers";
            answers: Array<{
              question_id: string;
              selected_option_ids: string[];
              text?: string;
            }>;
          }
        | { kind: "approval"; decision: "approve" | "reject" }
    ) => {
      if (isStreaming) return;
      const targetConv = activeConversation;

      updateConversation(targetConv, (current) => ({
        ...current,
        turns: current.turns.map((t) =>
          t.id === assistantTurnId
            ? {
                ...t,
                status: "in_progress",
                phase: "running",
                statusLabel: "Continuing…",
                answeredInputIds: [...(t.answeredInputIds ?? []), inputRequestId],
              }
            : t
        ),
      }));

      setIsStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/agent/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            responseId,
            inputRequestId,
            answer,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errData.error || "Could not submit your reply.");
        }

        await consumeSseStream(res, (event) => {
          if (event.type === "snapshot") {
            applySnapshot(targetConv, assistantTurnId, event.snapshot);
          } else if (event.type === "error") {
            markTurnError(targetConv, assistantTurnId, event.message);
          }
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          markTurnError(
            targetConv,
            assistantTurnId,
            err instanceof Error ? err.message : "Could not resume the agent."
          );
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      activeConversation,
      applySnapshot,
      isStreaming,
      markTurnError,
      updateConversation,
    ]
  );

  const handleCancel = useCallback(
    async (assistantTurn: ChatTurn) => {
      abortRef.current?.abort();
      setIsStreaming(false);

      const targetConv = activeConversation;

      if (assistantTurn.responseId) {
        try {
          const res = await fetch("/api/agent/cancel", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ responseId: assistantTurn.responseId }),
          });
          if (res.ok) {
            const data = (await res.json()) as { snapshot?: AgentSnapshotDTO };
            if (data.snapshot) {
              applySnapshot(targetConv, assistantTurn.id, data.snapshot);
              return;
            }
          }
        } catch {
          // Fall through to local cancelled state
        }
      }

      updateConversation(targetConv, (current) => ({
        ...current,
        turns: current.turns.map((t) =>
          t.id === assistantTurn.id
            ? { ...t, status: "cancelled", phase: "finished" }
            : t
        ),
      }));
    },
    [activeConversation, applySnapshot, updateConversation]
  );

  const handleNewConversation = useCallback(() => {
    if (isStreaming) return;
    if (activeConversation.turns.length === 0) return;

    const next = createConversation();
    setStoredConversations((prev) => [next, ...prev]);
    setSelectedId(next.id);
    setPrompt("");
    setAttachments([]);
  }, [activeConversation.turns.length, isStreaming]);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setStoredConversations((prev) => prev.filter((c) => c.id !== id));
      if (selectedId === id || activeConversation.id === id) {
        setSelectedId(null);
      }
    },
    [activeConversation.id, selectedId]
  );

  const handleUseAsReference = useCallback((attachment: AttachmentItem) => {
    setAttachments((prev) => {
      if (prev.some((item) => item.url === attachment.url)) return prev;
      return [...prev, attachment];
    });
  }, []);

  const savedHistory = useMemo(
    () => conversations.filter((c) => c.turns.length > 0),
    [conversations]
  );

  const turns = activeConversation.turns;

  return (
    <div className="flex h-dvh flex-col bg-[var(--bg)] text-[var(--ink)]">
      {/* Calm studio top bar */}
      <header className="shrink-0 border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex h-13 max-w-[720px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            <span className="text-[15px] font-medium tracking-[-0.01em] text-[var(--ink)]">
              Creative Studio
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--bg)]"
            >
              <History className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              History
              {savedHistory.length > 0 && (
                <span className="text-[12px] text-[var(--ink-muted)]">
                  ({savedHistory.length})
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={isStreaming}
              onClick={handleNewConversation}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--bg)] disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
              New
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable chat thread */}
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-[720px] flex-col px-4 py-8 sm:px-6">
          {falConfigured === false && (
            <div className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[13px] leading-relaxed text-[var(--ink-muted)]">
              Server API key not found yet. Add{" "}
              <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[12px] text-[var(--ink)]">
                FAL_KEY
              </code>{" "}
              (with the{" "}
              <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[12px] text-[var(--ink)]">
                AGENT
              </code>{" "}
              permission preset) to{" "}
              <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[12px] text-[var(--ink)]">
                .env
              </code>{" "}
              and restart the dev server to generate media.
            </div>
          )}

          {turns.length === 0 ? (
            <div className="my-auto py-8">
              <h1 className="text-[20px] font-medium tracking-[-0.015em] text-[var(--ink)]">
                Nothing here yet — describe what you want to create below
              </h1>
              <p className="mt-2 max-w-[58ch] text-[15px] leading-[1.6] text-[var(--ink-muted)]">
                Ask for an image or video, attach your own photo to edit, or
                paste a media link. The agent will ask if anything is unclear.
              </p>

              <div className="mt-6 flex flex-col items-start gap-2">
                {STARTER_PROMPTS.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setPrompt(example)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-left text-[14px] text-[var(--ink)] transition-colors hover:border-[#CFCBC2]"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {turns.map((turn, idx) => {
                const previousUserTurn =
                  turn.role === "assistant" && idx > 0 ? turns[idx - 1] : null;

                return (
                  <MessageTurn
                    key={turn.id}
                    turn={turn}
                    isBusy={isStreaming}
                    onUseAsReference={handleUseAsReference}
                    onRetry={
                      previousUserTurn && previousUserTurn.role === "user"
                        ? () =>
                            sendPrompt(
                              previousUserTurn.text,
                              previousUserTurn.attachments ?? []
                            )
                        : undefined
                    }
                    onCancel={
                      isStreaming && idx === turns.length - 1
                        ? () => handleCancel(turn)
                        : undefined
                    }
                    onSubmitClarification={(
                      responseId,
                      inputRequestId,
                      answers
                    ) =>
                      handleAnswer(turn.id, responseId, inputRequestId, {
                        kind: "answers",
                        answers,
                      })
                    }
                    onSubmitApproval={(responseId, inputRequestId, decision) =>
                      handleAnswer(turn.id, responseId, inputRequestId, {
                        kind: "approval",
                        decision,
                      })
                    }
                  />
                );
              })}
              <div ref={threadEndRef} />
            </div>
          )}
        </div>
      </main>

      {/* Pinned bottom composer */}
      <Composer
        prompt={prompt}
        onPromptChange={setPrompt}
        attachments={attachments}
        onAddAttachment={(item) => setAttachments((prev) => [...prev, item])}
        onRemoveAttachment={(id) =>
          setAttachments((prev) => prev.filter((item) => item.id !== id))
        }
        onSend={() => sendPrompt()}
        disabled={isStreaming}
      />

      <HistoryDrawer
        open={historyOpen}
        conversations={savedHistory}
        activeId={activeConversation.id}
        onClose={() => setHistoryOpen(false)}
        onSelect={(id) => setSelectedId(id)}
        onNew={handleNewConversation}
        onDelete={handleDeleteConversation}
      />
    </div>
  );
}
