import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { messages } from "@/lib/rsvp";
import { MemoryStore, getRsvpStore } from "@/server/rsvp-store";
import { POST } from "./route";

function post(body: unknown, init: RequestInit = {}): Promise<Response> {
  return POST(
    new Request("http://localhost/api/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
      ...init,
    }),
  );
}

function memory(): MemoryStore {
  const store = getRsvpStore();
  if (!(store instanceof MemoryStore)) throw new Error("expected the in-memory store");
  return store;
}

const yes = { name: "  Ana  Reyes ", attending: "yes", count: 3, phone: "408.555.0123" };

beforeEach(() => {
  vi.stubEnv("APPS_SCRIPT_URL", "");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  memory().replies.length = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/rsvp", () => {
  it("saves a new reply with a fresh id and returns it tidied", async () => {
    const response = await post(yes);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: "Ana Reyes",
      attending: "yes",
      count: 3,
      phone: "(408) 555-0123",
    });
    expect(memory().replies).toEqual([expect.objectContaining(body)]);
  });

  it("changes the same reply when the id comes back, never adding a second", async () => {
    const first = await (await post(yes)).json();
    const response = await post({ id: first.id, name: "Ana Reyes", attending: "no" });
    expect(await response.json()).toEqual({
      id: first.id,
      name: "Ana Reyes",
      attending: "no",
      count: 0,
      phone: "",
    });
    expect(memory().replies).toHaveLength(1);
    expect(memory().replies[0]).toMatchObject({
      id: first.id,
      attending: "no",
      phone: "",
    });
  });

  it("re-adds a change whose reply is gone under the same id", async () => {
    const gone = "0b6f7c1e-3d0a-4c39-9a52-6f1d2b8e4a10";
    const body = await (await post({ ...yes, id: gone })).json();
    expect(body.id).toBe(gone);
    expect(memory().replies).toEqual([expect.objectContaining({ id: gone })]);
  });

  it("ignores a malformed id and makes a fresh one", async () => {
    const body = await (await post({ ...yes, id: "not-an-id" })).json();
    expect(body.id).not.toBe("not-an-id");
    expect(body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(memory().replies).toHaveLength(1);
  });

  it.each(["http://spam.example", 0, false, ["x"], { a: 1 }])(
    "answers the spam trap %j as if it worked and saves nothing",
    async (trap) => {
      const response = await post({ ...yes, rsvp_hp_field: trap });
      expect(response.status).toBe(200);
      expect((await response.json()).id).toEqual(expect.any(String));
      expect(memory().replies).toHaveLength(0);
    },
  );

  it("saves when the spam trap is left empty", async () => {
    for (const trap of ["", "  ", null]) await post({ ...yes, rsvp_hp_field: trap });
    expect(memory().replies).toHaveLength(3);
  });

  it("saves a retry after a failed save under the same id, only once", async () => {
    const id = "7d3f0c2a-1b4e-4f6a-9c8d-2e5b7a9f0c31";
    vi.spyOn(MemoryStore.prototype, "save").mockRejectedValueOnce(new Error("timeout"));
    expect((await post({ ...yes, id })).status).toBe(502);
    const retry = await post({ ...yes, id });
    expect(retry.status).toBe(200);
    expect((await retry.json()).id).toBe(id);
    await post({ ...yes, id }); // a double tap
    expect(memory().replies).toEqual([expect.objectContaining({ id })]);
  });

  it("matches ids whatever their letter case", async () => {
    const id = "7D3F0C2A-1B4E-4F6A-9C8D-2E5B7A9F0C31";
    const first = await (await post({ ...yes, id })).json();
    expect(first.id).toBe(id.toLowerCase());
    await post({ ...yes, id: id.toLowerCase(), attending: "no" });
    expect(memory().replies).toHaveLength(1);
  });

  it("words its error messages with a single please", async () => {
    vi.spyOn(MemoryStore.prototype, "save").mockRejectedValue(new Error("boom"));
    const failed = (await (await post(yes)).json()).error;
    vi.stubEnv("NODE_ENV", "production");
    const closed = (await (await post(yes)).json()).error;
    for (const message of [failed, closed]) {
      expect(message.match(/please/gi)).toHaveLength(1);
    }
  });

  it("explains invalid answers field by field", async () => {
    const response = await post({ name: " ", attending: "yes", count: 11, phone: "12" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Please check the highlighted answers.",
      fields: {
        name: messages.nameMissing,
        count: messages.countInvalid,
        phone: messages.phoneInvalid,
      },
    });
    expect(memory().replies).toHaveLength(0);
  });

  it.each(["{not json", "", "null", "[]", '"text"'])(
    "rejects the body %j",
    async (body) => {
      const response = await post(body);
      expect(response.status).toBe(400);
      expect((await response.json()).error).toMatch(/couldn't read that answer/);
    },
  );

  it("rejects an oversized body", async () => {
    const response = await post({ ...yes, name: "a".repeat(5000) });
    expect(response.status).toBe(413);
    expect(memory().replies).toHaveLength(0);
  });

  it("answers 503 in production when the Sheet isn't configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = await post(yes);
    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatch(/\(408\) 981-7151/);
  });

  it("answers a friendly 502 when saving fails, without logging guest details", async () => {
    vi.spyOn(MemoryStore.prototype, "save").mockRejectedValue(new Error("boom"));
    const response = await post(yes);
    expect(response.status).toBe(502);
    expect((await response.json()).error).toMatch(/couldn't save your answer/);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toMatch(/Reyes|555/);
  });

  it("never logs names or phone numbers", async () => {
    await post(yes);
    const logged = JSON.stringify([
      vi.mocked(console.info).mock.calls,
      vi.mocked(console.warn).mock.calls,
    ]);
    expect(logged).not.toMatch(/Reyes|555/);
  });
});
