// Pure stylometric feature extraction and profile scoring. The scores
// are heuristic similarities against archetype profiles, not attribution:
// the UI presents them that way and the tests pin the behavior down.

const HEDGING = new Set([
  'perhaps', 'maybe', 'might', 'could', 'possibly', 'likely', 'generally',
  'typically', 'often', 'sometimes', 'tend', 'tends', 'rather', 'somewhat',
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
      contractionsPer100: [0.5, 7, 3, 1],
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

const REFLECTIVE = `Photosynthesis is, at its core, a negotiation between light and hunger, and it might be the most patient process on the planet. The plant gathers photons through chlorophyll, and I find something quietly remarkable in how unhurried the conversion seems: photons become ATP, ATP becomes sugar, and oxygen drifts out almost as an afterthought, though of course it is the reason we are here at all.

What interests me most, perhaps, is the economy of it. The Calvin cycle spends energy to fix carbon, then spends more to regenerate its own machinery, and yet the whole arrangement persists across nearly every green thing on Earth. It is tempting to call this efficient. It might be more honest to call it sufficient: based on sunlight, water and time alone, it works, and it has worked for a very long time.

There is a humility in that mechanism I keep coming back to. Nothing in the leaf announces itself. The chemistry proceeds cell by cell, leaf by leaf, forest by forest, until the accumulated effect is the air itself. If you stand under a tree in summer, you are standing downstream of that patience, breathing what the leaves decided they could spare.`;

const CONCISE = `TCP guarantees delivery through acknowledgments and retransmission. The sender numbers each byte; the receiver confirms receipt; lost segments are resent. Connection setup uses a three-way handshake: SYN, SYN-ACK, ACK. Flow control adjusts the window so a fast sender cannot overwhelm a slow receiver. Congestion control backs off when the network drops packets. UDP offers no guarantees at all: it sends datagrams and trusts the application. Choose TCP for correctness, UDP for speed.`;

export const DEMO_SAMPLES = [
  { id: 'structured', label: 'Structured', profileId: 'gpt-4-class', text: STRUCTURED },
  { id: 'reflective', label: 'Reflective', profileId: 'claude-class', text: REFLECTIVE },
  { id: 'concise', label: 'Concise', profileId: 'mistral-class', text: CONCISE },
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
