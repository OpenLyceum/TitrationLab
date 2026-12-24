import { describe, expect, it } from "vitest";
import { ACETIC_ACID, PHOSPHORIC_ACID } from "../../src/common/model/Analytes.js";
import { pHAt } from "../../src/common/model/TitrationCurve.js";
import { LabModel, UNKNOWN } from "../../src/lab/model/LabModel.js";
import { ANSWER_STEP, ANSWER_TOLERANCE, DROP_VOLUME, MAX_RECORDED_POINTS } from "../../src/TitrationLabConstants.js";

const points = (model: LabModel) => model.measuredSegments.flat();

describe("lab chart axis", () => {
  it("covers an endpoint beyond one burette, and grows as refills carry the titrant past it", () => {
    const model = new LabModel();
    model.sampleProperty.value = ACETIC_ACID;
    model.analyteConcentrationProperty.value = 0.2;
    model.titrantConcentrationProperty.value = 0.05;
    // 25 mL × 0.200 M / 0.050 M = 100 mL to equivalence.
    expect(model.chartMaxVolume()).toBeGreaterThanOrEqual(100);

    model.analyteConcentrationProperty.value = 0.1;
    model.titrantConcentrationProperty.value = 0.1;
    expect(model.chartMaxVolume()).toBe(40);
    model.dispense(45);
    expect(model.chartMaxVolume()).toBe(50);
    model.refill();
    model.dispense(10);
    expect(model.chartMaxVolume()).toBe(100);
  });

  it.each([
    [0.1, 40],
    [0.01, 10],
  ])("keeps the axis fitted to the endpoint after one drop at %f M", (concentration, axis) => {
    const model = new LabModel();
    model.analyteConcentrationProperty.value = concentration;
    expect(model.chartMaxVolume()).toBe(axis);
    model.dispense(DROP_VOLUME);
    expect(model.chartMaxVolume()).toBe(axis);
    model.dispense(axis);
    expect(model.chartMaxVolume()).toBe(50);
  });
});

describe("long titration recording", () => {
  it("continues through refills and two endpoints with bounded history and a current endpoint", () => {
    const model = new LabModel();
    model.sampleProperty.value = PHOSPHORIC_ACID;
    model.analyteConcentrationProperty.value = 0.2;
    model.titrantConcentrationProperty.value = 0.05;
    model.meterInFlaskProperty.value = true;
    model.flowRateProperty.value = 0.66;
    // A real 60 Hz flow; 220 mL crosses the 100 and 200 mL endpoints and multiple buffer compactions.
    for (let i = 0; i < 20000; i++) {
      if (model.buretteReadingProperty.value > 49.9) {
        model.refill();
      }
      model.step(1 / 60);
    }
    expect(model.titrantAddedProperty.value).toBeCloseTo(220, 7);
    expect(points(model).length).toBeLessThanOrEqual(MAX_RECORDED_POINTS);
    expect(points(model)[0]!.x).toBe(0);
    expect(points(model).at(-1)!.x).toBeGreaterThan(219.95);
    for (let i = 1; i < points(model).length; i++) {
      expect(points(model)[i]!.x).toBeGreaterThan(points(model)[i - 1]!.x);
    }
    for (const volume of [100, 200]) {
      const nearest = points(model).reduce((a, b) => (Math.abs(a.x - volume) < Math.abs(b.x - volume) ? a : b));
      expect(Math.abs(nearest.x - volume)).toBeLessThan(0.05);
      expect(nearest.y).toBeCloseTo(pHAt(model.setupProperty.value, nearest.x), 10);
    }
    model.newFlask();
    model.dispense(0.011);
    expect(points(model).map((point) => point.x)).toEqual([0, 0.011]);
    model.reset();
    model.meterInFlaskProperty.value = true;
    model.dispense(0.011);
    expect(points(model).map((point) => point.x)).toEqual([0, 0.011]);
  });
});

describe("meter taken out of the flask", () => {
  it("starts a new segment, so nothing is drawn for the volumes it missed", () => {
    const model = new LabModel();
    model.meterInFlaskProperty.value = true;
    model.dispense(5);
    model.meterInFlaskProperty.value = false;
    model.dispense(25);
    model.meterInFlaskProperty.value = true;
    model.dispense(1);
    expect(model.measuredSegments.map((segment) => segment.map((point) => point.x))).toEqual([
      [0, 5],
      [30, 31],
    ]);
  });

  it("continues the segment when no titrant was added meanwhile", () => {
    const model = new LabModel();
    model.meterInFlaskProperty.value = true;
    model.dispense(5);
    model.meterInFlaskProperty.value = false;
    model.meterInFlaskProperty.value = true;
    model.dispense(5);
    expect(model.measuredSegments.map((segment) => segment.map((point) => point.x))).toEqual([[0, 5, 10]]);
  });

  it("keeps the gap when a long history is thinned", () => {
    const model = new LabModel();
    const run = (samples: number): void => {
      for (let i = 0; i < samples; i++) {
        model.dispense(0.0101);
      }
    };
    model.meterInFlaskProperty.value = true;
    run(1000);
    model.meterInFlaskProperty.value = false;
    model.dispense(5);
    model.meterInFlaskProperty.value = true;
    for (let i = 0; i < 4; i++) {
      model.refill();
      run(1500);
    }
    expect(points(model).length).toBeLessThan(MAX_RECORDED_POINTS);
    expect(model.measuredSegments).toHaveLength(2);
    expect(model.measuredSegments[0]!.at(-1)!.x).toBeCloseTo(10.1, 8);
    expect(model.measuredSegments[1]![0]!.x).toBeCloseTo(15.1, 8);
  });
});

describe("unknown acid", () => {
  it("accepts a true value entered to the last digit and grades either side of the tolerance", () => {
    const model = new LabModel();
    model.sampleProperty.value = UNKNOWN;
    const actual = model.unknownProperty.value.concentration;
    model.answerProperty.value = actual;
    expect(model.checkAnswer()).toBe("correct");
    model.answerProperty.value = actual * (1 + 2 * ANSWER_TOLERANCE);
    expect(model.checkAnswer()).toBe("tooHigh");
    model.answerProperty.value = actual * (1 - 2 * ANSWER_TOLERANCE);
    expect(model.checkAnswer()).toBe("tooLow");
    // Rounding a result to the control's step costs far less than the tolerance.
    expect(ANSWER_STEP / 2).toBeLessThan((ANSWER_TOLERANCE * 0.05) / 10);
  });

  it("is drawn again by newUnknown and by reset, in an empty flask", () => {
    const model = new LabModel();
    model.sampleProperty.value = UNKNOWN;
    for (const draw of [() => model.newUnknown(), () => model.reset()]) {
      const previous = model.unknownProperty.value;
      model.dispense(5);
      model.recordReading();
      model.checkAnswer();
      draw();
      expect(model.unknownProperty.value).not.toBe(previous);
      expect(model.titrantAddedProperty.value).toBe(0);
      expect(model.readings.length).toBe(0);
      expect(model.answerResultProperty.value).toBe("none");
    }
    expect(model.sampleProperty.value).toBe(ACETIC_ACID);
  });
});

describe("discarded titrations", () => {
  it("reports a setup change that empties a flask in use, once, and stays quiet otherwise", () => {
    const model = new LabModel();
    let discarded = 0;
    model.titrationDiscardedEmitter.addListener(() => {
      discarded++;
    });
    model.analyteConcentrationProperty.value = 0.05;
    expect(discarded).toBe(0);
    model.dispense(1);
    model.titrantConcentrationProperty.value = 0.15;
    model.titrantConcentrationProperty.value = 0.16;
    expect(discarded).toBe(1);
    model.recordReading();
    model.sampleProperty.value = PHOSPHORIC_ACID;
    expect(discarded).toBe(2);
    model.dispense(1);
    model.reset();
    expect(discarded).toBe(2);
  });
});
