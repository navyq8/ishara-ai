import { describe } from '../recognition/runtime.js';

// Only these fields can enter an export. Raw media never enters this module.
const LABELS = new Set(['next', 'repeat', 'help', 'other']);
const UUID4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export function collectorEnabled(url) {
  return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname) &&
    ['http:', 'https:'].includes(url.protocol) && url.searchParams.get('collect') === '1';
}

export function canCollect(gate) {
  return gate.local === true && gate.adult === true && gate.training === true &&
    gate.export === true && UUID4.test(gate.signer) && LABELS.has(gate.label);
}

export function frameFromResult(result, t_ms) {
  const frame = { t_ms, left: null, right: null };
  const scores = {};
  for (const [index, points] of result.landmarks.entries()) {
    const category = result.handedness[index]?.[0];
    const side = category?.categoryName?.toLowerCase();
    if (!['left', 'right'].includes(side) || points.length !== 21) continue;
    if (scores[side] !== undefined && scores[side] >= category.score) continue;
    const coords = points.map(({ x, y, z }) => [x, y, z]);
    if (coords.some(point => point.some(n => !Number.isFinite(n) || Math.abs(n) > 4))) continue;
    scores[side] = category.score;
    frame[side] = coords.map(point => point.map(n => Math.round(n * 100000) / 100000));
  }
  return frame;
}

export function usableClip(frames) {
  // Use the exact training feature contract, including tracking quality and timing.
  return describe(frames) !== null;
}

export function createSample(gate, sampleId, frames) {
  if (!canCollect(gate) || !UUID4.test(sampleId) || sampleId === gate.signer || !usableClip(frames)) return null;
  return {
    schema_version: 1,
    sample_id: sampleId,
    signer_id: gate.signer,
    label: gate.label,
    consent: { version: '1', adult_confirmed: true, research_training: true, local_export: true },
    frames: frames.map(({ t_ms, left, right }) => ({ t_ms, left, right }))
  };
}
