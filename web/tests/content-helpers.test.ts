import { describe, it, expect } from "vitest";
import { getEventDate, isIsoDate, isRegistrationOpen, parsePositiveInt } from "../src/lib/utils";

describe("content helpers", () => {
  it("reads event date from new or legacy fields", () => {
    expect(getEventDate({ date: "2026-01-01T00:00:00Z", startAt: "2020-01-01T00:00:00Z" })).toBe("2026-01-01T00:00:00Z");
    expect(getEventDate({ date: "", startAt: "2020-01-01T00:00:00Z" })).toBe("2020-01-01T00:00:00Z");
  });

  it("validates ISO dates and positive integers", () => {
    expect(isIsoDate("2026-01-01T00:00:00Z")).toBe(true);
    expect(isIsoDate("not-a-date")).toBe(false);
    expect(parsePositiveInt("12")).toBe(12);
    expect(parsePositiveInt(0)).toBe(0);
    expect(parsePositiveInt(-1)).toBeUndefined();
  });

  it("respects registration open/deadline/capacity", () => {
    expect(isRegistrationOpen({ registrationOpen: true, registrationDeadline: "2999-01-01T00:00:00Z", capacity: 2, registeredCount: 1 })).toBe(true);
    expect(isRegistrationOpen({ registrationOpen: false, registrationDeadline: "2999-01-01T00:00:00Z" })).toBe(false);
    expect(isRegistrationOpen({ registrationOpen: true, registrationDeadline: "2999-01-01T00:00:00Z", capacity: 2, registeredCount: 2 })).toBe(false);
  });
});
