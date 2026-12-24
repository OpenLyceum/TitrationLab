/**
 * StringManager.ts
 *
 * Centralizes all localized string access for the simulation.
 *
 * Strings are loaded from JSON files per locale and wrapped in reactive
 * Property objects by SceneryStack. When the user switches language in the
 * Preferences dialog, all StringProperties update automatically.
 *
 * ── How to add a locale ───────────────────────────────────────────────────────
 * 1. Create src/i18n/strings_XX.json with the same keys as strings_en.json
 * 2. Import it below and add `XX: stringsXX` to the locale map
 * 3. Add "XX" to `availableLocales` in src/init.ts
 *
 * ── How to add a string ───────────────────────────────────────────────────────
 * 1. Add the key + English value to strings_en.json
 * 2. Add the same key + translated value to ALL other locale files
 *    (TypeScript will show an error here if any locale is missing a key)
 * 3. Expose the new StringProperty via a new getter method below
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { LocalizedString } from "scenerystack/chipper";
import stringsEn from "./strings_en.json";
import stringsEs from "./strings_es.json";
import stringsFr from "./strings_fr.json";

// ── Compile-time key-parity check ─────────────────────────────────────────────
// English is the canonical shape; every other locale must match it exactly.
// TypeScript errors here if any locale file is missing (or adds) a key relative to
// English. Add one `satisfies` line per new locale so the check stays exhaustive.
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsFr satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsFr);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEs satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsEs);

// ── Build the reactive string property tree ───────────────────────────────────
const stringProperties = LocalizedString.getNestedStringProperties({
  en: stringsEn,
  fr: stringsFr,
  es: stringsEs,
});

/**
 * StringManager is a singleton that provides typed access to all localized
 * strings. Use `StringManager.getInstance()` everywhere — never construct it
 * directly.
 */
export class StringManager {
  private static instance: StringManager | null = null;

  private constructor() {
    // Private — obtain via getInstance()
  }

  public static getInstance(): StringManager {
    if (StringManager.instance === null) {
      StringManager.instance = new StringManager();
    }
    return StringManager.instance;
  }

  /**
   * The simulation title shown in the navigation bar and browser tab.
   * Updates automatically when the locale changes.
   */
  public getTitleStringProperty(): ReadOnlyProperty<string> {
    return stringProperties.titleStringProperty;
  }

  /**
   * Screen name StringProperties used when constructing Screen instances.
   * Each property updates automatically when the locale changes.
   */
  public getScreenNames(): {
    readonly labStringProperty: ReadOnlyProperty<string>;
    readonly curvesStringProperty: ReadOnlyProperty<string>;
    readonly indicatorsStringProperty: ReadOnlyProperty<string>;
  } {
    return {
      labStringProperty: stringProperties.screens.labStringProperty,
      curvesStringProperty: stringProperties.screens.curvesStringProperty,
      indicatorsStringProperty: stringProperties.screens.indicatorsStringProperty,
    };
  }

  /** Analyte names keyed by analyte id, plus "unknownAcid". */
  public getAnalyteStrings() {
    return stringProperties.analytes;
  }

  /** Indicator names keyed by indicator id. */
  public getIndicatorStrings() {
    return stringProperties.indicators;
  }

  /** Names of indicator colours, for readouts and descriptions. */
  public getColorStrings() {
    return stringProperties.colors;
  }

  /** The same colour names, agreeing with a feminine noun (solution, forme / forma). */
  public getFeminineColorStrings() {
    return stringProperties.colorsFeminine;
  }

  /** Strings shared by every screen: labels, units, regions, approximations. */
  public getCommonStrings() {
    return stringProperties.common;
  }

  /** Visible strings of the Lab screen. */
  public getLabStrings() {
    return stringProperties.lab;
  }

  /** Visible strings of the Curves screen. */
  public getCurvesStrings() {
    return stringProperties.curves;
  }

  /** Visible strings of the Indicators screen. */
  public getIndicatorsStrings() {
    return stringProperties.indicatorsScreen;
  }

  /** Labels for the keyboard-help dialogs. */
  public getKeyboardHelpStrings() {
    return stringProperties.keyboardHelp;
  }

  /** Accessibility strings for the Lab screen. */
  public getLabA11yStrings() {
    return stringProperties.a11y.lab;
  }

  /** Accessibility strings for the Curves screen. */
  public getCurvesA11yStrings() {
    return stringProperties.a11y.curves;
  }

  /** Accessibility strings for the Indicators screen. */
  public getIndicatorsA11yStrings() {
    return stringProperties.a11y.indicators;
  }

  /** Accessibility strings for every screen, one group per screen key. */
  public getA11yStrings() {
    return stringProperties.a11y;
  }

  /**
   * Simulation-specific preference labels shown in Preferences → Simulation.
   */
  public getPreferences() {
    return stringProperties.preferences;
  }
}
