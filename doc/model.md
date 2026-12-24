# Titration Lab — Model

For the solver, recording logic and keyboard controls, see the
[implementation notes](implementation-notes.md).

## Overview

**Lab** lets students read a burette, dispense titrant, record readings, trace pH with a
meter and determine an unknown concentration. **Curves** compares calculated titrations,
species fractions and textbook approximations at a movable cursor. **Indicators** shows
the colours and forms present at a selected pH and rates each indicator for a titration.

## Quantities and units

All three start with 25 mL of 0.100 M acetic acid and 0.100 M NaOH. Acids are titrated
with NaOH and bases with HCl. Multiplying M by mL gives mmol.

| Control | Range or choices | Initial setting |
|---|---|---|
| Lab sample volume | 10, 20 or 25 mL | 25 mL |
| Lab and Curves analyte concentration | 0.001–0.200 M | 0.100 M |
| Lab and Curves titrant concentration | 0.050–0.200 M | 0.100 M |
| Lab burette | 50 mL, flow 0–1 mL/s, drops 0.050 or 0.025 mL | Random reading 0–1.50 mL, flow off |
| Curves custom monoprotic HA | pKa 1–12 | 5 |
| Indicators pH | 0–14 | 7, bromothymol blue |

Selecting a polyprotic sample in Lab or Indicators sets its concentration to 0.050 M.
Curves keeps the selected concentration for both curves and fixes the sample volume at
25 mL. Lab starts with phenolphthalein and the meter out. Only the inserted meter records
pH. Refilling gives a new starting reading and preserves the volume already delivered.

## Finding pH by charge balance

The flask holds one weak acid–base system (or none, for HCl or NaOH) plus spectator ions. Every
concentration is the amount divided by the total volume V<sub>analyte</sub> + V<sub>titrant</sub>.

For a system with total concentration C, stepwise pK<sub>a1</sub> < pK<sub>a2</sub> < … <
pK<sub>an</sub> and charge z₀ on its fully protonated form, the fraction that has lost j protons is

α<sub>j</sub> = [H⁺]<sup>n−j</sup> K<sub>1</sub>⋯K<sub>j</sub> ⁄ Σ<sub>k</sub> [H⁺]<sup>n−k</sup> K<sub>1</sub>⋯K<sub>k</sub>

The sum runs from k = 0 to n, with an empty product equal to one. Evaluating relative
weights in log space keeps the fractions stable. The pH is the root of

[H⁺] + [Na⁺] − [Cl⁻] − K<sub>w</sub>/[H⁺] + C Σ<sub>j</sub> α<sub>j</sub>(z₀ − j) = 0.

The left side falls monotonically as the pH rises, so 50 bisection steps between pH −2 and 16
find it to far better than the 0.01 displayed. The same code gives the initial pH, the buffer, the
equivalence points and the excess-titrant region, for strong, weak and polyprotic analytes, and
stays right where the textbook formulas fail (very dilute or very weak acids).

How each analyte enters the balance:

| Analyte | Weak system (z₀) | Spectators per formula unit | Start index |
|---|---|---|---|
| HCl | none | 1 Cl⁻ | — |
| NaOH | none | 1 Na⁺ | — |
| CH₃COOH, HF, HClO, custom HA | HA (0) | — | 0 |
| H₂C₂O₄ | H₂A (0) | — | 0 |
| H₃PO₄ | H₃A (0) | — | 0 |
| NH₃ | NH₄⁺ (+1) | — | 1 |
| Na₂CO₃ | H₂CO₃ (0) | 2 Na⁺ | 2 |

The titrant adds Na⁺ (NaOH) or Cl⁻ (HCl). The *start index* is how many protons the added form has
already lost; it fixes where the titration starts along the species.

## Data

K<sub>a</sub> and K<sub>b</sub> at 25 °C from OpenStax *Chemistry 2e*, Appendix H (weak acids) and
Appendix I (weak bases), CC BY 4.0. pK<sub>a</sub> = −log K<sub>a</sub>; for NH₄⁺,
pK<sub>a</sub> = 14 + log K<sub>b</sub>(NH₃).

| Acid | K<sub>a</sub> | pK<sub>a</sub> |
|---|---|---|
| CH₃COOH | 1.8 × 10⁻⁵ | 4.74 |
| HF | 6.4 × 10⁻⁴ | 3.19 |
| HClO | 2.9 × 10⁻⁸ | 7.54 |
| H₂C₂O₄ | 6.0 × 10⁻², 6.1 × 10⁻⁵ | 1.22, 4.21 |
| H₃PO₄ | 7.5 × 10⁻³, 6.2 × 10⁻⁸, 4.2 × 10⁻¹³ | 2.12, 7.21, 12.38 |
| H₂CO₃ | 4.3 × 10⁻⁷, 4.7 × 10⁻¹¹ | 6.37, 10.33 |
| NH₄⁺ (K<sub>b</sub> NH₃ = 1.8 × 10⁻⁵) | 5.6 × 10⁻¹⁰ | 9.26 |

For 25.00 mL of 0.100 M acetic acid and 0.100 M NaOH the solver gives pH 2.88, 4.75,
8.72 and 11.96 at 0, 12.50, 25.00 and 30.00 mL. At the same concentrations HCl reaches
pH 7.00 at equivalence with NaOH, and NH₃ reaches 5.28 with HCl. For 25.00 mL of
0.050 M Na₂CO₃ and 0.100 M HCl the two equivalence points are 12.50 mL (pH 8.35)
and 25.00 mL (pH 3.99).

## Key volumes and regions

With n<sub>a</sub> = C<sub>a</sub>V<sub>a</sub> and the titrant concentration C<sub>t</sub>, the k-th
equivalence point is at V = k n<sub>a</sub>/C<sub>t</sub> and for weak systems the k-th half-equivalence point at
V = (k − ½) n<sub>a</sub>/C<sub>t</sub>. Progress e = C<sub>t</sub>V/n<sub>a</sub> counts equivalents
added. Whole-equivalent equations require equality within numerical roundoff (10⁻¹⁰ × max(1, e) equivalents); half-equivalence labels allow ±0.01 equivalent, while their equation still
uses the actual ratio. A near-endpoint volume must not be treated as an exactly neutralized flask.

The approximation shown for each region ("Show equations" on the Curves screen):

| Region | Approximation |
|---|---|
| Start, or equivalence with only the weak acid | [H⁺] ≈ √(K<sub>a</sub>C) |
| Start or equivalence with only the weak base | [OH⁻] ≈ √(K<sub>b</sub>C), K<sub>b</sub> = K<sub>w</sub>/K<sub>a</sub> |
| Intermediate equivalence (amphiprotic form) | pH ≈ ½(pK<sub>a</sub> below + pK<sub>a</sub> above) |
| Buffer | pH ≈ pK<sub>a</sub> + log(mol base / mol acid) |
| Strong acid or base before equivalence | [H⁺] or [OH⁻] = excess ÷ total volume |
| Strong + strong at equivalence | pH = 7.00 |
| Past the last equivalence point | excess titrant ÷ total volume |

The buffer region, shaded on the curve and named in the readout, spans base : acid ratios from
1 : 9 to 9 : 1, the range over which Henderson–Hasselbalch is usually taught. The rest of each
step is named "before the equivalence point". The unmarked third step of phosphoric acid is not
called a buffer region.

The visible marker count is independent of the acid's chemical capacity. Phosphoric acid still
has three ionizable protons even though only its first two endpoint markers are shown. Beyond
the second marker its weak third step competes with water; the readout identifies the actual
stoichiometric region and asks for the full charge balance instead of displaying a misleading
free-hydroxide or stoichiometric-buffer approximation. The exact pH continues to include all
three dissociations and water throughout.

## Indicators

Each transition has a pK<sub>In</sub> for the form fractions and a separate visible
range for judging endpoints. Thymol blue has two transitions and three forms. The
table gives the values used by the simulation from `Indicators.ts`.

| Indicator | Range | pK<sub>In</sub> | Colours |
|---|---|---|---|
| Methyl orange | 3.1–4.4 | 3.7 | red → yellow |
| Bromocresol green | 3.8–5.4 | 4.7 | yellow → blue |
| Methyl red | 4.4–6.2 | 5.1 | red → yellow |
| Bromothymol blue | 6.0–7.6 | 7.1 | yellow → blue |
| Thymol blue | 1.2–2.8, 8.0–9.6 | 1.7, 8.9 | red → yellow → blue |
| Phenolphthalein | 8.2–10.0 | 9.4 | colourless → pink |

**Colour.** For each RGB channel, multiply the background by Π max(Tᵢ, 0.02)^(αᵢ s).
Here Tᵢ is the reference form colour as a fraction of full intensity and αᵢ is the form's
fraction. The flask strength s = 1.6 V_analyte / V_total accounts for dilution. Perceived
colour names include green between yellow and blue, and orange between red and yellow.

**Endpoint.** For each transition, bisection locates entry into its visible range (low
edge for rising pH, high edge for falling pH). When the change ends colourless, as for
phenolphthalein in a base, a fading pink is still pink, so the endpoint is the exit from the
range (pH 8.2) instead. A range that gives no endpoint is skipped, and an indicator whose
change is already under way at the starting pH is reported as such. The simulation compares all eligible transitions with all
visible equivalence points and chooses the smallest absolute volume error.

The Indicators search ends at 1.6 times the last marked equivalence volume. Error is
endpoint volume minus equivalence volume. Span runs from entry (or the start) to exit, truncated at the
search limit. A **good** rating requires absolute error ≤ 0.5% and span ≤ 3% of the
matched equivalence volume.

## The Lab's local flash

The bulk pH includes each dose immediately. A separate colour calculation mixes the
decaying excess into 2 mL of that bulk solution. Each dose adds to the excess, which
decays exponentially with a 0.8 s time constant. The flash approximates the appearance
of a poorly mixed drop without delaying any titrant in the bulk balance.

## Unknown

An unknown is HCl, CH₃COOH or HF at a uniformly random concentration between 0.05 and 0.15 M
(4 decimals), drawn again by New unknown and Reset All. Answers are entered to 0.0001 M and accepted
within 1.5 % of the true value.

The calculated curve and equivalence markers are hidden for an unknown.

## Simplifications and assumptions

Volumes add, concentrations stand in for activities and the temperature stays at 25 °C
(Kw = 1.0 × 10⁻¹⁴). Carbonate retains all CO₂. Trace indicator is omitted from charge
balance. The colour calculation approximates transmission using display colours. The
endpoint ratings use fixed thresholds and do not measure an observer's sensitivity.

## References

- OpenStax *Chemistry 2e*, [Appendix H](https://openstax.org/books/chemistry-2e/pages/h-ionization-constants-of-weak-acids)
  and [Appendix I](https://openstax.org/books/chemistry-2e/pages/i-ionization-constants-of-weak-bases)
  supply the acid and base constants.
- *CRC Handbook of Chemistry and Physics* and OpenStax *Chemistry 2e*,
  [`14.7, Figure 14.19](https://openstax.org/books/chemistry-2e/pages/14-7-acid-base-titrations)
  are the indicator references. The figure illustrates intervals. The source records
  no edition or individual attribution for each pK<sub>In</sub>.

The data were first included on 2026-10-29. Refresh `Analytes.ts` from the stepwise
constants and `Indicators.ts` from the visible ranges and pK values, then recompute the
pH examples and endpoint ratings.
