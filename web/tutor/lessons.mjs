const digits = "٠١٢٣٤٥٦٧٨٩";
const easternDigits = "۰۱۲۳۴۵۶۷۸۹";

export function formatNumber(value) {
  return String(value).replace(/[0-9]/g, digit => digits[Number(digit)]);
}

function sumToTen(a, b) {
  const first = 10 - a;
  const rest = b - first;
  return {
    answer: a + b,
    operation: "+",
    hint: `كم تحتاج أن تضيف إلى ${formatNumber(a)} حتى تصل إلى ١٠؟ قسّم ${formatNumber(b)} إلى هذا العدد والباقي.`,
    solution: `قسّم ${formatNumber(b)} إلى ${formatNumber(first)} و${formatNumber(rest)}. أضف ${formatNumber(first)} إلى ${formatNumber(a)} فتحصل على ١٠، ثم أضف ${formatNumber(rest)}. الناتج ${formatNumber(a + b)}.`,
  };
}

function subtractThroughTen(a, b) {
  const first = a - 10;
  const rest = b - first;
  return {
    answer: a - b,
    operation: "−",
    hint: `ابدأ من ${formatNumber(a)}. كم تطرح حتى تصل إلى ١٠؟ كم يتبقى من ${formatNumber(b)} لتطرحه؟`,
    solution: `اطرح ${formatNumber(first)} من ${formatNumber(a)} فتصل إلى ١٠. طرحت ${formatNumber(first)} من أصل ${formatNumber(b)}، وبقي أن تطرح ${formatNumber(rest)}. اطرحها من ١٠ فتحصل على ${formatNumber(a - b)}.`,
  };
}

function equalGroups(groups, size) {
  const counts = Array.from({ length: groups }, (_, i) => formatNumber((i + 1) * size));
  return {
    answer: groups * size,
    operation: "×",
    hint: `ارسم ${formatNumber(groups)} مجموعات، ومثّل كلّ مجموعة بنقاط عددها ${formatNumber(size)}. عُدّ النقاط مجموعةً بعد مجموعة.`,
    solution: `كل مجموعة تضيف ${formatNumber(size)} إلى المجموع. بعد عدّ المجموعات بالترتيب نحصل على ${counts.join("، ثم ")}. المجموع ${formatNumber(groups * size)}.`,
  };
}

function lesson({ id, title, description, concept, method, example, problems }) {
  function problem([problemId, a, b, prompt]) {
    const { answer, operation, hint, solution } = method(a, b);
    return {
      id: problemId,
      prompt,
      operands: [a, b],
      operation,
      equation: `${formatNumber(a)} ${operation} ${formatNumber(b)} = ؟`,
      answer, hint, solution,
    };
  }
  const worked = problem(example);
  return {
    id, title, description, concept,
    example: {
      prompt: worked.prompt,
      operation: worked.operation,
      operands: worked.operands,
      equation: worked.equation.replace("؟", formatNumber(worked.answer)),
      explanation: worked.solution,
    },
    exercises: problems.map(problem),
  };
}

export const lessons = [
  lesson({
    id: "add",
    title: "الجمع حتى ٢٠",
    description: "اجمع عددين بإكمال العشرة.",
    concept: "إذا كان أحد العددين قريباً من ١٠، خذ من العدد الآخر ما يُكمل العشرة، ثم أضف الباقي.",
    method: sumToTen,
    example: ["worked", 8, 5, "على الطاولة ٨ خرزات. أضفنا ٥ خرزات أخرى. كم خرزة أصبحت على الطاولة؟"],
    problems: [
      ["pencils", 8, 6, "مع نورة ٨ أقلام. أعطاها أخوها ٦ أقلام أخرى. كم قلماً صار معها؟"],
      ["books", 9, 4, "على رفّ ٩ كتب. وضعت مريم عليه ٤ كتب أخرى. كم كتاباً أصبح على الرفّ؟"],
      ["cubes", 7, 8, "في صندوق ٧ مكعبات خضراء و٨ مكعبات زرقاء. كم مكعباً في الصندوق؟"],
    ],
  }),
  lesson({
    id: "subtract",
    title: "الطرح حتى ٢٠",
    description: "اطرح على خطوتين بالمرور بالعشرة.",
    concept: "ابدأ من العدد الأكبر واطرح منه ما يُوصلك إلى ١٠. أكمل الطرح من ١٠ حتى تكون قد طرحت العدد المطلوب كله.",
    method: subtractThroughTen,
    example: ["worked", 14, 6, "في الصندوق ١٤ قلماً. أخذنا ٦ أقلام. كم قلماً بقي فيه؟"],
    problems: [
      ["cards", 13, 5, "مع فاطمة ١٣ بطاقة. أعطت صديقتها ٥ بطاقات. كم بطاقة بقيت معها؟"],
      ["seats", 15, 7, "في الصفّ ١٥ مقعداً. جلس المتعلّمون على ٧ مقاعد. كم مقعداً بقي فارغاً؟"],
      ["sheets", 12, 6, "في الدفتر ١٢ ورقة فارغة. كتبت سارة على ٦ منها. كم ورقة بقيت فارغة؟"],
    ],
  }),
  lesson({
    id: "multiply",
    title: "الضرب بالمجموعات",
    description: "احسب المجموع عندما تتساوى أحجام المجموعات.",
    concept: "الضرب يجمع مجموعات متساوية. اضرب عدد المجموعات في عدد الأشياء داخل المجموعة الواحدة.",
    method: equalGroups,
    example: ["worked", 3, 2, "أمامك ٣ أطباق، في كلّ طبق تمرتان. كم تمرة في الأطباق كلّها؟"],
    problems: [
      ["rows", 3, 4, "في الحديقة ٣ صفوف من الزهور. في كل صفّ ٤ زهرات. كم زهرة في الصفوف كلها؟"],
      ["boxes", 4, 3, "أمامك ٤ علب. في كل علبة ٣ أقلام تلوين. كم قلم تلوين في العلب كلها؟"],
      ["teams", 5, 2, "تشارك ٥ فرق في لعبة. في كل فريق لاعبان. كم لاعباً يشارك في اللعبة؟"],
    ],
  }),
];

function responseText(exercise, status) {
  switch (status) {
    case "empty": return "اكتب إجابتك أولاً.";
    case "invalid": return "اكتب عدداً صحيحاً، مثل ١٥ أو 15.";
    case "correct": return `إجابة صحيحة. الناتج ${formatNumber(exercise.answer)}.`;
    case "incorrect": return "جرّب مرة أخرى. يمكنك فتح التلميح لتتابع خطوةً بخطوة.";
  }
}

// Compare bounded whole-number inputs only. Never interpret an expression as code.
export function checkAnswer(exercise, input) {
  const raw = typeof input === "string" ? input.trim() : "";
  const normalized = raw.replace(/[٠-٩]/g, d => String(digits.indexOf(d)))
    .replace(/[۰-۹]/g, d => String(easternDigits.indexOf(d))).replace(/^−/, "-");
  let status;
  if (!raw) status = "empty";
  else if (!/^[+-]?[0-9]{1,9}$/.test(normalized)) status = "invalid";
  else status = Number(normalized) === exercise.answer ? "correct" : "incorrect";
  return { status, message: responseText(exercise, status) };
}

// A single source of truth ties a clip to the exact instructional wording it signs.
export function segmentText(key) {
  if (!key || typeof key !== "object") return null;
  const { lessonId, exerciseId, segment } = key;
  const current = lessons.find(entry => entry.id === lessonId);
  const exercise = current?.exercises.find(entry => entry.id === exerciseId);
  if (!exercise) return null;
  switch (segment) {
    case "question": return exercise.prompt;
    case "hint": return exercise.hint;
    case "solution": return exercise.solution;
    case "correct":
    case "incorrect": return responseText(exercise, segment);
    default: return null;
  }
}
