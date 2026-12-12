import { event, siteUrl } from "@/config/event";
import { icsEvent } from "@/lib/calendar-entry";
import { buildIcs } from "@/lib/ics";

export function GET() {
  return new Response(buildIcs(icsEvent(siteUrl)), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.calendar.icsFilename}"`,
    },
  });
}
