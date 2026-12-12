# Model fingerprint

Paste a response from a suspect endpoint and get a ranked shortlist of probable model archetypes, with the stylistic evidence shown and a claimed-model hypothesis graded against it.

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Live site](https://img.shields.io/badge/live_site-GitHub_Pages-blue)](https://aa-blinov.github.io/model-fingerprint/)

---

## Quick start

Hosted version: <https://aa-blinov.github.io/model-fingerprint/> — it opens on a structured demo sample ranked live. Paste your own sample over it and the ranking follows.

From a clean machine, with Node 20 or newer:

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (usually http://localhost:5173). The production build is `npm run build` into `dist/`, and `npm run preview` serves that build locally.

## What it does

- **Extracts stylometric signals.** Word and sentence counts, average sentence length, vocabulary richness (type-token ratio), markdown habits (headers, bold, lists, tables, code fences), contractions, first/second person rates, hedging and assertive vocabulary, filler and characteristic phrases, refusal wording, greeting openers, help-offer closings, emoji, punctuation rates and script share (for example Cyrillic).
- **Ranks thirteen archetypes.** GPT-4, Claude, Gemini, DeepSeek, Grok, Qwen, GLM, Gemma, Meta AI and Kimi classes, Llama and Mistral classes and small/local models are scored against expected signal ranges, weighted by how discriminating each signal is. The top candidate shows its matched signals and its weakest expectations side by side.
- **Also runs a trained classifier.** A TF-IDF logistic regression fitted on 36,000 labeled responses from the idiosyncrasies release (nine families, prompt-grouped split, temperature-calibrated) scores the same sample with probabilities and a measured 68.7% held-out accuracy. The heuristic and the trained model sit side by side and are labeled as such; see `docs/research.md` for method, confusion and limits.
- **Grades a hypothesis.** Claim a model in the selector (or click its ranking row) and the page grades it Consistent, Plausible or Weak match by rank, so "this endpoint is really Claude" becomes a checkable statement.
- **Ships probe prompts.** Eight copyable questions in the spirit of published fingerprinting research (identity, cutoff, counting, formatting, refusal style, stance, reasoning, translation), each with a note on why it discriminates. Paste several answers back together for a stronger sample.
- **Logs hypotheses.** Record analyses into a session log and copy a plain-text report (signals, ranking, hypothesis verdict) into notes or a ticket.
- **Light and dark themes.** Built from the house `@monos/ui` kit (gruvbox theme), remembered across visits.

## Screenshots

| Sample, ranking and evidence |
| :---: |
| ![Model Fingerprint ranking the structured demo sample with GPT-4 class first](docs/screenshots/main.png) |

## Configuration

There is no config file; the archetypes themselves are the configuration, in `src/lib/fingerprint.js`.

| Option | Default | What it does |
| --- | --- | --- |
| Archetypes | 6 profiles | Expected signal ranges and weights per model family. |
| Demo samples | Structured to Longform (10 texts) | Built-in texts that each rank first for their intended archetype. |
| Probes | 8 prompts | Copyable questions modeled on the LLMmap query families. |
| Verdict thresholds | Rank 1 / top 3 / rest | Consistent, Plausible, or Weak match for a claimed model. |

## How it works

All analysis is a pure module, `src/lib/fingerprint.js`. `analyze()` turns text into a signal vector (lengths, markdown densities per 100 words, pronoun and hedge rates, characteristic phrase counts, refusal hits, opener/outro flags, emoji and script shares). Each archetype profile declares expected ranges with tolerances and weights for a subset of those signals; `scoreProfile` rewards values inside the range and decays outside it, and `rankProfiles` sorts the thirteen scores. `verdictFor` grades a claimed hypothesis by its rank. The UI in `src/App.svelte` (built on `@monos/ui` components) recomputes on every keystroke and shows the matched and weakest signals behind the top score, so a conclusion can be audited signal by signal.

## What the research says

Fingerprinting LLMs from their outputs is established research, with an important caveat about method. LLMmap (USENIX Security 2025) sends eight crafted probe queries and classifies the answers with a trained ML model, reaching 95.3% average accuracy over 42 model versions; three queries already reach about 90%. The same paper warns that asking a model who it is ("banner grabbing") is unreliable on its own: many models claim a wrong name or family, often one they were trained on outputs from. Refusal wording, by contrast, is version-specific and stable under system-prompt changes, making alignment behavior a strong signal.

Independent work agrees on the mechanism. "Idiosyncrasies in Large Language Models" (ICML 2025) reaches 97.1% five-way accuracy with fine-tuned embeddings and 85.5% with a TF-IDF logistic classifier, and finds the signals live mostly in word choice: ChatGPT favors phrases like "such as", "certainly" and "overall", Claude favors "according to" and "based on", and the patterns survive paraphrase and translation. ACL 2024 authorship-attribution work reports weighted F1 around 0.94 using the top linguistic signals per model.

This page implements the honest single-sample version of that idea: hand-built archetype ranges over interpretable signals instead of a trained classifier. Treat scores as similarity to a family style, strongest with several probe answers pasted together, and weakest on very short samples. It is a hypothesis aid, not attribution.

References: [LLMmap (arXiv:2407.15847)](https://arxiv.org/abs/2407.15847), [Idiosyncrasies in Large Language Models (PMLR)](https://proceedings.mlr.press/v267/sun25z.html), [Probing linguistic patterns of conversational agents (ACL Findings 2024)](https://aclanthology.org/2024.findings-acl.274/).

## Development

```bash
npm ci              # bootstrap, from the committed lockfile
npm test            # unit tests for extraction, scoring, verdicts and probes
npm run check       # svelte-check over the Svelte sources
npm run build       # production build into dist/
npm run dev         # local development server
```

Before opening a pull request, also run the house-standard check from the `golden-repo` checkout (see `AGENTS.md`). CI runs the tests, the check and the build on every push and pull request; GitHub Pages deploys `dist/` from `main`.

## License

[MIT](LICENSE), © Alexander Blinov.
