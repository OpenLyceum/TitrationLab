import { describe, expect, it } from "vitest";
import {
  ACETIC_ACID,
  AMMONIA,
  ANALYTES,
  type Analyte,
  HYDROCHLORIC_ACID,
  HYPOCHLOROUS_ACID,
  isTitratedWithBase,
  PHOSPHORIC_ACID,
  SODIUM_CARBONATE,
  SODIUM_HYDROXIDE,
} from "../../src/common/model/Analytes.js";
import {
  BROMOTHYMOL_BLUE,
  INDICATORS,
  METHYL_ORANGE,
  PHENOLPHTHALEIN,
  perceivedColor,
} from "../../src/common/model/Indicators.js";
import {
  bestEndpoint,
  equivalenceVolumes,
  halfEquivalenceVolumes,
  isChangingAtStart,
  pHAt,
  regionAt,
  sampleCurve,
  speciesAmounts,
  type TitrationSetup,
  volumeAtPH,
} from "../../src/common/model/TitrationCurve.js";

const setup = (analyte: Analyte, analyteConcentration = 0.1): TitrationSetup => ({
  analyte,
  analyteConcentration,
  analyteVolume: 25,
  titrantConcentration: 0.1,
});

describe("textbook values (25.00 mL of 0.100 M, 0.100 M titrant)", () => {
  it("acetic acid with NaOH", () => {
    const s = setup(ACETIC_ACID);
    expect(pHAt(s, 0)).toBeCloseTo(2.87, 1);
    expect(pHAt(s, 12.5)).toBeCloseTo(4.74, 1);
    expect(pHAt(s, 25)).toBeCloseTo(8.72, 2);
    expect(pHAt(s, 30)).toBeCloseTo(11.96, 2);
  });

  it("HCl with NaOH is neutral at equivalence", () => {
    const s = setup(HYDROCHLORIC_ACID);
    expect(pHAt(s, 0)).toBeCloseTo(1, 3);
    expect(pHAt(s, 25)).toBeCloseTo(7, 4);
  });

  it("ammonia with HCl is acidic at equivalence", () => {
    expect(pHAt(setup(AMMONIA), 25)).toBeCloseTo(5.28, 2);
  });

  it("sodium carbonate with HCl has two endpoints", () => {
    const s = setup(SODIUM_CARBONATE, 0.05);
    const [first, second] = equivalenceVolumes(s);
    expect(first).toBeCloseTo(12.5, 10);
    expect(second).toBeCloseTo(25, 10);
    expect(pHAt(s, first as number)).toBeCloseTo(8.35, 1);
    expect(pHAt(s, second as number)).toBeCloseTo(3.99, 1);
  });

  it("phosphoric acid: second half-equivalence sits at pKa₂", () => {
    const s = setup(PHOSPHORIC_ACID, 0.05);
    expect(pHAt(s, halfEquivalenceVolumes(s)[1] as number)).toBeCloseTo(PHOSPHORIC_ACID.pKas[1] as number, 1);
  });
});

describe("curve shape", () => {
  it("is monotonic in volume for every analyte", () => {
    for (const analyte of ANALYTES) {
      const points = sampleCurve(setup(analyte, analyte.equivalencePoints > 1 ? 0.05 : 0.1), 50, 200);
      const sign = isTitratedWithBase(analyte) ? 1 : -1;
      for (let i = 1; i < points.length; i++) {
        expect(sign * ((points[i]?.y as number) - (points[i - 1]?.y as number))).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });

  it("inverts pH back to volume", () => {
    const s = setup(ACETIC_ACID);
    const volume = volumeAtPH(s, 6, 0, 50) as number;
    expect(pHAt(s, volume)).toBeCloseTo(6, 6);
    expect(volumeAtPH(s, 1, 0, 50)).toBeNull();
  });

  it("conserves the analyte across its forms", () => {
    const amounts = speciesAmounts(setup(PHOSPHORIC_ACID, 0.05), 17);
    expect(amounts.reduce((a, b) => a + b, 0)).toBeCloseTo(1.25, 10);
  });
});

describe("regions", () => {
  it("labels the key points of a weak acid", () => {
    const s = setup(ACETIC_ACID);
    expect(regionAt(s, 0).kind).toBe("initial");
    expect(regionAt(s, 5).kind).toBe("buffer");
    expect(regionAt(s, 12.5).kind).toBe("halfEquivalence");
    expect(regionAt(s, 25).kind).toBe("equivalence");
    expect(regionAt(s, 30).kind).toBe("excess");
  });

  it("calls only the shaded 10–90 % of each step a buffer", () => {
    const s = setup(ACETIC_ACID);
    for (const [volume, kind] of [
      [0.1, "beforeEquivalence"],
      [2.4, "beforeEquivalence"],
      [2.5, "buffer"],
      [22.5, "buffer"],
      [22.6, "beforeEquivalence"],
      [24.9, "beforeEquivalence"],
    ] as const) {
      expect(regionAt(s, volume).kind).toBe(kind);
    }
    const carbonate = setup(SODIUM_CARBONATE, 0.05);
    expect(regionAt(carbonate, 12.6)).toMatchObject({ kind: "beforeEquivalence", index: 2 });
    expect(regionAt(carbonate, 15)).toMatchObject({ kind: "buffer", index: 2 });
  });

  it("approximations agree with the exact pH where Gen Chem uses them", () => {
    const s = setup(ACETIC_ACID);
    for (const volume of [0, 5, 12.5, 20, 25, 30]) {
      expect(regionAt(s, volume).approximatePH as number).toBeCloseTo(pHAt(s, volume), 1);
    }
  });

  it("uses the amphiprotic average at an intermediate equivalence point", () => {
    const region = regionAt(setup(SODIUM_CARBONATE, 0.05), 12.5);
    expect(region.method).toBe("amphiprotic");
    expect(region.approximatePH).toBeCloseTo(
      ((SODIUM_CARBONATE.pKas[0] as number) + (SODIUM_CARBONATE.pKas[1] as number)) / 2,
      10,
    );
  });

  it("titrates a base downward through its buffer", () => {
    const s = setup(AMMONIA);
    expect(regionAt(s, 12.5).kind).toBe("halfEquivalence");
    expect(regionAt(s, 12.5).approximatePH).toBeCloseTo(AMMONIA.pKas[0] as number, 10);
    expect(regionAt(s, 30).method).toBe("excessAcid");
  });

  it("keeps two phosphoric-acid markers but uses the full balance beyond them", () => {
    const s = setup(PHOSPHORIC_ACID, 0.05);
    expect(equivalenceVolumes(s)).toEqual([12.5, 25]);
    expect(regionAt(s, 25)).toMatchObject({ kind: "equivalence", index: 2, method: "amphiprotic" });
    for (const volume of [25.1, 31.25, 37.5, 50]) {
      expect(regionAt(s, volume)).toMatchObject({ method: "chargeBalance", approximatePH: null });
    }
    expect(regionAt(s, 31.25).kind).toBe("halfEquivalence");
    expect(regionAt(s, 37.5)).toMatchObject({ kind: "equivalence", index: 3 });
    expect(regionAt(s, 50)).toMatchObject({ kind: "excess", index: 3 });
  });

  it.each([HYDROCHLORIC_ACID, SODIUM_HYDROXIDE])("uses actual excess on either side of $id equivalence", (analyte) => {
    const s = setup(analyte);
    for (const volume of [24.9, 25.1]) {
      const excess = Math.abs(2.5 - 0.1 * volume) / (25 + volume);
      const acidic = volume < 25 === isTitratedWithBase(analyte);
      const expected = acidic ? -Math.log10(excess) : 14 + Math.log10(excess);
      const region = regionAt(s, volume);
      expect(region.method).not.toBe("neutral");
      expect(region.approximatePH).toBeCloseTo(expected, 10);
      expect(region.approximatePH).toBeCloseTo(pHAt(s, volume), 5);
    }
    expect(regionAt(s, 25)).toMatchObject({ method: "neutral", approximatePH: 7 });
  });

  it.each([ACETIC_ACID, AMMONIA, SODIUM_CARBONATE])(
    "does not substitute the equivalence-only equation near $id",
    (analyte) => {
      const s = setup(analyte);
      for (const volume of [24.9, 25.1]) {
        expect(regionAt(s, volume).kind).not.toBe("equivalence");
        expect(regionAt(s, volume).method).toBe(
          volume < 25
            ? "hendersonHasselbalch"
            : analyte === SODIUM_CARBONATE
              ? "hendersonHasselbalch"
              : isTitratedWithBase(analyte)
                ? "excessBase"
                : "excessAcid",
        );
      }
    },
  );

  it("accepts floating-point roundoff at exact stoichiometric points", () => {
    const s = setup(ACETIC_ACID);
    expect(regionAt(s, 25 * (1 + Number.EPSILON)).method).toBe("weakBase");
    expect(regionAt(s, 0).method).toBe("weakAcid");
  });
});

describe("indicator endpoints", () => {
  it("phenolphthalein suits a weak acid, methyl orange does not", () => {
    const s = setup(ACETIC_ACID);
    expect(Math.abs(bestEndpoint(s, PHENOLPHTHALEIN, 50)?.error as number)).toBeLessThan(0.05);
    expect(Math.abs(bestEndpoint(s, METHYL_ORANGE, 50)?.error as number)).toBeGreaterThan(5);
  });

  it("no indicator gives a sharp endpoint for very weak HClO", () => {
    const endpoint = bestEndpoint(setup(HYPOCHLOROUS_ACID), PHENOLPHTHALEIN, 50);
    expect(endpoint?.span as number).toBeGreaterThan(1);
  });

  it.each([
    [SODIUM_CARBONATE, 0.05, 12.59],
    [SODIUM_HYDROXIDE, 0.1, 25],
  ])("phenolphthalein ends a titration of $id where the pink is gone", (analyte, concentration, expected) => {
    const s = setup(analyte, concentration);
    const volume = bestEndpoint(s, PHENOLPHTHALEIN, 40)?.volume as number;
    expect(volume).toBeCloseTo(expected, 2);
    expect(perceivedColor(PHENOLPHTHALEIN, pHAt(s, volume - 0.01)).color).toBe("pink");
    expect(perceivedColor(PHENOLPHTHALEIN, pHAt(s, volume + 0.01)).color).toBe("colorless");
  });

  it("other indicators in a base still end where the colour first changes", () => {
    const s = setup(AMMONIA);
    const endpoint = bestEndpoint(s, BROMOTHYMOL_BLUE, 40);
    expect(pHAt(s, endpoint?.volume as number)).toBeCloseTo(7.6, 6);
  });

  it("tells a change under way at the start from one that never comes", () => {
    const s = setup(HYPOCHLOROUS_ACID);
    const changing = INDICATORS.filter((indicator) => isChangingAtStart(s, indicator)).map(({ id }) => id);
    expect(changing).toEqual(["methylOrange", "bromocresolGreen"]);
    expect(bestEndpoint(s, METHYL_ORANGE, 40)).toBeNull();
    expect(isChangingAtStart(setup(SODIUM_HYDROXIDE), PHENOLPHTHALEIN)).toBe(false);
  });
});
