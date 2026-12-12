"use client";

import type { ReactNode } from "react";
import {
  describeCountdown,
  getCountdown,
  showsCalendarActions,
  unitLabel,
  type Countdown as CountdownState,
} from "@/lib/countdown";
import { useNow } from "./useNow";

type Props = {
  /** ISO instants, so the props are plain strings from the server. */
  startsAt: string;
  endsAt: string;
  /** The calendar buttons and note: shown until the celebration is over. */
  children: ReactNode;
};

/**
 * Renders a stable placeholder on the server and on first paint, then reads the
 * clock only after mount, so the server and browser HTML always match.
 */
export function Countdown({ startsAt, endsAt, children }: Props) {
  const now = useNow();
  const countdown = now ? getCountdown(now, new Date(startsAt), new Date(endsAt)) : null;

  return (
    <>
      <CountdownDisplay countdown={countdown} />
      {showsCalendarActions(countdown) && children}
    </>
  );
}

function CountdownDisplay({ countdown }: { countdown: CountdownState | null }) {
  if (countdown === null) {
    return (
      <div className="count" aria-hidden="true">
        <Box value="—" label="Days" />
        <Box value="—" label="Hours" />
        <Box value="—" label="Mins" />
      </div>
    );
  }

  if (countdown.phase === "before") {
    return (
      <div className="count" role="timer" aria-label={describeCountdown(countdown)}>
        <Box value={countdown.days} label={unitLabel(countdown.days, "day")} />
        <Box value={countdown.hours} label={unitLabel(countdown.hours, "hour")} />
        <Box value={countdown.minutes} label={unitLabel(countdown.minutes, "minute")} />
      </div>
    );
  }

  return (
    <div className="count">
      <p className="count-message">
        {countdown.phase === "during" ? (
          <>
            <strong>The celebration is on!</strong>
            <span>
              Day {countdown.day} of {countdown.totalDays}
            </span>
          </>
        ) : (
          <strong>Thank you for celebrating with us</strong>
        )}
      </p>
    </div>
  );
}

function Box({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="count-box" aria-hidden="true">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
