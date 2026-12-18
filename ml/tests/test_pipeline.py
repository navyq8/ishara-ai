"""Numerical software fixtures only. None are linguistic observations or evidence of accuracy."""
from dataclasses import replace
import hashlib
import io
import json
import pathlib
import shutil
import subprocess
import tempfile
import unittest
import uuid
from unittest.mock import patch
from contextlib import redirect_stderr, redirect_stdout

from ml.data import Example, load_examples, parse_sample, review_template, verify_review
from ml.features import COMMANDS, LABELS, WIDTH, describe
from ml.pipeline import calibrate, group_split, main, metrics, train_and_evaluate

ROOT = pathlib.Path(__file__).resolve().parents[2]


def numerical_frames():
    # Arbitrary coordinates for array, timing and cross-language arithmetic tests.
    return [{"t_ms": i * 80, "left": [[(j + 0.3 * i) / 64, j / 55, -j / 90] for j in range(21)],
             "right": None} for i in range(15)]


def numerical_record():
    return {"schema_version": 1, "sample_id": str(uuid.uuid4()), "signer_id": str(uuid.uuid4()),
            "consent": {"version": "1", "adult_confirmed": True, "research_training": True, "local_export": True},
            "label": "help", "frames": numerical_frames()}


def abstract_rows():
    # Direct feature vectors exercise split/metrics logic, never distributed or used as a model.
    return [Example(f"unit-{i}-{j}", f"person-{i}", label, [float(j) + i / 100] * WIDTH, "digest", "unused")
            for i in range(9) for j, label in enumerate(LABELS)]


class Samples(unittest.TestCase):
    def test_feature_shape_and_invariance_to_fixed_image_offset(self):
        frames = numerical_frames()
        baseline = describe(frames)
        self.assertEqual(len(baseline), WIDTH)
        self.assertEqual(baseline[0], 2)
        for frame in frames:
            for point in frame["left"]:
                point[0] += 0.25
        self.assertTrue(all(abs(a - b) < 1e-10 for a, b in zip(baseline, describe(frames))))

    def test_missing_degenerate_bad_time_and_nonfinite(self):
        for mutate in (lambda f: [row.update(left=None) for row in f],
                       lambda f: [row.update(left=[[0, 0, 0]] * 21) for row in f],
                       lambda f: f[-1].update(t_ms=6000),
                       lambda f: f[3].update(t_ms=f[2]["t_ms"]),
                       lambda f: f[4]["left"][0].__setitem__(0, float("nan")),
                       lambda f: f[4].update(image="disallowed")):
            frames = numerical_frames()
            mutate(frames)
            with self.assertRaises(ValueError):
                describe(frames)

    def test_reject_unconsented_unexpected_unsupported(self):
        for mutate in (lambda r: r["consent"].update(adult_confirmed=False),
                       lambda r: r["consent"].update(research_training=1),
                       lambda r: r.update(schema_version=True), lambda r: r.update(name="private"),
                       lambda r: r.update(label="unrecognized"), lambda r: r.update(signer_id="not-a-code")):
            ex = numerical_record()
            mutate(ex)
            with self.assertRaises(ValueError):
                parse_sample(json.dumps(ex).encode())

    def test_integrity_and_repeat_clip_detection_across_signers(self):
        record = numerical_record()
        raw = json.dumps(record).encode()
        self.assertEqual(parse_sample(raw).sha256, hashlib.sha256(raw).hexdigest())
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp)
            (path / "a.json").write_bytes(raw)
            record.update(sample_id=str(uuid.uuid4()), signer_id=str(uuid.uuid4()))
            for i, frame in enumerate(record["frames"]):
                frame["t_ms"] += i
            (path / "b.json").write_text(json.dumps(record), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "motion_digest"):
                load_examples(path)

    def test_empty_corpus_and_new_ledger_block_training(self):
        with tempfile.TemporaryDirectory() as tmp, redirect_stderr(io.StringIO()):
            folder = pathlib.Path(tmp)
            result = main(["train", "--data", str(folder), "--review", str(folder / "none"),
                           "--out", str(folder / "out")])
            self.assertEqual(result, 2)
            self.assertFalse((folder / "out").exists())
        examples = abstract_rows()
        with self.assertRaisesRegex(ValueError, "lexical review"):
            verify_review(review_template(examples), examples)

    def test_review_signature_integrity_and_withdrawal(self):
        ex = parse_sample(json.dumps(numerical_record()).encode())
        review = review_template([ex])
        for row in review["label_review"].values():
            row.update(approved_kuwaiti_sign=True, review_ref="test-only")
        person = review["participants"][ex.signer_id]
        person.update(active=True, adult_verified=True, training_evaluation_allowed=True, release_ref="test-only")
        review["samples"][ex.sample_id].update(approved_label=ex.label, review_ref="test-only", rights_ref="test-only")
        verify_review(review, [ex])
        with self.assertRaisesRegex(ValueError, "integrity"):
            verify_review(review, [replace(ex, sha256="changed")])
        person["active"] = False
        with self.assertRaisesRegex(ValueError, "adult training release"):
            verify_review(review, [ex])


class Evaluation(unittest.TestCase):
    def test_split_disjoint_complete_deterministic(self):
        rows = abstract_rows()
        split, grouped = group_split(rows)
        self.assertEqual(split, group_split(list(reversed(rows)))[0])
        sets = [set(ids) for ids in split.values()]
        self.assertEqual(sum(map(len, sets)), len(set.union(*sets)))
        self.assertEqual(sum(map(len, grouped.values())), len(rows))
        split["train"].append(split["test"][0])
        with self.assertRaisesRegex(ValueError, "overlapping"):
            group_split(rows, split)

    def test_refuse_inadequate_or_uncovered_split(self):
        with self.assertRaisesRegex(ValueError, "six"):
            group_split(abstract_rows()[:16])
        with self.assertRaisesRegex(ValueError, "other"):
            group_split([e for e in abstract_rows() if e.label != "other"])

    def test_calibration_prefers_abstention_on_tie(self):
        examples = abstract_rows()[:4]
        self.assertEqual(calibrate(examples, [("next", 0.1), ("other", 0), ("other", 0), ("next", 0.1)]), -1)

    def test_test_people_never_affect_fit_or_calibration(self):
        rows = abstract_rows()
        model, report, split = train_and_evaluate(rows)
        different_test = [replace(e, feature=[0] * WIDTH) if e.signer_id in split["test"] else e for e in rows]
        model2, _, _ = train_and_evaluate(different_test, split)
        self.assertEqual(model2, model)
        self.assertEqual(set(report["held_out_test"]["per_class"]), set(LABELS))

    def test_cli_review_train_export_and_no_overwrite(self):
        # Test file I/O using abstract vectors. No human recording or deployable weights leave the temp directory.
        rows = abstract_rows()
        with tempfile.TemporaryDirectory() as tmp, patch("ml.pipeline.load_examples", return_value=rows), \
                redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            folder = pathlib.Path(tmp)
            ledger = folder / "review.json"
            out = folder / "private-run"
            flags = ["--data", str(folder), "--review", str(ledger)]
            self.assertEqual(main(["prepare-review", *flags]), 0)
            self.assertEqual(main(["prepare-review", *flags]), 2)
            review = json.loads(ledger.read_text(encoding="utf-8"))
            for row in review["label_review"].values():
                row.update(approved_kuwaiti_sign=True, review_ref="unit-test")
            for row in review["participants"].values():
                row.update(active=True, adult_verified=True, training_evaluation_allowed=True, release_ref="unit-test")
            for ex in rows:
                review["samples"][ex.sample_id].update(approved_label=ex.label, review_ref="unit-test", rights_ref="unit-test")
            ledger.write_text(json.dumps(review), encoding="utf-8")
            self.assertEqual(main(["train", *flags, "--out", str(out)]), 0)
            self.assertEqual({p.name for p in out.iterdir()}, {"commands.json", "split.json", "evaluation.json"})
            original = (out / "commands.json").read_bytes()
            self.assertEqual(len(json.loads(original)["centers"]["help"]), WIDTH)
            self.assertEqual(main(["train", *flags, "--out", str(out)]), 2)
            self.assertEqual((out / "commands.json").read_bytes(), original)
            self.assertEqual(main(["train", *flags, "--out", str(folder / "repeat"), "--split", str(out / "split.json")]), 0)
            self.assertEqual((folder / "repeat" / "commands.json").read_bytes(), original)

    def test_known_confusion(self):
        report = metrics(LABELS, ("next", "other", "help", "next"))
        self.assertEqual(report["accuracy"], 0.5)
        self.assertEqual(report["other_false_accept_rate"], 1)
        self.assertEqual(report["per_class"]["next"]["precision"], 0.5)


@unittest.skipUnless(shutil.which("node"), "Node unavailable for Python/browser parity")
class BrowserParity(unittest.TestCase):
    def test_identical_descriptor_and_decisions(self):
        frames = numerical_frames()
        expected = describe(frames)
        # Direct numerical model constants exist only in this unit test process.
        model = {"version": 1, "feature_id": "mp21-handshape-wrist-5-v1", "purpose": "isolated-lesson-controls",
                 "commands": list(COMMANDS), "width": WIDTH, "min_separation": 0.05, "max_distance": 0.01,
                 "centers": {"help": expected, "next": [3] * WIDTH, "repeat": [-2] * WIDTH}}
        source = """
import fs from 'node:fs';
import {describe, predict, validModel} from './web/recognition/runtime.js';
const {model, frames} = JSON.parse(fs.readFileSync(0, 'utf-8'));
const values = describe(frames);
const answers = [predict(model, frames), predict(null, frames), predict(model, [])];
model.centers.next = model.centers.help.slice();
answers.push(predict(model, frames));
model.centers.next.pop();
answers.push(validModel(model));
console.log(JSON.stringify({values, answers}));"""
        result = subprocess.run(["node", "--input-type=module", "-e", source], input=json.dumps({"model": model, "frames": frames}),
                                text=True, capture_output=True, cwd=ROOT, check=True)
        output = json.loads(result.stdout)
        self.assertTrue(all(abs(a - b) < 1e-10 for a, b in zip(expected, output["values"])))
        self.assertEqual(len(output["values"]), WIDTH)
        self.assertEqual(output["answers"], ["help", None, None, None, False])


if __name__ == "__main__":
    unittest.main()
