"use client";

import type { ReactNode } from "react";
import { getCountdown, showsCalendarActions } from "@/lib/countdown";
import { useNow } from "./useNow";

type Props = {
  /** ISO instants, so the props are plain strings from the server. */
  startsAt: string;
  endsAt: string;
  children: ReactNode;
};

/**
 * Shows its children until the celebration is over: the sign-up and its
 * "Let us know" buttons. Same rule as the calendar buttons, and shown on the
 * server and first paint, before the clock is read.
 */
export function WhileUpcoming({ startsAt, endsAt, children }: Props) {
  const now = useNow();
  const countdown = now ? getCountdown(now, new Date(startsAt), new Date(endsAt)) : null;
  return showsCalendarActions(countdown) ? children : null;
}
