import { formatNumber as ar } from '../tutor/lessons.mjs';

// This arithmetic counter has no sign lexicon. The first hand fills to five,
// then the second. Arrays remain in the renderer's thumb-to-pinky order.
const fingerOrder = [1, 2, 3, 4, 0];
const complete = new Set(['solution', 'correct']);
const supported = new Set(['question', 'hint', 'incorrect', ...complete]);
const holdTime = 1.05;
const countTime = .64;
const transferTime = .32;

export function planFingerLesson(exercise, segment = 'question') {
  if (!exercise || !supported.has(segment) || !Array.isArray(exercise.operands) || exercise.operands.length !== 2) return null;
  const [a, b] = exercise.operands;
  if (![a, b].every(v => Number.isInteger(v) && v >= 0 && v <= 20)) return null;
  const op = exercise.operation;
  if (!['+', '−', '×'].includes(op)) return null;
  const answer = op === '+' ? a+b : op === '−' ? a-b : a*b;
  if (answer < 0 || answer > 20 || (op === '×' && (!a || !b))) return null;
  if (exercise.answer != null && exercise.answer !== answer) return null;

  const steps = [];
  const full = complete.has(segment);
  const hint = segment === 'hint' || segment === 'incorrect';
  const groups = op === '×' ? a : 0;
  const groupSize = groups ? b : 0;
  let groupIndex = 0, fingers = 0;
  // A starting number over ten uses a clearly visible packed ten-frame right away.
  let tray = op !== '×' && a > 10 ? 10 : 0;
  let end = 0;

  function step(phase, caption, seconds, toFingers = fingers, toTray = tray, revealAnswer = false) {
    const startSec = end;
    end = Math.round((end + seconds) * 1000) / 1000;
    steps.push({ startSec, endSec: end, fromFingers: fingers, fingers: toFingers, fromTray: tray,
      tray: toTray, number: toFingers + toTray, groupIndex, phase, caption, revealAnswer });
    fingers = toFingers;
    tray = toTray;
  }
  function bankTen() {
    step('exchange', 'عشرة أصابع مرفوعة. ننقلها إلى إطار العشرة على اللوح.', holdTime);
    while (tray < 10) step('exchange', 'أطوي إصبعاً وأنقل مكانه نقطة إلى اللوح. العدد يبقى ١٠.',
      transferTime, fingers - 1, tray + 1);
    step('bank', 'اكتمل إطار العشرة. يمكنني الآن عدّ الآحاد بأصابعي.', holdTime);
  }
  function unpackTen() {
    step('exchange', 'بقيت عشرة على اللوح. ننقلها إلى الأصابع حتى نكمل الطرح.', holdTime);
    while (tray > 0) step('exchange', 'أفتح إصبعاً مكان نقطة من اللوح. العدد يبقى ١٠.',
      transferTime, fingers + 1, tray - 1);
    step('unbank', 'العشرة على اليدين الآن. نطوي إصبعاً لكل واحد نطرحه.', holdTime);
  }
  function oneMore(caption, phase = 'count-up') {
    if (fingers === 10) bankTen();
    step(phase, caption, countTime, fingers + 1);
  }
  function oneLess() {
    if (!fingers && tray === 10) unpackTen();
    step('count-down', 'نطرح واحداً بطيّ إصبع واحد.', countTime, fingers - 1);
  }

  if (groups) {
    const lastGroup = full ? groups : 1;
    for (groupIndex = 1; groupIndex <= lastGroup; groupIndex++) {
      step('group', 'نعدّ المجموعة ' + ar(groupIndex) + ' من ' + ar(groups) + '. في كل مجموعة ' + ar(groupSize) + '.', holdTime);
      for (let i = 0; i < groupSize; i++) oneMore('نرفع إصبعاً لكل عنصر في المجموعة ' + ar(groupIndex) + '.', 'group-count');
      step('group-complete', 'اكتملت المجموعة ' + ar(groupIndex) + '. عدَدنا حتى الآن ' + ar(fingers + tray) + '.', holdTime);
    }
    groupIndex = lastGroup;
    if (!full) step('prompt', 'هذه مجموعة واحدة. عُدّ بالطريقة نفسها بقية المجموعات.', 1.65);
  } else {
    step('start', tray ? 'الإطار ممتلئ وفيه عشرة. سنعدّ آحاد العدد ' + ar(a) + ' على الأصابع.' :
      'نبدأ بتكوين العدد ' + ar(a) + ' على الأصابع.', holdTime);
    while (fingers + tray < a) oneMore('أرفع إصبعاً في كل مرة حتى أصل إلى ' + ar(a) + '.', 'start-count');
    step('operand', 'نبدأ من العدد ' + ar(a) + '.', holdTime);

    if (!full && !hint) {
      const action = op === '+' ? 'نريد إضافة ' : 'نريد طرح ';
      step('prompt', action + ar(b) + '. كيف ستتابع العدّ؟', 1.65);
    } else {
      let amount = b;
      if (hint) {
        // A hint reaches the bridge or demonstrates a first unit. The final answer
        // remains the learner's task even when only a single operation is required.
        const bridge = op === '+' ? 10 - a : a - 10;
        amount = bridge > 0 && bridge < b ? bridge : Math.min(1, Math.max(0, b - 1));
      }
      for (let i = 0; i < amount; i++) {
        if (op === '+') oneMore('نضيف واحداً برفع إصبع واحد.');
        else oneLess();
        if (fingers + tray === 10 && i + 1 < b) {
          const remaining = b - i - 1;
          const verb = op === '+' ? 'نضيف ' : 'نطرح ';
          step('bridge', 'وصلنا إلى ١٠. يتبقّى أن ' + verb + ar(remaining) + ' من أصل ' + ar(b) + '.', holdTime);
        }
      }
      if (hint) step('prompt', 'أكمل الخطوة التالية بنفسك. كم يصبح العدد؟', 1.65);
    }
  }
  if (full) {
    const expression = op === '×' ? ar(groups) + ' مجموعات في كل منها ' + ar(groupSize) :
      ar(a) + (op === '+' ? ' زائد ' : ' ناقص ') + ar(b);
    step('answer', expression + ' يساوي ' + ar(answer) + '.', 2, fingers, tray, true);
  }
  return { steps, durationSec: end, groups, groupSize, segment, operation: op };
}

function openness(handUnits) {
  const right = [0, 0, 0, 0, 0], left = [0, 0, 0, 0, 0];
  for (let i = 0; i < 10; i++) {
    (i < 5 ? right : left)[fingerOrder[i % 5]] = Math.min(1, Math.max(0, handUnits - i));
  }
  return { left, right };
}

export function sampleFingerLesson(plan, timeSec = 0) {
  if (!plan?.steps?.length) return null;
  const t = Number.isFinite(timeSec) ? Math.min(plan.durationSec, Math.max(0, timeSec)) : 0;
  // Use the next step at an exact boundary so captions and group markers change together.
  let i = plan.steps.findIndex(step => step.endSec > t);
  if (i < 0) i = plan.steps.length - 1;
  const s = plan.steps[i];
  const fraction = Math.min(1, Math.max(0, (t - s.startSec) / (s.endSec - s.startSec)));
  const smooth = fraction * fraction * (3 - 2 * fraction);
  const handFill = s.fromFingers + (s.fingers - s.fromFingers) * smooth;
  const trayFill = s.fromTray + (s.tray - s.fromTray) * smooth;
  const settled = fraction >= .5;
  const handUnits = settled ? s.fingers : s.fromFingers;
  const trayUnits = settled ? s.tray : s.fromTray;
  const number = handUnits + trayUnits;
  const groupFilled = plan.groups ? Math.min(plan.groupSize, Math.max(0, number - (s.groupIndex - 1) * plan.groupSize)) : 0;
  return { ...openness(handFill), number, handUnits, trayUnits, trayFill, bankedTen: trayUnits === 10,
    groupIndex: s.groupIndex, groups: plan.groups, groupSize: plan.groupSize, groupFilled,
    phase: s.phase, caption: s.caption, revealAnswer: s.revealAnswer, stepIndex: i };
}
