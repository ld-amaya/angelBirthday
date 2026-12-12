import { event } from "@/config/event";
import type { Rsvp } from "@/lib/rsvp";
import type { RsvpStore, SaveResult } from "./rsvp-store";

/** Google can be slow to wake the script; past this, the guest sees "try again". */
const TIMEOUT_MS = 10_000;

/** What the Apps Script bound to Lou's Sheet expects (one call per answer). */
export type AppsScriptPayload = {
  action: "upsert";
  id: string;
  isNew: boolean;
  when: string;
  updated: string;
  name: string;
  coming: "Yes" | "No";
  count: number;
  phone: string;
};

const stampParts = new Intl.DateTimeFormat("en-US", {
  timeZone: event.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "2026-12-11 16:05", in the event's time zone, as text for the Sheet. */
export function formatStamp(date: Date): string {
  const part = Object.fromEntries(
    stampParts.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}`;
}

export function buildPayload(
  id: string,
  isNew: boolean,
  reply: Rsvp,
  now: Date,
): AppsScriptPayload {
  const stamp = formatStamp(now);
  return {
    action: "upsert",
    id,
    isNew,
    when: stamp,
    updated: stamp,
    name: reply.name,
    coming: reply.attending === "yes" ? "Yes" : "No",
    count: reply.count,
    phone: reply.phone,
  };
}

/**
 * Saves replies through the Apps Script web app bound to Lou's Google Sheet.
 * The script updates the row whose ID matches (keeping its first-reply time) or
 * appends one, and stores everything as text. Errors never include the
 * response body, so guest details can't end up in the logs.
 */
export class AppsScriptStore implements RsvpStore {
  constructor(
    private readonly url: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async save(id: string, isNew: boolean, reply: Rsvp, now: Date): Promise<SaveResult> {
    const response = await this.fetchImpl(this.url, {
      method: "POST",
      // text/plain keeps it a "simple" request, which Apps Script web apps accept.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(buildPayload(id, isNew, reply, now)),
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Apps Script answered ${response.status}`);

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new Error("Apps Script answered with something that isn't JSON");
    }
    const result = (data as { ok?: unknown; result?: unknown } | null) ?? {};
    if (
      result.ok === true &&
      (result.result === "updated" || result.result === "appended")
    ) {
      return result.result;
    }
    throw new Error("Apps Script reported a failure");
  }
}
