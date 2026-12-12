---
name: Model Fingerprint
description: Visual system for Model Fingerprint, built on the @monos/ui kit with the gruvbox theme in light and dark modes.
colors:
  canvas: "#282828"
  surface: "#3c3836"
  ink: "#ebdbb2"
  ink-soft: "#b1a491"
  line: "#504945"
  accent: "#83a598"
  danger: "#fb4934"
typography:
  body:
    fontFamily: "\"Medeo Mono\", ui-monospace, SFMono-Regular, monospace"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  title:
    fontFamily: "\"Medeo Mono\", ui-monospace, SFMono-Regular, monospace"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
rounded:
  md: "8px"
spacing:
  sm: "8px"
  md: "16px"
---

# Design system: Model Fingerprint

## Overview

**Creative North Star: "The lab bench with labeled evidence bags"**

Model Fingerprint is a research workbench built entirely from the owner's `@monos/ui` kit, in the gruvbox theme, dark by default with a persisted light mode, exactly like its sibling projects. The page reads like an evidence bench: the sample goes in on the left, measurements and ranked suspects come out on the right, and nothing pretends to certainty it has not earned. Chrome stays quiet monospace; the only loud elements are the ranking bars and the verdict badge.

Key characteristics:

- Built from kit components: Button, SegmentedControl, SelectField, TextArea, Badge and Toaster.
- Bordered `bg-surface` panels on the `bg-canvas` ground; the hypothesis verdict sits in a canvas well inside the ranking panel.
- Scores are archetype similarity, drawn as quiet bars with the numeral always present; color never carries the verdict alone.
- Flat: no shadows. Depth is panel contrast plus the ink border on the top candidate.

## Colors

The kit's gruvbox tokens carry the values (frontmatter shows the dark set; light mode swaps to the warm paper ramp).

### Semantic tokens

- **Canvas** (`#282828` dark): the page ground and the verdict well.
- **Surface** (`#3c3836` dark): panels.
- **Ink scale** (`#ebdbb2`, `#b1a491` dark): text, soft text, faint meta text (signal names, probe rationales).
- **Line** (`#504945` dark): every 1px border. The top-ranked candidate row swaps it for ink.
- **Status tones** (kit tokens): success for a Consistent verdict, accent for Plausible, warning for Weak match; the top bar uses warm warning orange because rank one is a lead, not a trophy.

### Named rules

**The kit rule.** If a control exists in `@monos/ui`, Model Fingerprint uses it instead of hand-rolling a lookalike. Custom markup stays for ranked rows, the evidence lists and the signals grid, which are product-shaped reads.

**The honesty rule.** Every score is labeled with what it is: similarity to a hand-built archetype. The disclaimer is part of the layout, not a footnote hunt.

## Typography

**Display Font:** Medeo Mono (the kit's monospace), bold for the wordmark and candidate names
**Body Font:** Medeo Mono, ui-monospace fallback stack from the kit preset

Hierarchy, real values:

- **Wordmark:** 16-18px semibold — `model-fingerprint` plus a faint descriptor.
- **Panel heading:** 12px semibold uppercase, tracked — Response sample, Probe prompts, Likely archetypes, signals.
- **Body and controls:** kit sizes via components (sm 12px), tabular numbers for every metric, score and signal value.
- **signal values:** 12px semibold tabular, right-aligned against faint metric names.

## Layout

Two columns on wide screens: the sample column (textarea panel over the probe list) flexible, and a 420px evidence column (ranking, why-top, signals, hypothesis log). Below the large breakpoint everything stacks: sample, ranking, probes, log order follows the grid. The ranking rows are full-width buttons so a candidate can be promoted to the hypothesis in one click, and the signals grid is two columns of label/value pairs with hairline rules.

## Elevation & Depth

Flat, per the kit. No shadows anywhere. Separation is border plus surface contrast; the verdict well uses the canvas ground recessed inside the ranking panel. Rank emphasis is border weight and bar color, never elevation.

## Shapes

One radius strategy, the kit's: `rounded-ui` (8px) on panels, buttons and fields. Score bars are thin full-radius tracks because they are meters. No pills except inside kit components themselves.

## Components

### Buttons

Kit `Button`, `size="sm"`: primary for Log analysis, secondary for Copy report, danger icon-only for Clear log. Probe rows carry a small secondary copy button per prompt. Demo samples load through a kit `SegmentedControl` (Structured, Reflective, Concise).

### Ranking rows

Each candidate is a button row: rank numeral, name and family, score numeral, and a bar under the text. The top row takes the ink border. Clicking any row sets it as the claimed hypothesis, which brings up the verdict well above the list.

### Evidence and signals

"Why this candidate" splits into Matches (signals inside the profile's expected range, with values) and Weakest (lowest-scoring expectations with the range shown). The signals panel is a definition grid of the raw extracted metrics, two columns, tabular throughout, so any score can be audited back to a number.

## Do's and Don'ts

### Do:

- **Do** reach for a kit component first; hand-rolled controls need a reason the kit cannot cover.
- **Do** keep the disclaimer visible whenever scores are; similarity language is part of the interface, not fine print.
- **Do** show signal values next to verdicts, so a conclusion can be checked instead of trusted.

### Don't:

- **Don't** present a score as a probability or identification; the words are "similarity" and "archetype" everywhere.
- **Don't** let the top row's bar color imply certainty; the numeral and the rank do the talking.
- **Don't** add shadows, gradients or celebration animation on a Consistent verdict; a consistent hypothesis is a lead, not a win.
- **Don't** hide refusal or hedging signals; alignment wording is evidence, and the signals grid is where it shows.
