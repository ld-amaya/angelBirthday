import { formatDate, nextDay } from "./ics";

export type GoogleCalendarEvent = {
  /** Inclusive first day, "YYYY-MM-DD". */
  firstDay: string;
  /** Inclusive last day, "YYYY-MM-DD". */
  lastDay: string;
  title: string;
  location: string;
  details?: string;
};

/**
 * A link that opens Google Calendar's "new event" form, pre-filled.
 * All-day dates use the exclusive end day, like the .ics file.
 */
export function googleCalendarUrl(event: GoogleCalendarEvent): string {
  const params: [string, string][] = [
    ["action", "TEMPLATE"],
    ["text", event.title],
    ["dates", `${formatDate(event.firstDay)}/${formatDate(nextDay(event.lastDay))}`],
    ["location", event.location],
    ...(event.details ? ([["details", event.details]] as [string, string][]) : []),
  ];
  const query = params
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join("&");
  return `https://calendar.google.com/calendar/render?${query}`;
}
