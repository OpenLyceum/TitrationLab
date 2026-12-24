import { describe, expect, it } from "vitest";
import { ACETIC_ACID, PHOSPHORIC_ACID } from "../../src/common/model/Analytes.js";
import { CurvesModel } from "../../src/curves/model/CurvesModel.js";

describe("cursor on the Curves screen", () => {
  it("keeps its volume when only the comparison changes", () => {
    const model = new CurvesModel();
    expect(model.volumeProperty.value).toBe(12.5);
    model.compareProperty.value = PHOSPHORIC_ACID;
    expect(model.maxVolumeProperty.value).toBe(100);
    expect(model.volumeProperty.value).toBeCloseTo(12.5, 10);
    expect(model.regionProperty.value.kind).toBe("halfEquivalence");
    model.compareProperty.value = null;
    expect(model.volumeProperty.value).toBeCloseTo(12.5, 10);
  });

  it("stops at the end of the axis when the comparison that extended it is removed", () => {
    const model = new CurvesModel();
    model.compareProperty.value = PHOSPHORIC_ACID;
    model.cursorFractionProperty.value = 0.9;
    model.compareProperty.value = null;
    expect(model.volumeProperty.value).toBe(50);
  });

  it("keeps its stage when the titration itself changes, also after a change that left the axis alone", () => {
    const model = new CurvesModel();
    model.customPKaProperty.value = 7;
    model.compareProperty.value = PHOSPHORIC_ACID;
    model.compareProperty.value = null;
    model.titrantConcentrationProperty.value = 0.05;
    expect(model.volumeProperty.value).toBeCloseTo(25, 10);
    model.analyteProperty.value = PHOSPHORIC_ACID;
    expect(model.cursorFractionProperty.value).toBeCloseTo(0.25, 10);
    model.reset();
    expect(model.analyteProperty.value).toBe(ACETIC_ACID);
    expect(model.volumeProperty.value).toBe(12.5);
  });
});
