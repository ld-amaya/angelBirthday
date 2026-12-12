import type { Rsvp } from "@/lib/rsvp";
import { AppsScriptStore } from "./apps-script-store";

export type SaveResult = "updated" | "appended";

/** Where replies are kept. One reply per id; a change replaces it in place. */
export interface RsvpStore {
  /**
   * Saves a reply. `isNew` false means the guest is changing an earlier answer:
   * the reply with this id is replaced, or added if it can't be found.
   */
  save(id: string, isNew: boolean, reply: Rsvp, now: Date): Promise<SaveResult>;
}

export type StoredReply = Rsvp & { id: string; createdAt: Date; updatedAt: Date };

/** Keeps replies in memory: local development without the Sheet, and tests. */
export class MemoryStore implements RsvpStore {
  readonly replies: StoredReply[] = [];

  async save(id: string, isNew: boolean, reply: Rsvp, now: Date): Promise<SaveResult> {
    const existing = isNew ? undefined : this.replies.find((r) => r.id === id);
    if (existing) {
      Object.assign(existing, reply, { updatedAt: now });
      return "updated";
    }
    this.replies.push({ ...reply, id, createdAt: now, updatedAt: now });
    return "appended";
  }
}

let memory: MemoryStore | undefined;

/**
 * The Google Sheet (through its Apps Script) when APPS_SCRIPT_URL is set, which
 * is on Vercel Production only. Without it: an in-memory store under `next dev`
 * (with a warning), and null in any production build (Vercel previews included),
 * so the route answers "not available" instead of losing replies.
 */
export function getRsvpStore(
  env: Readonly<Record<string, string | undefined>> = process.env,
): RsvpStore | null {
  const url = env.APPS_SCRIPT_URL?.trim();
  if (url) return new AppsScriptStore(url);
  if (env.NODE_ENV === "production") return null;
  if (!memory) {
    console.warn(
      "rsvp: APPS_SCRIPT_URL not set (see docs/SETUP.md); replies are kept in memory only.",
    );
    memory = new MemoryStore();
  }
  return memory;
}
