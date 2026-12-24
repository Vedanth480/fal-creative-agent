"use client";

import { ArrowUpRight, Download, Sparkles } from "lucide-react";
import type { AttachmentItem, MediaAsset } from "@/lib/types";

interface MediaCardProps {
  asset: MediaAsset;
  onUseAsReference: (attachment: AttachmentItem) => void;
}

export function MediaCard({ asset, onUseAsReference }: MediaCardProps) {
  const isVideo =
    asset.kind === "video" || asset.mimeType.startsWith("video/");
  const isImage =
    asset.kind === "image" || asset.mimeType.startsWith("image/");
  const isAudio =
    asset.kind === "audio" || asset.mimeType.startsWith("audio/");

  const label = isVideo
    ? "Video"
    : isImage
      ? "Image"
      : isAudio
        ? "Audio"
        : "Media";

  const handleReference = () => {
    onUseAsReference({
      id: `ref-${asset.id}`,
      kind: isVideo ? "video" : isImage ? "image" : "file",
      url: asset.url,
      name: asset.title || `Generated ${label.toLowerCase()}`,
      mimeType: asset.mimeType,
      artifactId: asset.id,
    });
  };

  return (
    <div className="w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      {isImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={asset.url}
          alt={asset.title || "Generated image"}
          className="block max-h-[560px] w-full bg-[#F3F2EE] object-contain"
          loading="lazy"
        />
      )}

      {isVideo && (
        <video
          src={asset.url}
          controls
          playsInline
          preload="metadata"
          className="block max-h-[560px] w-full bg-[#1C1B19]"
        />
      )}

      {isAudio && (
        <div className="p-5">
          <audio src={asset.url} controls className="w-full" />
        </div>
      )}

      {!isImage && !isVideo && !isAudio && (
        <div className="flex items-center justify-between p-4 text-sm text-[var(--ink-muted)]">
          <span>{asset.title || "Generated file"}</span>
          <a
            href={asset.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--accent)] hover:underline"
          >
            Open file
          </a>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-2.5 text-[13px] text-[var(--ink-muted)]">
        <span className="truncate">
          {asset.title ? `${label} · ${asset.title}` : label}
        </span>

        <div className="flex items-center gap-3">
          {(isImage || isVideo) && (
            <button
              type="button"
              onClick={handleReference}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--bg)]"
              title="Attach this result to edit or build on it"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Use as reference
            </button>
          )}

          <a
            href={asset.url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)]"
          >
            <Download className="h-3.5 w-3.5" />
            Save
          </a>

          <a
            href={asset.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)]"
          >
            Open
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
