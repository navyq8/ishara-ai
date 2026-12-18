"""Train, calibrate, and evaluate an isolated command classifier on reviewed adult clips."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
import os
from pathlib import Path
import sys
import tempfile

from .data import load_examples, read_json, require, review_template, verify_review
from .features import COMMANDS, FEATURE_ID, LABELS, WIDTH

SETS = ("train", "validation", "test")
# Fixed before evaluation. Calibration chooses only a distance threshold.
MIN_SEPARATION = 0.05


def group_split(examples, saved=None):
    signers = {e.signer_id for e in examples}
    if saved is None:
        require(len(signers) >= 6, "Need at least six distinct adults across three signer-disjoint sets.")
        order = sorted(signers, key=lambda s: hashlib.sha256(("ishara-split-v1/" + s).encode()).digest())
        held = max(2, len(order) // 5)
        saved = {"train": order[2 * held:], "validation": order[:held], "test": order[held:2 * held]}
    require(isinstance(saved, dict) and set(saved) == set(SETS), "Invalid split keys.")
    owner = {}
    for name in SETS:
        ids = saved[name]
        require(isinstance(ids, list) and len(ids) >= 2, "Each set needs at least two independent signers.")
        for signer in ids:
            require(isinstance(signer, str) and signer in signers and signer not in owner,
                    "Unknown, repeated, or overlapping signer in split.")
            owner[signer] = name
    require(set(owner) == signers, "Split must assign every signer.")
    grouped = {name: [] for name in SETS}
    for ex in examples:
        grouped[owner[ex.signer_id]].append(ex)
    for name, group in grouped.items():
        for label in LABELS:
            require(len({e.signer_id for e in group if e.label == label}) >= 2,
                    f"{name}/{label} needs observations from at least two distinct adults.")
    return saved, grouped


def mean(vectors):
    return [sum(col) / len(vectors) for col in zip(*vectors)]


def fit(train):
    # First average within each person so prolific contributors do not dominate a label.
    people = defaultdict(list)
    for ex in train:
        if ex.label in COMMANDS:
            people[ex.label, ex.signer_id].append(ex.feature)
    return {label: mean([mean(rows) for (c, _), rows in people.items() if c == label])
            for label in COMMANDS}


def score(centers, feature):
    scores = sorted((math.sqrt(sum((a - b) ** 2 for a, b in zip(feature, centers[label])) / len(feature)), label)
                    for label in COMMANDS)
    (distance, winner), (second, _) = scores[:2]
    separation = (second - distance) / second if second > 0 else 0
    return (winner if separation >= MIN_SEPARATION else "other", distance)


def decide(scored, threshold):
    label, distance = scored
    return label if distance <= threshold else "other"


def metrics(truth, predicted):
    matrix = {a: {b: 0 for b in LABELS} for a in LABELS}
    for a, b in zip(truth, predicted):
        matrix[a][b] += 1
    classes = {}
    for label in LABELS:
        correct = matrix[label][label]
        proposed = sum(row[label] for row in matrix.values())
        support = sum(matrix[label].values())
        precision = correct / proposed if proposed else 0
        recall = correct / support if support else 0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0
        classes[label] = {"precision": precision, "recall": recall, "f1": f1, "support": support}
    return {"count": len(truth), "accuracy": sum(a == b for a, b in zip(truth, predicted)) / len(truth),
            "macro_f1": sum(row["f1"] for row in classes.values()) / len(LABELS),
            "macro_recall": sum(row["recall"] for row in classes.values()) / len(LABELS),
            "other_false_accept_rate": 1 - classes["other"]["recall"], "per_class": classes,
            "confusion_actual_by_predicted": matrix}


def calibrate(validation, scored):
    # Test scores never enter this function. Ties prefer fewer negative false accepts, then a tighter radius.
    support = Counter(ex.label for ex in validation)
    matches = Counter(other=support["other"])
    def rank():
        correct = sum(matches[c] / support[c] for c in LABELS) / len(LABELS)
        return (correct, matches["other"])
    threshold = -1.0
    best = rank()
    buckets = defaultdict(list)
    for ex, (winner, distance) in zip(validation, scored):
        if winner != "other":
            buckets[distance].append((ex.label, winner))
    for distance, pairs in sorted(buckets.items()):
        for label, winner in pairs:
            if label == "other":
                matches["other"] -= 1
            elif label == winner:
                matches[label] += 1
        if rank() > best:
            best = rank()
            threshold = distance
    return threshold


def train_and_evaluate(examples, saved_split=None):
    split, groups = group_split(examples, saved_split)
    centers = fit(groups["train"])
    val = groups["validation"]
    val_scores = [score(centers, ex.feature) for ex in val]
    threshold = calibrate(val, val_scores)
    model = {"version": 1, "feature_id": FEATURE_ID, "purpose": "isolated-lesson-controls",
             "width": WIDTH, "commands": list(COMMANDS), "centers": centers,
             "min_separation": MIN_SEPARATION, "max_distance": threshold}
    def evaluate(rows, scores):
        return metrics([ex.label for ex in rows], [decide(x, threshold) for x in scores])
    test_rows = groups["test"]
    report = {"protocol": "signer-disjoint-v1", "feature_id": FEATURE_ID,
              "split_counts": {name: {"signers": len(ids), "samples": len(groups[name]),
                                      "labels": dict(Counter(e.label for e in groups[name]))}
                               for name, ids in split.items()},
              "validation": evaluate(val, val_scores),
              "held_out_test": evaluate(test_rows, [score(centers, e.feature) for e in test_rows]),
              "release_status": "private evaluation; rights and community review required before release"}
    return model, report, split


def write_new(path, obj):
    # Reserve the name exclusively. Then publish complete JSON in a single rename on the same volume.
    # NamedTemporaryFile also gives private POSIX file permissions. Windows permissions inherit the private folder ACL.
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".ishara-", delete=False) as temp:
        temporary = Path(temp.name)
    try:
        with temporary.open("w", encoding="utf-8") as file:
            json.dump(obj, file, ensure_ascii=False, indent=2, allow_nan=False)
            file.write("\n")
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        os.close(fd)
        try:
            os.replace(temporary, path)
        except BaseException:
            path.unlink(missing_ok=True)
            raise
    finally:
        temporary.unlink(missing_ok=True)


def write_run(output, model, report, split):
    output.mkdir(mode=0o700, parents=True, exist_ok=False)
    published = []
    try:
        for name, payload in (("split.json", split), ("evaluation.json", report), ("commands.json", model)):
            target = output / name
            write_new(target, payload)
            published.append(target)
    except BaseException:
        for path in published:
            path.unlink(missing_ok=True)
        # Do not delete unrelated files if another process has written into this directory.
        if not any(output.iterdir()):
            output.rmdir()
        raise


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    for action in ("prepare-review", "train"):
        p = actions.add_parser(action)
        p.add_argument("--data", type=Path, required=True, help="Private directory of adult JSON clips")
        p.add_argument("--review", type=Path, required=True, help="Private curator review ledger")
        if action == "train":
            p.add_argument("--split", type=Path, help="Previously frozen split.json for the same cohort")
            p.add_argument("--out", type=Path, required=True, help="New private output directory")
    args = parser.parse_args(argv)
    try:
        examples = load_examples(args.data)
        if args.action == "prepare-review":
            write_new(args.review, review_template(examples))
            print("Created an unapproved review inventory. Complete private rights and linguistic review.")
            return 0
        verify_review(read_json(args.review.read_bytes()), examples)
        existing = read_json(args.split.read_bytes()) if args.split else None
        model, report, split = train_and_evaluate(examples, existing)
        write_run(args.out, model, report, split)
        print("Created a private candidate model, signer split and evaluation. Inspect held_out_test in evaluation.json.")
        return 0
    except (ValueError, TypeError, OSError, OverflowError) as err:
        print(f"Cannot proceed: {err}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
