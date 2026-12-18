import * as T from './three/three.module.min.js';
import {createTeacher} from './avatar/rig.mjs';
import {planFingerLesson, sampleFingerLesson} from './avatar/counting.mjs';
import {lessons, checkAnswer, formatNumber as ar} from './tutor/lessons.mjs';

const byId = id => document.getElementById(id);
const menu = byId('lesson');
const clock = byId('clock');
const play = byId('play');
const answer = byId('answer');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tray = Array.from({length:10}, () => byId('tray').appendChild(document.createElement('i')));
for (const lesson of lessons) menu.add(new Option(lesson.title, lesson.id));

function createStage(stage) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({antialias:true, powerPreference:'low-power'});
  } catch {
    stage.textContent = 'عرض المجسّم غير متاح. يمكنك متابعة العد والشرح بالأسفل.';
    return () => {};
  }
  stage.append(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const teacher = createTeacher(T);
  const scene = new T.Scene();
  scene.background = new T.Color('#345b4e');
  scene.add(teacher.group, new T.HemisphereLight(0xfff6ed, 0xc1c7c2, 1.55));
  for (const [color,power,x,y,z] of [
    [0xfff3e5,1.82,-2.6,3.5,4], [0xf0f7ff,.61,2.3,2.25,4], [0xe5f4ec,1.25,2,3,-2],
  ]) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,32);
  camera.position.set(0,2.133,5.8);
  camera.lookAt(0,2.115,0);
  const observer = new ResizeObserver(() => {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    const aspect = width / height;
    const half = Math.max(.75, .8 / aspect);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  });
  observer.observe(stage);
  return (state, seconds) => {
    teacher.resetPose();
    teacher.setCountingPose(state);
    const phase = seconds % 4.8;
    const blink = phase > 4.62 ? Math.sin((phase - 4.62) * Math.PI / .18) : 0;
    teacher.setFace({blinkLeft:blink, blinkRight:blink, browRaiseLeft:.12, browRaiseRight:.12});
    renderer.render(scene, camera);
  };
}

const paint = createStage(byId('stage'));
let index = 0, exercise, plan, seconds, paused, lastTime, animation;

function render() {
  const state = sampleFingerLesson(plan, seconds);
  byId('caption').textContent = state.caption;
  byId('counts').textContent = 'على اليدين ' + ar(state.handUnits) + ' · في الإطار ' + ar(state.trayUnits);
  tray.forEach((cell, i) => cell.classList.toggle('full', i < state.trayUnits));
  clock.value = seconds;
  play.textContent = !paused ? 'إيقاف مؤقت' : seconds >= plan.durationSec ? 'إعادة العرض' : 'تشغيل';
  paint(state, seconds);
}

function tick(now) {
  if (paused) return;
  if (lastTime != null) seconds = Math.min(plan.durationSec, seconds + Math.min(.1, (now - lastTime) / 1000));
  lastTime = now;
  paused = seconds >= plan.durationSec;
  render();
  if (!paused) animation = requestAnimationFrame(tick);
}

function seek(to, stop) {
  cancelAnimationFrame(animation);
  lastTime = null;
  seconds = to;
  paused = stop;
  render();
  if (!paused) animation = requestAnimationFrame(tick);
}

function explain(segment, text) {
  byId('status').textContent = text;
  plan = planFingerLesson(exercise, segment);
  clock.max = plan.durationSec;
  seek(reduced.matches ? plan.durationSec : 0, reduced.matches);
}

function present() {
  const lesson = lessons[menu.selectedIndex];
  exercise = lesson.exercises[index];
  byId('progress').textContent = 'تمرين ' + ar(index + 1) + ' من ' + ar(lesson.exercises.length);
  byId('prompt').textContent = exercise.prompt;
  byId('expression').replaceChildren(...exercise.equation.split(' ').map(glyph => {
    const span = document.createElement('span');
    span.textContent = glyph;
    return span;
  }));
  answer.value = '';
  explain('question', '');
}

menu.onchange = () => { index = 0; present(); };
byId('next').onclick = () => {
  index = (index + 1) % lessons[menu.selectedIndex].exercises.length;
  present();
  answer.focus();
};
byId('check').onsubmit = event => {
  event.preventDefault();
  const {status, message} = checkAnswer(exercise, answer.value);
  if (status === 'correct' || status === 'incorrect') explain(status, message);
  else byId('status').textContent = message;
};
byId('hint').onclick = () => explain('hint', exercise.hint);
byId('solution').onclick = () => explain('solution', exercise.solution);
byId('restart').onclick = () => seek(0, false);
play.onclick = () => seek(seconds >= plan.durationSec ? 0 : seconds, !paused);
clock.oninput = () => seek(clock.valueAsNumber, true);
present();
