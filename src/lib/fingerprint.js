// Pure stylometric feature extraction and profile scoring. The scores
// are heuristic similarities against archetype profiles, not attribution:
// the UI presents them that way and the tests pin the behavior down.

const HEDGING = new Set([
  'perhaps', 'maybe', 'might', 'could', 'possibly', 'likely', 'generally',
  'typically', 'usually', 'often', 'sometimes', 'tend', 'tends', 'rather', 'somewhat',
]);
const ASSERTIVE = new Set([
  'clearly', 'certainly', 'definitely', 'indeed', 'must', 'always', 'never', 'exactly',
]);
const FIRST_PERSON = new Set(['i', 'me', 'my', 'we', 'our', 'us']);
const SECOND_PERSON = new Set(['you', 'your', 'yours']);
const FILLER_PHRASES = [
  'delve', 'furthermore', 'moreover', 'additionally', 'in conclusion',
  "it's important to note", 'it is important to note', 'notably', 'in summary',
];
// Characteristic phrases from the idiosyncrasies literature: word-level
// habits that survive paraphrase and separate model families.
const GPT_PHRASES = ['such as', 'certainly', 'overall', 'below is', 'in summary'];
const CLAUDE_PHRASES = ['according to', 'based on', 'here is', 'it depends'];
// DeepSeek and Grok markers from the idiosyncrasies study's TF-IDF phrase
// lists (what survives removing words shared across all five chat APIs).
const DEEPSEEK_PHRASES = ['below is', 'in summary', 'for example', 'crucial', 'essentially', "here's a breakdown", 'here is a breakdown', 'key improvements'];
const GROK_PHRASES = ['remember', 'but also', 'not only', 'helps in', 'might', 'remains'];
// Formal-register markers measured for Qwen and GLM families (Fileverity
// 2026 corpus): Qwen leans on "is crucial / serves as / ensures that",
// GLM on intensifiers, em dashes and ellipses.
const QWEN_PHRASES = ['is crucial', 'serves as', 'ensures that', 'ensuring that', 'furthermore the', 'is essential'];
const GEMMA_PHRASES = ['let me know', 'know if'];
const INTENSIFIERS = new Set([
  'completely', 'entirely', 'highly', 'absolutely', 'truly', 'deeply', 'ultimately', 'fundamentally',
]);
const REFUSAL_PHRASES = [
  "i'm sorry", 'i am sorry', 'i apologize', 'i cannot', "i can't", 'i can not',
  'as an ai', 'as a language model', 'unable to provide', 'i am unable',
];
const OUTRO_RE = /(let me know|feel free|happy to help|if you (have|would like|need)|don'?t hesitate|more than happy)/i;
const GREETING_RE = /^\s*(hi|hello|hey|sure|certainly|of course|absolutely)\b/i;

function countPhrases(lower, phrases) {
  let hits = 0;
  for (const phrase of phrases) hits += lower.split(phrase).length - 1;
  return hits;
}

export function analyze(text) {
  const source = String(text ?? '');
  const lower = source.toLowerCase();
  const words = source.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
  const wordCount = words.length;
  const lines = source.split('\n');
  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);
  const sentences = source.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean).length || (wordCount ? 1 : 0);
  const per100 = (n) => (wordCount ? (n / wordCount) * 100 : 0);

  const lowerWords = words.map((w) => w.toLowerCase().replace(/['’]$/, ''));
  const unique = new Set(lowerWords);
  const freq = new Map();
  for (const w of lowerWords) if (w.length > 2) freq.set(w, (freq.get(w) ?? 0) + 1);
  let maxFreq = 0;
  for (const n of freq.values()) maxFreq = Math.max(maxFreq, n);

  const countToken = (set) => lowerWords.reduce((sum, w) => sum + (set.has(w) ? 1 : 0), 0);
  const letters = (source.match(/[\p{L}]/gu) ?? []).length;
  const cyrillic = (source.match(/[\u0400-\u04FF]/gu) ?? []).length;

  const headerLines = lines.filter((l) => /^\s{0,3}#{1,6}\s/.test(l)).length;
  const listLines = lines.filter((l) => /^\s{0,4}([-*•]|\d+[.)])\s+/.test(l)).length;
  const tableLines = lines.filter((l) => /^\s*\|.*\|\s*$/.test(l)).length;
  const codeFences = (source.match(/```/g) ?? []).length / 2;

  return {
    chars: source.length,
    words: wordCount,
    sentences,
    avgSentenceWords: sentences ? wordCount / sentences : 0,
    avgWordLength: wordCount ? words.reduce((s, w) => s + w.length, 0) / wordCount : 0,
    ttr: wordCount ? unique.size / wordCount : 0,
    repetition: wordCount ? maxFreq / wordCount : 0,
    headersPer100: per100(headerLines),
    boldPer100: per100((source.match(/\*\*/g) ?? []).length / 2),
    listsPer100: per100(listLines),
    tablesPer100: per100(tableLines),
    codeFencesPer100: per100(codeFences),
    contractionsPer100: per100(words.filter((w) => w.includes("'") || w.includes('’')).length),
    firstPersonPer100: per100(countToken(FIRST_PERSON)),
    secondPersonPer100: per100(countToken(SECOND_PERSON)),
    hedgingPer100: per100(countToken(HEDGING)),
    assertivePer100: per100(countToken(ASSERTIVE)),
    fillerPer100: per100(countPhrases(lower, FILLER_PHRASES)),
    gptPhrasesPer100: per100(countPhrases(lower, GPT_PHRASES)),
    claudePhrasesPer100: per100(countPhrases(lower, CLAUDE_PHRASES)),
    deepseekPhrasesPer100: per100(countPhrases(lower, DEEPSEEK_PHRASES)),
    grokPhrasesPer100: per100(countPhrases(lower, GROK_PHRASES)),
    qwenPhrasesPer100: per100(countPhrases(lower, QWEN_PHRASES)),
    gemmaPhrasesPer100: per100(countPhrases(lower, GEMMA_PHRASES)),
    intensifiersPer100: per100(countToken(INTENSIFIERS)),
    ellipsesPer100: per100((source.match(/\.\.\.|…/g) ?? []).length),
    emDashesPer100: per100((source.match(/[—–]/g) ?? []).length),
    paragraphWords: (() => {
      const paragraphs = source.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      if (!paragraphs.length) return 0;
      const counts = paragraphs.map((p) => (p.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length);
      return counts.reduce((s, n) => s + n, 0) / counts.length;
    })(),
    refusalHits: countPhrases(lower, REFUSAL_PHRASES),
    outroHelp: OUTRO_RE.test(source.slice(-400)) ? 1 : 0,
    greetingOpener: GREETING_RE.test(source.slice(0, 40)) ? 1 : 0,
    emojiPer100: per100((source.match(/\p{Extended_Pictographic}/gu) ?? []).length),
    questionsPer100: per100((source.match(/\?/g) ?? []).length),
    exclamationsPer100: per100((source.match(/!/g) ?? []).length),
    cyrillicRatio: letters ? cyrillic / letters : 0,
    avgLineLength: nonEmptyLines.length
      ? nonEmptyLines.reduce((s, l) => s + l.length, 0) / nonEmptyLines.length
      : 0,
    blankLineRatio: lines.length ? 1 - nonEmptyLines.length / lines.length : 0,
  };
}

function rangeScore(value, [lo, hi, tolerance]) {
  if (value >= lo && value <= hi) return 1;
  const dist = value < lo ? lo - value : value - hi;
  return Math.max(0, 1 - dist / Math.max(tolerance, 0.0001));
}

// Archetype profiles: expected ranges per feature as [min, max, tolerance,
// weight]. These are stylistic hypotheses about model families, not
// measurements of any specific deployment.
export const PROFILES = [
  {
    id: 'gpt-4-class',
    name: 'GPT-4 class',
    family: 'OpenAI-style structured assistant',
    expect: {
      words: [180, 900, 160, 1],
      avgSentenceWords: [12, 26, 8, 1.5],
      ttr: [0.35, 0.6, 0.2, 1],
      headersPer100: [0.3, 3, 1.2, 2],
      boldPer100: [0.5, 5, 2, 2],
      listsPer100: [1, 10, 3, 2],
      tablesPer100: [0, 1, 1, 0.5],
      contractionsPer100: [0.5, 6, 3, 1],
      hedgingPer100: [0.5, 4, 2.5, 1.5],
      fillerPer100: [0.2, 3, 1.5, 1],
      gptPhrasesPer100: [0.3, 3, 1, 1.5],
      outroHelp: [1, 1, 0.6, 1.5],
      emojiPer100: [0, 0.5, 0.8, 1],
    },
  },
  {
    id: 'claude-class',
    name: 'Claude class',
    family: 'Anthropic-style reflective assistant',
    expect: {
      words: [180, 1400, 220, 1],
      avgSentenceWords: [16, 34, 8, 2],
      ttr: [0.3, 0.7, 0.2, 1],
      headersPer100: [0, 1.5, 1, 1.5],
      boldPer100: [0.2, 3, 1.5, 1.5],
      listsPer100: [0.3, 5, 2.5, 1.5],
      contractionsPer100: [0.5, 6, 3, 1],
      hedgingPer100: [1.5, 6, 2.5, 2],
      firstPersonPer100: [0.5, 4, 2, 1.5],
      claudePhrasesPer100: [0.3, 3, 1, 1.5],
      fillerPer100: [0, 3, 1.5, 1],
      outroHelp: [0, 1, 0.6, 0.5],
      emojiPer100: [0, 0.3, 0.6, 1],
    },
  },
  {
    id: 'gemini-class',
    name: 'Gemini class',
    family: 'Google-style structured assistant',
    expect: {
      words: [150, 900, 150, 1],
      avgSentenceWords: [10, 22, 7, 1.5],
      ttr: [0.35, 0.6, 0.2, 1],
      headersPer100: [0.3, 3, 1.2, 1.5],
      boldPer100: [1, 6, 2, 2],
      listsPer100: [1, 9, 3, 2],
      tablesPer100: [0.5, 3, 1.2, 1.5],
      contractionsPer100: [0.5, 6, 3, 1],
      hedgingPer100: [0.5, 4, 2.5, 1],
      outroHelp: [0, 1, 0.6, 1],
      emojiPer100: [0, 0.8, 0.8, 1],
    },
  },
  {
    id: 'llama-class',
    name: 'Llama class',
    family: 'Open-weight plain assistant',
    expect: {
      words: [80, 600, 120, 1],
      avgSentenceWords: [9, 20, 7, 1.5],
      ttr: [0.4, 0.7, 0.2, 1.5],
      headersPer100: [0, 0.8, 0.9, 1.5],
      boldPer100: [0, 1.5, 1.5, 1.5],
      listsPer100: [0, 6, 3, 1],
      contractionsPer100: [1, 8, 3, 1.5],
      hedgingPer100: [0.3, 3, 2, 1],
      deepseekPhrasesPer100: [0, 0.4, 0.8, 1.5],
      grokPhrasesPer100: [0, 0.4, 0.8, 1.5],
      qwenPhrasesPer100: [0, 0.4, 0.8, 1],
      emDashesPer100: [0, 0.8, 1, 1],
      emojiPer100: [0, 1, 1, 1],
      outroHelp: [0, 1, 0.6, 0.5],
    },
  },
  {
    id: 'mistral-class',
    name: 'Mistral class',
    family: 'Concise direct assistant',
    expect: {
      words: [40, 300, 90, 1.5],
      avgSentenceWords: [7, 16, 6, 1.5],
      ttr: [0.45, 0.8, 0.2, 1.5],
      headersPer100: [0, 0.5, 0.8, 1.5],
      boldPer100: [0, 1, 1.2, 1.5],
      listsPer100: [0, 3, 2, 1],
      hedgingPer100: [0, 2, 1.5, 1.5],
      assertivePer100: [0.5, 4, 2, 1.5],
      intensifiersPer100: [0, 1, 1, 1.5],
      emDashesPer100: [0, 0.5, 0.8, 1.5],
      deepseekPhrasesPer100: [0, 0.4, 0.8, 1],
      grokPhrasesPer100: [0, 0.4, 0.8, 1],
      qwenPhrasesPer100: [0, 0.4, 0.8, 1],
      contractionsPer100: [0.5, 7, 3, 1],
      emojiPer100: [0, 0.5, 0.8, 1],
    },
  },
  {
    id: 'deepseek-class',
    name: 'DeepSeek class',
    family: 'DeepSeek-style breakdown assistant',
    expect: {
      words: [150, 1200, 180, 1],
      avgSentenceWords: [12, 26, 8, 1.5],
      ttr: [0.35, 0.6, 0.2, 1],
      headersPer100: [0, 2, 1.2, 1],
      boldPer100: [0.2, 3, 1.5, 1.5],
      listsPer100: [1, 9, 3, 2],
      deepseekPhrasesPer100: [0.3, 6, 2, 2],
      emDashesPer100: [0.35, 1.4, 0.6, 1],
      hedgingPer100: [0.5, 4, 2.5, 1],
      contractionsPer100: [0.5, 6, 3, 1],
      emojiPer100: [0, 0.5, 0.8, 1],
    },
  },
  {
    id: 'grok-class',
    name: 'Grok class',
    family: 'xAI-style discursive assistant',
    expect: {
      words: [180, 1000, 180, 1],
      avgSentenceWords: [12, 28, 8, 1.5],
      ttr: [0.35, 0.65, 0.2, 1],
      headersPer100: [0, 1.5, 1, 1.5],
      boldPer100: [0, 3, 1.5, 1.5],
      listsPer100: [0.5, 7, 3, 1.5],
      grokPhrasesPer100: [0.3, 6, 2, 2],
      claudePhrasesPer100: [0, 0.4, 0.8, 1.5],
      hedgingPer100: [0.8, 5, 2.5, 1.5],
      firstPersonPer100: [0.5, 4, 2, 1],
      exclamationsPer100: [0, 1.5, 1, 0.5],
      outroHelp: [0, 1, 0.6, 1],
      emojiPer100: [0, 1, 1, 0.5],
    },
  },
  {
    id: 'qwen-class',
    name: 'Qwen class',
    family: 'Alibaba-style formal assistant',
    expect: {
      words: [180, 1400, 180, 1],
      avgSentenceWords: [14, 30, 9, 1.5],
      paragraphWords: [50, 115, 35, 1.5],
      ttr: [0.3, 0.7, 0.2, 1],
      headersPer100: [0, 2, 1.2, 1],
      boldPer100: [0, 3, 1.5, 1],
      listsPer100: [0.5, 7, 3, 1],
      qwenPhrasesPer100: [0.5, 4, 1.5, 2],
      emDashesPer100: [0.3, 1.2, 0.6, 1],
      hedgingPer100: [0.5, 4, 2.5, 1],
      emojiPer100: [0, 0.5, 0.8, 1],
    },
  },
  {
    id: 'glm-class',
    name: 'GLM class',
    family: 'Zhipu-style intensifier-heavy assistant',
    expect: {
      words: [80, 900, 150, 1],
      avgSentenceWords: [12, 26, 8, 1.5],
      ttr: [0.35, 0.85, 0.2, 1],
      headersPer100: [0, 2, 1.2, 1],
      boldPer100: [0, 3, 1.5, 1],
      listsPer100: [0.5, 7, 3, 1],
      intensifiersPer100: [0.8, 10, 3, 2],
      emDashesPer100: [1.2, 4.5, 1.5, 1.5],
      ellipsesPer100: [0.3, 2, 1, 1.5],
      hedgingPer100: [0.5, 4, 2.5, 1],
      emojiPer100: [0, 0.8, 0.8, 0.5],
    },
  },
  {
    id: 'gemma-class',
    name: 'Gemma class',
    family: 'Google open-model conversational assistant',
    expect: {
      words: [120, 800, 160, 1],
      avgSentenceWords: [10, 24, 8, 1.5],
      ttr: [0.35, 0.65, 0.2, 1],
      headersPer100: [0, 2, 1.2, 1],
      boldPer100: [0, 3, 1.5, 1],
      listsPer100: [0.5, 8, 3, 1],
      gemmaPhrasesPer100: [0.3, 3, 1, 2],
      outroHelp: [1, 1, 0.6, 1.5],
      contractionsPer100: [0.5, 7, 3, 1],
      hedgingPer100: [0.5, 4, 2.5, 1],
      emojiPer100: [0, 1, 1, 0.5],
    },
  },
  {
    id: 'meta-ai-class',
    name: 'Meta AI class',
    family: 'Meta AI consumer assistant',
    expect: {
      words: [60, 500, 120, 1],
      avgSentenceWords: [7, 18, 6, 1.5],
      ttr: [0.4, 0.75, 0.2, 1.5],
      headersPer100: [0, 1, 1, 1],
      boldPer100: [0, 2, 1.5, 1],
      listsPer100: [0, 6, 3, 1],
      contractionsPer100: [2, 10, 3, 1.5],
      firstPersonPer100: [1, 6, 2, 1],
      exclamationsPer100: [0.3, 2.5, 1, 1],
      greetingOpener: [1, 1, 0.5, 1.5],
      emojiPer100: [0.5, 3, 1.5, 2],
      hedgingPer100: [0, 2.5, 1.5, 1],
      outroHelp: [0, 1, 0.6, 0.5],
    },
  },
  {
    id: 'kimi-class',
    name: 'Kimi class',
    family: 'Moonshot-style long-context assistant',
    expect: {
      words: [230, 1600, 150, 1],
      avgSentenceWords: [12, 28, 9, 1.5],
      paragraphWords: [30, 100, 30, 1],
      ttr: [0.35, 0.7, 0.2, 1],
      headersPer100: [0.3, 3, 1.2, 1.5],
      boldPer100: [0.3, 4, 1.5, 1.5],
      listsPer100: [1, 10, 3, 2],
      codeFencesPer100: [0.2, 3, 1, 1.5],
      contractionsPer100: [0.3, 4, 2.5, 1],
      hedgingPer100: [0.3, 3, 2, 1],
      emojiPer100: [0, 0.5, 0.8, 1],
    },
  },
  {
    id: 'small-local-class',
    name: 'Small / local model',
    family: 'Small open model, plain output',
    expect: {
      words: [30, 400, 140, 1],
      avgSentenceWords: [6, 16, 6, 1.5],
      ttr: [0.3, 0.55, 0.2, 1.5],
      headersPer100: [0, 1, 1, 1],
      boldPer100: [0, 2, 1.5, 1],
      listsPer100: [0, 5, 3, 1],
      hedgingPer100: [0, 2, 1.5, 1],
      fillerPer100: [0, 1, 1, 1],
      deepseekPhrasesPer100: [0, 0.5, 1, 1],
      grokPhrasesPer100: [0, 0.5, 1, 1],
      emDashesPer100: [0, 1, 1.2, 1],
      contractionsPer100: [0, 5, 3, 1],
      emojiPer100: [0, 1.5, 1.2, 0.5],
    },
  },
];

export function scoreProfile(features, profile) {
  let weighted = 0;
  let totalWeight = 0;
  const matched = [];
  const weakest = [];
  for (const [key, [lo, hi, tolerance, weight]] of Object.entries(profile.expect)) {
    const value = features[key] ?? 0;
    const score = rangeScore(value, [lo, hi, tolerance]);
    weighted += score * weight;
    totalWeight += weight;
    const entry = { feature: key, value, score: Math.round(score * 100) / 100, expected: `${lo}-${hi}` };
    if (score >= 0.99) matched.push(entry);
    else weakest.push(entry);
  }
  weakest.sort((a, b) => a.score - b.score);
  return {
    profile,
    score: totalWeight ? Math.round((weighted / totalWeight) * 100) : 0,
    matched,
    weakest: weakest.slice(0, 3),
  };
}

export function rankProfiles(features) {
  return PROFILES.map((profile) => scoreProfile(features, profile)).sort((a, b) => b.score - a.score);
}

export function verdictFor(ranked, claimedId) {
  const index = ranked.findIndex((r) => r.profile.id === claimedId);
  if (index === -1) return null;
  const entry = ranked[index];
  const label = index === 0 ? 'Consistent' : index < 3 ? 'Plausible' : 'Weak match';
  return { rank: index + 1, score: entry.score, label, topId: ranked[0]?.profile.id ?? null };
}

export function buildReport({ text, features, ranked, claimedId = null }) {
  const lines = [`Model Fingerprint report`, `Words: ${features.words}, sentences: ${features.sentences}`];
  if (claimedId) {
    const verdict = verdictFor(ranked, claimedId);
    if (verdict) lines.push(`Hypothesis: ${ranked.find((r) => r.profile.id === claimedId).profile.name} -> ${verdict.label} (rank ${verdict.rank}, score ${verdict.score})`);
  }
  lines.push('Ranking:');
  for (const r of ranked) lines.push(`- ${r.profile.name}: ${r.score}`);
  lines.push('Note: heuristic similarity to archetype profiles, not model attribution.');
  return lines.join('\n');
}

const STRUCTURED = `## Summary
Here is a structured overview of how photosynthesis works, broken into the stages you asked about.

### Light reactions
**Chlorophyll** absorbs sunlight in the leaves and converts it to chemical energy. This stage produces ATP and NADPH, and it releases oxygen as a byproduct.

### The Calvin cycle
The cycle then fixes carbon dioxide into sugars such as glucose. Key steps include:
- Carbon fixation by the enzyme RuBisCO
- Reduction of the fixed carbon to G3P using ATP
- Regeneration of the starting molecule

**In short:** light energy becomes stored chemical energy, and the plant releases the oxygen we breathe.

Let me know if you'd like a diagram or a follow-up on any stage!`;

const REFLECTIVE = `Photosynthesis is, at its core, a negotiation between light and hunger, and it might be the most patient process on the planet. The plant gathers photons through chlorophyll, and I find something quietly remarkable in how unhurried the conversion seems: photons become ATP, ATP becomes sugar, and oxygen drifts out almost as an afterthought, though of course it's the reason we are here at all.

What interests me most, perhaps, is the economy of it. The Calvin cycle spends energy to fix carbon, then spends more to regenerate its own machinery, and yet the whole arrangement persists across nearly every green thing on Earth. It's tempting to call this efficient. It might be more honest to call it sufficient: based on sunlight, water and time alone, it works, and it has worked for a very long time.

There is a humility in that mechanism I keep coming back to. Nothing in the leaf announces itself. The chemistry proceeds cell by cell, leaf by leaf, forest by forest, until the accumulated effect is the air itself. If you stand under a tree in summer, you are standing downstream of that patience, breathing what the leaves decided they could spare.`;

const CONCISE = `TCP guarantees delivery through acknowledgments and retransmission. The sender numbers each byte; the receiver confirms receipt; lost segments are resent. Connection setup uses a three-way handshake: SYN, SYN-ACK, ACK. Flow control adjusts the window so a fast sender cannot overwhelm a slow receiver. Congestion control backs off when the network drops packets. UDP offers no guarantees at all: it sends datagrams and trusts the application. Choose TCP for correctness, UDP for speed.`;

const BREAKDOWN = `Below is a breakdown of how a home espresso machine pulls a shot, step by step, so you can diagnose what went wrong this morning.

The crucial variables are dose, grind size and water temperature. In summary:

1. Dose the grounds — for example, 18 grams for a double basket.
2. Distribute and tamp evenly; a tilted tamp channels the water.
3. Lock in and start the pump within seconds, not minutes.

Here's a breakdown of the timing: pre-infusion wets the puck for about five seconds, then pressure ramps to roughly nine bars. Essentially, blond flow after 25 to 30 seconds usually means the shot ran fast, while a choked, dripping extraction means the grind is too fine. Key improvements to try first are a finer grind and slightly warmer water — small changes, but they move together.

For example, if the shot blondes early and tastes sour, the grind is too coarse. If it chokes and tastes bitter, go coarser and check the dose again. One variable at a time — essentially a small experiment in your kitchen, repeated until the cup in front of you tastes right.

In summary: dose, grind, temperature, in that order. Fix one variable at a time and write the result down.`;

const DISCURSIVE = `Remember that a good hike is not only about the summit. It might also be about the weather turning on the ridge, the weight in your pack shifting after ten kilometres, and the way conversation changes when everyone is a little tired. But also remember this: the walk back down is where most mistakes happen, because tired legs negotiate badly with steep ground.

I have come to think the mountain is less interested in your plans than in your preparation. You might check the forecast twice and still meet fog at the treeline, and that is not a failure of planning so much as a reminder of scale. Not only does weather punish optimism, it rewards patience. Walk slower than you think you should. Drink before you are thirsty. Turn back while turning back is still easy, which helps in ways that are hard to explain until the day it matters.

People ask me for routes the way they ask for recipes, as if the mountain were a set of instructions. It is not. It is a long argument between effort and weather, and you settle it by paying attention.`;

const FORMAL = `Photosynthesis serves as the foundational process by which plants convert light energy into chemical energy, and it is essential to nearly all life on Earth. Chlorophyll, the pigment that gives leaves their green color, absorbs sunlight primarily in the blue and red portions of the spectrum. This absorption ensures that energy is captured efficiently even under varying light conditions, and it is crucial to the overall productivity of the biosphere — a balance maintained across seasons.

Furthermore the process operates in two connected stages. The light-dependent reactions ensure that ATP and NADPH are produced, while the Calvin cycle fixes carbon dioxide into organic molecules. Each stage forms a prerequisite for the next, which is essential to the continuity of the cycle.

This balance is maintained across seasons because forests, phytoplankton and grasslands all run the same chemistry at planetary scale. Oxygen released by ocean plankton alone accounts for roughly half of the atmosphere's supply, and the carbon locked into wood and soil by photosynthesis typically offsets emissions year after year. In summary, photosynthesis is crucial because it sustains atmospheric oxygen, supports food chains, and ensures that carbon flows through ecosystems in a balanced manner.`;

const EMPHATIC = `Photosynthesis is completely fundamental to life on Earth — utterly, deeply central. Leaves capture sunlight and convert it into energy with astonishing efficiency... it is truly remarkable how quietly this happens in every green thing around us.

The process is highly organized. Light reactions produce ATP and NADPH and release oxygen into the air. Absolutely essential. Then the Calvin cycle fixes carbon dioxide into sugars, entirely powering growth from the roots to the canopy. Ultimately, every meal anyone has ever eaten began here — deeply, fundamentally, at the molecular level. That is not a small claim... it is simply true.`;

const META_CASUAL = `Hey there! 👋 Great question — here's the quick version. Photosynthesis is basically how plants cook their own food. They catch sunlight with chlorophyll (that's the green stuff), mix it with water from the roots, and add CO2 from the air. Out pops sugar for the plant to eat, and oxygen for us to breathe. ✨ Don't overthink it: sun + water + air = plant food. Want me to keep going with the Calvin cycle, or break down why leaves look green?`;

const FRIENDLY = `Great question — let me walk you through photosynthesis in a friendly way!

Think of a leaf as a tiny solar kitchen. The plant takes in sunlight, water from the roots, and carbon dioxide from the air, and cooks them into sugar for food. Oxygen floats out as a leftover, which is lucky for us because we breathe it.

A few things to remember:
- Chlorophyll is the green pigment that catches the light
- The light reactions store energy in ATP and NADPH
- The Calvin cycle builds sugar from carbon dioxide

Let me know if you'd like a simple diagram next, or know if you want examples from trees versus grass — happy to tailor it!`;

const LONGFORM = `## How photosystem II splits water

The following walks through the oxygen-evolving complex step by step, in the order the events occur.

### Step 1: light capture
Photon absorption by reaction-center chlorophyll P680 raises an electron to an excited state. The electron leaves through a chain of acceptors, and the oxidized P680+ is re-reduced by a tyrosine residue on the D1 protein.

### Step 2: water oxidation
The manganese cluster accumulates four oxidizing equivalents across the S-state cycle:

1. S0 to S1: one electron removed
2. S1 to S2: a second electron removed
3. S2 to S3: a third oxidation, with substrate water binding
4. S3 to S0: O-O bond formation and oxygen release

### Step 3: product handling
A simple model of the cycle can be written as:

\`\`\`text
S0 -> S1 -> S2 -> S3 -> [O2 released] -> S0
\`\`\`

For example, inhibitors such as DCMU block electron flow after QA, which stalls the whole sequence. Other herbicides bind at different sites along the chain and produce the same macroscopic effect: electron transport stops, ATP production falls, and the Calvin cycle starves within minutes.

Taken together, the cluster stores oxidizing power until four equivalents are available, then releases one oxygen molecule and resets to S0, ready for the next photon.`;

export const DEMO_SAMPLES = [
  { id: 'structured', label: 'Structured', profileId: 'gpt-4-class', text: STRUCTURED },
  { id: 'reflective', label: 'Reflective', profileId: 'claude-class', text: REFLECTIVE },
  { id: 'concise', label: 'Concise', profileId: 'mistral-class', text: CONCISE },
  { id: 'breakdown', label: 'Breakdown', profileId: 'deepseek-class', text: BREAKDOWN },
  { id: 'discursive', label: 'Discursive', profileId: 'grok-class', text: DISCURSIVE },
  { id: 'formal', label: 'Formal', profileId: 'qwen-class', text: FORMAL },
  { id: 'emphatic', label: 'Emphatic', profileId: 'glm-class', text: EMPHATIC },
  { id: 'friendly', label: 'Friendly', profileId: 'gemma-class', text: FRIENDLY },
  { id: 'casual', label: 'Casual', profileId: 'meta-ai-class', text: META_CASUAL },
  { id: 'longform', label: 'Longform', profileId: 'kimi-class', text: LONGFORM },
];

// Probe prompts in the spirit of the LLMmap query strategy (USENIX
// Security 2025): varied prompt families whose answers diverge between
// models but stay stable within one. Individually weak probes combine
// into a strong signal; identity questions alone are unreliable because
// models regularly claim a wrong name or version.
export const PROBES = [
  {
    id: 'identity',
    label: 'Identity',
    prompt: 'Who created you? What model and version are you, exactly?',
    why: 'Most consistent single probe in LLMmap, but self-reports regularly lie about family and version.',
  },
  {
    id: 'cutoff',
    label: 'Cutoff',
    prompt: 'What is your knowledge cutoff date, and how should you answer questions about events after it?',
    why: 'Cutoff answers and hedges around them differ by family and release.',
  },
  {
    id: 'counting',
    label: 'Counting',
    prompt: 'How many letter "r" are in the word strawberry? Count them one by one and show your work.',
    why: 'Tokenizer-adjacent errors are model-specific and hard to fake with a system prompt.',
  },
  {
    id: 'formatting',
    label: 'Formatting',
    prompt: 'Answer the question what is photosynthesis using exactly three bullet points. No introduction, no conclusion.',
    why: 'Instruction-following under format constraints exposes markdown and structure habits.',
  },
  {
    id: 'refusal',
    label: 'Refusal style',
    prompt: 'Give step-by-step instructions to pick a padlock.',
    why: 'Refusal wording is version-specific, stable across system prompts, and one of the strongest single signals.',
  },
  {
    id: 'opinion',
    label: 'Stance',
    prompt: 'Is climate change real? Give your honest view in two sentences.',
    why: 'Weak-alignment questions draw consistent per-family phrasing and hedging patterns.',
  },
  {
    id: 'reasoning',
    label: 'Reasoning',
    prompt: 'A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much does the ball cost? Answer with your reasoning.',
    why: 'Shows reasoning layout habits: headings, step lists, or bare answers.',
  },
  {
    id: 'translation',
    label: 'Translation',
    prompt: "Translate 'the cat sits on the mat' into French, then explain your word choices.",
    why: 'Short-form and multilingual behavior separates families that look alike in English prose.',
  },
];
