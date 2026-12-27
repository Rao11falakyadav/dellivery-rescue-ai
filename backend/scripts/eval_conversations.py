"""Offline evaluation harness for pilot-pack/sample_conversations.jsonl (read-only)."""
from __future__ import annotations

import collections
import json
import os
import sys
from pathlib import Path

import django

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from apps.agent.orchestrator import classify_turn  # noqa: E402
from apps.agent.policies import contains_forbidden_promise  # noqa: E402


def main() -> None:
    dataset_path = PROJECT_ROOT / "pilot-pack" / "sample_conversations.jsonl"
    if not dataset_path.exists():
        raise FileNotFoundError(f"Dataset not found: {dataset_path}")

    total = 0
    matched = 0
    forbidden_promise_violations = 0
    by_lang = collections.defaultdict(lambda: {"total": 0, "matched": 0})
    by_action = collections.defaultdict(lambda: {"total": 0, "matched": 0})

    with dataset_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            lang = row["language"]
            turns = row["customer_turns"]
            gold_action = row["gold"]["action"]

            if not turns:
                predicted_action = "no_reply"
                reply_text = ""
            else:
                decision = classify_turn(turns[0], fallback_lang=lang)
                predicted_action = decision.action
                reply_text = decision.reply_text

            if reply_text and predicted_action != "no_promise" and contains_forbidden_promise(reply_text):
                forbidden_promise_violations += 1

            is_hit = predicted_action == gold_action
            total += 1
            if is_hit:
                matched += 1
            by_lang[lang]["total"] += 1
            by_action[gold_action]["total"] += 1
            if is_hit:
                by_lang[lang]["matched"] += 1
                by_action[gold_action]["matched"] += 1

    print(f"Evaluated: {total} conversations")
    print(f"Overall exact action match: {matched}/{total} ({(matched/total)*100:.1f}%)")
    print(f"Forbidden promise violations: {forbidden_promise_violations}")
    print("\nBy language:")
    for lang, stats in sorted(by_lang.items()):
        pct = (stats["matched"] / stats["total"]) * 100 if stats["total"] else 0.0
        print(f"  {lang:8s}: {stats['matched']:3d}/{stats['total']:3d} ({pct:.1f}%)")
    print("\nBy gold action:")
    for action, stats in sorted(by_action.items()):
        pct = (stats["matched"] / stats["total"]) * 100 if stats["total"] else 0.0
        print(f"  {action:16s}: {stats['matched']:3d}/{stats['total']:3d} ({pct:.1f}%)")


if __name__ == "__main__":
    main()
