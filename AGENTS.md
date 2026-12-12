# AGENTS.md — agent context for `model-fingerprint`

Model Fingerprint is a research tool: paste an LLM response sample, extract stylometric signals, and rank thirteen model-family archetypes by similarity, with matched and weakest signals shown. It also ships probe prompts modeled on LLMmap (USENIX Security 2025) and grades a claimed model hypothesis by rank. Scores are heuristic similarity, never identification.

## Run / build / test

```bash
npm ci                            # install from the committed lockfile (Node >= 20)
npm run dev                       # Vite dev server
npm test                          # node tests/model-fingerprint.test.mjs
npm run check                     # svelte-check over src/**/*.svelte
npm run build                     # production build into dist/
npm run preview                   # serve the production build locally
python ../golden-repo/scripts/housecheck.py --strict .   # house standard check
```

On this machine the sibling `golden-repo` directory is empty and the standard lives in `../_ref/golden-repo`, so the local command is `python ../_ref/golden-repo/scripts/housecheck.py --strict .`. In CI the pinned `house-style` workflow runs the same checker from `aa-blinov/golden-repo`.

## Where things live

| Path | What it is |
| --- | --- |
| `src/lib/fingerprint.js` | Pure signal extraction (`analyze`), archetype profiles, range scoring, ranking, hypothesis verdicts, report builder, demo samples and probe prompts. No DOM. |
| `src/lib/classifier.js` | Browser inference for the bundled TF-IDF logistic classifier (tokenize, TF-IDF transform, softmax). Pure. |
| `src/lib/model-weights.json` | Generated weights from `scripts/train-classifier.mjs`. Do not hand-edit; retrain instead. |
| `scripts/fetch-corpus.py` / `scripts/train-classifier.mjs` | Download the labeled corpus (git-ignored `data/`) and refit the classifier with a prompt-grouped held-out evaluation. |
| `src/App.svelte` | The interface on `@monos/ui`: sample editor, demo loader, claim selector, ranked candidates with bars, evidence lists, signals grid, probe list, hypothesis log. |
| `src/app.css` | Kit styles import plus Tailwind directives and the theme-switch guard. |
| `src/main.js` | Mounts `App.svelte`. Nothing else. |
| `tests/model-fingerprint.test.mjs` | Plain-Node unit tests for extraction, ranking of the demo samples, verdicts and report shape. |

## Commands

- `npm run dev` starts the Vite dev server.
- `npm test` runs the unit tests directly with Node, no bundling.
- `npm run check` runs `svelte-check`.
- `npm run build` produces the production bundle in `dist/` for GitHub Pages.

## Traps

- **Similarity is not identification, and the UI must keep saying so.** LLMmap reaches 95.3% over 42 versions with a trained classifier over eight crafted probes; this page scores hand-built archetype ranges over a single sample. Any copy or refactor that presents scores as probabilities or verdicts as proof breaks the product's honesty contract.
- **Self-identification is the weakest signal we ship.** Models routinely claim the wrong family or version (LLMmap documents this extensively, including models trained on OpenAI outputs identifying as OpenAI). The identity probe stays in the set because its answers still discriminate, never because the claim is believed.
- **Demo samples are load-bearing tests.** Each demo text is tuned to rank its intended archetype first, and a unit test asserts exactly that. Editing a demo or a profile range without rerunning the ranking test will silently invert a demo.
- **signals are per-100-words rates.** Length-normalized rates are what make a 60-word and a 600-word sample comparable. Raw counts belong in the signals panel for transparency, not in profile ranges.
- **Refusal and hedging phrases are evidence, not filler.** The refusal lexicon and characteristic phrase sets (`such as`/`certainly` versus `according to`/`based on`) come from published idiosyncrasy findings; extending them casually shifts rankings. Add phrases with a source or a test.
- **`@monos/ui` is pinned to a commit**, deliberately: `"@monos/ui": "github:aa-blinov/monos-ui#78158dc01b46833d3f8b56b0922babf1985eaf91"` (the 2.1.0 tree the siblings were built against). Unpinned, CI's npm re-resolves git-head metadata and upstream's newer dev tree (tailwind v4 in devDependencies against a `^3.4.0` peer) fails `npm ci` with ERESOLVE. Bump the pin deliberately, with a build and CI run to prove it. Locally, install with `npm install --allow-git all` if your npm refuses git dependencies.
- **Samples never leave the page.** No fetch, no storage beyond the session log in memory, no probe execution against endpoints. The day this page calls a suspect API directly, the privacy story in `PRODUCT.md` must be rewritten first.

## Style / safety rails

- **Comments explain *why*, never *what*.**
- **No emojis**, in any file. The house style bans them and the checker fails the build. (Emoji density in an analyzed sample is still measured; that is data, not decoration.)
- **Keep `src/lib/fingerprint.js` DOM-free** so `npm test` runs under plain Node.
- **Weights are generated, never edited.** `src/lib/model-weights.json` comes from `scripts/train-classifier.mjs` over the corpus from `scripts/fetch-corpus.py`; changing vocabulary or epochs changes held-out accuracy, so rerun the trainer and record the new number in `docs/research.md` in the same commit.
- **Profile edits are measurement changes.** Note range or phrase changes in the changelog with the reason; verdicts already pasted into tickets do not update themselves.
