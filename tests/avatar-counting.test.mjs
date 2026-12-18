import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../web/tutor/lessons.mjs';
import { planFingerLesson, sampleFingerLesson } from '../web/avatar/counting.mjs';

const exercises = lessons.flatMap(lesson => lesson.exercises);
const fingers = sample => [...sample.right, ...sample.left];
const near = (a,b) => Math.abs(a-b) < 1e-8;

test('every complete lesson ends with its independently calculated value and visual amount', () => {
  for (const ex of exercises) {
    for (const segment of ['solution','correct']) {
      const plan = planFingerLesson(ex, segment);
      const [a,b] = ex.operands;
      const result = ex.operation === '+' ? a+b : ex.operation === '−' ? a-b : a*b;
      const end = sampleFingerLesson(plan, plan.durationSec + 10);
      assert.equal(end.number, result);
      assert.equal(end.revealAnswer, true);
      for (const s of plan.steps) {
        assert.ok(s.endSec > s.startSec);
        assert.ok(Math.abs(s.fingers - s.fromFingers) <= 1);
        for (const f of [0,.23,.5,.9]) {
          const at = s.startSec + (s.endSec - s.startSec)*f;
          const observed = sampleFingerLesson(plan, at);
          assert.ok(fingers(observed).every(v => v >= 0 && v <= 1));
          assert.ok(fingers(observed).filter(v => v > 1e-7 && v < 1-1e-7).length <= 1, 'at most one finger moves');
          assert.equal(observed.number, observed.handUnits + observed.trayUnits);
          assert.equal(observed.bankedTen, observed.trayUnits === 10);
          if (s.phase === 'exchange') {
            assert.ok(near(fingers(observed).reduce((n,v)=>n+v,0) + observed.trayFill, 10));
            assert.equal(observed.number, 10);
          }
        }
      }
    }
  }
});

test('opening, hint and incorrect feedback stop at an intermediate state', () => {
  for (const ex of exercises) {
    for (const segment of ['question','hint','incorrect']) {
      const plan = planFingerLesson(ex, segment);
      assert.ok(plan.steps.every(s => !s.revealAnswer && s.phase !== 'answer'));
      const end = sampleFingerLesson(plan, plan.durationSec);
      const expected = ex.operation === '×' ? ex.operands[1] : segment === 'question' ? ex.operands[0] : 10;
      assert.equal(end.number, expected);
      assert.notEqual(end.number, ex.answer);
      assert.equal(end.phase, 'prompt');
    }
  }
});

test('crossing ten exchanges one unit at a time in opposite directions', () => {
  const add = planFingerLesson(exercises.find(e => e.operation === '+'), 'solution');
  const subtract = planFingerLesson(exercises.find(e => e.operation === '−'), 'solution');
  const swaps = plan => plan.steps.filter(s => s.fromTray !== s.tray);
  assert.deepEqual(swaps(add).map(s=>s.tray), [1,2,3,4,5,6,7,8,9,10]);
  assert.deepEqual(swaps(subtract).map(s=>s.tray), [9,8,7,6,5,4,3,2,1,0]);
  assert.ok(swaps(add).every(s=>s.fromFingers-s.fingers===1));
  assert.ok(swaps(subtract).every(s=>s.fingers-s.fromFingers===1));
});

test('multiplication gives each group its own unit additions and subtotal', () => {
  for (const ex of exercises.filter(e=>e.operation==='×')) {
    const [groups,size] = ex.operands;
    const plan = planFingerLesson(ex,'solution');
    for (let i = 1; i <= groups; i++) {
      assert.equal(plan.steps.filter(s=>s.phase==='group-count' && s.groupIndex===i).length,size);
      const summary=plan.steps.find(s=>s.phase==='group-complete' && s.groupIndex===i);
      const observed=sampleFingerLesson(plan, summary.startSec);
      assert.equal(observed.number,i*size);
      assert.equal(observed.groupFilled,size);
    }
  }
});

test('playing at a different rate needs only a caller clock; bounds and unsupported inputs are safe', () => {
  const plan = planFingerLesson({operands:[10,10],operation:'+'},'solution');
  const end = sampleFingerLesson(plan, plan.durationSec);
  assert.equal(end.number,20);
  assert.equal(end.trayUnits,10);
  assert.equal(end.handUnits,10);
  assert.deepEqual(sampleFingerLesson(plan,-1),sampleFingerLesson(plan,0));
  const mid = plan.durationSec / 2;
  assert.deepEqual(sampleFingerLesson(plan,mid),sampleFingerLesson(plan,mid));
  for (const ex of [null,{operands:[-1,1],operation:'+'},{operands:[20,1],operation:'+'},
    {operands:[2,3],operation:'−'},{operands:[3.2,3],operation:'+'},{operands:[2,3],operation:'+',answer:6}]) {
    assert.equal(planFingerLesson(ex,'solution'),null);
  }
  assert.equal(planFingerLesson(exercises[0],'open-chat'),null);
  assert.equal(sampleFingerLesson(null,1),null);
});
