import { describe, expect, it } from "vitest";
import { event } from "@/config/event";
import { icsEvent } from "./calendar-entry";
import {
  buildIcs,
  escapeText,
  foldLine,
  formatDate,
  formatUtcDateTime,
  nextDay,
  type AllDayEvent,
} from "./ics";

const octets = (s: string) => new TextEncoder().encode(s).length;
const unfold = (ics: string) => ics.replace(/\r\n /g, "");

// Fictional event: tests never use real people's names or numbers.
const sample: AllDayEvent = {
  prodId: "-//Example Family//Party//EN",
  uid: "sample-event@example.test",
  sequence: 2,
  stamp: new Date("2026-01-15T10:30:00Z"),
  firstDay: "2026-07-10",
  lastDay: "2026-07-12",
  summary: "Grandma Rosa's 90th; party, picnic",
  location: "Willow Park, Pavilion B",
  description:
    "Come celebrate Grandma Rosa!\nQuestions? Call Sam at (555) 010-0199, any time; " +
    "we'd love to hear from you. Path: C:\\party",
  url: "https://example.test",
};

describe("buildIcs", () => {
  const ics = buildIcs(sample);
  const lines = unfold(ics).split("\r\n");

  it("uses CRLF line endings throughout and ends with one", () => {
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("is an all-day event with an exclusive end day", () => {
    expect(lines).toContain("DTSTART;VALUE=DATE:20260710");
    expect(lines).toContain("DTEND;VALUE=DATE:20260713");
  });

  it("has the required identity lines", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines).toContain("PRODID:-//Example Family//Party//EN");
    expect(lines).toContain("UID:sample-event@example.test");
    expect(lines).toContain("SEQUENCE:2");
    expect(lines).toContain("DTSTAMP:20260115T103000Z");
    expect(lines).toContain("URL:https://example.test");
    expect(lines.at(-2)).toBe("END:VCALENDAR");
    expect(lines.at(-1)).toBe("");
  });

  it("escapes text values", () => {
    expect(lines).toContain(String.raw`SUMMARY:Grandma Rosa's 90th\; party\, picnic`);
    expect(lines).toContain(String.raw`LOCATION:Willow Park\, Pavilion B`);
    expect(lines).toContain(
      String.raw`DESCRIPTION:Come celebrate Grandma Rosa!\nQuestions? Call Sam at (555) 010-0199\, any time\; we'd love to hear from you. Path: C:\\party`,
    );
  });

  it("keeps every physical line within 75 octets", () => {
    expect(ics.split("\r\n").some((l) => l.startsWith(" "))).toBe(true);
    for (const line of ics.split("\r\n")) {
      expect(octets(line)).toBeLessThanOrEqual(75);
    }
  });

  it("omits optional lines that were not given", () => {
    const text = buildIcs({ ...sample, description: undefined, url: undefined });
    expect(text).not.toContain("DESCRIPTION:");
    expect(text).not.toContain("URL:");
  });

  it("ends an event on the last day of a month correctly", () => {
    const text = buildIcs({ ...sample, firstDay: "2028-02-27", lastDay: "2028-02-29" });
    expect(text).toContain("DTEND;VALUE=DATE:20280301\r\n");
  });
});

describe("the site's calendar entry", () => {
  const ics = buildIcs(icsEvent("https://example.test"));
  const lines = unfold(ics).split("\r\n");

  it("is all day from Friday March 5 to Sunday March 7, 2027", () => {
    expect(lines).toContain("DTSTART;VALUE=DATE:20270305");
    expect(lines).toContain("DTEND;VALUE=DATE:20270308");
  });

  it("uses the configured title, location, revision and product id", () => {
    expect(lines).toContain(`SUMMARY:${escapeText(event.title)}`);
    expect(lines).toContain(`LOCATION:${escapeText(event.location)}`);
    expect(lines).toContain(`SEQUENCE:${event.calendar.sequence}`);
    expect(lines).toContain(`PRODID:${event.calendar.prodId}`);
    expect(lines.some((l) => l.startsWith("UID:"))).toBe(true);
    expect(lines.some((l) => l.startsWith("DTSTAMP:"))).toBe(true);
  });

  it("is well formed", () => {
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of ics.split("\r\n")) {
      expect(octets(line)).toBeLessThanOrEqual(75);
    }
  });
});

describe("escapeText", () => {
  it("escapes backslashes, semicolons, commas and newlines", () => {
    expect(escapeText("a\\b;c,d\ne\r\nf")).toBe(String.raw`a\\b\;c\,d\ne\nf`);
  });

  it("puts a real backslash before every semicolon", () => {
    expect(escapeText("one;two")).toBe("one" + "\\" + ";two");
    expect(escapeText("one;two")).toHaveLength(8);
  });

  it("leaves colons and apostrophes alone", () => {
    expect(escapeText("Papa Angel's party: 6pm")).toBe("Papa Angel's party: 6pm");
  });
});

describe("foldLine", () => {
  it("does not touch a line of exactly 75 octets", () => {
    const line = "X".repeat(75);
    expect(foldLine(line)).toBe(line);
  });

  it("folds at 75 octets with a leading space on continuation lines", () => {
    // 75 + 74 + 11 characters, each continuation line led by a space.
    const line = "X".repeat(160);
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.map(octets)).toEqual([75, 75, 12]);
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(unfold(folded)).toBe(line);
  });

  it("never splits a multi-byte character", () => {
    const line = "DESCRIPTION:" + "é–".repeat(40);
    const folded = foldLine(line);
    for (const part of folded.split("\r\n")) {
      expect(octets(part)).toBeLessThanOrEqual(75);
      expect(part).not.toContain("�");
    }
    expect(unfold(folded)).toBe(line);
  });
});

describe("date helpers", () => {
  it("formats dates and the next day", () => {
    expect(formatDate("2027-03-05")).toBe("20270305");
    expect(nextDay("2027-03-07")).toBe("2027-03-08");
    expect(nextDay("2027-12-31")).toBe("2028-01-01");
  });

  it("rejects a malformed date", () => {
    expect(() => formatDate("March 5")).toThrow();
    expect(() => formatDate("2027-3-5")).toThrow();
  });

  it("rejects impossible dates", () => {
    expect(() => formatDate("2027-02-30")).toThrow();
    expect(() => formatDate("2027-02-29")).toThrow();
    expect(() => formatDate("2027-13-01")).toThrow();
    expect(() => formatDate("2027-04-31")).toThrow();
    expect(formatDate("2028-02-29")).toBe("20280229");
  });

  it("formats a UTC timestamp without separators or milliseconds", () => {
    expect(formatUtcDateTime(new Date("2026-12-11T09:05:07.123Z"))).toBe(
      "20261211T090507Z",
    );
  });
});
