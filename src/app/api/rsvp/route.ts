import { event } from "@/config/event";
import {
  HONEYPOT_FIELD,
  isRsvpId,
  validateRsvp,
  type Rsvp,
  type SavedRsvp,
} from "@/lib/rsvp";
import { getRsvpStore, type RsvpStore } from "@/server/rsvp-store";

/** A reply is a few short fields; anything bigger isn't from our form. */
const MAX_BODY_BYTES = 2048;

const CONTACT = `contact ${event.contact.name} at ${event.contact.phoneDisplay}`;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function failure(
  status: number,
  error: string,
  fields?: Record<string, string>,
): Response {
  return json(fields ? { error, fields } : { error }, status);
}

/**
 * Saves a sign-up answer. The form sends an id it made once per answer, so a
 * retry or a change replaces the same reply instead of adding a second one
 * (and a reply that isn't there yet, or was deleted, is added under that id).
 * Without a valid id the server makes a fresh one.
 * Logs carry ids only, never names or phone numbers.
 */
export async function POST(request: Request): Promise<Response> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return failure(413, "That answer is too long to send.");

  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return failure(413, "That answer is too long to send.");
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return failure(400, "Sorry, we couldn't read that answer. Please try again.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return failure(400, "Sorry, we couldn't read that answer. Please try again.");
  }
  const data = body as Record<string, unknown>;

  const result = validateRsvp(data);

  // Spam trap: people never see this field, bots fill it in.
  // Answer as if it worked, and save nothing.
  if (isFilled(data[HONEYPOT_FIELD])) {
    return json({ id: crypto.randomUUID(), ...(result.ok ? result.value : {}) });
  }

  if (!result.ok) {
    return failure(400, "Please check the highlighted answers.", result.errors);
  }

  const store = getRsvpStore();
  if (!store) {
    console.error("rsvp: APPS_SCRIPT_URL is not set");
    return failure(
      503,
      `Sorry, sign-up isn't open yet. To let us know, please ${CONTACT}.`,
    );
  }

  const knownId = isRsvpId(data.id) ? data.id.toLowerCase() : null;
  try {
    const id = await save(store, knownId, result.value);
    return json({ id, ...result.value } satisfies SavedRsvp);
  } catch (error) {
    console.error("rsvp: save failed", {
      id: knownId,
      error: error instanceof Error ? error.message : "unknown",
    });
    return failure(
      502,
      `Sorry, we couldn't save your answer. Please try again in a moment, or ${CONTACT}.`,
    );
  }
}

/** Any value at all counts as filled in, except nothing and blank text. */
function isFilled(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  return typeof value === "string" ? value.trim() !== "" : true;
}

/**
 * With an id from the form, saves over that reply (adding it if it isn't there);
 * otherwise adds a new reply with a fresh id. Returns the id it's saved under.
 */
async function save(
  store: RsvpStore,
  knownId: string | null,
  reply: Rsvp,
): Promise<string> {
  const id = knownId ?? crypto.randomUUID();
  const result = await store.save(id, knownId === null, reply, new Date());
  console.info(`rsvp: ${result === "updated" ? "changed" : "new"} reply`, {
    id,
    count: reply.count,
  });
  return id;
}
