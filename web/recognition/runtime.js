// Mirror ml/features.py. One invocation is one intentionally captured, isolated attempt.
const COMMANDS = ["next", "repeat", "help"];
const POINTS = [4, 8, 12, 16, 20, 5, 9, 13, 17];
const SIDES = ["left", "right"];
const ANCHORS = 5;
const HAND_WIDTH = 3 + 3 * POINTS.length;
const WIDTH = ANCHORS * 2 * HAND_WIDTH;

function validHand(hand) {
  return hand === null || Array.isArray(hand) && hand.length === 21 && hand.every(point =>
    Array.isArray(point) && point.length === 3 && point.every(x => Number.isFinite(x) && Math.abs(x) <= 4));
}

function palmScale(hand) {
  if (!hand) return 0;
  const lengths = [5, 9, 17].map(i =>
    Math.hypot(...hand[i].map((v, k) => v - hand[0][k])));
  return lengths.reduce((a, b) => a + b, 0) / 3;
}

function clipped(value) {
  return Math.max(-4, Math.min(4, value));
}

export function describe(frames) {
  if (!Array.isArray(frames) || frames.length < 12 || frames.length > 120) return null;
  const origins = {};
  let previous = null;
  let tracked = 0;
  for (const frame of frames) {
    if (!frame || Object.keys(frame).length !== 3 || !Number.isInteger(frame.t_ms)) return null;
    const t = frame.t_ms;
    if (previous === null ? t !== 0 : t <= previous || t - previous > 500) return null;
    let visible = false;
    for (const side of SIDES) {
      const hand = frame[side];
      if (!validHand(hand)) return null;
      if (palmScale(hand) > 1e-5) {
        origins[side] ??= hand[0];
        visible = true;
      }
    }
    if (visible) tracked++;
    previous = t;
  }
  if (previous < 450 || previous > 5000 || tracked < Math.max(8, Math.ceil(frames.length / 2))) return null;

  const feature = [];
  for (let i = 0; i < ANCHORS; i++) {
    const at = previous * i / (ANCHORS - 1);
    const frame = frames.reduce((best, f) => Math.abs(f.t_ms - at) < Math.abs(best.t_ms - at) ? f : best);
    for (const side of SIDES) {
      const hand = frame[side];
      const scale = palmScale(hand);
      if (scale <= 1e-5) {
        feature.push(...Array(HAND_WIDTH).fill(0));
        continue;
      }
      const wrist = hand[0];
      feature.push(2, clipped((wrist[0] - origins[side][0]) / scale), clipped((wrist[1] - origins[side][1]) / scale));
      for (const point of POINTS) {
        feature.push(...hand[point].map((v, axis) => clipped((v - wrist[axis]) / scale)));
      }
    }
  }
  return feature.some(v => v !== 0) ? feature : null;
}

export function validModel(model) {
  return !!model && model.version === 1 && model.feature_id === "mp21-handshape-wrist-5-v1" &&
    model.purpose === "isolated-lesson-controls" && model.width === WIDTH &&
    Array.isArray(model.commands) && model.commands.length === COMMANDS.length &&
    COMMANDS.every((label, i) => label === model.commands[i]) && model.min_separation === 0.05 &&
    Number.isFinite(model.max_distance) && (model.max_distance === -1 ||
      model.max_distance >= 0 && model.max_distance <= 8) && !!model.centers &&
    Object.keys(model.centers).length === COMMANDS.length &&
    COMMANDS.every(label => Array.isArray(model.centers[label]) && model.centers[label].length === WIDTH &&
      model.centers[label].every(v => Number.isFinite(v) && Math.abs(v) <= 4));
}

export async function loadModel(url) {
  const local = new URL(url, location.href);
  if (local.origin !== location.origin) throw new Error("Expected a same-origin model.");
  const res = await fetch(local, { credentials: "omit", mode: "same-origin", redirect: "error" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Model unavailable.");
  const model = await res.json();
  if (model?.version === 1 && model?.status === "unavailable") return null;
  if (!validModel(model)) throw new Error("Unsupported recognition model.");
  return model;
}

export function predict(model, frames) {
  if (!validModel(model) || model.max_distance < 0) return null;
  const feature = describe(frames);
  if (!feature) return null;
  const ranked = COMMANDS.map(label => {
    const sum = feature.reduce((acc, x, i) => acc + (x - model.centers[label][i]) ** 2, 0);
    return { label, distance: Math.sqrt(sum / WIDTH) };
  }).sort((a, b) => a.distance - b.distance);
  const [first, second] = ranked;
  if (!second.distance || (second.distance - first.distance) / second.distance < model.min_separation) return null;
  return first.distance <= model.max_distance ? first.label : null;
}
