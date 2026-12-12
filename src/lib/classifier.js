// Inference for the bundled TF-IDF logistic classifier. Training lives in
// scripts/train-classifier.mjs and shares the tokenization exported here,
// so the browser applies exactly the transform the model was trained on.

export function tokenize(text) {
  return String(text ?? '')
    .toLowerCase()
    .match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? [];
}

export function ngramsOf(tokens) {
  const grams = [...tokens];
  for (let i = 0; i + 1 < tokens.length; i += 1) grams.push(`${tokens[i]} ${tokens[i + 1]}`);
  return grams;
}

// Sparse TF-IDF vector for one text against a fixed vocabulary.
// tf is sublinear (1 + log count), vectors are L2-normalized, matching
// the training script exactly.
export function tfidfVector(text, vocabIndex, idf) {
  const grams = ngramsOf(tokenize(text));
  const counts = new Map();
  for (const gram of grams) {
    const idx = vocabIndex.get(gram);
    if (idx === undefined) continue;
    counts.set(idx, (counts.get(idx) ?? 0) + 1);
  }
  const vector = new Map();
  let normSq = 0;
  for (const [idx, count] of counts) {
    const value = (1 + Math.log(count)) * idf[idx];
    vector.set(idx, value);
    normSq += value * value;
  }
  const norm = Math.sqrt(normSq) || 1;
  for (const [idx, value] of vector) vector.set(idx, value / norm);
  return vector;
}

export function createClassifier(weights) {
  const vocabIndex = new Map(weights.vocab.map((term, i) => [term, i]));
  const { classes, labels, idf, weights: matrix, bias } = weights;
  return {
    classes,
    labels,
    predict(text) {
      const vector = tfidfVector(text, vocabIndex, idf);
      const temperature = weights.temperature || 1;
      const scores = classes.map((_, classIdx) => {
        let score = bias[classIdx] ?? 0;
        const row = matrix[classIdx];
        for (const [idx, value] of vector) score += row[idx] * value;
        return score / temperature;
      });
      const max = Math.max(...scores);
      const exps = scores.map((s) => Math.exp(s - max));
      const sum = exps.reduce((a, b) => a + b, 0) || 1;
      return classes
        .map((id, i) => ({ id, label: labels[i], prob: exps[i] / sum, score: scores[i] }))
        .sort((a, b) => b.prob - a.prob);
    },
  };
}
