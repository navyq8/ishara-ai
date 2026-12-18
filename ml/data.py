"""Validate samples and the curator's independent review and consent ledger."""
import hashlib
import json
import uuid
from dataclasses import dataclass

from .features import COMMANDS, LABELS, describe


@dataclass
class Example:
    sample_id: str
    signer_id: str
    label: str
    feature: list
    sha256: str
    motion_digest: str


def require(ok, message):
    if not ok:
        raise ValueError(message)


def valid_id(value):
    try:
        parsed = uuid.UUID(value)
        return str(parsed) == value and parsed.version == 4 and parsed.variant == uuid.RFC_4122
    except (ValueError, AttributeError, TypeError):
        return False


def read_json(raw):
    def unique(pairs):
        obj = dict(pairs)
        require(len(obj) == len(pairs), "Duplicate JSON field.")
        return obj
    return json.loads(raw, object_pairs_hook=unique)


def validated_record(raw):
    """Return the original consent-checked record and its validated features."""
    record = read_json(raw)
    fields = {"schema_version", "sample_id", "signer_id", "label", "consent", "frames"}
    require(isinstance(record, dict) and set(record) == fields, "Unexpected sample fields.")
    require(type(record["schema_version"]) is int and record["schema_version"] == 1, "Unknown sample version.")
    require(valid_id(record["sample_id"]) and valid_id(record["signer_id"]), "Expected lowercase UUID v4 identifiers.")
    require(record["sample_id"] != record["signer_id"], "Clip and signer IDs must differ.")
    require(record["label"] in LABELS, "Unknown label.")
    consent = record["consent"]
    flags = {"adult_confirmed", "research_training", "local_export"}
    require(isinstance(consent, dict) and set(consent) == flags | {"version"}
            and consent["version"] == "1" and all(consent[k] is True for k in flags),
            "Adult consent and all collection permissions are required.")
    return record, describe(record["frames"])


def parse_sample(raw):
    record, features = validated_record(raw)
    # Ignore capture timestamps and JSON formatting when detecting copied clips.
    motion = [[None if f[s] is None else [[float(v) + 0.0 for v in p] for p in f[s]]
               for s in ("left", "right")] for f in record["frames"]]
    return Example(record["sample_id"], record["signer_id"], record["label"], features,
                   hashlib.sha256(raw).hexdigest(),
                   hashlib.sha256(json.dumps(motion, separators=(",", ":")).encode()).hexdigest())


def read_sample_bytes(path):
    limit = 2_000_000
    require(path.is_file(), "Clip must be a regular file.")
    with path.open("rb") as stream:
        raw = stream.read(limit + 1)
    require(len(raw) <= limit, "Clip must be at most 2 MB.")
    return raw


def load_examples(folder):
    require(folder.is_dir(), "Capture directory does not exist.")
    examples = []
    for path in sorted(folder.glob("*.json")):
        try:
            examples.append(parse_sample(read_sample_bytes(path)))
        except (ValueError, TypeError, OverflowError) as err:
            raise ValueError(f"{path.name}: {err}") from err
    require(examples, "No capture JSON files in the directory.")
    for field in ("sample_id", "motion_digest"):
        require(len({getattr(e, field) for e in examples}) == len(examples), f"Duplicate {field} in captures.")
    return examples


def review_template(examples):
    return {
        "version": 1,
        "label_review": {c: {"approved_kuwaiti_sign": False, "review_ref": ""} for c in COMMANDS},
        "participants": {s: {"adult_verified": False, "active": False, "training_evaluation_allowed": False,
                             "release_ref": ""} for s in sorted({e.signer_id for e in examples})},
        "samples": {e.sample_id: {"sha256": e.sha256, "approved_label": None, "review_ref": "", "rights_ref": ""}
                    for e in examples}
    }


def reference(obj, key):
    return isinstance(obj.get(key), str) and 0 < len(obj[key].strip()) <= 128


def verify_review(review, examples):
    require(isinstance(review, dict) and type(review.get("version")) is int and review["version"] == 1,
            "Missing v1 review ledger.")
    expected = review_template(examples)
    for group in ("label_review", "participants", "samples"):
        require(isinstance(review.get(group), dict) and set(review[group]) == set(expected[group]),
                f"Review entries differ from selected corpus in {group}.")
        require(all(isinstance(row, dict) for row in review[group].values()), f"Invalid {group} entry.")
    for label, row in review["label_review"].items():
        require(row.get("approved_kuwaiti_sign") is True and reference(row, "review_ref"),
                f"Missing Kuwaiti Sign Language lexical review for {label}.")
    for row in review["participants"].values():
        require(all(row.get(k) is True for k in ("adult_verified", "active", "training_evaluation_allowed"))
                and reference(row, "release_ref"), "Missing active, verified adult training release.")
    for ex in examples:
        row = review["samples"][ex.sample_id]
        require(row.get("sha256") == ex.sha256 and row.get("approved_label") == ex.label
                and reference(row, "review_ref") and reference(row, "rights_ref"),
                "Missing or mismatched clip integrity, label review, or rights record.")
