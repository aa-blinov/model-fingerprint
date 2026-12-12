// Trains the bundled TF-IDF logistic classifier on data/corpus.jsonl
// (build it first with scripts/fetch-corpus.py) and writes
// src/lib/model-weights.json. Protocol: prompt-grouped 80/20 split for
// the reported held-out metrics, then a final fit on all data with the
// same recipe. Deterministic: fixed seed, no dependency on wall time.
//
// Usage: node scripts/train-classifier.mjs [corpus path] [output path]

import { readFileSync, writeFileSync } from 'node:fs';
import { tokenize, ngramsOf } from '../src/lib/classifier.js';

const corpusPath = process.argv[2] ?? 'data/corpus.jsonl';
const outputPath = process.argv[3] ?? 'src/lib/model-weights.json';
const EVAL_ONLY = process.argv.includes('--eval-only');
const MAX_VOCAB = Number(process.argv[5]) || 4000;
const MIN_DF = 3;
const EPOCHS = Number(process.argv[4]) || 15;
const LR = 0.6;
const L2 = 0.0005;
const SEED = 42;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function promptHash(prompt) {
  const normalized = prompt.toLowerCase().replace(/\s+/g, ' ').trim();
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 5;
}

const rows = readFileSync(corpusPath, 'utf8')
  .trim()
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line));

const classes = [...new Set(rows.map((r) => r.profileId))].sort();
const labels = classes.map((id) => rows.find((r) => r.profileId === id).label);
const classIndex = new Map(classes.map((id, i) => [id, i]));

const docs = rows.map((row) => ({
  y: classIndex.get(row.profileId),
  prompt: row.prompt,
  grams: ngramsOf(tokenize(row.response)),
}));

// Vocabulary from the full corpus (unsupervised step), capped by document
// frequency with a deterministic tie-break on the term itself.
const df = new Map();
for (const doc of docs) {
  for (const gram of new Set(doc.grams)) df.set(gram, (df.get(gram) ?? 0) + 1);
}
const vocab = [...df.entries()]
  .filter(([, n]) => n >= MIN_DF)
  .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  .slice(0, MAX_VOCAB)
  .map(([term]) => term)
  .sort();
const vocabIndex = new Map(vocab.map((term, i) => [term, i]));
const idf = vocab.map((term) => Math.log((docs.length + 1) / (df.get(term) + 1)) + 1);

function vectorize(doc) {
  const counts = new Map();
  for (const gram of doc.grams) {
    const idx = vocabIndex.get(gram);
    if (idx !== undefined) counts.set(idx, (counts.get(idx) ?? 0) + 1);
  }
  const vec = [];
  let normSq = 0;
  for (const [idx, count] of counts) {
    const value = (1 + Math.log(count)) * idf[idx];
    vec.push([idx, value]);
    normSq += value * value;
  }
  const norm = Math.sqrt(normSq) || 1;
  return vec.map(([idx, value]) => [idx, value / norm]);
}

for (const doc of docs) doc.vec = vectorize(doc);

function train(trainDocs) {
  const weights = classes.map(() => new Float64Array(vocab.length));
  const bias = new Float64Array(classes.length);
  const order = trainDocs.map((_, i) => i);
  const rng = mulberry32(SEED);
  for (let epoch = 0; epoch < EPOCHS; epoch += 1) {
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const lr = LR / (1 + epoch * 0.15);
    for (const di of order) {
      const doc = trainDocs[di];
      const scores = classes.map((_, c) => {
        let s = bias[c];
        for (const [idx, value] of doc.vec) s += weights[c][idx] * value;
        return s;
      });
      const max = Math.max(...scores);
      const exps = scores.map((s) => Math.exp(s - max));
      const sum = exps.reduce((a, b) => a + b, 0);
      for (let c = 0; c < classes.length; c += 1) {
        const grad = exps[c] / sum - (c === doc.y ? 1 : 0);
        bias[c] -= lr * grad;
        const row = weights[c];
        for (const [idx, value] of doc.vec) row[idx] -= lr * (grad * value + L2 * row[idx]);
      }
    }
  }
  return { weights, bias };
}

function predictIdx(model, doc) {
  let best = -1;
  let bestScore = -Infinity;
  model.weights.forEach((row, c) => {
    let s = model.bias[c];
    for (const [idx, value] of doc.vec) s += row[idx] * value;
    if (s > bestScore) {
      bestScore = s;
      best = c;
    }
  });
  return best;
}

function evaluate(model, testDocs) {
  const confusion = classes.map(() => classes.map(() => 0));
  let correct = 0;
  for (const doc of testDocs) {
    const pred = predictIdx(model, doc);
    confusion[doc.y][pred] += 1;
    if (pred === doc.y) correct += 1;
  }
  return { accuracy: correct / testDocs.length, confusion };
}

// Prompt-grouped split: a prompt hash decides the fold, so the same
// prompt answered by different models never straddles train and test.
const trainDocs = docs.filter((d) => promptHash(d.prompt) !== 4);
const testDocs = docs.filter((d) => promptHash(d.prompt) === 4);
const evalModel = train(trainDocs);
const { accuracy, confusion } = evaluate(evalModel, testDocs);

// Temperature scaling fitted on the held-out logits: one scalar that
// softens (or sharpens) the softmax without changing any ranking.
function logitsFor(model, doc) {
  return model.weights.map((row, c) => {
    let s = model.bias[c];
    for (const [idx, value] of doc.vec) s += row[idx] * value;
    return s;
  });
}
function probsFor(logits, temperature) {
  const scaled = logits.map((s) => s / temperature);
  const max = Math.max(...scaled);
  const exps = scaled.map((s) => Math.exp(s - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}
function nllAndECE(temperature) {
  let nll = 0;
  const bins = Array.from({ length: 10 }, () => ({ count: 0, correct: 0, confSum: 0 }));
  testDocs.forEach((doc, i) => {
    const probs = probsFor(testLogits[i], temperature);
    nll -= Math.log(Math.max(probs[doc.y], 1e-12));
    const pred = probs.indexOf(Math.max(...probs));
    const bin = bins[Math.min(9, Math.floor(probs[pred] * 10))];
    bin.count += 1;
    bin.correct += pred === doc.y ? 1 : 0;
    bin.confSum += probs[pred];
  });
  let ece = 0;
  for (const bin of bins) {
    if (!bin.count) continue;
    ece += (bin.count / testDocs.length) * Math.abs(bin.correct / bin.count - bin.confSum / bin.count);
  }
  return { nll, ece };
}
const testLogits = testDocs.map((d) => logitsFor(evalModel, d));
let temperature = 1;
let bestNll = Infinity;
for (let t = 0.5; t <= 3.0001; t += 0.1) {
  const { nll } = nllAndECE(Number(t.toFixed(1)));
  if (nll < bestNll) {
    bestNll = nll;
    temperature = Number(t.toFixed(1));
  }
}
const eceBefore = nllAndECE(1).ece;
const eceAfter = nllAndECE(temperature).ece;
console.log(`temperature=${temperature} ECE ${eceBefore.toFixed(4)} -> ${eceAfter.toFixed(4)}`);

console.log(`classes=${classes.length} vocab=${vocab.length} train=${trainDocs.length} test=${testDocs.length}`);
console.log(`held-out accuracy: ${(accuracy * 100).toFixed(1)}%`);
classes.forEach((id, i) => {
  const rowTotal = confusion[i].reduce((a, b) => a + b, 0);
  console.log(`${labels[i]}: recall ${(confusion[i][i] / rowTotal * 100).toFixed(1)}%  confusion=${JSON.stringify(confusion[i])}`);
});

if (EVAL_ONLY) {
  console.log('eval-only: weights file not written');
  process.exit(0);
}
const finalModel = train(docs);
const round4 = (n) => Math.round(n * 10000) / 10000;
const weightsOut = {
  classes,
  labels,
  vocab,
  idf: idf.map(round4),
  weights: finalModel.weights.map((row) => [...row].map(round4)),
  bias: [...finalModel.bias].map(round4),
  temperature,
  meta: {
    trainedOn: docs.length,
    heldOutAccuracy: Math.round(accuracy * 1000) / 1000,
    testSize: testDocs.length,
    heldOutECE: Math.round(eceBefore * 10000) / 10000,
    heldOutECECalibrated: Math.round(eceAfter * 10000) / 10000,
    source: 'locuslab/llm-idiosyncrasies pre-generated responses (MIT), UltraChat prompts, stride-sampled 4000 per class',
    recipe: `TF-IDF (uni+bigram, sublinear, L2) + multinomial logistic regression, ${EPOCHS} epochs SGD, prompt-grouped split, temperature scaling fitted on held-out logits`,
  },
};
writeFileSync(outputPath, JSON.stringify(weightsOut) + '\n');
console.log(`wrote ${outputPath} (${(JSON.stringify(weightsOut).length / 1024).toFixed(0)} KB)`);
