import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /papa-angel-80.ics", () => {
  it("serves a calendar file as a download", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="papa-angel-80.ics"',
    );

    const body = await response.text();
    expect(body.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(body.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(body.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(body).toContain("\r\nDTSTART;VALUE=DATE:20270305\r\n");
    expect(body).toContain("\r\nDTEND;VALUE=DATE:20270308\r\n");
  });
});
