"use client";

import { useRef, useState } from "react";
import { ArrowUp, Film, ImagePlus, Link2, Loader2, X } from "lucide-react";
import type { AttachmentItem, AttachmentKind } from "@/lib/types";

interface ComposerProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  attachments: AttachmentItem[];
  onAddAttachment: (item: AttachmentItem) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: () => void;
  disabled?: boolean;
}

function inferKindFromUrl(url: string): AttachmentKind {
  const lower = url.toLowerCase().split("?")[0];
  if (/\.(mp4|mov|webm|m4v|avi)$/.test(lower)) return "video";
  if (/\.(png|jpe?g|webp|gif|avif)$/.test(lower)) return "image";
  return "image";
}

function filenameFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split("/").filter(Boolean).pop();
    return segment || parsed.hostname;
  } catch {
    return "Media link";
  }
}

export function Composer({
  prompt,
  onPromptChange,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onSend,
  disabled,
}: ComposerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  const uploadFile = async (file: File) => {
    setUploadError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };

      if (!res.ok || !data.url) {
        throw new Error(
          data.error || "Could not upload that file. Please try again."
        );
      }

      const kind: AttachmentKind = file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("image/")
          ? "image"
          : "file";

      onAddAttachment({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind,
        url: data.url,
        name: file.name,
        mimeType: file.type || undefined,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Upload failed — check your connection or paste a public URL instead."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    for (const file of files) {
      await uploadFile(file);
    }
  };

  const handleAttachUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlDraft.trim();
    if (!trimmed) return;

    let validUrl: URL;
    try {
      validUrl = new URL(trimmed);
      if (!["http:", "https:"].includes(validUrl.protocol)) {
        throw new Error("URL must start with http:// or https://");
      }
    } catch {
      setUploadError("Please enter a valid http:// or https:// media URL.");
      return;
    }

    setUploadError(null);
    onAddAttachment({
      id: `url-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kind: inferKindFromUrl(validUrl.toString()),
      url: validUrl.toString(),
      name: filenameFromUrl(validUrl.toString()),
    });
    setUrlDraft("");
    setShowUrlInput(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSubmit) {
        onSend();
      }
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items ?? []);
    const fileItem = items.find(
      (item) =>
        item.kind === "file" &&
        (item.type.startsWith("image/") || item.type.startsWith("video/"))
    );
    if (fileItem) {
      const file = fileItem.getAsFile();
      if (file) {
        e.preventDefault();
        await uploadFile(file);
      }
    }
  };

  const canSubmit =
    !disabled &&
    !isUploading &&
    (prompt.trim().length > 0 || attachments.length > 0);

  return (
    <footer className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-[720px] px-4 py-3.5 sm:px-6">
        {attachments.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1 pr-2 text-[13px]"
              >
                {att.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={att.url}
                    alt={att.name}
                    className="h-7 w-7 rounded object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded bg-[var(--surface)] text-[var(--ink-muted)]">
                    <Film className="h-3.5 w-3.5" />
                  </div>
                )}
                <span className="max-w-[160px] truncate text-[var(--ink)]">
                  {att.name}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className="rounded p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  aria-label={`Remove ${att.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {showUrlInput && (
          <form
            onSubmit={handleAttachUrl}
            className="mb-2.5 flex items-center gap-2"
          >
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="Paste an image or video URL (https://…)"
              autoFocus
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[13px] font-medium text-white hover:opacity-90"
            >
              Attach
            </button>
            <button
              type="button"
              onClick={() => {
                setShowUrlInput(false);
                setUrlDraft("");
              }}
              className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[13px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              Cancel
            </button>
          </form>
        )}

        {uploadError && (
          <p className="mb-2 text-[13px] text-[#B43C38]">{uploadError}</p>
        )}

        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={disabled || isUploading}
            onClick={() => fileInputRef.current?.click()}
            title="Upload image or video"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] disabled:opacity-50"
          >
            {isUploading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => setShowUrlInput((prev) => !prev)}
            title="Paste image or video URL"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-50 ${
              showUrlInput
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
            }`}
          >
            <Link2 className="h-4 w-4" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={prompt}
            onChange={(e) => {
              onPromptChange(e.target.value);
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={disabled}
            placeholder="Describe an image or video to create, or how to edit your attachment…"
            className="max-h-40 min-h-[38px] flex-1 resize-none rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[15px] leading-[1.45] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
          />

          <button
            type="button"
            disabled={!canSubmit}
            onClick={onSend}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
