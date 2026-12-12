const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export type Countdown =
  | { phase: "before"; days: number; hours: number; minutes: number }
  | { phase: "during"; day: number; totalDays: number }
  | { phase: "after" };

/**
 * Where we are relative to the celebration.
 *
 * Before it starts, the time left is rounded up to the whole minute, so the
 * display never shows 0 days 0 hours 0 mins while the party is still ahead.
 * From the start instant (inclusive) to the end instant (exclusive) it is
 * "during", numbered by day. Day numbers assume 24-hour days, which holds for
 * this weekend (no daylight-saving change between March 5 and 8, 2027).
 */
export function getCountdown(now: Date, startsAt: Date, endsAt: Date): Countdown {
  const msToStart = startsAt.getTime() - now.getTime();
  if (msToStart > 0) {
    const totalMinutes = Math.ceil(msToStart / MINUTE_MS);
    return {
      phase: "before",
      days: Math.floor(totalMinutes / (24 * 60)),
      hours: Math.floor(totalMinutes / 60) % 24,
      minutes: totalMinutes % 60,
    };
  }
  if (now.getTime() < endsAt.getTime()) {
    const totalDays = Math.round((endsAt.getTime() - startsAt.getTime()) / DAY_MS);
    return {
      phase: "during",
      day: Math.floor(-msToStart / DAY_MS) + 1,
      totalDays,
    };
  }
  return { phase: "after" };
}

/**
 * Whether to offer "Add to my calendar" and the "can't wait" note. They stay
 * until the celebration is over, including before the clock is read (`null`),
 * so the server HTML always has them.
 */
export function showsCalendarActions(countdown: Countdown | null): boolean {
  return countdown?.phase !== "after";
}

/** "Days" / "Day" and friends, so a single unit never reads "1 Days". */
export function unitLabel(value: number, unit: "day" | "hour" | "minute"): string {
  const singular = { day: "Day", hour: "Hour", minute: "Min" }[unit];
  return value === 1 ? singular : `${singular}s`;
}

/** A sentence for screen readers, e.g. "84 days, 3 hours and 1 minute to go". */
export function describeCountdown(countdown: Countdown): string {
  switch (countdown.phase) {
    case "before": {
      const part = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
      return `${part(countdown.days, "day")}, ${part(countdown.hours, "hour")} and ${part(countdown.minutes, "minute")} to go`;
    }
    case "during":
      return `The celebration is on: day ${countdown.day} of ${countdown.totalDays}`;
    case "after":
      return "Thank you for celebrating with us";
  }
}
