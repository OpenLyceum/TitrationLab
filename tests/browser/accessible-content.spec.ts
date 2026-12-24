import { expect, type Page, test } from "@playwright/test";
import type { CurvesModel } from "../../src/curves/model/CurvesModel.js";
import type { IndicatorsModel } from "../../src/indicators/model/IndicatorsModel.js";
import type { LabModel } from "../../src/lab/model/LabModel.js";

type SimulationWindow = {
  phet: {
    joist: {
      localeProperty: { value: string };
      sim: { selectedScreenProperty: { value: { model: unknown } } };
    };
  };
};

async function open(page: Page, screen: number, locale = "en") {
  await page.goto(`/?screens=${screen}&ea&locale=${locale}`);
  await page.locator("h1").first().waitFor();
}

/** Everything a screen reader can find on the page: hidden elements are left out. */
const accessibleText = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector(".a11y-pdom-root")?.cloneNode(true) as Element;
    for (const element of root.querySelectorAll("[hidden]")) {
      element.remove();
    }
    return (root.textContent ?? "").replace(/[\u202a-\u202e]/g, "");
  });

const setLocale = (page: Page, locale: string) =>
  page.evaluate((language) => {
    (window as unknown as SimulationWindow).phet.joist.localeProperty.value = language;
  }, locale);

test("Curves: concentrations, amounts and the shown equation are readable", async ({ page }) => {
  await open(page, 2);
  await expect.poll(() => accessibleText(page)).toContain("[H3O+] = 1.8 × 10⁻⁵ M");
  const text = await accessibleText(page);
  expect(text).toContain("[OH−] = 5.6 × 10⁻¹⁰ M");
  expect(text).toContain("CH3COOH: 1.25 mmol");
  expect(text).toContain("Na+: 1.25 mmol");
  expect(text).not.toContain("Approximation: pH");
  await page.getByRole("checkbox", { name: "Show equations", exact: true }).press("Space");
  await expect.poll(() => accessibleText(page)).toContain("Approximation: pH ≈ 4.74");
  expect(await accessibleText(page)).toContain("pH ≈ pKa + log(mol base ÷ mol acid)");
});

test("Curves: small samples show enough digits for the two forms to add up", async ({ page }) => {
  await open(page, 2);
  await page.evaluate(() => {
    const model = (window as unknown as SimulationWindow).phet.joist.sim.selectedScreenProperty.value
      .model as CurvesModel;
    model.analyteConcentrationProperty.value = 0.001;
    model.cursorFractionProperty.value = 0;
    model.cursorFractionProperty.value = 0.25;
  });
  await expect.poll(() => accessibleText(page)).toMatch(/CH3COOH: 0\.01\d\d mmol/);
});

test("Indicators: forms are readable and every table text follows the language", async ({ page }) => {
  await open(page, 3);
  await page.evaluate(() => {
    const model = (window as unknown as SimulationWindow).phet.joist.sim.selectedScreenProperty.value
      .model as IndicatorsModel;
    model.titrationAnalyteProperty.value = model.titrationAnalyteProperty.validValues!.find(
      (analyte) => analyte.id === "hypochlorousAcid",
    )!;
  });
  for (const [locale, present, absent] of [
    ["en", ["pKIn = 7.1", "Blue form: 44.3 %", "Bromocresol green is already changing colour", "poor."], []],
    ["fr", ["Forme bleue : 44.3 %", "Vert de bromocrésol est déjà en train de virer", "mauvais."], ["poor."]],
    ["es", ["Forma amarilla: 55.7 %", "Verde de bromocresol ya está cambiando", "mala."], ["mauvais."]],
  ] as const) {
    await setLocale(page, locale);
    for (const string of present) {
      await expect.poll(() => accessibleText(page)).toContain(string);
    }
    for (const string of absent) {
      expect(await accessibleText(page)).not.toContain(string);
    }
  }
});

test("Lab: readings, the check result and a faint endpoint are readable in the current language", async ({ page }) => {
  await open(page, 1);
  const drive = (action: "faint" | "tooLow") =>
    page.evaluate((what) => {
      const model = (window as unknown as SimulationWindow).phet.joist.sim.selectedScreenProperty.value
        .model as LabModel;
      if (what === "faint") {
        model.dispense(25);
      } else {
        model.sampleProperty.value = "unknown";
        model.answerProperty.value = 0.02;
        model.checkAnswer();
      }
    }, action);

  await drive("faint");
  await expect.poll(() => accessibleText(page)).toContain("The solution is faint pink.");
  await page.getByRole("button", { name: "Record burette reading" }).press("Enter");
  await expect(page.locator("li", { hasText: /Reading 1: \d+\.\d\d mL/ })).toHaveCount(1);

  await drive("tooLow");
  await expect.poll(() => accessibleText(page)).toContain("Too low. Check your volumes.");
  await setLocale(page, "fr");
  await expect.poll(() => accessibleText(page)).toContain("Trop bas. Vérifiez vos volumes.");
  await setLocale(page, "es");
  await expect.poll(() => accessibleText(page)).toContain("Demasiado baja. Revisa tus volúmenes.");
  expect(await accessibleText(page)).not.toContain("Trop bas");
});

test("Lab: discarding a titration is announced as a new flask, not as a colour change", async ({ page }) => {
  await open(page, 1);
  await page.evaluate(() => {
    const spoken: string[] = [];
    (window as unknown as { spoken: string[] }).spoken = spoken;
    for (const element of document.querySelectorAll("[aria-live]")) {
      new MutationObserver(() => spoken.push(element.textContent ?? "")).observe(element, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
    const model = (window as unknown as SimulationWindow).phet.joist.sim.selectedScreenProperty.value.model as LabModel;
    model.dispense(30);
  });
  const spoken = () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join("|"));
  await expect.poll(spoken).toContain("The solution turned pink.");
  await page.evaluate(() => {
    const model = (window as unknown as SimulationWindow).phet.joist.sim.selectedScreenProperty.value.model as LabModel;
    model.analyteConcentrationProperty.value = 0.15;
  });
  await expect.poll(spoken).toContain("New flask of analyte, no titrant added.");
  expect(await spoken()).not.toContain("colourless");
});
