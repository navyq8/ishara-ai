import test from "node:test";
import assert from "node:assert/strict";
import { checkAnswer, formatNumber, lessons, segmentText } from "../web/tutor/lessons.mjs";

const expected = {
  add: { worked: "٨ + ٥ = ١٣", pencils: 14, books: 13, cubes: 15 },
  subtract: { worked: "١٤ − ٦ = ٨", cards: 8, seats: 8, sheets: 6 },
  multiply: { worked: "٣ × ٢ = ٦", rows: 12, boxes: 12, teams: 10 },
};

test("all worked examples and exercises match independently calculated answers", () => {
  assert.equal(lessons.length, 3);
  for (const lesson of lessons) {
    const answers = expected[lesson.id];
    assert.equal(lesson.example.equation, answers.worked);
    assert.equal(lesson.exercises.length, 3);
    assert.equal(new Set(lesson.exercises.map(item => item.id)).size, 3);
    for (const item of lesson.exercises) {
      assert.equal(item.answer, answers[item.id]);
      assert.match(item.solution, new RegExp(formatNumber(answers[item.id]) + "[.]$"));
      const [a, b] = item.operands;
      assert.ok(item.prompt.includes(formatNumber(a)), item.prompt);
      assert.equal(item.equation, `${formatNumber(a)} ${item.operation} ${formatNumber(b)} = ؟`);
      const key = { lessonId: lesson.id, exerciseId: item.id };
      for (const [segment, field] of [["question", "prompt"], ["solution", "solution"], ["hint", "hint"]]) {
        assert.equal(segmentText({ ...key, segment }), item[field]);
      }
      for (const [segment, answer] of [["correct", item.answer], ["incorrect", item.answer + 1]]) {
        assert.equal(segmentText({ ...key, segment }), checkAnswer(item, String(answer)).message);
      }
    }
  }
});

test("text fallback accepts three sets of digits and retries without changing lessons", () => {
  const item = lessons[0].exercises[0];
  const before = JSON.stringify(item);
  for (const value of ["١٤", "۱۴", "14", " ٠١٤ ", "+14"]) assert.equal(checkAnswer(item, value).status, "correct");
  for (const value of ["−١٤", "١٣", "0"]) assert.equal(checkAnswer(item, value).status, "incorrect");
  for (const value of ["  ", null]) assert.equal(checkAnswer(item, value).status, "empty");
  for (const value of ["1 4", "١٤٠؟", "1.4e1", "14.0", "0xE", "1+13", "alert(14)", "٩".repeat(20)]) {
    assert.equal(checkAnswer(item, value).status, "invalid");
  }
  assert.equal(JSON.stringify(item), before);
});
