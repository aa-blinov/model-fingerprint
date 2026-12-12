# Changelog

All notable changes to Model Fingerprint. Versions are ordered newest first.

## [Unreleased]

### Added

- Five more archetypes: DeepSeek, Grok, Qwen, GLM and Gemma classes, with characteristic-phrase and em-dash signals from the idiosyncrasies and Fileverity literatures, plus demo samples for each. The catalog is now eleven families.
- `docs/research.md`: literature synthesis (LLMmap, idiosyncrasies, authorship attribution, Modelometry) and a reproducible robustness experiment (`scripts/research-experiment.mjs`) scoring 21/32 top-1 across truncation, markdown stripping and sentence shuffling, with the circularity caveat stated.

## 0.1.0 (2026-12-12)

### Added

- Stylometric signal extraction over pasted response samples: length and sentence rhythm, vocabulary richness, markdown densities, pronoun/hedging/assertive rates, filler and characteristic phrases, refusal hits, opener/outro flags, emoji and script share.
- Ranking of six model-family archetypes (GPT-4, Claude, Gemini, Llama, Mistral classes and small/local models) by weighted range similarity, with matched and weakest signals shown per candidate.
- Hypothesis grading: claim a model and get a Consistent, Plausible or Weak match verdict by rank, plus a session hypothesis log and a copyable text report.
- Eight probe prompts modeled on published fingerprinting research (LLMmap, USENIX Security 2025), each with its rationale, and three demo samples tuned to rank first for their intended archetype.
- Research basis documented in the README with citations (LLMmap, the idiosyncrasies study, ACL 2024 attribution work) and an explicit similarity-not-identification disclaimer.
- Unit tests for extraction, demo ranking, verdicts and report shape. Built on the house `@monos/ui` kit with light/dark themes, GitHub Pages deployment, and the house-standard repository layout from day one.
