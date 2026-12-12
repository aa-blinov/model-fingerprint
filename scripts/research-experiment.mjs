// Robustness experiment for the archetype scorer, documented in
// docs/research.md. Run: node scripts/research-experiment.mjs
//
// Each demo sample is written to hit its archetype, so this measures
// scorer self-consistency under perturbation, not accuracy against
// ground-truth model outputs. The literature numbers that do measure
// ground truth are cited in docs/research.md.

import { DEMO_SAMPLES, analyze, rankProfiles } from '../src/lib/fingerprint.js';

function stripMarkdown(text) {
  return text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/^\s{0,4}([-*•]|\d+[.)])\s+/gm, '')
    .replace(/\|/g, ' ');
}

function shuffleSentences(text, seed) {
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  for (let i = parts.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [parts[i], parts[j]] = [parts[j], parts[i]];
  }
  return parts.join(' ');
}

const variants = [
  ['full', (t) => t],
  ['truncated-40%', (t) => t.slice(0, Math.floor(t.length * 0.4))],
  ['markdown-stripped', stripMarkdown],
  ['sentences-shuffled', (t) => shuffleSentences(t, 42)],
];

let correct = 0;
let total = 0;
console.log('| Demo | Variant | Top-1 | Score | Correct |');
console.log('| --- | --- | --- | ---: | :---: |');
for (const demo of DEMO_SAMPLES) {
  for (const [name, apply] of variants) {
    const ranked = rankProfiles(analyze(apply(demo.text)));
    const hit = ranked[0].profile.id === demo.profileId;
    correct += hit ? 1 : 0;
    total += 1;
    console.log(`| ${demo.label} | ${name} | ${ranked[0].profile.id} | ${ranked[0].score} | ${hit ? 'yes' : 'no'} |`);
  }
}
console.log(`\nTop-1 accuracy across perturbations: ${correct}/${total} (${Math.round((correct / total) * 100)}%)`);
