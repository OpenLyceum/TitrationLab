import { describe, expect, it } from "vitest";
import {
  AMMONIA,
  type Analyte,
  HYDROCHLORIC_ACID,
  HYPOCHLOROUS_ACID,
  SODIUM_CARBONATE,
  SODIUM_HYDROXIDE,
} from "../../src/common/model/Analytes.js";
import { IndicatorsModel } from "../../src/indicators/model/IndicatorsModel.js";

function ratings(analyte?: Analyte) {
  const model = new IndicatorsModel();
  if (analyte) {
    model.titrationAnalyteProperty.value = analyte;
  }
  return model.ratingsProperty.value;
}

const good = (analyte?: Analyte): string[] =>
  ratings(analyte)
    .filter((rating) => rating.good)
    .map((rating) => rating.indicator.id);

describe("indicator ratings", () => {
  it("suits each titration to the pH of its equivalence point", () => {
    expect(good()).toEqual(["thymolBlue", "phenolphthalein"]);
    expect(good(HYDROCHLORIC_ACID)).toContain("bromothymolBlue");
    expect(good(SODIUM_HYDROXIDE)).toContain("phenolphthalein");
    expect(good(AMMONIA)).toContain("methylRed");
    expect(good(AMMONIA)).not.toContain("phenolphthalein");
    expect(good(HYPOCHLOROUS_ACID)).toEqual([]);
  });

  it("places phenolphthalein at the first carbonate endpoint, but rates its slow fade poor", () => {
    const rating = ratings(SODIUM_CARBONATE).find((r) => r.indicator.id === "phenolphthalein");
    expect(rating?.endpoint?.equivalenceIndex).toBe(1);
    expect(rating?.endpoint?.error).toBeCloseTo(0.09, 2);
    expect(rating?.endpoint?.span as number).toBeGreaterThan(4);
    expect(rating?.good).toBe(false);
  });

  it("flags only indicators without an endpoint as changing at the start", () => {
    for (const rating of ratings(HYPOCHLOROUS_ACID)) {
      expect(rating.changingAtStart).toBe(["methylOrange", "bromocresolGreen"].includes(rating.indicator.id));
      expect(rating.changingAtStart && rating.endpoint !== null).toBe(false);
    }
  });
});
