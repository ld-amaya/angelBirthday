import { describe, expect, it } from "vitest";
import { event } from "@/config/event";
import {
  describeCountdown,
  getCountdown,
  showsCalendarActions,
  unitLabel,
} from "./countdown";

const { startsAt, endsAt } = event;
const at = (iso: string) => new Date(iso);

describe("getCountdown", () => {
  it("counts days, hours and minutes before the start", () => {
    expect(getCountdown(at("2027-03-03T22:30:00-08:00"), startsAt, endsAt)).toEqual({
      phase: "before",
      days: 1,
      hours: 1,
      minutes: 30,
    });
  });

  it("shows whole days when exactly N days remain", () => {
    expect(getCountdown(at("2027-02-03T00:00:00-08:00"), startsAt, endsAt)).toEqual({
      phase: "before",
      days: 30,
      hours: 0,
      minutes: 0,
    });
  });

  it("rounds a part-minute up so it never reads 0 / 0 / 0 before the start", () => {
    expect(getCountdown(at("2027-03-04T23:59:30-08:00"), startsAt, endsAt)).toEqual({
      phase: "before",
      days: 0,
      hours: 0,
      minutes: 1,
    });
    expect(
      getCountdown(new Date(startsAt.getTime() - 1), startsAt, endsAt),
    ).toMatchObject({ phase: "before", days: 0, hours: 0, minutes: 1 });
  });

  it("is the same instant everywhere: a visitor's own time zone does not matter", () => {
    // 9am in New York on March 4 is 6am in California: 18 hours to go.
    expect(getCountdown(at("2027-03-04T09:00:00-05:00"), startsAt, endsAt)).toEqual({
      phase: "before",
      days: 0,
      hours: 18,
      minutes: 0,
    });
  });

  it("counts across the November daylight-saving change in elapsed time", () => {
    // 2026-11-01T00:00 PDT (UTC-7) to the start is 124 days and 1 hour of real time.
    expect(getCountdown(at("2026-11-01T00:00:00-07:00"), startsAt, endsAt)).toEqual({
      phase: "before",
      days: 124,
      hours: 1,
      minutes: 0,
    });
  });

  it("is day 1 of 3 from the start instant itself", () => {
    expect(getCountdown(startsAt, startsAt, endsAt)).toEqual({
      phase: "during",
      day: 1,
      totalDays: 3,
    });
  });

  it("numbers Saturday and Sunday in Pacific time", () => {
    expect(getCountdown(at("2027-03-05T23:59:59-08:00"), startsAt, endsAt)).toMatchObject(
      {
        day: 1,
      },
    );
    expect(getCountdown(at("2027-03-06T00:00:00-08:00"), startsAt, endsAt)).toMatchObject(
      {
        day: 2,
      },
    );
    expect(getCountdown(at("2027-03-07T12:00:00-08:00"), startsAt, endsAt)).toMatchObject(
      {
        day: 3,
      },
    );
    expect(getCountdown(new Date(endsAt.getTime() - 1), startsAt, endsAt)).toMatchObject({
      phase: "during",
      day: 3,
    });
  });

  it("is after once Sunday ends in Pacific time, never negative", () => {
    expect(getCountdown(endsAt, startsAt, endsAt)).toEqual({ phase: "after" });
    expect(getCountdown(at("2028-01-01T00:00:00Z"), startsAt, endsAt)).toEqual({
      phase: "after",
    });
  });
});

describe("unitLabel", () => {
  it("uses the singular for exactly one", () => {
    expect(unitLabel(1, "day")).toBe("Day");
    expect(unitLabel(1, "hour")).toBe("Hour");
    expect(unitLabel(1, "minute")).toBe("Min");
  });

  it("uses the plural otherwise, including zero", () => {
    expect(unitLabel(0, "day")).toBe("Days");
    expect(unitLabel(2, "hour")).toBe("Hours");
    expect(unitLabel(59, "minute")).toBe("Mins");
  });
});

describe("describeCountdown", () => {
  it("reads naturally before the start", () => {
    expect(describeCountdown({ phase: "before", days: 84, hours: 1, minutes: 0 })).toBe(
      "84 days, 1 hour and 0 minutes to go",
    );
  });

  it("describes the weekend and afterwards", () => {
    expect(describeCountdown({ phase: "during", day: 2, totalDays: 3 })).toBe(
      "The celebration is on: day 2 of 3",
    );
    expect(describeCountdown({ phase: "after" })).toBe(
      "Thank you for celebrating with us",
    );
  });
});

describe("showsCalendarActions", () => {
  it("shows the calendar buttons before the clock is read, so the server HTML has them", () => {
    expect(showsCalendarActions(null)).toBe(true);
  });

  it("shows them before and during the celebration", () => {
    expect(
      showsCalendarActions(getCountdown(at("2027-01-01T00:00:00Z"), startsAt, endsAt)),
    ).toBe(true);
    expect(showsCalendarActions(getCountdown(startsAt, startsAt, endsAt))).toBe(true);
    expect(
      showsCalendarActions(
        getCountdown(new Date(endsAt.getTime() - 1), startsAt, endsAt),
      ),
    ).toBe(true);
  });

  it("hides them once it is over", () => {
    expect(showsCalendarActions(getCountdown(endsAt, startsAt, endsAt))).toBe(false);
  });
});
