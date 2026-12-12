/**
 * The sign-up answer: one shape and one set of rules, shared by the form in the
 * browser and the /api/rsvp route on the server.
 */

export const NAME_MAX = 80;
export const COUNT_MIN = 1;
export const COUNT_MAX = 10;
/** Longest phone input we look at, punctuation included. */
const PHONE_INPUT_MAX = 40;

export type Attending = "yes" | "no";

/** A valid answer. For "no", `count` is 0 and `phone` is empty. */
export type Rsvp = {
  name: string;
  attending: Attending;
  count: number;
  phone: string;
};

/** A saved answer: what the server returns and what the browser remembers. */
export type SavedRsvp = Rsvp & { id: string };

export type RsvpField = "name" | "attending" | "count" | "phone";
export type FieldErrors = Partial<Record<RsvpField, string>>;

export type ValidationResult =
  { ok: true; value: Rsvp } | { ok: false; errors: FieldErrors };

export const messages = {
  nameMissing: "Please enter your name.",
  nameTooLong: `Please keep your name to ${NAME_MAX} characters or fewer.`,
  attendingMissing: "Please choose Yes or No.",
  countInvalid: `Please choose between ${COUNT_MIN} and ${COUNT_MAX} people.`,
  phoneMissing: "Please enter your phone number so we can text you.",
  phoneInvalid:
    "That phone number doesn't look right. Please check it, like (408) 555-0123. " +
    "Numbers outside the US start with + and the country code, like +63 for the Philippines.",
} as const;

/**
 * Trims, collapses runs of spaces to one, turns control characters into spaces
 * and drops invisible format characters (zero-width spaces, soft hyphens,
 * direction overrides). A zero-width joiner is kept only right after an emoji,
 * where it glues emoji like 👨‍👩‍👧 together.
 */
export function normalizeName(value: string): string {
  return value
    .replace(/\p{Cc}/gu, " ")
    .replace(/(?<!\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]?)\u200D/gu, "")
    .replace(/(?!\u200D)\p{Cf}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A phone number in a tidy display form, or null if it isn't one we accept.
 * US numbers: 10 digits, optionally a leading 1, any punctuation or spaces,
 * shown as "(408) 555-0123". International: "+" then 8 to 15 digits, shown with
 * the guest's own grouping, e.g. "+63 917 555 0123". "+1" numbers are US.
 */
export function normalizePhone(value: string): string | null {
  // "+44 (0) 20 …": the (0) is only dialled inside that country, so drop it.
  const raw = value.trim().replace(/^(\+\d{1,3})\s*\(\s*0\s*\)\s*/, "$1 ");
  if (raw.length === 0 || raw.length > PHONE_INPUT_MAX) return null;
  if (!/^\+?[\d\s().-]+$/.test(raw)) return null;

  const digits = raw.replace(/\D/g, "");
  const international = raw.startsWith("+");

  if (!international || (digits.startsWith("1") && digits.length === 11)) {
    const us =
      digits.length === 11 && digits.startsWith("1")
        ? digits.slice(1)
        : !international && digits.length === 10
          ? digits
          : null;
    if (us === null) return null;
    return `(${us.slice(0, 3)}) ${us.slice(3, 6)}-${us.slice(6)}`;
  }

  if (digits.length < 8 || digits.length > 15) return null;
  const groups = raw
    .slice(1)
    .split(/\D+/)
    .filter((part) => part.length > 0);
  return `+${groups.join(" ")}`;
}

function parseCount(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\s*\d{1,2}\s*$/.test(value)
        ? Number(value)
        : NaN;
  return Number.isInteger(n) && n >= COUNT_MIN && n <= COUNT_MAX ? n : null;
}

/** Checks and tidies an answer from any source (form state, a JSON body, storage). */
export function validateRsvp(input: unknown): ValidationResult {
  const data = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const errors: FieldErrors = {};

  const name = typeof data.name === "string" ? normalizeName(data.name) : "";
  if (name.length === 0) errors.name = messages.nameMissing;
  // UTF-16 length, as the Sheet's script cuts it: an emoji counts as 2, so what
  // is stored is always exactly what was sent.
  else if (name.length > NAME_MAX) errors.name = messages.nameTooLong;

  const attending =
    data.attending === "yes" || data.attending === "no" ? data.attending : null;
  if (attending === null) errors.attending = messages.attendingMissing;

  let count = 0;
  let phone = "";
  if (attending === "yes") {
    const parsedCount = parseCount(data.count);
    if (parsedCount === null) errors.count = messages.countInvalid;
    else count = parsedCount;

    const rawPhone = typeof data.phone === "string" ? data.phone : "";
    if (rawPhone.trim().length === 0) errors.phone = messages.phoneMissing;
    else {
      const normalized = normalizePhone(rawPhone);
      if (normalized === null) errors.phone = messages.phoneInvalid;
      else phone = normalized;
    }
  }

  if (attending === null || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, attending, count, phone } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRsvpId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** The hidden spam-trap field. A name browsers' autofill won't recognise. */
export const HONEYPOT_FIELD = "rsvp_hp_field";

/** Where the browser remembers the guest's answer. Bump the version if the shape changes. */
export const SAVED_RSVP_KEY = "papa-angel-80:rsvp:v1";

/** A saved answer from untrusted data (a server reply, storage), or null if it isn't one. */
export function toSavedRsvp(data: unknown): SavedRsvp | null {
  if (typeof data !== "object" || data === null) return null;
  const id = (data as { id?: unknown }).id;
  if (!isRsvpId(id)) return null;
  const result = validateRsvp(data);
  return result.ok ? { id, ...result.value } : null;
}

/** Reads a remembered answer; anything missing, corrupted or stale gives null. */
export function parseSavedRsvp(raw: string | null): SavedRsvp | null {
  if (!raw) return null;
  try {
    return toSavedRsvp(JSON.parse(raw));
  } catch {
    return null;
  }
}
