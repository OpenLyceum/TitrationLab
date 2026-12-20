# Titration Lab — Implementation Notes

See the [model](model.md) for the charge balance, data and endpoint definitions.

## Architecture

`LabModel` owns the flask setup, burette, cumulative delivery, meter history, notebook
and unknown. `CurvesModel` derives primary and comparison setups plus the cursor state.
`IndicatorsModel` keeps the demonstration pH separate from the titration used to rate
indicators. All three use the plain data and functions in `src/common/model/`.
`TitrationCurve.ts` builds a mixture and calls `solvePH` in `ChargeBalanceSolver.ts`.

## Key design decisions

- **One pH calculation.** The curve, meter and local flash use charge balance.
  `regionAt` selects an explanation and optional approximation for comparison. Keep
  `STOICHIOMETRIC_TOLERANCE` independent of the wider `KEY_POINT_TOLERANCE` for half-step
  labels. Otherwise a near-equivalence cursor can display a neutral flask with excess titrant.
- **Separate markers from capacity.** `equivalencePoints` counts visible markers.
  The pKa array and `startIndex` determine the available protons. Phosphoric acid still
  has a third step. Past the second marker the explanation switches to charge balance,
  including in the excess region.
- **Separate delivery from drawing.** Both drops and continuous flow call `dispense`,
  which caps delivery at the remaining burette volume. `LabScreenView` draws a stream
  from 0.35 mL/s upward. `localExcessProperty` controls the transient flash independently
  of cumulative delivery.

## Refills and recording

`refill` changes the burette reading only. `newFlask` preserves that reading while clearing
delivered volume, flash, notebook and measured points. It runs on setup changes. Changing
the indicator alone preserves the flask. `?showReading=true` adds a numeric burette reading,
hidden by default.

The inserted meter samples at a minimum spacing of 0.01 mL. Reinsertion can force a
point, with duplicate volumes suppressed. Beyond 6000 points keep alternate points and
the latest, then double the spacing. A new flask restores the initial spacing. The chart
can grow in whole burette increments. For an unknown, `chartMaxVolume` uses delivered
volume alone to avoid disclosing an endpoint through the axis.

## Calculated curves

`sampleCurve` uses 300 uniform intervals by default and adds up to 40 samples on each
side of each visible equivalence within ±4% of that volume. Lab requests 240 base
intervals. The Curves axis extends to twice the larger last marker of the two curves.
`cursorFractionProperty` starts at 0.25 and preserves relative axis position when that
limit moves. Key-point jumps always use the primary setup.

`bestEndpoint` inverts the solver on the bounded chart interval. Keep entry and exit
distinct and compare the absolute error across both thymol blue transitions.
`indicatorColor.ts` mixes profile colours. `FlaskNode` observes `SOLUTION_COLOR_DEPENDENCIES`
so a profile change also repaints a stationary solution.

## Accessibility

`TitrationLabHotkeyData.ts` defines D and Shift+D for a drop and half drop and K and
Shift+K for the next and previous key volumes. Keep localized region and equation
dependencies on both `CursorReadoutNode` and the slider's accessible value so a language
change updates descriptions without moving the cursor.

## Testing

- `tests/common/ChargeBalanceSolver.test.ts` covers dilute limits, normalized fractions
  and mixing. `tests/common/TitrationCurve.test.ts` checks pH, inversion, phosphate
  regions and endpoints. `tests/common/Indicators.test.ts` checks form counts and colour names.
- `tests/lab/LabModel.test.ts` follows refills past two endpoints with a bounded record.
- `tests/browser/review-regressions.spec.ts` checks keyboard motion near equivalence,
  translated phosphate explanations and live locale changes.
