"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { event } from "@/config/event";
import {
  COUNT_MAX,
  COUNT_MIN,
  HONEYPOT_FIELD,
  SAVED_RSVP_KEY,
  parseSavedRsvp,
  toSavedRsvp,
  validateRsvp,
  type Attending,
  type FieldErrors,
  type RsvpField,
  type SavedRsvp,
} from "@/lib/rsvp";
import { ContactLine } from "./ContactLine";

type View = "form" | "thanks" | "welcome";

type Draft = { name: string; attending: Attending | null; count: number; phone: string };

const EMPTY: Draft = { name: "", attending: null, count: 1, phone: "" };

const FIELD_IDS: Record<RsvpField, string> = {
  name: "rsvp-name",
  attending: "rsvp-yes",
  count: "rsvp-more",
  phone: "rsvp-phone",
};

const SEND_FAILED = "Sorry, we couldn't send your answer. Please try again in a moment.";

function readSaved(): SavedRsvp | null {
  try {
    return parseSavedRsvp(window.localStorage.getItem(SAVED_RSVP_KEY));
  } catch {
    // Storage can be blocked (private browsing, strict settings): just start fresh.
    return null;
  }
}

function forgetSaved() {
  try {
    window.localStorage.removeItem(SAVED_RSVP_KEY);
  } catch {
    // Nothing to forget if storage is blocked.
  }
}

/**
 * A fresh id for a new answer, made once per answer in the browser so a retry
 * (after a timeout, or a double tap) saves over the same reply. Older browsers
 * and plain-http pages lack randomUUID: the server then makes the id.
 */
function newAnswerId(): string | undefined {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : undefined;
}

function writeSaved(saved: SavedRsvp) {
  try {
    window.localStorage.setItem(SAVED_RSVP_KEY, JSON.stringify(saved));
  } catch {
    // Not remembered on this phone; the answer is still saved in the Sheet.
  }
}

/**
 * The sign-up: the form, the thank-you after sending, and "Welcome back" when
 * the guest has already replied in this browser. The server HTML is always the
 * empty form; the remembered answer is read after mount, so the HTML matches.
 */
export function Rsvp() {
  const [view, setView] = useState<View>("form");
  const [saved, setSaved] = useState<SavedRsvp | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [trap, setTrap] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const userMoved = useRef(false);
  /** The id this answer is sent under, until it is saved (then `saved.id`). */
  const answerId = useRef<string | undefined>(undefined);
  /** Blocks a second send before React has re-rendered with `sending`. */
  const inFlight = useRef(false);

  // Storage exists only in the browser, so it is read once after mount (never
  // during render), keeping the server and first browser HTML identical. The
  // one extra render this costs is the point, hence the lint exceptions.
  useEffect(() => {
    const remembered = readSaved();
    if (!remembered) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    setSaved(remembered);
    setView("welcome");
  }, []);

  // After the guest moves between steps, take focus (and screen readers) to the new heading.
  useEffect(() => {
    if (userMoved.current) headingRef.current?.focus();
  }, [view]);

  function go(next: View) {
    userMoved.current = true;
    setView(next);
  }

  function update(patch: Partial<Draft>, field: RsvpField) {
    setDraft((d) => ({ ...d, ...patch }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  }

  function changeAnswer() {
    if (saved) {
      setDraft({
        name: saved.name,
        attending: saved.attending,
        count: saved.attending === "yes" ? saved.count : 1,
        phone: saved.phone,
      });
    }
    setErrors({});
    setFormError(null);
    go("form");
  }

  /** "Not you?": someone else on a shared phone starts a new answer. */
  function startOver() {
    forgetSaved();
    setSaved(null);
    answerId.current = undefined;
    setDraft(EMPTY);
    setErrors({});
    setFormError(null);
    go("form");
  }

  function showErrors(fieldErrors: FieldErrors) {
    setErrors(fieldErrors);
    const first = (["name", "attending", "count", "phone"] as const).find(
      (f) => fieldErrors[f],
    );
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current) return;
    const result = validateRsvp(draft);
    if (!result.ok) {
      showErrors(result.errors);
      return;
    }
    setErrors({});
    setFormError(null);
    inFlight.current = true;
    setSending(true);
    const id = saved?.id ?? (answerId.current ??= newAnswerId());
    try {
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...result.value, [HONEYPOT_FIELD]: trap }),
      });
      const body: unknown = await response.json().catch(() => null);
      const reply = response.ok ? toSavedRsvp(body) : null;
      if (reply) {
        writeSaved(reply);
        setSaved(reply);
        go("thanks");
        return;
      }
      const problem = (body ?? {}) as { error?: unknown; fields?: FieldErrors };
      if (problem.fields && Object.keys(problem.fields).length > 0)
        showErrors(problem.fields);
      setFormError(typeof problem.error === "string" ? problem.error : SEND_FAILED);
    } catch {
      setFormError(SEND_FAILED);
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  if (view !== "form" && saved) {
    const coming = saved.attending === "yes";
    return (
      <div className="rsvp-card done">
        {view === "thanks" ? (
          <>
            <div className="check" aria-hidden="true">
              ✓
            </div>
            <h2 className="serif" id="rsvp-title" tabIndex={-1} ref={headingRef}>
              {coming ? "Thank you!" : "Thank you for letting us know"}
            </h2>
            <p className="lead">
              {coming
                ? `${event.honoree} will be so happy to see you. We'll text you the location once it's set.`
                : "We'll miss you. If your plans change, you can change your answer here."}
            </p>
          </>
        ) : (
          <>
            <h2 className="serif" id="rsvp-title" tabIndex={-1} ref={headingRef}>
              Welcome back, {saved.name}!
            </h2>
            <p className="lead">You&apos;ve already replied. Here&apos;s your answer:</p>
          </>
        )}

        <dl className="answer">
          <div>
            <dt>Name</dt>
            <dd>{saved.name}</dd>
          </div>
          <div>
            <dt>Coming</dt>
            <dd>{coming ? "Yes" : "No"}</dd>
          </div>
          {coming && (
            <>
              <div>
                <dt>How many</dt>
                <dd>{saved.count}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{saved.phone}</dd>
              </div>
            </>
          )}
        </dl>

        <div className="buttons">
          {view === "welcome" && (
            <button type="button" className="btn primary" onClick={changeAnswer}>
              Change my answer
            </button>
          )}
          {coming && (
            <a
              className={`btn ${view === "thanks" ? "primary" : "ghost"}`}
              href={event.calendar.icsPath}
            >
              Add to my calendar
            </a>
          )}
        </div>

        {view === "thanks" && (
          <p className="changed">
            Plans changed?{" "}
            <button type="button" className="link-button" onClick={changeAnswer}>
              Change my answer
            </button>
          </p>
        )}

        {view === "welcome" && (
          <p className="changed">
            Not you?{" "}
            <button type="button" className="link-button" onClick={startOver}>
              Send a new answer
            </button>
          </p>
        )}

        <ContactLine />
      </div>
    );
  }

  const coming = draft.attending === "yes";
  const describedBy = (field: RsvpField, hint?: string) =>
    [hint, errors[field] ? `${FIELD_IDS[field]}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <form className="rsvp-card" onSubmit={submit} noValidate>
      <h2 className="serif" id="rsvp-title" tabIndex={-1} ref={headingRef}>
        Planning to come?
      </h2>
      <p className="lead">
        Let us know, and we&apos;ll text you the location once it&apos;s set.
      </p>

      <div className="field">
        <label className="q" htmlFor="rsvp-name">
          Your name
        </label>
        <input
          id="rsvp-name"
          className="input"
          type="text"
          autoComplete="name"
          maxLength={200}
          required
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy("name", "rsvp-name-hint")}
          value={draft.name}
          onChange={(e) => update({ name: e.target.value }, "name")}
        />
        <FieldError id="rsvp-name-error" message={errors.name} />
        <p className="hint" id="rsvp-name-hint">
          Or your family, like &ldquo;The Santos Family&rdquo;
        </p>
      </div>

      <fieldset className="field">
        <legend className="q" id="rsvp-attending-label">
          Will you be coming?
        </legend>
        <div
          className="choices"
          role="radiogroup"
          aria-labelledby="rsvp-attending-label"
          aria-invalid={errors.attending ? true : undefined}
          aria-describedby={describedBy("attending")}
        >
          {(
            [
              ["yes", "Yes, we'll be there"],
              ["no", "Sorry, can't make it"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`choice${draft.attending === value ? " on" : ""}`}
            >
              <input
                id={`rsvp-${value}`}
                type="radio"
                name="attending"
                value={value}
                checked={draft.attending === value}
                aria-describedby={describedBy("attending")}
                onChange={() => update({ attending: value }, "attending")}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <FieldError id="rsvp-yes-error" message={errors.attending} />
      </fieldset>

      {coming && (
        <>
          <div className="field">
            <p className="q" id="rsvp-count-label">
              How many people?
            </p>
            <div
              className="stepper"
              role="group"
              aria-labelledby="rsvp-count-label"
              aria-describedby={describedBy("count", "rsvp-count-hint")}
            >
              <button
                type="button"
                aria-label="One fewer person"
                aria-disabled={draft.count <= COUNT_MIN}
                onClick={() =>
                  draft.count > COUNT_MIN && update({ count: draft.count - 1 }, "count")
                }
              >
                −
              </button>
              <output aria-live="polite">{draft.count}</output>
              <button
                type="button"
                id="rsvp-more"
                aria-label="One more person"
                aria-disabled={draft.count >= COUNT_MAX}
                onClick={() =>
                  draft.count < COUNT_MAX && update({ count: draft.count + 1 }, "count")
                }
              >
                +
              </button>
            </div>
            <FieldError id="rsvp-more-error" message={errors.count} />
            <p className="hint center" id="rsvp-count-hint">
              Including you
            </p>
          </div>

          <div className="field">
            <label className="q" htmlFor="rsvp-phone">
              Phone number
            </label>
            <input
              id="rsvp-phone"
              className="input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={40}
              required
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={describedBy("phone", "rsvp-phone-hint")}
              value={draft.phone}
              onChange={(e) => update({ phone: e.target.value }, "phone")}
            />
            <FieldError id="rsvp-phone-error" message={errors.phone} />
            <p className="hint" id="rsvp-phone-hint">
              So we can text you the location and details.
            </p>
          </div>
        </>
      )}

      {/* Spam trap: hidden from people, filled in by bots. */}
      <div className="trap" aria-hidden="true">
        <label htmlFor="rsvp-hp">Leave this empty</label>
        <input
          id="rsvp-hp"
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
        />
      </div>

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <button
        type="submit"
        className="btn primary send"
        aria-disabled={sending}
        aria-busy={sending}
      >
        {sending ? "Sending…" : "Send my answer"}
      </button>

      <ContactLine />
    </form>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p className="error" id={id}>
      {message}
    </p>
  );
}
