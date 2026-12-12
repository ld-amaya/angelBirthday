import { describe, expect, it } from "vitest";
import { nextDay } from "@/lib/ics";
import { event, resolveSiteUrl } from "./event";

/** "YYYY-MM-DD, HH:MM:SS" in the event's time zone. */
const pacific = (instant: Date) =>
  instant.toLocaleString("en-CA", { timeZone: event.timeZone, hourCycle: "h23" });

describe("event", () => {
  it("starts at midnight Pacific Standard Time on Friday March 5, 2027", () => {
    expect(event.startsAt.toISOString()).toBe("2027-03-05T08:00:00.000Z");
    expect(event.endsAt.toISOString()).toBe("2027-03-08T08:00:00.000Z");
  });

  it("starts at Pacific midnight on the first day", () => {
    expect(pacific(event.startsAt)).toBe(`${event.firstDay}, 00:00:00`);
  });

  it("ends at Pacific midnight on the day after the last day", () => {
    expect(pacific(event.endsAt)).toBe(`${nextDay(event.lastDay)}, 00:00:00`);
  });

  it("has labels that match the first and last day", () => {
    const day = (iso: string, options: Intl.DateTimeFormatOptions) =>
      new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
        ...options,
        timeZone: "UTC",
      });
    const month = day(event.firstDay, { month: "long" });
    expect(day(event.lastDay, { month: "long" })).toBe(month); // label format assumes one month
    expect(event.datesLabel).toBe(
      `${month} ${day(event.firstDay, { day: "numeric" })} – ` +
        `${day(event.lastDay, { day: "numeric" })}, ${day(event.lastDay, { year: "numeric" })}`,
    );
    expect(event.daysLabel).toBe(
      `${day(event.firstDay, { weekday: "long" })} to ${day(event.lastDay, { weekday: "long" })}`,
    );
  });

  it("spans Friday to Sunday in Pacific time", () => {
    const weekday = (d: Date) =>
      d.toLocaleDateString("en-US", { weekday: "long", timeZone: event.timeZone });
    expect(weekday(event.startsAt)).toBe("Friday");
    expect(weekday(new Date(event.endsAt.getTime() - 1))).toBe("Sunday");
  });
});

describe("resolveSiteUrl", () => {
  it("prefers SITE_URL and drops a trailing slash", () => {
    expect(
      resolveSiteUrl({ SITE_URL: "https://example.test/", VERCEL_URL: "x.vercel.app" }),
    ).toBe("https://example.test");
  });

  it("uses the production domain on a Vercel production deployment", () => {
    expect(
      resolveSiteUrl({
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "prod.vercel.app",
        VERCEL_URL: "prod-abc123.vercel.app",
      }),
    ).toBe("https://prod.vercel.app");
    expect(
      resolveSiteUrl({ VERCEL_ENV: "production", VERCEL_URL: "prod-abc123.vercel.app" }),
    ).toBe("https://prod-abc123.vercel.app");
  });

  it("points a preview (develop, staging) deployment at itself", () => {
    expect(
      resolveSiteUrl({
        VERCEL_ENV: "preview",
        VERCEL_PROJECT_PRODUCTION_URL: "prod.vercel.app",
        VERCEL_URL: "preview-abc123.vercel.app/",
      }),
    ).toBe("https://preview-abc123.vercel.app");
  });

  it("still prefers SITE_URL on Vercel", () => {
    expect(
      resolveSiteUrl({
        SITE_URL: "https://example.test",
        VERCEL_ENV: "preview",
        VERCEL_URL: "preview-abc123.vercel.app",
      }),
    ).toBe("https://example.test");
  });

  it("uses the local dev server when nothing is set or values are blank", () => {
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
    expect(resolveSiteUrl({ SITE_URL: "  " })).toBe("http://localhost:3000");
  });
});
