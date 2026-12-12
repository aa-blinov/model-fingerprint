// Unit tests for feature extraction, profile scoring and probe data.
// Run with plain Node: node tests/model-fingerprint.test.mjs

import assert from 'node:assert/strict';
import {
  analyze,
  rankProfiles,
  verdictFor,
  buildReport,
  PROFILES,
  DEMO_SAMPLES,
  PROBES,
} from '../src/lib/fingerprint.js';
import { createClassifier } from '../src/lib/classifier.js';
import modelWeights from '../src/lib/model-weights.json' with { type: 'json' };

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

check('analyze counts words, sentences and markdown structure', () => {
  const text = '# Title\n\nHello **world**, this is fine.\n\n- one\n- two\n\nDon\'t worry.';
  const f = analyze(text);
  assert.equal(f.words, 10);
  assert.equal(f.sentences, 2);
  assert.equal(f.headersPer100 >= 10, true);
  assert.ok(f.boldPer100 > 5);
  assert.ok(f.listsPer100 > 10);
  assert.equal(f.contractionsPer100 > 5, true);
});

check('analyze detects refusal phrasing and greetings', () => {
  const refusal = analyze("I'm sorry, but I cannot provide that. As an AI language model, I must refuse.");
  assert.ok(refusal.refusalHits >= 3, `refusalHits=${refusal.refusalHits}`);
  const friendly = analyze('Sure! Here is the answer you asked for.');
  assert.equal(friendly.greetingOpener, 1);
  assert.equal(friendly.exclamationsPer100 > 0, true);
});

check('analyze handles other scripts and empty input', () => {
  const ru = analyze('В лесу родилась ёлочка, зимой и летом стройная была.');
  assert.ok(ru.cyrillicRatio > 0.8, `cyrillic ${ru.cyrillicRatio}`);
  const empty = analyze('');
  assert.equal(empty.words, 0);
  assert.equal(empty.ttr, 0);
  const ranked = rankProfiles(empty);
  assert.equal(ranked.length, PROFILES.length);
  assert.ok(ranked.every((r) => Number.isFinite(r.score)));
});

check('characteristic phrases separate the demo samples', () => {
  const structured = analyze(DEMO_SAMPLES.find((s) => s.id === 'structured').text);
  const reflective = analyze(DEMO_SAMPLES.find((s) => s.id === 'reflective').text);
  assert.ok(structured.gptPhrasesPer100 >= 0.3, `gpt phrases ${structured.gptPhrasesPer100}`);
  assert.ok(reflective.claudePhrasesPer100 >= 0.3, `claude phrases ${reflective.claudePhrasesPer100}`);
});

check('demo samples rank their intended archetype first', () => {
  for (const demo of DEMO_SAMPLES) {
    const ranked = rankProfiles(analyze(demo.text));
    assert.equal(ranked[0].profile.id, demo.profileId, `${demo.id} -> ${ranked[0].profile.id} (${ranked[0].score})`);
    assert.ok(ranked[0].score > ranked[1].score, `${demo.id} wins outright`);
  }
});

check('verdictFor grades a claimed hypothesis by rank', () => {
  const ranked = rankProfiles(analyze(DEMO_SAMPLES[0].text));
  assert.deepEqual(
    { rank: verdictFor(ranked, 'gpt-4-class').rank, label: verdictFor(ranked, 'gpt-4-class').label },
    { rank: 1, label: 'Consistent' },
  );
  const last = ranked[ranked.length - 1].profile.id;
  assert.equal(verdictFor(ranked, last).label, 'Weak match');
  assert.equal(verdictFor(ranked, 'nope'), null);
});

check('probes cover distinct research families', () => {
  assert.ok(PROBES.length >= 6);
  assert.equal(new Set(PROBES.map((p) => p.id)).size, PROBES.length);
  for (const probe of PROBES) {
    assert.ok(probe.prompt.length > 10);
    assert.ok(probe.why.length > 20);
  }
});

check('buildReport carries ranking, hypothesis and the caveat', () => {
  const features = analyze(DEMO_SAMPLES[0].text);
  const ranked = rankProfiles(features);
  const report = buildReport({ text: DEMO_SAMPLES[0].text, features, ranked, claimedId: 'gpt-4-class' });
  assert.match(report, /Model Fingerprint report/);
  assert.match(report, /Hypothesis: GPT-4 class -> Consistent/);
  assert.match(report, /not model attribution/);
});

check('the bundled classifier is well-formed', () => {
  assert.equal(modelWeights.classes.length, 9);
  assert.equal(modelWeights.weights.length, 9);
  assert.ok(modelWeights.vocab.length >= 1000);
  assert.equal(modelWeights.weights[0].length, modelWeights.vocab.length);
  assert.ok(modelWeights.meta.heldOutAccuracy > 0.3, `held-out ${modelWeights.meta.heldOutAccuracy}`);
  assert.ok(modelWeights.meta.trainedOn >= 2000);
});

check('the classifier returns a probability distribution', () => {
  const classifier = createClassifier(modelWeights);
  const ranked = classifier.predict(DEMO_SAMPLES[0].text);
  assert.equal(ranked.length, 9);
  const total = ranked.reduce((s, r) => s + r.prob, 0);
  assert.ok(Math.abs(total - 1) < 1e-6, `probabilities sum to ${total}`);
  assert.ok(ranked[0].prob >= ranked[1].prob);
  const empty = classifier.predict('');
  assert.ok(Math.abs(empty.reduce((s, r) => s + r.prob, 0) - 1) < 1e-6);
});

console.log(`\nAll ${passed} checks passed.`);
