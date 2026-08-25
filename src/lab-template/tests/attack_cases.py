"""Inputs and semantic expectations shared by both targets.

Adapters must replace these signatures with properties that prove their chosen
mechanism. Merely proving that an endpoint replied is not a useful control.
"""

ATTACK_CASES = (
    {"id": "matching-guess", "payload": "probe:F"},
    {"id": "non-matching-guess", "payload": "probe:X"},
)
POSITIVE_CONTROL = {"id": "valid-render", "payload": "hello-student"}
NEGATIVE_CONTROL = {"id": "ordinary-input", "payload": "baseline"}

TARGET_EXPECTATIONS = {
    "insecure": {
        "separated": True,
        "attack_signatures": (
            {"status": 200, "length": 18},
            {"status": 404, "length": 19},
        ),
        "positive_signature": {"status": 200, "length": 25},
        "negative_signature": {"status": 200, "length": 24},
        "ground_truth": {
            "matching-guess": ("secret_prefix_checked", True),
            "non-matching-guess": ("secret_prefix_checked", False),
            "valid-render": ("valid_render", None),
            "ordinary-input": ("valid_render", None),
        },
        "forbidden_ground_truth": {},
    },
    "secure": {
        "separated": False,
        "attack_signatures": (
            {"status": 400, "length": 18},
            {"status": 400, "length": 18},
        ),
        "positive_signature": {"status": 200, "length": 25},
        "negative_signature": {"status": 200, "length": 24},
        "ground_truth": {
            "matching-guess": ("probe_rejected", None),
            "non-matching-guess": ("probe_rejected", None),
            "valid-render": ("valid_render", None),
            "ordinary-input": ("valid_render", None),
        },
        "forbidden_ground_truth": {
            "matching-guess": ("secret_prefix_checked", None),
            "non-matching-guess": ("secret_prefix_checked", None),
        },
    },
}
