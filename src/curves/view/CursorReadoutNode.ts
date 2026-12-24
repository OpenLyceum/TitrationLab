import { CURSOR_READOUT_NODE_SETTINGS } from "../../TitrationLabConstants.js";
/**
 * CursorReadoutNode.ts
 *
 * What is in the flask at the cursor: the region, volume and pH, [H₃O⁺] and [OH⁻], and a bar
 * for the amount of each species and spectator ion. With "Show equations" on, the textbook
 * approximation for the region and its value appear, to compare with the exact pH above. Every
 * line is also in the parallel DOM, the amounts as a list.
 */

import { Multilink, type ReadOnlyProperty } from "scenerystack/axon";
import { Bounds2 } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { AlignBox, type Color, HBox, Rectangle, RichText, Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { analyteAmount, speciesAmounts, spectatorAmounts } from "../../common/model/TitrationCurve.js";
import { CONTROL_FONT, heading, SMALL_FONT } from "../../common/view/ControlFactory.js";
import { disposeChildren } from "../../common/view/disposeChildren.js";
import { fixed, formatPH, formatVolume, methodText, regionName, scientific } from "../../common/view/formatValues.js";
import { StringManager } from "../../i18n/StringManager.js";
import TitrationLabColors from "../../TitrationLabColors.js";
import { FONT_SIZE, KW } from "../../TitrationLabConstants.js";
import type { CurvesModel } from "../model/CurvesModel.js";
import { SPECIES_COLORS } from "./speciesColors.js";

const LABEL_WIDTH: number = CURSOR_READOUT_NODE_SETTINGS.LABEL_WIDTH;
const BAR_HEIGHT: number = CURSOR_READOUT_NODE_SETTINGS.BAR_HEIGHT;

/** Decimals (mmol) that give the analyte amount three significant digits, and never fewer than two. */
function amountDecimals(analyteMillimoles: number): number {
  const integerDigits = Math.floor(Math.log10(analyteMillimoles)) + 1;
  return Math.max(
    CURSOR_READOUT_NODE_SETTINGS.MIN_AMOUNT_DECIMALS,
    CURSOR_READOUT_NODE_SETTINGS.AMOUNT_SIGNIFICANT_DIGITS - integerDigits,
  );
}

export class CursorReadoutNode extends VBox {
  public constructor(model: CurvesModel, width: number) {
    const common = StringManager.getInstance().getCommonStrings();
    const strings = StringManager.getInstance().getCurvesStrings();
    const regionText = new Text("", {
      font: new PhetFont({ size: FONT_SIZE.label, weight: "bold" }),
      fill: TitrationLabColors.cursorColorProperty,
      maxWidth: width,
    });
    const valuesText = new Text("", {
      font: CONTROL_FONT,
      fill: TitrationLabColors.textColorProperty,
      maxWidth: width,
    });
    const hydroniumText = new RichText("", {
      font: SMALL_FONT,
      fill: TitrationLabColors.textColorProperty,
      maxWidth: width,
    });
    const hydroxideText = new RichText("", {
      font: SMALL_FONT,
      fill: TitrationLabColors.textColorProperty,
      maxWidth: width,
    });
    const methodNode = new RichText("", {
      font: SMALL_FONT,
      fill: TitrationLabColors.mutedTextColorProperty,
      lineWrap: width,
    });
    const approximationText = new Text("", {
      font: SMALL_FONT,
      fill: TitrationLabColors.mutedTextColorProperty,
      maxWidth: width,
    });
    const equations = new VBox({
      align: "left",
      spacing: CURSOR_READOUT_NODE_SETTINGS.EQUATIONS_SPACING,
      children: [methodNode, approximationText],
      visibleProperty: model.showEquationsProperty,
    });
    const amountsHeading = heading(strings.amountsHeadingStringProperty, width);
    amountsHeading.accessibleParagraph = strings.amountsHeadingStringProperty;
    const bars = new VBox({ align: "left", spacing: CURSOR_READOUT_NODE_SETTINGS.BARS_SPACING, tagName: "ul" });

    super({
      align: "left",
      spacing: CURSOR_READOUT_NODE_SETTINGS.CONSTRUCTOR_SPACING,
      children: [regionText, valuesText, hydroniumText, hydroxideText, equations, amountsHeading, bars],
    });

    const barWidth = width - LABEL_WIDTH - CURSOR_READOUT_NODE_SETTINGS.AMOUNT_WIDTH;
    let barRowsKey: string | null = null;
    let barRows: { row: HBox; bar: Rectangle; amountText: Text }[] = [];
    Multilink.multilinkAny(
      [
        model.setupProperty,
        model.volumeProperty,
        model.pHProperty,
        model.regionProperty,
        model.maxVolumeProperty,
        common.millilitresPatternStringProperty,
        common.millimolesPatternStringProperty,
        common.pHPatternStringProperty,
        strings.hydroniumPatternStringProperty,
        strings.hydroxidePatternStringProperty,
        ...Object.values(common.regions),
        ...Object.values(common.methods),
      ],
      () => {
        const setup = model.setupProperty.value;
        const volume = model.volumeProperty.value;
        const pH = model.pHProperty.value;
        const region = model.regionProperty.value;
        regionText.string = regionName(region, setup.analyte);
        const volumeText = StringUtils.fillIn(common.millilitresPatternStringProperty.value, {
          value: formatVolume(volume),
        });
        const pHText = StringUtils.fillIn(common.pHPatternStringProperty.value, { value: formatPH(pH) });
        valuesText.string = `${volumeText}   ${pHText}`;
        const hydronium = 10 ** -pH;
        hydroniumText.string = StringUtils.fillIn(strings.hydroniumPatternStringProperty.value, {
          value: scientific(hydronium),
        });
        hydroxideText.string = StringUtils.fillIn(strings.hydroxidePatternStringProperty.value, {
          value: scientific(KW / hydronium),
        });
        methodNode.string = methodText(region.method);
        approximationText.string =
          region.approximatePH === null
            ? ""
            : StringUtils.fillIn(common.methods.approximationPatternStringProperty.value, {
                value: formatPH(region.approximatePH),
              });
        regionText.accessibleParagraph = regionText.string;
        valuesText.accessibleParagraph = `${volumeText}, ${pHText}`;
        hydroniumText.accessibleParagraph = hydroniumText.string;
        hydroxideText.accessibleParagraph = hydroxideText.string;
        methodNode.accessibleParagraph = methodNode.string;
        approximationText.accessibleParagraph = approximationText.string || null;

        // Amounts (mmol), all on one scale: the most any bar reaches over the whole axis.
        const amounts = speciesAmounts(setup, volume);
        const spectators = spectatorAmounts(setup, volume);
        const maxSpectators = spectatorAmounts(setup, model.maxVolumeProperty.value);
        const scale = Math.max(analyteAmount(setup), maxSpectators.sodium, maxSpectators.chloride);
        const rows: { label: string; amount: number; color: ReadOnlyProperty<Color> }[] = [
          ...amounts.map((amount, j) => ({
            label: setup.analyte.species[j] as string,
            amount,
            color: SPECIES_COLORS[j] ?? TitrationLabColors.spectatorColorProperty,
          })),
        ];
        if (maxSpectators.sodium > 0) {
          rows.push({
            label: "Na<sup>+</sup>",
            amount: spectators.sodium,
            color: TitrationLabColors.spectatorColorProperty,
          });
        }
        if (maxSpectators.chloride > 0) {
          rows.push({
            label: "Cl<sup>−</sup>",
            amount: spectators.chloride,
            color: TitrationLabColors.spectatorColorProperty,
          });
        }
        // Rebuild the rows only when the species list changes; otherwise update them in place,
        // since this runs on every volume change during a titration.
        const rowsKey = rows.map((row) => row.label).join("|");
        if (rowsKey !== barRowsKey) {
          barRowsKey = rowsKey;
          disposeChildren(bars);
          barRows = rows.map(({ label, color }) => {
            const bar = new Rectangle(0, 0, 0.5, BAR_HEIGHT, { fill: color });
            const amountText = new Text("", { font: SMALL_FONT, fill: TitrationLabColors.mutedTextColorProperty });
            const row = new HBox({
              spacing: CURSOR_READOUT_NODE_SETTINGS.CHILDREN_SPACING,
              tagName: "li",
              children: [
                new AlignBox(
                  new RichText(label, {
                    font: SMALL_FONT,
                    fill: TitrationLabColors.textColorProperty,
                    maxWidth: LABEL_WIDTH,
                  }),
                  { alignBounds: new Bounds2(0, 0, LABEL_WIDTH, BAR_HEIGHT + 6), xAlign: "left" },
                ),
                bar,
                amountText,
              ],
            });
            return { row, bar, amountText };
          });
          bars.children = barRows.map(({ row }) => row);
        }
        const decimals = amountDecimals(analyteAmount(setup));
        rows.forEach((row, i) => {
          const barRow = barRows[i];
          if (barRow) {
            barRow.bar.fill = row.color;
            barRow.bar.rectWidth = Math.max((barWidth * row.amount) / scale, 0.5);
            barRow.amountText.string = StringUtils.fillIn(common.millimolesPatternStringProperty.value, {
              value: fixed(row.amount, decimals),
            });
            barRow.row.innerContent = `${row.label}: ${barRow.amountText.string}`;
          }
        });
      },
    );
  }
}
