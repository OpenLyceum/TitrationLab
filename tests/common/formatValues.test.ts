import { describe, expect, it } from "vitest";
import { fixed, formatPH, formatVolume, scientific } from "../../src/common/view/formatValues.js";

describe("scientific notation", () => {
  it.each([
    [1e-7 * (1 - 1e-9), "1.0 × 10⁻⁷"],
    [1e-7 * (1 + 1e-9), "1.0 × 10⁻⁷"],
    [9.94e-8, "9.9 × 10⁻⁸"],
    [9.96e-8, "1.0 × 10⁻⁷"],
    [1e-13, "1.0 × 10⁻¹³"],
    [1.34e-3, "1.3 × 10⁻³"],
    [0.0999, "1.0 × 10⁻¹"],
    [0, "0"],
  ])("writes %d as %s", (value, expected) => {
    expect(scientific(value)).toBe(expected);
  });
});

describe("fixed decimals", () => {
  it("uses a true minus sign and two decimals for pH and volume", () => {
    expect(fixed(-1.234, 1)).toBe("−1.2");
    expect(formatPH(4.746)).toBe("4.75");
    expect(formatVolume(12.5)).toBe("12.50");
  });
});
