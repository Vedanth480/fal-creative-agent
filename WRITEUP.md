# Product Engineering Write-Up — Creative Studio

## User Problems Focused On

First-time users opening an AI creative tool usually hit three friction points:

1. **Tool complexity before output**: Having to pick model IDs, aspect ratios, or pipeline steps before seeing whether the product works. Delegating model orchestration to the fal Agent lets users start in plain English and get straight to a visual result.
2. **Silent waits and opaque failures**: Image and video generation can take 10–60+ seconds. A blank gap or unlabelled spinner makes users think the app froze. Every in-flight turn displays plain-language progress (`"Generating your image…"`, `"Generating your video…"`) with a `Stop` control, and failures show direct, human-readable recovery actions (`Retry`).
3. **Loss of iterative flow**: Creative work rarely finishes in one prompt. Users need a frictionless way to attach a photo, paste a URL, or click **Use as reference** on a generated result to refine it—and to switch between past sessions without losing earlier outputs.

## V1 Scope & Prioritization Decisions

I kept V1 tightly focused on the core end-to-end loop:

- **Core streaming loop + media cards**: A single `720px` calm studio thread with SSE streaming from `fal.agent.stream()`, full-width image/video rendering, and inline handling for `pending_inputs` (clarification questions and approval gates).
- **Attachment flow**: File uploads go through a server-side `/api/upload` endpoint (`fal.storage.upload`) alongside direct URL pasting and one-click referencing of prior outputs.
- **Extra V1 pick — Conversation history (list, reopen, start new)**: Between model selection, saved skills, and conversation history, I chose **conversation history** (stored in `localStorage` alongside the fal `conversationId`). Reason: fal Agent already handles model selection automatically, and empty-state starter prompts solve the cold-start problem without a separate skills system. By contrast, losing a generated image or video on refresh—or not being able to start a clean thread while keeping prior work—breaks trust immediately for a creative tool.

## Visual & Interaction Trade-offs

- Styled strictly as a quiet light-theme studio (`#FAFAF8` canvas, `#FFFFFF` surfaces, `1px` `#E6E4DD` hairlines, `#2954E5` reserved exclusively for primary actions, active states, and progress).
- Left-aligned prose (`max-width: 65ch`) with zero uppercase eyebrows or heavy drop shadows so generated images and videos stay the visual centerpiece.
- Chose `localStorage` + fal `conversationId` instead of adding a database in V1 to keep setup zero-config and state predictable within a 1–2 day scope.

## Version 2 Backlog (Priority Order)

1. **Saved skills / reusable recipes** — One-click repeatable workflows for recurring creative tasks (e.g., studio lighting pass, social crop).
2. **Model selection for image and video** — Optional model pinning for experienced users who want deterministic style or speed trade-offs.
3. **OpenUI forms for agent questions and approvals** — Richer structured controls (aspect ratio, duration, camera motion) when the agent asks for preferences.
4. **Audio and 3D generation** — Dedicated inline players and viewers for multi-modal agent outputs.
5. **User login / accounts & cloud-synced history** — Persistent cross-device libraries and team sharing backed by a database.

## What I Learned

- **Check the actual alpha SDK package, not memory or latest tag**: Inspecting `node_modules/@fal-ai/client` revealed that `@fal-ai/client@1.11.0-alpha.6` did not expose the `agent` namespace, whereas `@fal-ai/client@1.11.0-alpha.4` (referenced in the quickstart docs) includes the full `agent` client, `responses.answer()`, `responses.stream()`, and `AgentResponseView` types.
- **Explicit DTO serialization over SSE**: `AgentResponseView` exposes `output_text`, `artifacts`, and `pending_inputs` as non-enumerable getters, so serializing them explicitly on the server into `AgentSnapshotDTO` prevents silent empty payloads on the client.
- **Human-in-the-loop streaming**: Handling `waiting_for_input` cleanly requires pausing the initial stream, rendering `pending_inputs` inline, and resuming `responses.stream()` immediately after `responses.answer()`.
