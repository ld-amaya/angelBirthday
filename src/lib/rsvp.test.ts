import { describe, expect, it } from "vitest";
import {
  messages,
  normalizeName,
  normalizePhone,
  parseSavedRsvp,
  toSavedRsvp,
  validateRsvp,
} from "./rsvp";

const ID = "0b6f7c1e-3d0a-4c39-9a52-6f1d2b8e4a10";

describe("normalizeName", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizeName("  The   Rivera\tFamily \n")).toBe("The Rivera Family");
  });

  it("drops invisible format characters", () => {
    expect(normalizeName("Ana\u200BReyes")).toBe("AnaReyes");
    expect(normalizeName("Ana Re\u00ADyes\uFEFF")).toBe("Ana Reyes");
    expect(normalizeName("\u202Eseyer ana")).toBe("seyer ana");
    expect(normalizeName("Ana\u200DReyes")).toBe("AnaReyes");
  });

  it("keeps the joiner inside emoji like a family", () => {
    expect(normalizeName("The Reyes 👨‍👩‍👧")).toBe("The Reyes 👨‍👩‍👧");
    expect(normalizeName("Tito 👍🏽")).toBe("Tito 👍🏽");
  });

  it("turns control characters into spaces", () => {
    expect(normalizeName("Ana\u0000Reyes")).toBe("Ana Reyes");
  });
});

describe("normalizePhone", () => {
  it.each([
    ["4085550123", "(408) 555-0123"],
    ["(408) 555-0123", "(408) 555-0123"],
    ["408.555.0123", "(408) 555-0123"],
    ["408-555-0123", "(408) 555-0123"],
    ["1 408 555 0123", "(408) 555-0123"],
    ["+1 (408) 555-0123", "(408) 555-0123"],
    ["  408 555 0123  ", "(408) 555-0123"],
    ["+63 917 555 0123", "+63 917 555 0123"],
    ["+63-917-555-0123", "+63 917 555 0123"],
    ["+639175550123", "+639175550123"],
    ["+44 20 7946 0123", "+44 20 7946 0123"],
    ["+44 (0) 20 7946 0123", "+44 20 7946 0123"],
    ["+44(0)2079460123", "+44 2079460123"],
  ])("accepts %j as %j", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    "555-0123",
    "408555012",
    "40855501234",
    "2 408 555 0123",
    "+1 408 555",
    "+63 917",
    "+1234567890123456",
    "408 555 0123 ext 4",
    "call me",
    "408+555+0123",
    "1".repeat(41),
  ])("rejects %j", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe("validateRsvp", () => {
  const yes = { name: "Ana Reyes", attending: "yes", count: 2, phone: "408 555 0123" };

  it("accepts a yes and tidies it", () => {
    expect(validateRsvp({ ...yes, name: "  Ana   Reyes " })).toEqual({
      ok: true,
      value: { name: "Ana Reyes", attending: "yes", count: 2, phone: "(408) 555-0123" },
    });
  });

  it("accepts a no, with count 0 and no phone stored", () => {
    expect(
      validateRsvp({
        name: "Ben Cruz",
        attending: "no",
        count: 4,
        phone: "408 555 0199",
      }),
    ).toEqual({
      ok: true,
      value: { name: "Ben Cruz", attending: "no", count: 0, phone: "" },
    });
  });

  it("ignores a bad count or phone on a no", () => {
    expect(
      validateRsvp({ name: "Ben Cruz", attending: "no", count: 99, phone: "x" }).ok,
    ).toBe(true);
  });

  it.each([undefined, null, "", "   ", "\n\t", "\u200B\u200E", " \u202E ", 42])(
    "rejects the name %j",
    (name) => {
      expect(validateRsvp({ ...yes, name })).toEqual({
        ok: false,
        errors: { name: messages.nameMissing },
      });
    },
  );

  it("allows 80 characters and rejects 81", () => {
    expect(validateRsvp({ ...yes, name: "a".repeat(80) }).ok).toBe(true);
    expect(validateRsvp({ ...yes, name: "a".repeat(81) })).toEqual({
      ok: false,
      errors: { name: messages.nameTooLong },
    });
  });

  it("counts length as the Sheet does, an emoji as 2", () => {
    expect(validateRsvp({ ...yes, name: "😀".repeat(40) }).ok).toBe(true);
    expect(validateRsvp({ ...yes, name: "😀".repeat(41) }).ok).toBe(false);
    expect(validateRsvp({ ...yes, name: "A".repeat(79) + "😀" }).ok).toBe(false);
    expect(validateRsvp({ ...yes, name: "Tita Rosa 🎂" })).toMatchObject({
      ok: true,
      value: { name: "Tita Rosa 🎂" },
    });
  });

  it("requires yes or no", () => {
    for (const attending of [undefined, "", "maybe", "YES", true]) {
      expect(validateRsvp({ ...yes, attending })).toEqual({
        ok: false,
        errors: { attending: messages.attendingMissing },
      });
    }
  });

  it.each([0, 11, 2.5, -1, "", "abc", "2.5", null, undefined, NaN, Infinity])(
    "rejects the count %j on a yes",
    (count) => {
      expect(validateRsvp({ ...yes, count })).toEqual({
        ok: false,
        errors: { count: messages.countInvalid },
      });
    },
  );

  it.each([
    [1, 1],
    [10, 10],
    ["3", 3],
  ])("accepts the count %j as %j", (count, expected) => {
    expect(validateRsvp({ ...yes, count })).toMatchObject({
      ok: true,
      value: { count: expected },
    });
  });

  it("requires a phone on a yes", () => {
    for (const phone of [undefined, "", "   "]) {
      expect(validateRsvp({ ...yes, phone })).toEqual({
        ok: false,
        errors: { phone: messages.phoneMissing },
      });
    }
    expect(validateRsvp({ ...yes, phone: "555-0123" })).toEqual({
      ok: false,
      errors: { phone: messages.phoneInvalid },
    });
  });

  it("reports every problem at once", () => {
    expect(validateRsvp({ attending: "yes", count: 0 })).toEqual({
      ok: false,
      errors: {
        name: messages.nameMissing,
        count: messages.countInvalid,
        phone: messages.phoneMissing,
      },
    });
  });

  it("copes with a body that isn't an object", () => {
    for (const input of [null, undefined, "text", 3, []]) {
      expect(validateRsvp(input).ok).toBe(false);
    }
  });
});

describe("toSavedRsvp", () => {
  it("accepts a server reply and rejects anything else", () => {
    const reply = { id: ID, name: "Ana Reyes", attending: "no", count: 0, phone: "" };
    expect(toSavedRsvp(reply)).toEqual(reply);
    for (const bad of [null, "x", { ...reply, id: 1 }, { error: "Sorry" }]) {
      expect(toSavedRsvp(bad)).toBeNull();
    }
  });
});

describe("parseSavedRsvp", () => {
  const saved = {
    id: ID,
    name: "Ana Reyes",
    attending: "yes",
    count: 2,
    phone: "(408) 555-0123",
  };

  it("reads a saved answer", () => {
    expect(parseSavedRsvp(JSON.stringify(saved))).toEqual(saved);
  });

  it.each([
    null,
    "",
    "not json",
    "null",
    "42",
    JSON.stringify({ ...saved, id: "nope" }),
    JSON.stringify({ ...saved, id: undefined }),
    JSON.stringify({ ...saved, attending: "maybe" }),
    JSON.stringify({ ...saved, name: "" }),
  ])("ignores %j", (raw) => {
    expect(parseSavedRsvp(raw)).toBeNull();
  });
});
