import { event } from "@/config/event";
import type { AllDayEvent } from "./ics";
import type { GoogleCalendarEvent } from "./google-calendar";

/** The words people see in their calendar, shared by the .ics file and Google link. */
export function calendarDescription(siteUrl: string): string {
  return [
    `Save the date! ${event.honoree} is turning ${event.age}.`,
    `${event.daysLabel}, ${event.datesLabel}. ${event.location}.`,
    `If anything changes, contact ${event.contact.name} at ${event.contact.phoneDisplay}.`,
    siteUrl,
  ].join("\n");
}

export function icsEvent(siteUrl: string): AllDayEvent {
  return {
    prodId: event.calendar.prodId,
    uid: event.calendar.uid,
    sequence: event.calendar.sequence,
    stamp: event.calendar.stamp,
    firstDay: event.firstDay,
    lastDay: event.lastDay,
    summary: event.title,
    location: event.location,
    description: calendarDescription(siteUrl),
    url: siteUrl,
  };
}

export function googleCalendarEvent(siteUrl: string): GoogleCalendarEvent {
  return {
    firstDay: event.firstDay,
    lastDay: event.lastDay,
    title: event.title,
    location: event.location,
    details: calendarDescription(siteUrl),
  };
}
