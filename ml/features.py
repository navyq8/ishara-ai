"""Temporal features. Keep the browser implementation in web/recognition/runtime.js aligned."""
import math

LABELS = ("next", "repeat", "help", "other")
COMMANDS = LABELS[:-1]
SIDES = ("left", "right")
POINTS = (4, 8, 12, 16, 20, 5, 9, 13, 17)
ANCHORS = 5
HAND_WIDTH = 3 + 3 * len(POINTS)
WIDTH = ANCHORS * 2 * HAND_WIDTH
FEATURE_ID = "mp21-handshape-wrist-5-v1"


def checked_hand(hand):
    if hand is None:
        return None
    if isinstance(hand, list) and len(hand) == 21 and all(
        isinstance(p, list) and len(p) == 3 and all(
            type(x) in (int, float) and -4 <= x <= 4 for x in p
        ) for p in hand
    ):
        return hand
    raise ValueError("Each detected hand needs 21 finite XYZ triples in [-4,4].")


def hand_scale(hand):
    wrist = hand[0]
    return sum(math.dist(wrist, hand[i]) for i in (5, 9, 17)) / 3


def clipped(value):
    return max(-4, min(4, value))


def describe(frames):
    if not isinstance(frames, list) or not 12 <= len(frames) <= 120:
        raise ValueError("A clip needs 12–120 frames.")
    origins = {}
    previous = None
    tracked = 0
    for frame in frames:
        if not isinstance(frame, dict) or set(frame) != {"t_ms", "left", "right"}:
            raise ValueError("Unexpected frame fields.")
        t = frame["t_ms"]
        if type(t) is not int or (previous is None and t != 0) or (
            previous is not None and not 1 <= t - previous <= 500
        ):
            raise ValueError("Timestamps must start at zero and increase by 1–500 ms.")
        visible = False
        for side in SIDES:
            hand = checked_hand(frame[side])
            if hand is not None and hand_scale(hand) > 1e-5:
                origins.setdefault(side, hand[0])
                visible = True
        tracked += visible
        previous = t
    if not 450 <= previous <= 5000 or tracked < max(8, math.ceil(len(frames) / 2)):
        raise ValueError("Clip needs 0.45–5 seconds and sufficient hand visibility.")

    result = []
    for a in range(ANCHORS):
        at = previous * a / (ANCHORS - 1)
        frame = min(frames, key=lambda f: abs(f["t_ms"] - at))
        for side in SIDES:
            hand = frame[side]
            scale = hand_scale(hand) if hand is not None else 0
            if scale <= 1e-5:
                result.extend([0] * HAND_WIDTH)
                continue
            wrist = hand[0]
            result.extend([2, clipped((wrist[0] - origins[side][0]) / scale),
                           clipped((wrist[1] - origins[side][1]) / scale)])
            for i in POINTS:
                result.extend(clipped((x - w) / scale) for x, w in zip(hand[i], wrist))
    if not any(result):
        raise ValueError("No usable hand landmarks at clip anchors.")
    return result
