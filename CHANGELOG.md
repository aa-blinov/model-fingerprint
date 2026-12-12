# Changelog

All notable changes to Model Fingerprint. Versions are ordered newest first.

## [Unreleased]

### Added

- Seven more archetypes: DeepSeek, Grok, Qwen, GLM, Gemma, Meta AI and Kimi classes, with characteristic-phrase, intensifier, em-dash and code-fence signals from the idiosyncrasies and Fileverity literatures, plus demo samples for each. The catalog is now thirteen families with ten demo texts.
- Trained TF-IDF logistic classifier over nine families (36,000 labeled responses from the published idiosyncrasies corpus, prompt-grouped held-out accuracy 68.7% after temperature calibration, up from 46.3% at 260 samples per class and 64.0% at 1,500), bundled as generated weights with reproducible fetch/train scripts and full results in `docs/research.md`.
- `docs/research.md`: literature synthesis (LLMmap, idiosyncrasies, authorship attribution, Modelometry) and a reproducible robustness experiment (`scripts/research-experiment.mjs`) scoring 25/40 top-1 across truncation, markdown stripping and sentence shuffling, with the circularity caveat stated.

## 0.1.0 (2026-12-12)

### Added

- Stylometric signal extraction over pasted response samples: length and sentence rhythm, vocabulary richness, markdown densities, pronoun/hedging/assertive rates, filler and characteristic phrases, refusal hits, opener/outro flags, emoji and script share.
- Ranking of six model-family archetypes (GPT-4, Claude, Gemini, Llama, Mistral classes and small/local models) by weighted range similarity, with matched and weakest signals shown per candidate.
- Hypothesis grading: claim a model and get a Consistent, Plausible or Weak match verdict by rank, plus a session hypothesis log and a copyable text report.
- Eight probe prompts modeled on published fingerprinting research (LLMmap, USENIX Security 2025), each with its rationale, and three demo samples tuned to rank first for their intended archetype.
- Research basis documented in the README with citations (LLMmap, the idiosyncrasies study, ACL 2024 attribution work) and an explicit similarity-not-identification disclaimer.
- Unit tests for extraction, demo ranking, verdicts and report shape. Built on the house `@monos/ui` kit with light/dark themes, GitHub Pages deployment, and the house-standard repository layout from day one.
