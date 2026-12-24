import { CURVES_SCREEN_VIEW_SETTINGS, TITRATION_CURVE_SETTINGS } from "../../TitrationLabConstants.js";
/**
 * CurvesScreenView.ts
 *
 * Curves screen layout: the calculated titration curve on the left with the volume cursor under
 * it, the species fractions below on the same volume axis, and the display options at the
 * bottom. The right column holds the analyte controls and the readout at the cursor.
 *
 * On the curve: shaded buffer regions (where the conjugate-pair ratio is between 1:9 and 9:1, the
 * range Henderson–Hasselbalch is taught for), half-equivalence points with their pKa, equivalence
 * points, and an optional second curve for comparison.
 */

import { DerivedProperty, Multilink } from "scenerystack/axon";
import { LinePlot } from "scenerystack/bamboo";
import { Dimension2 } from "scenerystack/dot";
import { optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { Circle, HBox, KeyboardListener, Line, Node, Rectangle, RichText, VBox } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { HSlider } from "scenerystack/sun";
import { type Analyte, isStrong } from "../../common/model/Analytes.js";
import { equivalenceVolumes, halfEquivalenceVolumes, pHAt, sampleCurve } from "../../common/model/TitrationCurve.js";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/TitrationLabButtonOptions.js";
import { TITRATION_LAB_SLIDER_OPTIONS } from "../../common/TitrationLabControlOptions.js";
import TitrationLabHotkeyData from "../../common/TitrationLabHotkeyData.js";
import { TitrationLabPanel } from "../../common/TitrationLabPanel.js";
import {
  type ComboChoice,
  checkbox,
  comboBox,
  labeled,
  numberControl,
  pushButton,
  SMALL_FONT,
} from "../../common/view/ControlFactory.js";
import { disposeChildren } from "../../common/view/disposeChildren.js";
import {
  analyteLabelProperty,
  analyteNameProperty,
  formatPH,
  formatVolume,
  regionName,
  volumeAxisTitle,
} from "../../common/view/formatValues.js";
import { TitrationChartNode } from "../../common/view/TitrationChartNode.js";
import { StringManager } from "../../i18n/StringManager.js";
import TitrationLabColors from "../../TitrationLabColors.js";
import {
  ANALYTE_CONCENTRATION_RANGE,
  CONCENTRATION_STEP,
  CUSTOM_PKA_RANGE,
  SCREEN_VIEW_MARGIN,
  SIDE_COLUMN_WIDTH,
  TITRANT_CONCENTRATION_RANGE,
} from "../../TitrationLabConstants.js";
import { CURVE_ANALYTES, CUSTOM_ACID, type CurvesModel } from "../model/CurvesModel.js";
import { CursorReadoutNode } from "./CursorReadoutNode.js";
import { CurvesScreenSummaryContent } from "./CurvesScreenSummaryContent.js";
import { SpeciesChartNode } from "./SpeciesChartNode.js";

export type CurvesScreenViewOptions = ScreenViewOptions;

/** Layout (px). */
const CHART_LEFT: number = CURVES_SCREEN_VIEW_SETTINGS.CHART_LEFT;
const CHART_TOP: number = CURVES_SCREEN_VIEW_SETTINGS.CHART_TOP;
const CHART_WIDTH: number = CURVES_SCREEN_VIEW_SETTINGS.CHART_WIDTH;
const CHART_HEIGHT: number = CURVES_SCREEN_VIEW_SETTINGS.CHART_HEIGHT;
const SPECIES_TOP: number = CURVES_SCREEN_VIEW_SETTINGS.SPECIES_TOP;
const SPECIES_HEIGHT: number = CURVES_SCREEN_VIEW_SETTINGS.SPECIES_HEIGHT;
const SIDE_CONTENT_WIDTH = SIDE_COLUMN_WIDTH - 24;

/** Fraction of a step (in equivalents) shaded as buffer on each side: ratio 1:9 to 9:1. */
const BUFFER_EDGE: number = TITRATION_CURVE_SETTINGS.BUFFER_EDGE;
const MARKER_RADIUS: number = CURVES_SCREEN_VIEW_SETTINGS.MARKER_RADIUS;

export class CurvesScreenView extends ScreenView {
  public constructor(model: CurvesModel, providedOptions?: CurvesScreenViewOptions) {
    const options = optionize<CurvesScreenViewOptions, object, ScreenViewOptions>()(
      { screenSummaryContent: new CurvesScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);

    const common = StringManager.getInstance().getCommonStrings();
    const strings = StringManager.getInstance().getCurvesStrings();
    const a11y = StringManager.getInstance().getCurvesA11yStrings();
    const listParent = new Node();

    // ── Titration curve ─────────────────────────────────────────────────────────
    const xTitleProperty = new DerivedProperty([model.setupProperty, common.volumeAxisPatternStringProperty], (setup) =>
      volumeAxisTitle(setup.analyte),
    );
    const chart = new TitrationChartNode(CHART_WIDTH, CHART_HEIGHT, xTitleProperty, {
      title: common.titrationCurveStringProperty,
    });
    chart.x = CHART_LEFT;
    chart.y = CHART_TOP;
    const transform = chart.chartTransform;
    const bufferLayer = new Node({ visibleProperty: model.showBufferProperty });
    chart.underlayLayer.addChild(bufferLayer);
    const comparePlot = new LinePlot(transform, [], {
      stroke: TitrationLabColors.compareCurveColorProperty,
      lineWidth: CURVES_SCREEN_VIEW_SETTINGS.COMPARE_PLOT_LINE_WIDTH,
      lineDash: [
        CURVES_SCREEN_VIEW_SETTINGS.COMPARE_PLOT_LINE_DASH_DASH,
        CURVES_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_COMPARE_PLOT_LINE_DASH_DASH,
      ],
    });
    const curvePlot = new LinePlot(transform, [], {
      stroke: TitrationLabColors.curveColorProperty,
      lineWidth: CURVES_SCREEN_VIEW_SETTINGS.CURVE_PLOT_LINE_WIDTH,
    });
    chart.plotLayer.children = [comparePlot, curvePlot];
    const markerLayer = new Node({ visibleProperty: model.showKeyPointsProperty });
    const cursorLine = new Line(0, 0, 0, CHART_HEIGHT, {
      stroke: TitrationLabColors.cursorColorProperty,
      lineWidth: CURVES_SCREEN_VIEW_SETTINGS.CURSOR_LINE_LINE_WIDTH,
    });
    const cursorDot = new Circle(CURVES_SCREEN_VIEW_SETTINGS.CURSOR_DOT_RADIUS, {
      fill: TitrationLabColors.cursorColorProperty,
    });
    chart.overlayLayer.children = [markerLayer, cursorLine, cursorDot];
    const legend = new HBox({ spacing: CURVES_SCREEN_VIEW_SETTINGS.LEGEND_SPACING });

    const legendEntry = (analyte: Analyte, color: typeof TitrationLabColors.curveColorProperty, dash: number[]): Node =>
      new HBox({
        spacing: CURVES_SCREEN_VIEW_SETTINGS.LEGEND_ENTRY_SPACING,
        children: [
          new Line(0, 0, CURVES_SCREEN_VIEW_SETTINGS.LEGEND_ENTRY_END_X, 0, {
            stroke: color,
            lineWidth: CURVES_SCREEN_VIEW_SETTINGS.LEGEND_ENTRY_LINE_WIDTH,
            lineDash: dash,
          }),
          new RichText(analyte.formula, { font: SMALL_FONT, fill: TitrationLabColors.textColorProperty }),
        ],
      });

    Multilink.multilink(
      [model.setupProperty, model.compareSetupProperty, model.maxVolumeProperty],
      (setup, compare, maxVolume) => {
        chart.setMaxVolume(maxVolume);
        curvePlot.setDataSet(sampleCurve(setup, maxVolume));
        comparePlot.setDataSet(compare ? sampleCurve(compare, maxVolume) : []);

        // Buffer regions.
        disposeChildren(bufferLayer);
        const equivalences = equivalenceVolumes(setup);
        const step = equivalences[0] as number;
        if (!isStrong(setup.analyte)) {
          equivalences.forEach((_, k) => {
            const left = transform.modelToViewX((k + BUFFER_EDGE) * step);
            const right = transform.modelToViewX((k + 1 - BUFFER_EDGE) * step);
            bufferLayer.addChild(
              new Rectangle(left, 0, right - left, CHART_HEIGHT, {
                fill: TitrationLabColors.bufferRegionColorProperty,
              }),
            );
          });
        }

        // Key points.
        disposeChildren(markerLayer);
        for (const volume of halfEquivalenceVolumes(setup)) {
          const point = transform.modelToViewXY(volume, pHAt(setup, volume));
          markerLayer.addChild(
            new Line(0, point.y, point.x, point.y, {
              stroke: TitrationLabColors.halfEquivalenceColorProperty,
              lineDash: [
                CURVES_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_LINE_DASH_DASH,
                CURVES_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_LINE_DASH_DASH,
              ],
            }),
          );
          markerLayer.addChild(
            new Circle(MARKER_RADIUS, { fill: TitrationLabColors.halfEquivalenceColorProperty, center: point }),
          );
        }
        for (const volume of equivalences) {
          const point = transform.modelToViewXY(volume, pHAt(setup, volume));
          markerLayer.addChild(
            new Line(point.x, point.y, point.x, CHART_HEIGHT, {
              stroke: TitrationLabColors.equivalenceColorProperty,
              lineDash: [
                CURVES_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_LINE_DASH_DASH,
                CURVES_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_LINE_DASH_DASH,
              ],
            }),
          );
          markerLayer.addChild(
            new Circle(MARKER_RADIUS, { fill: TitrationLabColors.equivalenceColorProperty, center: point }),
          );
        }

        disposeChildren(legend);
        legend.children = compare
          ? [
              legendEntry(setup.analyte, TitrationLabColors.curveColorProperty, []),
              legendEntry(compare.analyte, TitrationLabColors.compareCurveColorProperty, [6, 4]),
            ]
          : [];
        legend.right = CHART_LEFT + CHART_WIDTH;
        legend.bottom = CHART_TOP - CURVES_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_BOTTOM_OFFSET;
      },
    );
    Multilink.multilink([model.volumeProperty, model.pHProperty, model.maxVolumeProperty], (volume, pH) => {
      const point = transform.modelToViewXY(volume, pH);
      cursorLine.setLine(point.x, 0, point.x, CHART_HEIGHT);
      cursorDot.center = point;
    });

    // ── Cursor slider ───────────────────────────────────────────────────────────
    const cursorSlider = new HSlider(model.cursorFractionProperty, model.cursorFractionProperty.range, {
      ...TITRATION_LAB_SLIDER_OPTIONS,
      trackSize: new Dimension2(CHART_WIDTH, CURVES_SCREEN_VIEW_SETTINGS.CURSOR_SLIDER_HEIGHT),
      keyboardStep: CURVES_SCREEN_VIEW_SETTINGS.CURSOR_SLIDER_KEYBOARD_STEP,
      shiftKeyboardStep: CURVES_SCREEN_VIEW_SETTINGS.CURSOR_SLIDER_SHIFT_KEYBOARD_STEP,
      pageKeyboardStep: CURVES_SCREEN_VIEW_SETTINGS.CURSOR_SLIDER_PAGE_KEYBOARD_STEP,
      accessibleName: a11y.controls.cursorStringProperty,
      accessibleHelpText: a11y.helpText.cursorStringProperty,
      pdomCreateAriaValueText: () =>
        StringUtils.fillIn(a11y.cursorValuePatternStringProperty.value, {
          volume: formatVolume(model.volumeProperty.value),
          pH: formatPH(model.pHProperty.value),
          region: regionName(model.regionProperty.value, model.setupProperty.value.analyte),
        }),
      pdomDependencies: [
        model.maxVolumeProperty,
        model.setupProperty,
        a11y.cursorValuePatternStringProperty,
        ...Object.values(common.regions),
      ],
    });
    cursorSlider.left = CHART_LEFT - TITRATION_LAB_SLIDER_OPTIONS.thumbSize.width / 2;
    cursorSlider.top = CHART_TOP + CHART_HEIGHT + CURVES_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_TOP_OFFSET;

    // ── Species ─────────────────────────────────────────────────────────────────
    const species = new SpeciesChartNode(model, CHART_WIDTH, SPECIES_HEIGHT, xTitleProperty);
    species.x = CHART_LEFT;
    species.y = SPECIES_TOP;
    species.visibleProperty = model.showSpeciesProperty;

    // ── Options row ────────────────────────────────────────────────────────────
    const previousButton = pushButton(
      strings.previousKeyPointStringProperty,
      () => model.jumpToKeyPoint(-1),
      strings.previousKeyPointStringProperty,
      a11y.helpText.previousKeyPointStringProperty,
    );
    const nextButton = pushButton(
      strings.nextKeyPointStringProperty,
      () => model.jumpToKeyPoint(1),
      strings.nextKeyPointStringProperty,
      a11y.helpText.nextKeyPointStringProperty,
    );
    const optionsRow = new HBox({
      spacing: CURVES_SCREEN_VIEW_SETTINGS.OPTIONS_ROW_SPACING,
      children: [
        previousButton,
        nextButton,
        checkbox(
          model.showSpeciesProperty,
          strings.speciesFractionsStringProperty,
          CURVES_SCREEN_VIEW_SETTINGS.SHOW_SPECIES_CHECKBOX_MAX_WIDTH,
        ),
        checkbox(
          model.showBufferProperty,
          strings.bufferRegionStringProperty,
          CURVES_SCREEN_VIEW_SETTINGS.SHOW_BUFFER_CHECKBOX_MAX_WIDTH,
        ),
        checkbox(
          model.showKeyPointsProperty,
          strings.keyPointsStringProperty,
          CURVES_SCREEN_VIEW_SETTINGS.SHOW_KEY_POINTS_CHECKBOX_MAX_WIDTH,
        ),
      ],
      left: CHART_LEFT - CURVES_SCREEN_VIEW_SETTINGS.OPTIONS_ROW_LEFT_OFFSET,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });

    // ── Setup panel ─────────────────────────────────────────────────────────────
    const analyteChoices: ComboChoice<Analyte>[] = CURVE_ANALYTES.map((analyte) => ({
      value: analyte,
      label: analyteNameProperty(analyte.id),
      display: analyteLabelProperty(analyte),
    }));
    const analyteCombo = comboBox(
      model.analyteProperty,
      analyteChoices,
      listParent,
      a11y.controls.analyteStringProperty,
      SIDE_CONTENT_WIDTH,
      a11y.helpText.analyteStringProperty,
    );
    const compareChoices: ComboChoice<Analyte | null>[] = [
      { value: null, label: common.noneStringProperty },
      ...analyteChoices.map((choice) => ({ ...choice, value: choice.value as Analyte | null })),
    ];
    const compareCombo = comboBox(
      model.compareProperty,
      compareChoices,
      listParent,
      a11y.controls.compareStringProperty,
      SIDE_CONTENT_WIDTH,
      a11y.helpText.compareStringProperty,
    );
    const pKaControl = numberControl(
      strings.customPKaStringProperty,
      model.customPKaProperty,
      CUSTOM_PKA_RANGE,
      {
        delta: CURVES_SCREEN_VIEW_SETTINGS.P_KA_CONTROL_DELTA,
        decimalPlaces: 1,
        accessibleHelpText: a11y.helpText.customPKaStringProperty,
      },
      SIDE_CONTENT_WIDTH,
    );
    // The custom pKa applies to the custom acid whether it is the analyte or the comparison.
    Multilink.multilink([model.analyteProperty, model.compareProperty], (analyte, compare) => {
      pKaControl.visible = analyte === CUSTOM_ACID || compare === CUSTOM_ACID;
    });
    const concentrationControl = numberControl(
      common.analyteConcentrationStringProperty,
      model.analyteConcentrationProperty,
      ANALYTE_CONCENTRATION_RANGE,
      {
        delta: CONCENTRATION_STEP,
        decimalPlaces: CURVES_SCREEN_VIEW_SETTINGS.CONCENTRATION_CONTROL_DECIMAL_PLACES,
        valuePattern: common.molarPatternStringProperty,
      },
      SIDE_CONTENT_WIDTH,
    );
    const titrantConcentrationControl = numberControl(
      common.titrantConcentrationStringProperty,
      model.titrantConcentrationProperty,
      TITRANT_CONCENTRATION_RANGE,
      {
        delta: CONCENTRATION_STEP,
        decimalPlaces: CURVES_SCREEN_VIEW_SETTINGS.CONCENTRATION_CONTROL_DECIMAL_PLACES,
        valuePattern: common.molarPatternStringProperty,
      },
      SIDE_CONTENT_WIDTH,
    );
    const setupPanel = new TitrationLabPanel(
      new VBox({
        align: "left",
        spacing: CURVES_SCREEN_VIEW_SETTINGS.SETUP_PANEL_SPACING,
        children: [
          labeled(common.analyteStringProperty, analyteCombo, SIDE_CONTENT_WIDTH),
          pKaControl,
          concentrationControl,
          titrantConcentrationControl,
          labeled(strings.compareWithStringProperty, compareCombo, SIDE_CONTENT_WIDTH),
          checkbox(
            model.showEquationsProperty,
            strings.showEquationsStringProperty,
            SIDE_CONTENT_WIDTH - 30,
            strings.showEquationsStringProperty,
            a11y.helpText.showEquationsStringProperty,
          ),
        ],
      }),
      {
        minWidth: SIDE_COLUMN_WIDTH,
        maxWidth: SIDE_COLUMN_WIDTH,
        yMargin: CURVES_SCREEN_VIEW_SETTINGS.SIDE_PANEL_Y_MARGIN,
      },
    );
    setupPanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    setupPanel.top = SCREEN_VIEW_MARGIN;

    // ── Readout ────────────────────────────────────────────────────────────────
    const readoutPanel = new TitrationLabPanel(new CursorReadoutNode(model, SIDE_CONTENT_WIDTH), {
      minWidth: SIDE_COLUMN_WIDTH,
      maxWidth: SIDE_COLUMN_WIDTH,
      yMargin: CURVES_SCREEN_VIEW_SETTINGS.SIDE_PANEL_Y_MARGIN,
    });
    readoutPanel.right = setupPanel.right;
    setupPanel.boundsProperty.link(() => {
      readoutPanel.top = setupPanel.bottom + CURVES_SCREEN_VIEW_SETTINGS.SIDE_PANEL_GAP;
    });

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        this.interruptSubtreeInput();
        model.reset();
      },
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });

    // ── Keyboard: K / Shift+K jump between key points ───────────────────────────
    KeyboardListener.createGlobal(this, {
      keyStringProperties: [
        ...TitrationLabHotkeyData.NEXT_KEY_POINT.keyStringProperties,
        ...TitrationLabHotkeyData.PREVIOUS_KEY_POINT.keyStringProperties,
      ],
      fire: (_event, keysPressed) => model.jumpToKeyPoint(keysPressed.startsWith("shift") ? -1 : 1),
    });

    this.children = [
      chart,
      legend,
      cursorSlider,
      species,
      optionsRow,
      setupPanel,
      readoutPanel,
      resetAllButton,
      listParent,
    ];
    this.pdomPlayAreaNode.pdomOrder = [cursorSlider, previousButton, nextButton, readoutPanel];
    this.pdomControlAreaNode.pdomOrder = [setupPanel, optionsRow, resetAllButton];
  }
}
