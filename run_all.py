"""
run_all.py — ORCHESTRATION

Job: run every pull script, then build_computed.py, in the right
order. One entry point for cron instead of four separate commands.

If any single step fails, it's logged and the script moves on to the
next one rather than aborting — a failed weather pull shouldn't stop
Garmin data or the computed layer from updating. The final "computed"
step still runs even if an earlier pull failed, using whatever data
files already exist on disk (stale weather is better than no dashboard
update at all).
"""

import json
import subprocess
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

STEPS = [
    ("garmin_pull.py", "Garmin data pull"),
    ("weather_pull.py", "Weather pull"),
    ("sheets_pull.py", "Google Forms sync"),
    ("apply_review.py", "Weekly review decision gate"),  # may update the plan, so runs before anything that reads it
    ("race_predictor.py", "Race prediction"),
    ("build_weekly_summary.py", "Weekly summary build"),
    ("build_session_detail.py", "Session detail build"),  # reads garmin_laps.json
    ("build_decoupling.py", "Aerobic decoupling build"),  # reads garmin_streams.json
    ("build_efficiency.py", "Easy-run efficiency build"),
    ("build_computed.py", "Computed layer build"),
]

# --forms-only: the fast lane, run the moment a form is submitted.
# Garmin and the weather have nothing new to say seconds after a form
# entry, and Garmin is the slowest step by far — skipping both takes the
# run from ~2 minutes to ~15 seconds, which is the difference between a
# reply that feels immediate and one that doesn't.
FORMS_ONLY_STEPS = [
    ("sheets_pull.py", "Google Forms sync"),
    ("apply_review.py", "Weekly review decision gate"),
    # Logging a race is the one form submission whose whole point is to
    # move the predictions, and leaving this out meant they stayed stale
    # until the next morning's full pull. It is pure arithmetic over
    # races.json - no network, no cost.
    ("race_predictor.py", "Race prediction"),
    ("build_weekly_summary.py", "Weekly summary build"),
    ("build_computed.py", "Computed layer build"),
]


# The morning wellness catch-up. The early full pull often runs before
# the watch has synced the night (4 Dec 2026: the only pull ran at 04:38,
# HRV and sleep missing, and GitHub dropped both later slots). The hourly
# forms-only run is the most frequent thing that fires, so between these
# hours it checks whether last night has landed and, if not, does the
# Garmin pull and the builds that read it. Once the night is in, the
# check is false and the fast lane stays fast.
WELLNESS_WINDOW = (6, 13)   # London hours, start inclusive, end exclusive
WELLNESS_STEPS = [
    ("garmin_pull.py", "Garmin data pull (last night missing)"),
]
WELLNESS_BUILDS = [
    ("build_session_detail.py", "Session detail build"),
    ("build_decoupling.py", "Aerobic decoupling build"),
    ("build_efficiency.py", "Easy-run efficiency build"),
]


def last_night_missing(now=None, history_path="garmin_history.json"):
    now = now or datetime.now(ZoneInfo("Europe/London"))
    if not (WELLNESS_WINDOW[0] <= now.hour < WELLNESS_WINDOW[1]):
        return False
    today = now.date().isoformat()
    try:
        with open(history_path) as f:
            rows = json.load(f)
    except (FileNotFoundError, ValueError):
        return True
    row = next((r for r in rows if r.get("date") == today), None)
    return not row or row.get("hrv_last_night") is None or row.get("sleep_score") is None


def run_step(script, label):
    print(f"\n--- {label} ({script}) ---")
    result = subprocess.run(
        [sys.executable, script],
        capture_output=True, text=True,
    )
    print(result.stdout)
    if result.returncode != 0:
        print(f"FAILED: {label}")
        print(result.stderr)
        return False
    return True


def main():
    forms_only = "--forms-only" in sys.argv
    steps = FORMS_ONLY_STEPS if forms_only else STEPS
    mode = " (forms only)" if forms_only else ""
    if forms_only and last_night_missing():
        # Garmin first; its builds slot in before the computed layer.
        steps = WELLNESS_STEPS + steps[:-1] + WELLNESS_BUILDS + steps[-1:]
        mode = " (forms only + last night's Garmin data, which was missing)"
    print(f"=== run_all.py started {datetime.now().isoformat()}{mode} ===")
    results = {}
    for script, label in steps:
        results[label] = run_step(script, label)

    print("\n=== Summary ===")
    for label, ok in results.items():
        print(f"{'OK' if ok else 'FAILED'}: {label}")

    if not all(results.values()):
        print("\nOne or more steps failed — check output above.")
        sys.exit(1)

    print("\nAll steps completed.")


if __name__ == "__main__":
    main()
