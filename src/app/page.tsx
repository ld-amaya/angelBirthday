import Image from "next/image";
import { event, siteUrl } from "@/config/event";
import { ContactLine } from "@/components/ContactLine";
import { Countdown } from "@/components/Countdown";
import { googleCalendarEvent } from "@/lib/calendar-entry";
import { googleCalendarUrl } from "@/lib/google-calendar";
import photo from "../../public/papa-angel-cropped.jpg";

export default function Home() {
  return (
    <>
      <header className="topbar">
        <span className="serif">
          {event.honoree} · {event.age}
        </span>
      </header>

      <main className="hero">
        <div className="photo">
          <Image
            src={photo}
            alt={`${event.honoree} smiling, seated in a pink sweater in front of a decorated tree`}
            fill
            preload
            fetchPriority="high"
            placeholder="blur"
            sizes="(min-width: 900px) 50vw, 100vw"
          />
        </div>

        <div className="text">
          <p className="eyebrow">Save the date</p>
          <h1 className="serif">
            <span className="title">{event.honoree} is turning</span>{" "}
            <span className="eighty">{event.age}</span>
          </h1>
          <p className="dates serif">{event.datesLabel}</p>
          <p className="sub">
            {event.daysLabel} · {event.location}
          </p>

          <Countdown
            startsAt={event.startsAt.toISOString()}
            endsAt={event.endsAt.toISOString()}
          >
            <div className="buttons">
              <a className="btn primary" href={event.calendar.icsPath}>
                Add to my calendar
              </a>
              <a
                className="btn ghost"
                href={googleCalendarUrl(googleCalendarEvent(siteUrl))}
                target="_blank"
                rel="noopener noreferrer"
              >
                Add to Google Calendar
                <span className="visually-hidden">
                  {" "}
                  (opens Google Calendar in a new tab)
                </span>
              </a>
            </div>

            <p className="note">We can&apos;t wait to celebrate with you.</p>
          </Countdown>
        </div>
      </main>

      <footer className="footer">
        <p className="love serif">With love, from the family</p>
        <ContactLine />
      </footer>
    </>
  );
}
