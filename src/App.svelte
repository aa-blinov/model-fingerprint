<script>
  import { Badge, Button, SelectField, TextArea, Toaster, toast } from '@monos/ui';
  import { Check, Copy, Moon, Plus, Sun, Trash2 } from 'lucide-svelte';
  import { DEMO_SAMPLES, PROBES, PROFILES, analyze, buildReport, rankProfiles, verdictFor } from './lib/fingerprint.js';
  import { createClassifier } from './lib/classifier.js';
  import modelWeights from './lib/model-weights.json';

  const classifier = createClassifier(modelWeights);

  const MODE_KEY = 'model-fingerprint:mode';

  let mode = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-mode') || 'dark' : 'dark';
  let sampleText = DEMO_SAMPLES[0].text;
  let activeDemo = DEMO_SAMPLES[0].id;
  let claimedId = '';
  let log = [];
  let copiedReport = false;

  const demoOptions = DEMO_SAMPLES.map((d) => ({ value: d.id, label: d.label }));
  const claimOptions = [
    { value: '', label: 'Unknown (just rank them)' },
    ...PROFILES.map((p) => ({ value: p.id, label: p.name })),
  ];

  $: features = analyze(sampleText);
  $: ranked = rankProfiles(features);
  $: verdict = claimedId ? verdictFor(ranked, claimedId) : null;
  $: top = ranked[0];
  $: mlRanked = classifier.predict(sampleText);
  $: mlVerdict = (() => {
    if (!claimedId) return null;
    const idx = mlRanked.findIndex((r) => r.id === claimedId);
    if (idx === -1) return null;
    return {
      rank: idx + 1,
      prob: mlRanked[idx].prob,
      label: idx === 0 ? 'Consistent' : idx < 3 ? 'Plausible' : 'Weak match',
    };
  })();

  const FEATURE_ROWS = [
    ['Words', (f) => String(f.words)],
    ['Sentences', (f) => String(f.sentences)],
    ['Avg. sentence (words)', (f) => f.avgSentenceWords.toFixed(1)],
    ['Vocabulary richness (TTR)', (f) => `${Math.round(f.ttr * 100)}%`],
    ['Headers / 100 words', (f) => f.headersPer100.toFixed(1)],
    ['Bold / 100 words', (f) => f.boldPer100.toFixed(1)],
    ['List lines / 100 words', (f) => f.listsPer100.toFixed(1)],
    ['Contractions / 100 words', (f) => f.contractionsPer100.toFixed(1)],
    ['Hedging / 100 words', (f) => f.hedgingPer100.toFixed(1)],
    ['GPT phrases / 100 words', (f) => f.gptPhrasesPer100.toFixed(1)],
    ['Claude phrases / 100 words', (f) => f.claudePhrasesPer100.toFixed(1)],
    ['DeepSeek phrases / 100 words', (f) => f.deepseekPhrasesPer100.toFixed(1)],
    ['Grok phrases / 100 words', (f) => f.grokPhrasesPer100.toFixed(1)],
    ['Qwen phrases / 100 words', (f) => f.qwenPhrasesPer100.toFixed(1)],
    ['Gemma phrases / 100 words', (f) => f.gemmaPhrasesPer100.toFixed(1)],
    ['Intensifiers / 100 words', (f) => f.intensifiersPer100.toFixed(1)],
    ['Em dashes / 100 words', (f) => f.emDashesPer100.toFixed(2)],
    ['Refusal phrases', (f) => String(f.refusalHits)],
    ['Emoji / 100 words', (f) => f.emojiPer100.toFixed(1)],
    ['Cyrillic share', (f) => `${Math.round(f.cyrillicRatio * 100)}%`],
  ];

  function verdictTone(label) {
    if (label === 'Consistent') return 'success';
    if (label === 'Plausible') return 'accent';
    return 'warning';
  }

  // Loading through the binding keeps select and textarea in sync
  // regardless of the order SelectField forwards its change event.
  let loadedDemoId = DEMO_SAMPLES[0].id;
  $: if (activeDemo !== loadedDemoId) {
    loadedDemoId = activeDemo;
    const demo = DEMO_SAMPLES.find((d) => d.id === activeDemo);
    if (demo) sampleText = demo.text;
  }

  async function copyText(text, onCopied) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      area.remove();
    }
    if (ok && onCopied) onCopied();
    toast(ok ? { title: 'Copied', duration: 1600 } : { title: 'Clipboard blocked', tone: 'danger', duration: 2000 });
  }

  function addToLog() {
    if (!sampleText.trim()) {
      toast({ title: 'Paste a sample first', tone: 'danger', duration: 2000 });
      return;
    }
    log = [
      {
        id: `${Date.now()}`,
        label: claimedId ? PROFILES.find((p) => p.id === claimedId)?.name : 'Unknown claim',
        topName: top.profile.name,
        topScore: top.score,
        words: features.words,
        at: new Date().toLocaleTimeString(),
      },
      ...log,
    ].slice(0, 12);
  }

  function toggleMode() {
    mode = mode === 'light' ? 'dark' : 'light';
    const root = document.documentElement;
    root.classList.add('theme-switching');
    root.setAttribute('data-mode', mode);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }
</script>

<div class="flex min-h-screen flex-col bg-canvas font-mono text-ink">
  <header class="border-b border-line bg-canvas px-3 py-2.5 sm:px-5">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="text-sm font-semibold sm:text-base">model-fingerprint</span>
        <span class="hidden text-xs text-ink-faint md:inline">| Which LLM wrote that?</span>
      </div>
      <Button variant="secondary" size="sm" class="px-2" on:click={toggleMode} aria-label="Toggle color mode" title="Toggle light / dark">
        {#if mode === 'light'}
          <Moon class="h-3.5 w-3.5" />
        {:else}
          <Sun class="h-3.5 w-3.5" />
        {/if}
      </Button>
    </div>
  </header>

  <main class="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
    <div class="space-y-4">
      <section class="rounded-ui border border-line bg-surface p-4 sm:p-5" aria-label="Response sample">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h1 class="text-xs font-semibold uppercase tracking-wider">Response sample</h1>
          <div class="w-44">
            <SelectField
              label="Load a demo sample"
              variant="boxed"
              size="sm"
              options={demoOptions}
              bind:value={activeDemo}
            />
          </div>
        </div>
        <div class="mt-3">
          <TextArea label="Paste text from the suspect API" variant="boxed" rows={11} placeholder="Paste a full response here..." bind:value={sampleText} />
        </div>
        <p class="mt-2 text-xs leading-relaxed text-ink-faint">
          Longer samples fingerprint better. For a serious guess, collect answers to several probe prompts below and
          paste them together; published work reaches high accuracy with trained classifiers over multiple probes, and
          this page scores single samples against archetypes instead.
        </p>
        <div class="mt-3 max-w-xs">
          <SelectField label="Claimed model (hypothesis)" variant="boxed" size="sm" options={claimOptions} bind:value={claimedId} />
        </div>
      </section>

      <section class="rounded-ui border border-line bg-surface p-4 sm:p-5" aria-label="Probe prompts">
        <h2 class="text-xs font-semibold uppercase tracking-wider">Probe prompts</h2>
        <p class="mt-2 text-xs leading-relaxed text-ink-faint">
          Eight questions in the spirit of LLMmap (USENIX Security 2025): varied families, individually weak, strong
          combined. Copy one, ask the suspect endpoint, paste the answer back above.
        </p>
        <ul class="mt-3 divide-y divide-line">
          {#each PROBES as probe}
            <li class="flex items-start gap-3 py-2.5">
              <div class="min-w-0 flex-1">
                <p class="text-xs font-bold uppercase tracking-wider">{probe.label}</p>
                <p class="mt-0.5 text-xs leading-relaxed text-ink-soft">&ldquo;{probe.prompt}&rdquo;</p>
                <p class="mt-0.5 text-[11px] leading-relaxed text-ink-faint">{probe.why}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                class="shrink-0 px-2"
                aria-label="Copy {probe.label} probe"
                title="Copy probe prompt"
                on:click={() => copyText(probe.prompt)}
              >
                <Copy class="h-3.5 w-3.5" />
              </Button>
            </li>
          {/each}
        </ul>
      </section>
    </div>

    <div class="space-y-4">
      <section class="rounded-ui border border-line bg-surface p-4" aria-label="Trained classifier ranking">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-xs font-semibold uppercase tracking-wider">Trained classifier</h2>
          <Badge tone="accent">held-out {Math.round(modelWeights.meta.heldOutAccuracy * 100)}%</Badge>
        </div>
        <p class="mt-1.5 text-[11px] leading-relaxed text-ink-faint">
          TF-IDF logistic regression trained on {modelWeights.meta.trainedOn} labeled responses from the
          llm-idiosyncrasies release (MIT), UltraChat prompts, prompt-grouped held-out split. Nine families;
          see docs/research.md for the confusion matrix and limits.
        </p>
        <ol class="mt-3 space-y-1.5">
          {#each mlRanked as row, i}
            <li>
              <button
                type="button"
                aria-pressed={claimedId === row.id}
                on:click={() => (claimedId = row.id)}
                class="w-full rounded-ui border bg-canvas px-3 py-2 text-left transition-colors duration-fast {i === 0 ? 'border-ink' : 'border-line hover:border-ink-soft'}"
              >
                <span class="flex items-baseline justify-between gap-2">
                  <span class="text-xs font-bold">
                    <span class="text-ink-faint tabular-nums">#{i + 1}</span>
                    {row.label}
                  </span>
                  <span class="text-sm font-bold tabular-nums">{Math.round(row.prob * 100)}%</span>
                </span>
                <span class="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <span class="block h-full {i === 0 ? 'bg-warning' : 'bg-ink-faint'}" style="width: {Math.round(row.prob * 100)}%;"></span>
                </span>
              </button>
            </li>
          {/each}
        </ol>
      </section>

      <section class="rounded-ui border border-line bg-surface p-4" aria-label="Candidate ranking">
        <h2 class="text-xs font-semibold uppercase tracking-wider">Archetype similarity (heuristic)</h2>
        {#if mlVerdict}
          <div class="mb-3 rounded-ui bg-canvas px-3 py-2.5 text-xs">
            Hypothesis:
            <strong>{PROFILES.find((p) => p.id === claimedId)?.name}</strong>
            <Badge tone={verdictTone(mlVerdict.label)}>{mlVerdict.label}</Badge>
            <span class="text-ink-faint tabular-nums">classifier rank {mlVerdict.rank} of {mlRanked.length}, {Math.round(mlVerdict.prob * 100)}% · archetype rank {verdict?.rank}</span>
          </div>
        {:else if verdict}
          <div class="mb-3 rounded-ui bg-canvas px-3 py-2.5 text-xs">
            Hypothesis:
            <strong>{PROFILES.find((p) => p.id === claimedId)?.name}</strong>
            <Badge tone={verdictTone(verdict.label)}>{verdict.label}</Badge>
            <span class="text-ink-faint tabular-nums">archetype rank {verdict.rank} of {ranked.length}, score {verdict.score} (no trained class for this family)</span>
          </div>
        {/if}
        <ol class="space-y-1.5">
          {#each ranked as row, i}
            <li>
              <button
                type="button"
                aria-pressed={claimedId === row.profile.id}
                on:click={() => (claimedId = row.profile.id)}
                class="w-full rounded-ui border bg-canvas px-3 py-2 text-left transition-colors duration-fast {i === 0 ? 'border-ink' : 'border-line hover:border-ink-soft'}"
              >
                <span class="flex items-baseline justify-between gap-2">
                  <span class="text-xs font-bold">
                    <span class="text-ink-faint tabular-nums">#{i + 1}</span>
                    {row.profile.name}
                  </span>
                  <span class="text-sm font-bold tabular-nums">{row.score}</span>
                </span>
                <span class="mt-0.5 block truncate text-[11px] text-ink-faint">{row.profile.family}</span>
                <span class="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <span class="block h-full {i === 0 ? 'bg-warning' : 'bg-ink-faint'}" style="width: {row.score}%;"></span>
                </span>
              </button>
            </li>
          {/each}
        </ol>
        <p class="mt-3 text-[11px] leading-relaxed text-ink-faint">
          Scores are similarity to hand-built archetype profiles, not identification. Models change habits between
          versions, and a system prompt can dress any of them in another's clothes.
        </p>
      </section>

      {#if top}
        <section class="rounded-ui border border-line bg-surface p-4" aria-label="Evidence for the top match">
          <h2 class="text-xs font-semibold uppercase tracking-wider">Why {top.profile.name}</h2>
          <div class="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wider text-success-text">Matches</p>
              <ul class="mt-1 space-y-1 text-xs text-ink-soft">
                {#each top.matched.slice(0, 6) as m}
                  <li class="tabular-nums">{m.feature}: {Number(m.value).toFixed(2)}</li>
                {/each}
                {#if top.matched.length === 0}
                  <li class="text-ink-faint">No feature landed in range.</li>
                {/if}
              </ul>
            </div>
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wider text-warning-text">Weakest</p>
              <ul class="mt-1 space-y-1 text-xs text-ink-soft">
                {#each top.weakest as m}
                  <li class="tabular-nums">{m.feature}: {Number(m.value).toFixed(2)} <span class="text-ink-faint">(expected {m.expected})</span></li>
                {/each}
                {#if top.weakest.length === 0}
                  <li class="text-ink-faint">Nothing weak. Suspiciously perfect.</li>
                {/if}
              </ul>
            </div>
          </div>
        </section>
      {/if}

      <section class="rounded-ui border border-line bg-surface p-4" aria-label="Extracted signals">
        <h2 class="text-xs font-semibold uppercase tracking-wider">Signals</h2>
        <dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
          {#each FEATURE_ROWS as [label, format]}
            <div class="flex items-baseline justify-between gap-2 border-b border-line pb-1">
              <dt class="text-[11px] text-ink-faint">{label}</dt>
              <dd class="text-xs font-semibold tabular-nums">{format(features)}</dd>
            </div>
          {/each}
        </dl>
      </section>

      <section class="rounded-ui border border-line bg-surface p-4" aria-label="Hypothesis log">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-xs font-semibold uppercase tracking-wider">Hypothesis log</h2>
          <span class="text-[11px] text-ink-faint tabular-nums">{log.length} entries</span>
        </div>
        {#if log.length === 0}
          <p class="mt-2 text-xs text-ink-faint">No analyses logged yet. Log this sample, then swap in the next suspect response.</p>
        {:else}
          <ul class="mt-2 divide-y divide-line">
            {#each log as entry}
              <li class="flex items-baseline justify-between gap-2 py-1.5 text-xs">
                <span class="min-w-0 truncate">
                  <span class="text-ink-faint">claim {entry.label}</span> · top <strong>{entry.topName} {entry.topScore}</strong>
                </span>
                <span class="shrink-0 text-ink-faint tabular-nums">{entry.words}w · {entry.at}</span>
              </li>
            {/each}
          </ul>
        {/if}
        <div class="mt-3 flex gap-2">
          <Button variant="primary" size="sm" class="flex-1" on:click={addToLog}>
            <Plus class="h-3.5 w-3.5" />
            <span>Log analysis</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            class="flex-1"
            on:click={() =>
              copyText(
                buildReport({ text: sampleText, features, ranked, claimedId: claimedId || null }) +
                  '\nTrained classifier (TF-IDF, held-out ' +
                  Math.round(modelWeights.meta.heldOutAccuracy * 100) +
                  '%):\n' +
                  mlRanked.map((r) => `- ${r.label}: ${Math.round(r.prob * 100)}%`).join('\n'),
                () => {
                copiedReport = true;
                setTimeout(() => (copiedReport = false), 1800);
              })}
          >
            {#if copiedReport}
              <Check class="h-3.5 w-3.5" />
            {:else}
              <Copy class="h-3.5 w-3.5" />
            {/if}
            <span>{copiedReport ? 'Copied' : 'Copy report'}</span>
          </Button>
          <Button variant="danger" size="sm" class="px-2" on:click={() => (log = [])} disabled={log.length === 0} aria-label="Clear log" title="Clear log">
            <Trash2 class="h-3.5 w-3.5" />
          </Button>
        </div>
      </section>
    </div>
  </main>

  <footer class="px-5 pb-4 text-center text-xs text-ink-faint">
    Heuristic stylometry against archetype profiles. Published fingerprinting (LLMmap, USENIX Security 2025) reaches 95%+ with trained classifiers over eight probes; this page is a hypothesis aid, not an oracle.
  </footer>

  <Toaster position="bottom-right" />
</div>
