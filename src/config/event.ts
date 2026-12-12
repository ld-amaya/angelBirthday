// Keep this file plain TypeScript (no `@/` imports, no enums or other non-erasable
// syntax): scripts/prepare-images.mjs imports it with Node's type stripping.
/**
 * Everything about the celebration lives here, so a change (the venue, a date)
 * is made once and flows to the page, the .ics file and the Google Calendar link.
 */
export const event = {
  honoree: "Papa Angel",
  age: 80,
  title: "Papa Angel's 80th Birthday",
  timeZone: "America/Los_Angeles",

  /** All-day dates in the event's time zone, inclusive: Friday to Sunday. */
  firstDay: "2027-03-05",
  lastDay: "2027-03-07",

  /**
   * The same span as instants. Pacific Standard Time (UTC-8) applies the whole
   * weekend: daylight saving time starts on March 14, 2027.
   * `endsAt` is exclusive: midnight at the end of Sunday.
   */
  startsAt: new Date("2027-03-05T00:00:00-08:00"),
  endsAt: new Date("2027-03-08T00:00:00-08:00"),

  datesLabel: "March 5 – 7, 2027",
  daysLabel: "Friday to Sunday",
  location: "Location to follow",

  contact: {
    name: "Lou",
    phoneDisplay: "(408) 981-7151",
    phoneE164: "+14089817151",
  },

  calendar: {
    /** Path of the .ics route (src/app/papa-angel-80.ics/route.ts). */
    icsPath: "/papa-angel-80.ics",
    icsFilename: "papa-angel-80.ics",
    /** Stable, so re-importing the file updates the entry instead of duplicating it. */
    uid: "papa-angel-80th-2027@angel-birthday",
    /** Names the product that wrote the .ics file (PRODID). */
    prodId: "-//Papa Angel 80//Save the date//EN",
    /**
     * Revision of the calendar entry. When the venue or details change, add 1 here
     * and move `stamp` to the time of the change, so calendars that re-import the
     * file replace the old entry.
     */
    sequence: 0,
    /** When this revision was written (DTSTAMP). Fixed so the file is static. */
    stamp: new Date("2026-12-11T00:00:00Z"),
  },
} as const;

/** Reads SITE_URL, VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL and VERCEL_URL. */
type SiteUrlEnv = Readonly<Record<string, string | undefined>>;

/**
 * The public address of the site, used for absolute links (link previews,
 * the calendar entry). SITE_URL wins. On Vercel, production uses the project's
 * production domain and every other deployment (develop previews, staging) its
 * own URL, so a preview points at itself. Locally it is the dev server.
 */
export function resolveSiteUrl(env: SiteUrlEnv): string {
  const explicit = env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercelHost =
    env.VERCEL_ENV === "production"
      ? env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || env.VERCEL_URL?.trim()
      : env.VERCEL_URL?.trim();
  if (vercelHost) return `https://${vercelHost.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

export const siteUrl = resolveSiteUrl(process.env);
