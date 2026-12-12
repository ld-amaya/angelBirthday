import { useEffect, useState } from "react";

const TICK_MS = 30_000;

/**
 * The current time, refreshed every 30 seconds. Null on the server and on first
 * paint: the clock is read only after mount, so server and browser HTML match.
 */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, TICK_MS);
    // Phones pause timers in background tabs; catch up when the page is shown again.
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return now;
}
