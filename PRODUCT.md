# Product

<!-- impeccable:product-schema 1 -->

## Platform

Web. A single-page research tool that runs entirely in the browser and is published on GitHub Pages. Samples are analyzed locally in the page; nothing is sent anywhere, and there is no account or storage beyond the session log on screen.

## Users

Developers and researchers auditing third-party API endpoints that claim to serve a particular model, plus the curious who paste a suspicious response and ask "which model wrote this?" They want a defensible shortlist with reasons, not a horoscope.

## Product Purpose

Model Fingerprint estimates the probable LLM family behind a response from stylistic signals: markdown habits, sentence rhythm, hedging, refusal wording, characteristic phrases and more. It ranks thirteen archetypes with the evidence shown, grades a claimed model as Consistent, Plausible or Weak match, and ships probe prompts drawn from published fingerprinting research so better samples can be collected on purpose. Success is a hypothesis a researcher can act on and defend, with the limits of the method stated on the same screen.

## Positioning

Self-identification by models is unreliable: LLMmap (USENIX Security 2025) documents models routinely naming the wrong family or version, because they were trained on other models' outputs. Trained classifiers over probe answers do far better (95.3% over 42 versions with eight queries in LLMmap; 97.1% five-way with fine-tuned embeddings in the idiosyncrasies study), but they need training data and infrastructure. Model Fingerprint is the transparent middle: interpretable hand signals scored against archetypes, honest about being similarity rather than identification, and useful in the session where the question arises.

## Operating Context

The researcher copies a response from a suspect endpoint (ideally answers to several probes), pastes it here, reads the ranking and the matched or weakest signals, sets the claimed model as hypothesis, and logs the verdict next to the endpoint, the date and the price they were charged. Disagreement between claim and evidence becomes a ticket, a refund request, or a switch of provider.

## Capabilities and Constraints

Confirmed capabilities:

- signal extraction over pasted text: length, sentence rhythm, vocabulary richness, markdown densities, pronoun and hedging rates, filler and characteristic phrases, refusal hits, opener/outro flags, emoji, punctuation and script share.
- Ranking of thirteen archetypes (GPT-4, Claude, Gemini, DeepSeek, Grok, Qwen, GLM, Gemma, Meta AI and Kimi classes, Llama and Mistral classes plus small/local models) with per-profile matched and weakest signals shown.
- A trained TF-IDF logistic classifier (nine families, 36,000 labeled responses from the published idiosyncrasies corpus, prompt-grouped held-out accuracy 68.7% after temperature calibration) shown next to the heuristic with its provenance and limits stated.
- Hypothesis grading: a claimed model is graded Consistent (rank 1), Plausible (top 3) or Weak match, by clicking its ranking row or the claim selector.
- Eight copyable probe prompts modeled on published query families (identity, cutoff, counting, formatting, refusal style, stance, reasoning, translation), each with its rationale.
- Demo samples that rank first for their intended archetypes, and a session hypothesis log with a copyable text report.
- Light/dark themes from the house kit, persisted locally.

Constraints that future work must preserve:

- Scores are archetype similarity, never presented as identification or probability. The disclaimer travels with the ranking.
- Every score must be auditable: matched and weakest signals with actual values stay visible next to the number.
- No network calls with sample text: analysis is local computation, and probes are copied out, never sent by the page.
- Short samples must degrade honestly: empty or tiny inputs still rank, but the signals panel makes the thin evidence obvious.

Explicitly not built, and not to be assumed: calling suspect endpoints directly or managing API keys, trained ML classifiers or embedding models, per-version (rather than per-family) identification, timing side channels, watermark checks, or any claim about a specific deployment beyond the pasted sample.

## Brand Commitments

The name Model Fingerprint in the top bar (`model-fingerprint`) with the descriptor "Which LLM wrote that?" The voice is plain and forensically careful: buttons say "Log analysis", verdicts say "Consistent", not "Confirmed". The thirteen archetype names are family-level stylistic hypotheses; retuning a profile changes verdicts already pasted into tickets, so treat profile edits like measurement changes and note them in the changelog.

## Evidence on Hand

Real and verifiable in this repository: the running tool (`src/App.svelte` on `@monos/ui`), the pure extraction/scoring module and its unit tests (`tests/model-fingerprint.test.mjs`, 8 checks), the production build into `dist/`, the screenshot in `docs/screenshots/main.png`, and the deployed site at <https://aa-blinov.github.io/model-fingerprint/>. The research basis is cited in the README with links to LLMmap (USENIX Security 2025), the idiosyncrasies study (ICML 2025) and the ACL 2024 attribution work.

Not on hand, and not to be invented: measured accuracy of this page's hand-built scorer against real endpoints (the published numbers belong to trained classifiers over many probes, and are quoted as such), user counts, or testimonials. There is no telemetry in the product.

## Product Principles

1. **Show the evidence with the verdict.** A score without its matched and weakest signals is an assertion, and this tool deals in checkable claims.
2. **Similarity, not identity.** The ranking answers "which family does this resemble", and the interface never upgrades that to "this is".
3. **More probes, more signal.** Single short samples get single-sample confidence; the probe panel exists because the research says combinations are where identification lives.
4. **Built on the house kit.** Chrome comes from `@monos/ui`; the signal math stays framework-free underneath so Node tests pin its behavior.
5. **Local analysis only.** Samples are someone's API responses, possibly sensitive; they are measured in the page and never transmitted.

## Accessibility & Inclusion

The textarea is labeled, ranking rows are buttons that also set the hypothesis, scores are numerals with text names (not color alone), signal values are tabular text, and themes come from the kit with a persisted choice. Known limits, stated honestly: the ranking bars are visual redundancy over the numerals beside them, the demo samples are English-centric (the signals themselves are script-aware, including Cyrillic share), and very short samples produce confident-looking numbers on thin evidence, which the signals panel exposes.
