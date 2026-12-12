import { describe, expect, it, vi } from "vitest";
import type { Rsvp } from "@/lib/rsvp";
import { AppsScriptStore, formatStamp } from "./apps-script-store";
import { getRsvpStore, MemoryStore } from "./rsvp-store";

const URL = "https://script.google.com/macros/s/test-deployment/exec";
const ID = "0b6f7c1e-3d0a-4c39-9a52-6f1d2b8e4a10";
// 4:05 PM in Los Angeles (UTC-8 in December).
const NOW = new Date("2026-12-12T00:05:00Z");

const reply: Rsvp = {
  name: '=HYPERLINK("x")',
  attending: "yes",
  count: 2,
  phone: "(408) 555-0142",
};

function storeAnswering(response: () => Response) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
    async () => response(),
  );
  return { store: new AppsScriptStore(URL, fetchMock as typeof fetch), fetchMock };
}

const answer =
  (body: unknown, status = 200) =>
  () =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

describe("formatStamp", () => {
  it("writes yyyy-MM-dd HH:mm in the event's time zone", () => {
    expect(formatStamp(NOW)).toBe("2026-12-11 16:05");
    expect(formatStamp(new Date("2027-03-05T08:00:00Z"))).toBe("2027-03-05 00:00");
  });
});

describe("AppsScriptStore", () => {
  it("posts one upsert as plain text, following Google's redirect", async () => {
    const { store, fetchMock } = storeAnswering(answer({ ok: true, result: "appended" }));
    expect(await store.save(ID, true, reply, NOW)).toBe("appended");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(URL);
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "text/plain;charset=utf-8" });
    expect(init.redirect).toBe("follow");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body as string)).toEqual({
      action: "upsert",
      id: ID,
      isNew: true,
      when: "2026-12-11 16:05",
      updated: "2026-12-11 16:05",
      // Sent unchanged; the script stores it as text, never as a formula.
      name: '=HYPERLINK("x")',
      coming: "Yes",
      count: 2,
      phone: "(408) 555-0142",
    });
  });

  it("sends a change with isNew false and reports an update", async () => {
    const { store, fetchMock } = storeAnswering(answer({ ok: true, result: "updated" }));
    const no: Rsvp = { name: "Ana Reyes", attending: "no", count: 0, phone: "" };
    expect(await store.save(ID, false, no, NOW)).toBe("updated");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toMatchObject({
      id: ID,
      isNew: false,
      coming: "No",
      count: 0,
      phone: "",
    });
  });

  it.each([
    ["ok: false", answer({ ok: false, error: "Ana Reyes (408) 555-0142 bad" })],
    ["an unknown result", answer({ ok: true, result: "maybe" })],
    ["not JSON (a Google sign-in page)", answer("<html>Ana Reyes (408) 555-0142</html>")],
    ["JSON null", answer("null")],
    ["a server error", answer({ ok: true, result: "appended" }, 500)],
  ])("fails on %s without repeating the body", async (_label, response) => {
    const { store } = storeAnswering(response);
    const error = await store.save(ID, true, reply, NOW).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toMatch(/Reyes|555/);
  });

  it("fails when the request itself fails (timeout, offline)", async () => {
    const fetchMock = vi.fn(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    });
    const store = new AppsScriptStore(URL, fetchMock as typeof fetch);
    await expect(store.save(ID, true, reply, NOW)).rejects.toThrow();
  });
});

describe("getRsvpStore", () => {
  it("uses the Apps Script when APPS_SCRIPT_URL is set", () => {
    expect(
      getRsvpStore({ APPS_SCRIPT_URL: ` ${URL} `, NODE_ENV: "production" }),
    ).toBeInstanceOf(AppsScriptStore);
  });

  it("is null in production without it, and in memory otherwise", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(getRsvpStore({ NODE_ENV: "production", APPS_SCRIPT_URL: " " })).toBeNull();
    expect(getRsvpStore({ NODE_ENV: "development" })).toBeInstanceOf(MemoryStore);
    vi.restoreAllMocks();
  });
});

describe("MemoryStore", () => {
  it("updates by id, and appends when the id is new or unknown", async () => {
    const store = new MemoryStore();
    expect(await store.save(ID, true, reply, NOW)).toBe("appended");
    expect(await store.save(ID, false, { ...reply, count: 3 }, NOW)).toBe("updated");
    expect(store.replies).toHaveLength(1);
    expect(store.replies[0].count).toBe(3);
    expect(
      await store.save("5c2a9e44-8f1b-4d7e-b3a6-1e0f9d8c7b65", false, reply, NOW),
    ).toBe("appended");
    expect(store.replies).toHaveLength(2);
  });
});
