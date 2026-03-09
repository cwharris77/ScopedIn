// tests/unit/shared/utils/formatCreditsResetDate.test.ts
import { formatCreditsResetDate } from "@shared/utils/formatCreditsResetDate";

describe("formatCreditsResetDate", () => {
  it("returns null for undefined input", () => {
    expect(formatCreditsResetDate(undefined)).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(formatCreditsResetDate("")).toBeNull();
  });

  it("formats a valid ISO timestamp into a short readable date string", () => {
    const result = formatCreditsResetDate("2026-03-15T00:00:00.000Z");
    expect(result).not.toBeNull();
    expect(typeof result).toBe("string");
    // Should contain the day number
    expect(result).toMatch(/\d+/);
  });

  it("returns null for an invalid date string", () => {
    expect(formatCreditsResetDate("not-a-date")).toBeNull();
  });
});
