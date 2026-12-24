# Creative Studio — AI Creative Agent

A calm, light-theme AI creative studio built with Next.js (App Router), TypeScript, Tailwind CSS, and the **fal Agent SDK** (`@fal-ai/client@1.11.0-alpha.4`). Describe an image or video to create, attach reference photos/videos or paste media URLs to edit, answer agent clarifications inline, and revisit past conversations.

## Setup / Running Locally

### Prerequisites

- Node.js 20+ (verified with Node v24.14.1)
- A [fal.ai](https://fal.ai) API key created with the **`AGENT`** permission preset

### Steps

1. Clone the repository and install dependencies:
   ```bash
   git clone <repository-url>
   cd uiux
   npm install
   ```
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   *(PowerShell: `Copy-Item .env.example .env`)*
3. Add a valid `FAL_KEY` (obtained from [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys) with the **`AGENT`** permission preset) to `.env`:
   ```env
   FAL_KEY=your_fal_api_key_here
   ```
   > **Security note:** `FAL_KEY` is intentionally omitted from this repository for security and must be supplied via `.env` (or `.env.local`). Never expose it with `NEXT_PUBLIC_`. *(Alternatively, `FAL_KEY_ID` and `FAL_KEY_SECRET` are also supported server-side.)*
4. Run the application:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

*(If running on Windows and Turbopack reports a loopback port `EACCES` error, use `npx next dev --webpack` and `npx next build --webpack`.)*

## Architecture

- **Server-side fal Agent SDK (`src/lib/fal-server.ts`)**: Initializes `createFalClient()` strictly on the server and maps `AgentResponseView` snapshots (non-enumerable getters like `output_text`, `artifacts`, and `pending_inputs`) into serializable `AgentSnapshotDTO` payloads.
- **SSE Streaming Routes**:
  - `POST /api/agent` — Runs `fal.agent.stream()` with `input_text`, `input_image`, `input_file`, or `fal.input_artifact` items and streams snapshots over Server-Sent Events.
  - `POST /api/agent/answer` — Submits answers/approvals via `fal.agent.responses.answer()` and resumes streaming via `fal.agent.responses.stream()`.
  - `POST /api/agent/cancel` — Cancels an in-flight response via `fal.agent.responses.cancel()`.
  - `POST /api/upload` — Uploads local image/video files (`<= 50 MB`) to fal storage via `fal.storage.upload()` and returns a hosted URL.
  - `GET /api/health` — Reports whether server credentials are configured without leaking secrets.
- **Client Studio UI (`src/components/`)**: Single-column `720px` left-aligned thread, pinned bottom composer, inline media cards (`<img>` / `<video>`), interactive clarification/approval cards, calm `--accent` progress indicators, and `localStorage`-backed conversation history (`src/lib/storage.ts`) paired with server-side `conversationId` continuity.

## Version 1 — Shipped

1. **End-to-end creative loop**: Natural-language prompts go to the server-side fal Agent SDK and return generated images and videos in the thread.
2. **SSE streaming thread**: Partial assistant text, tool/operation status, and artifacts update progressively without blocking spinners.
3. **Full-width media rendering & live progress**: Images render in clean `1px` bordered frames, videos play inline, and in-flight jobs show a slim `--accent` progress bar with plain-language status and a `Stop` action.
4. **Upload, URL attach, and iterative referencing**: Upload local images/videos via fal storage, paste public media URLs, paste clipboard images, or click **Use as reference** on any generated asset to edit it.
5. **Inline clarifications, approvals, and graceful failures**: Agent questions/approvals render directly in the thread; missing keys or failed generations display plain-language recovery messages with **Retry**.
6. **Conversation history (list, reopen, start new)**: Saved locally in `localStorage` with fal `conversationId` continuity so users can return to past generations or start a fresh thread.

## Version 2 — Out of Scope (Prioritized Backlog)

1. **Saved skills / reusable recipes** — Let users turn multi-step prompts (e.g., product background swap + resize) into one-click repeatable workflows.
2. **Model selection for image and video** — Give advanced creators optional control to pin specific fal models when agent auto-selection isn't enough.
3. **OpenUI forms for agent questions and approvals** — Upgrade clarification cards into rich structured parameter forms (aspect ratio, duration, style presets) generated dynamically.
4. **Audio and 3D generation** — Extend inline media cards with waveform audio players and interactive 3D previews alongside images and video.
5. **User login / accounts & server-persisted history** — Sync conversation threads, uploads, and generated libraries across devices behind user authentication.
