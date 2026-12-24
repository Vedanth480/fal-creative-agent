import type { StudioConversation } from "./types";

const STORAGE_KEY = "gostudio.creative-agent.conversations.v1";
const SERVER_SNAPSHOT: StudioConversation[] = [];

let memoryCache: StudioConversation[] | null = null;
const listeners = new Set<() => void>();

export function createConversation(): StudioConversation {
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "New conversation",
    updatedAt: Date.now(),
    turns: [],
  };
}

export function deriveTitle(prompt: string): string {
  const cleaned = prompt.trim().replace(/\s+/g, " ");
  if (!cleaned) return "Untitled session";
  return cleaned.length > 48 ? `${cleaned.slice(0, 48)}…` : cleaned;
}

function readFromLocalStorage(): StudioConversation[] {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StudioConversation[];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeConversations(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getConversationsSnapshot(): StudioConversation[] {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  if (memoryCache === null) {
    memoryCache = readFromLocalStorage();
  }
  return memoryCache;
}

export function getConversationsServerSnapshot(): StudioConversation[] {
  return SERVER_SNAPSHOT;
}

export function setStoredConversations(
  updater:
    | StudioConversation[]
    | ((prev: StudioConversation[]) => StudioConversation[])
): void {
  const current = getConversationsSnapshot();
  const next = typeof updater === "function" ? updater(current) : updater;
  memoryCache = next;

  if (typeof window !== "undefined") {
    try {
      const toPersist = next.filter((c) => c.turns.length > 0).slice(0, 30);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  emitChange();
}
