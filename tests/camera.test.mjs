import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canCollect, collectorEnabled, createSample, frameFromResult, usableClip } from '../web/camera/capture.js';

const signer = 'bcae3413-d58a-4768-afa0-10dfb0d91f1a';
const sampleId = '0887584c-4ee4-467e-945f-9c64508c092a';
const allowed = { local: true, adult: true, training: true, export: true, signer, label: 'help' };
// In-memory geometry sentinels for schema assertions only. Never saved or used for training.
const points = Array.from({ length: 21 }, (_, i) => ({ x: .5 + i / 100, y: .5, z: 0, visibility: 1 }));
const result = { landmarks: [points], handedness: [[{ categoryName: 'Left', score: 1 }]], rawVideo: 'discard' };
const frames = Array.from({ length: 22 }, (_, i) => frameFromResult(result, i * 80));

test('research tools require an explicit loopback URL', () => {
  for (const url of ['http://localhost/?collect=1', 'https://127.0.0.1:8443/?collect=1', 'http://[::1]/?collect=1']) {
    assert.equal(collectorEnabled(new URL(url)), true);
  }
  for (const url of ['http://localhost/', 'file:///index.html?collect=1', 'https://127.0.0.1.example/?collect=1', 'https://school.example/?collect=1', 'https://localhost.school/?collect=1']) {
    assert.equal(collectorEnabled(new URL(url)), false);
  }
});

test('a missing consent, pseudonym, or allowlisted label blocks export', () => {
  assert.equal(canCollect(allowed), true);
  for (const field of ['adult', 'local', 'training', 'export']) {
    for (const value of [false, null, undefined, 'true', 1]) {
      const gate = { ...allowed, [field]: value };
      assert.equal(canCollect(gate), false);
      assert.equal(createSample(gate, sampleId, frames), null);
    }
  }
  for (const bad of [{ signer: 'a name' }, { label: '' }, { label: '__proto__' }]) {
    assert.equal(canCollect({ ...allowed, ...bad }), false);
  }
});

test('export includes only hand geometry and pseudonymous research metadata', () => {
  const sample = createSample({ ...allowed, name: 'discard', age: 22 }, sampleId, frames);
  assert.deepEqual(Object.keys(sample).sort(), ['consent','frames','label','sample_id','schema_version','signer_id']);
  assert.deepEqual(Object.keys(sample.frames[0]).sort(), ['left','right','t_ms']);
  assert.deepEqual(sample.frames[0].left[0], [.5, .5, 0]);
  assert.equal(sample.frames[0].right, null);
  assert.equal(createSample(allowed, '../bad', frames), null);
  assert.equal(createSample(allowed, signer, frames), null);
});

test('frames reject non-finite or incomplete tracks and keep best slot for duplicate hands', () => {
  const empty = { t_ms: 0, left: null, right: null };
  for (const pts of [points.slice(1), [{ x: Infinity, y: 1, z: 1 }, ...points.slice(1)]]) {
    assert.deepEqual(frameFromResult({ ...result, landmarks: [pts] }, 0), empty);
  }
  assert.deepEqual(frameFromResult({ ...result, handedness: [] }, 0), empty);
  const duplicate = frameFromResult({ landmarks: [points, points.map(p => ({ ...p, x: 1 }))],
    handedness: [[{ categoryName: 'Left', score: 1 }],[{ categoryName: 'Left', score: .1 }]] }, 0);
  assert.deepEqual(duplicate.left[0], [.5, .5, 0]);
});

test('empty, sparse, repeated-time and interrupted clips require another attempt', () => {
  assert.equal(usableClip(frames), true);
  assert.equal(usableClip([]), false);
  const blank = frames.map(frame => ({ ...frame, left: null }));
  assert.equal(usableClip(blank), false);
  assert.equal(usableClip([...frames.slice(0, 8), ...blank.slice(8)]), false);
  assert.equal(usableClip([...frames.slice(0, 12), { ...frames[12], t_ms: frames[11].t_ms }]), false);
  assert.equal(usableClip([...frames, { ...frames.at(-1), t_ms: frames.at(-1).t_ms + 501 }]), false);
});
