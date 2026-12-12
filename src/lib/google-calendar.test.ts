import { describe, expect, it } from "vitest";
import { event } from "@/config/event";
import { googleCalendarEvent } from "./calendar-entry";
import { googleCalendarUrl, type GoogleCalendarEvent } from "./google-calendar";

// Fictional event: tests never use real people's names or numbers.
const sample: GoogleCalendarEvent = {
  firstDay: "2026-07-10",
  lastDay: "2026-07-12",
  title: "Grandma Rosa's 90th Birthday",
  location: "Willow Park, Pavilion B",
  details: "Questions? Call Sam at (555) 010-0199.\nhttps://example.test",
};

describe("googleCalendarUrl", () => {
  const href = googleCalendarUrl(sample);
  const url = new URL(href);

  it("opens Google Calendar's new-event template", () => {
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
  });

  it("is an all-day event with an exclusive end day", () => {
    expect(url.searchParams.get("dates")).toBe("20260710/20260713");
  });

  it("carries the title, location and details", () => {
    expect(url.searchParams.get("text")).toBe("Grandma Rosa's 90th Birthday");
    expect(url.searchParams.get("location")).toBe("Willow Park, Pavilion B");
    expect(url.searchParams.get("details")).toBe(sample.details);
  });

  it("URL-encodes every value", () => {
    expect(href).toContain("dates=20260710%2F20260713");
    expect(href).toContain("text=Grandma%20Rosa's%2090th%20Birthday");
    expect(href).not.toMatch(/[ \n]/);
    const withSymbols = googleCalendarUrl({
      ...sample,
      title: "A & B = C?",
      location: "#1 Main St",
      details: undefined,
    });
    expect(new URL(withSymbols).searchParams.get("text")).toBe("A & B = C?");
    expect(new URL(withSymbols).searchParams.get("location")).toBe("#1 Main St");
    expect(new URL(withSymbols).searchParams.has("details")).toBe(false);
  });
});

describe("the site's Google Calendar link", () => {
  const url = new URL(googleCalendarUrl(googleCalendarEvent("https://example.test")));

  it("is all day from Friday March 5 to Sunday March 7, 2027", () => {
    expect(url.searchParams.get("dates")).toBe("20270305/20270308");
  });

  it("uses the configured title and location", () => {
    expect(url.searchParams.get("text")).toBe(event.title);
    expect(url.searchParams.get("location")).toBe(event.location);
    expect(url.searchParams.get("details")).toContain("https://example.test");
  });
});
