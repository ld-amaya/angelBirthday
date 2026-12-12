/**
 * A minimal RFC 5545 calendar file for one all-day event.
 */

const CRLF = "\r\n";
const MAX_LINE_OCTETS = 75;

export type AllDayEvent = {
  /** PRODID, e.g. "-//Example//Calendar//EN". */
  prodId: string;
  uid: string;
  /** Revision number; bump it with `stamp` whenever the details change. */
  sequence: number;
  stamp: Date;
  /** Inclusive first day, "YYYY-MM-DD". */
  firstDay: string;
  /** Inclusive last day, "YYYY-MM-DD". */
  lastDay: string;
  summary: string;
  location: string;
  description?: string;
  url?: string;
};

/** Escapes a TEXT value: backslash, semicolon, comma and newlines. */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * Folds a content line so no physical line exceeds 75 octets (UTF-8),
 * without splitting a multi-byte character. Continuation lines start with a
 * single space, which counts towards their 75 octets.
 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = "";
  let currentOctets = 0;
  for (const char of line) {
    const octets = encoder.encode(char).length;
    if (currentOctets + octets > MAX_LINE_OCTETS) {
      lines.push(current);
      current = " ";
      currentOctets = 1;
    }
    current += char;
    currentOctets += octets;
  }
  lines.push(current);
  return lines.join(CRLF);
}

/** "2027-03-05" -> "20270305" */
export function formatDate(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const real = new Date(Date.UTC(year, month - 1, date));
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    real.getUTCFullYear() !== year ||
    real.getUTCMonth() !== month - 1 ||
    real.getUTCDate() !== date
  ) {
    throw new Error(`Expected a real YYYY-MM-DD date, got "${day}"`);
  }
  return day.replace(/-/g, "");
}

/** The day after a "YYYY-MM-DD" date, as "YYYY-MM-DD" (calendar arithmetic, no time zone). */
export function nextDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
}

/** UTC date-time, e.g. "20261211T000000Z". */
export function formatUtcDateTime(instant: Date): string {
  return instant
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

export function buildIcs(event: AllDayEvent): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${event.prodId}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `SEQUENCE:${event.sequence}`,
    `DTSTAMP:${formatUtcDateTime(event.stamp)}`,
    `DTSTART;VALUE=DATE:${formatDate(event.firstDay)}`,
    // DTEND is exclusive for all-day events: the day after the last day.
    `DTEND;VALUE=DATE:${formatDate(nextDay(event.lastDay))}`,
    `SUMMARY:${escapeText(event.summary)}`,
    `LOCATION:${escapeText(event.location)}`,
    ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
    ...(event.url ? [`URL:${event.url}`] : []),
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}
