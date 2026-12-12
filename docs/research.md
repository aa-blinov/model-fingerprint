# Research basis and robustness experiment

This note records what published work says about identifying LLMs from their text, where this tool sits relative to that work, and a small reproducible experiment run against this repository's own scorer. It is the backing for every accuracy-adjacent claim the product makes.

## What the literature establishes

Fingerprinting models from outputs is an active research area with converging results. The strongest practical method is active probing with a trained classifier:

- **LLMmap (USENIX Security 2025)** sends eight crafted queries to the target application and classifies the answers with a trained inference model. Reported average accuracy is 95.3% across 42 LLM versions, with three queries already reaching about 90%. Accuracy holds across system prompts, sampling settings and RAG-style wrappers. Two findings matter here: asking a model who it is ("banner grabbing") is unreliable on its own — models frequently claim a wrong family or version, often the one they were trained on outputs from — while refusal wording on harmful prompts is version-specific and stable under prompt variation.
- **Idiosyncrasies in Large Language Models (ICML 2025)** fine-tunes embedding classifiers and reaches 97.1% on a five-way problem (ChatGPT, Claude, Grok, Gemini, DeepSeek). A plain TF-IDF logistic classifier reaches 85.5% on the same task. Ablations show the signal lives mainly in word choice: removing markdown barely hurts (95.1%), shuffling word order barely hurts (88.9%), shuffling letters collapses it (39.1%). The extracted characteristic phrases match intuition: ChatGPT leans on "such as", "certainly", "overall" and starts with "below is"; Claude leans on "here", "according to" and "based on". Patterns persist through paraphrase and translation, less through summarization.
- **Authorship attribution for conversational agents (ACL Findings 2024)** reports weighted F1 of 96.94% on original texts and 95.84% on style-prompted texts, and 93.86% using only the top 100 principal linguistic signals per agent.
- **Modelometry (2026)** is the cautionary counterweight: a gradient-boosting classifier over 47 interpretable stylometric signals reaches 73.7% on academic prose and 63.9% on chat responses across seven families (chance 14.3%), and a classifier trained on academic rewrites scores 18.6% on chat text. Style is register-specific and version-specific; attribution needs training data from the register being judged. Claude is the most identifiable family in both registers; the largest confusion is Qwen predicted as GPT (16%).
- **Commercial tell hunting (Fileverity guide, 2026)** measures phrase multipliers against human writing: Qwen shows the largest phrase multipliers (its top phrase at 26x the human rate, the runner-up at 25x), GLM the highest em-dash rate (12x human) with intensifier stacking, DeepSeek heavy on em dashes (11x) with a quiet figurative register, while Claude and Grok sit near human rates for em dashes. The guide itself stresses these are tendencies, not proof, and that prompts change style.

## Where this tool sits

Three tiers of method, in decreasing accuracy and increasing transparency:

1. Trained classifiers over probe traces (LLMmap, embeddings). Highest accuracy, needs training data per model version, opaque.
2. Trained classifiers over hand signals (TF-IDF logistic regression, gradient boosting over stylometric signals). Still strong, partially interpretable via coefficients or feature importances.
3. Hand-built archetype ranges scored per sample (this tool). Fully interpretable — every score decomposes into named signals with expected ranges — but uncalibrated: profiles were set from the published characterizations, not fitted to corpora.

The tool therefore reports similarity to archetypes, never identification, and the UI says so wherever scores appear.

## Robustness experiment (this repository)

Question: how stable is the tier-3 scorer when the sample is degraded the way real samples arriving from third-party endpoints routinely are (shorter than the demo, stripped of markdown by a wrapper, reordered)?

Method: `scripts/research-experiment.mjs` runs the shipped scorer (`src/lib/fingerprint.js`) over eight authored demo samples, one per archetype, under four variants each: full text, truncated to the first 40% of characters, markdown stripped (headers, bold markers and list markers removed), and sentences shuffled with a fixed seed. Reproduce with:

```bash
node scripts/research-experiment.mjs
```

Results from the run recorded for v0.1.0 (32 cases):

| Variant | Top-1 correct |
| --- | --- |
| Full text | 8/8 |
| Truncated to 40% | 2/8 |
| Markdown stripped | 6/8 |
| Sentences shuffled | 5/8 |
| Overall | 21/32 (66%) |

Findings, stated plainly:

- **Length is the weakest link.** Truncation breaks six of eight demos, mostly by pushing word counts below archetype ranges while the generic small/local and Mistral profiles absorb the shortfall. Samples under roughly 80 words should be treated as hints, not evidence. This matches the literature direction (more probes and longer traces help monotonically in LLMmap) even though our numbers are self-consistency, not accuracy.
- **The GPT-4-class demo is formatting-dependent.** Stripping markdown or shuffling sentences drops it below Llama class, because its discriminating signals are headers, bold and lists. The idiosyncrasies ablations say real GPT text survives both operations via word choice; our structured demo was authored with thin word-choice signal (no hedging or stance words), so it leans on format. That is a demo limitation worth knowing before trusting a format-only verdict.
- **Reflective and concise demos are robust to everything tested.** Word-level signals (hedging, sentence rhythm, brevity) survive truncation at 40% (still ~80 words), markdown loss (there was little to lose), and shuffling.
- **Near-misses concentrate where the literature predicts.** The largest confusions in case studies (Qwen versus GPT, fine-tuned siblings) are exactly the pairs a range scorer with overlapping ranges will blur, and version drift inside a family (Modelometry's per-version recall spread) is invisible to family-level ranges by construction.

Circularity caveat, required reading: the demo texts were authored to hit their archetypes, so the 8/8 full-text result measures scorer self-consistency, not accuracy against ground-truth model outputs. No live endpoints were queried for this experiment (no API keys in the build environment, and browser CORS makes provenance-unknown sampling unreliable). The literature numbers above are the ground-truth evidence; this experiment only shows where the shipped heuristic is brittle.

## References

- LLMmap: Fingerprinting for Large Language Models (USENIX Security 2025), arXiv:2407.15847 — https://arxiv.org/abs/2407.15847
- Idiosyncrasies in Large Language Models (ICML 2025), PMLR 267 — https://proceedings.mlr.press/v267/sun25z.html
- Probing the Uniquely Identifiable Linguistic Patterns of Conversational AI Agents (ACL Findings 2024) — https://aclanthology.org/2024.findings-acl.274/
- Detecting Stylistic Fingerprints of Large Language Models (2025), arXiv:2503.01659 — https://arxiv.org/abs/2503.01659
- LLMmap code and model zoo — https://github.com/pasquini-dario/LLMmap
- Which AI Wrote This? Writing tells by model family (Fileverity guide, 2026) — https://fileverity.com/en/guides/which-ai-wrote-this-writing-tells-by-model
