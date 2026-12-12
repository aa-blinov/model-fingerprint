# Architecture

Model Fingerprint is a pure signal pipeline with a Svelte shell. The research question (can a response betray its model?) is answered in the literature by trained classifiers over embeddings; this tool implements the interpretable end of that spectrum: hand-defined signals, hand-built archetype ranges, and arithmetic a reader can audit.

## Extraction

`analyze(text)` in `src/lib/fingerprint.js` reduces a sample to a signal vector. Length and rhythm signals (words, sentences, average sentence length, average word length) sit beside density signals normalized per 100 words (headers, bold, list lines, tables, code fences, contractions, pronouns, hedging and assertive vocabulary, filler phrases), because length-normalized rates are what make a 60-word answer comparable to a 600-word one. Word-choice signals follow the idiosyncrasies literature: type-token ratio for vocabulary richness, repetition share for the most frequent content word, and two characteristic phrase families (`such as`/`certainly`/`overall` on one side, `according to`/`based on` on the other). Alignment behavior is first-class: refusal phrase hits, greeting openers and help-offer closings are counted as signals, matching LLMmap's finding that refusal wording is a stable per-version signal. Emoji density and Cyrillic script share round out the vector.

## Scoring

Each of the thirteen archetype profiles declares expected ranges for a subset of signals as `[min, max, tolerance, weight]`. `scoreProfile` rewards values inside the range and decays linearly outside it over the tolerance distance; the weighted mean becomes the 0-100 similarity score. `rankProfiles` sorts the six, and also reports which signals landed in range (matched) and which scored lowest (weakest), so every score carries its own explanation. `verdictFor` grades a claimed hypothesis by rank (1 Consistent, top 3 Plausible, otherwise Weak match), deliberately not by score thresholds, because ranks survive profile retuning better than absolute numbers do.

The profiles are hypotheses, not measurements: ranges were set from the published characterization of each family's habits (structured markdown for GPT-4 class, long hedged paragraphs for Claude class, plain short output for small models) and then validated only against the built-in demo samples, which the tests pin to their intended winners. That is the honest scope of a browser tool with no training corpus.

## The shell

`App.svelte` recomputes signals and ranking on every keystroke (extraction over a pasted sample is cheap), renders the ranked candidates as clickable rows that double as the hypothesis selector, and shows the top candidate's matched and weakest signals beside the raw signal grid. The probe panel ships eight prompts modeled on LLMmap's query families (identity, cutoff, counting, formatting, refusal style, stance, reasoning, translation), each copyable, with the caveat from the paper attached to the identity probe: self-reports regularly lie, and the probe's value is the distinctive answer, not the claim. Analysis is entirely local; the page never calls the endpoints it discusses.

## Stack: Svelte plus the house kit

Svelte owns rendering and the kit owns the look, which keeps the framework out of the measurement: `src/lib/fingerprint.js` stays plain dependency-free JavaScript that Node tests directly, including the demo-ranking invariants. Vite is only the dev server and bundler for `dist/`, which GitHub Pages deploys; the relative `base` keeps that bundle working under the `/model-fingerprint/` sub-path.
