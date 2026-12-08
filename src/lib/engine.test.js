import test from 'node:test';
import assert from 'node:assert/strict';
import { runAnalysis, reconcileReply, buildOutputs, contra, findIn } from './engine.js';
import { SPECIMENS } from './samples.js';

test('vague request: gaps are Missing, vague terms Unclear, quotes verbatim', async () => {
  const R = await runAnalysis(SPECIMENS[0].request, null);
  const missing = R.items.filter((i) => i.label === 'Missing').map((i) => i.text);
  assert.ok(missing.includes('Payment gateway') && missing.includes('Number of pages'));
  assert.equal(R.items.filter((i) => i.label === 'Unclear').length, 2);
  R.items.filter((i) => i.quote).forEach((i) => assert.ok(findIn(R.text, i.quote)));
});
test('stated details are not marked Missing', async () => {
  const R = await runAnalysis('Build a website with 6 pages. Payment via Razorpay with UPI and cards, login with email and Google. By 20 December. Budget $500. We will provide the logo and photos.', null);
  const missing = R.items.filter((i) => i.label === 'Missing').map((i) => i.text);
  assert.deepEqual(missing.sort(), ['Currency and refunds', 'Definition of done']);
});
test('contradictions detected', () => {
  assert.equal(contra('Only Android. Must work on both Android and iOS.').length, 1);
  assert.equal(contra('No login needed, but add user login with Google.').length, 1);
});
test('reply reconciler resolves items, logs changes, flags scope creep', async () => {
  const R = await runAnalysis(SPECIMENS[0].request, null);
  const R2 = await reconcileReply(R, SPECIMENS[0].reply + ' Also add an admin dashboard.', null);
  assert.ok(R2.items.some((i) => i.label === 'Confirmed' && i.source === 'client reply'));
  assert.ok(R2.changes.length > 0 && R2.items.some((i) => /New request in reply/.test(i.text)));
  assert.equal(R.changes.length, 0, 'original review is not mutated');
  assert.match(buildOutputs(R2).brief, /REQ-001/);
});
