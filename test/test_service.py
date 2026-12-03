import json
import subprocess
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).parents[1]


def call(body):
  return answer(body)["eligible"]


def answer(body):
  request = {
    "schema": 1,
    "path": "autopilot/reviewed-resolution",
    "body": body,
  }
  result = subprocess.run(
    [sys.executable, str(ROOT / "service.py")],
    input=json.dumps(request), text=True, capture_output=True, check=True,
  )
  return json.loads(result.stdout)["body"]


def fixture():
  grant = {
    "record_id": "change",
    "target_repo": "mobius-os/mobius",
    "target_pr_number": 12,
    "target_head_repository": "owner/mobius",
    "target_branch": "fix/change",
    "target_repo_path": "/review/worktree",
    "granted_head_sha": "a" * 40,
    "blocked_at": "2026-09-12T10:00:00Z",
  }
  record = {
    "id": "change",
    "repo": "mobius-os/mobius",
    "type": "pr",
    "status": "open",
    "number": 12,
    "head_repository": "owner/mobius",
    "branch": "fix/change",
    "plan": {
      "repo": "mobius-os/mobius",
      "head_repository": "owner/mobius",
      "branch": "fix/change",
      "repo_path": "/review/worktree",
      "head_sha": "a" * 40,
    },
    "quality_review": {
      "state": "all_clear",
      "reviewed_head_sha": "a" * 40,
      "reviewed_at": "2026-09-12T10:05:00Z",
    },
  }
  return {"grant": grant, "record": record, "now": "2026-09-12T10:06:00Z"}


class ServicePolicyTests(unittest.TestCase):
  def test_exact_reviewed_resolution_is_eligible(self):
    self.assertTrue(call(fixture()))

  def test_changed_target_or_stale_review_is_not_eligible(self):
    changed = fixture()
    changed["record"]["plan"]["head_sha"] = "b" * 40
    self.assertFalse(call(changed))
    stale = fixture()
    stale["record"]["quality_review"]["reviewed_at"] = "2026-09-12T09:59:59Z"
    self.assertFalse(call(stale))

  def test_only_a_clear_unattended_open_record_is_eligible(self):
    cases = [
      ("review state", ("quality_review", "state"), "reviewing"),
      ("attention flag", ("needs_attention",), True),
      ("attention detail", ("attention",), {"reason": "review"}),
      ("terminal status", ("status",), "merged"),
    ]
    for label, path, value in cases:
      with self.subTest(label=label):
        body = fixture()
        target = body["record"]
        for key in path[:-1]:
          target = target[key]
        target[path[-1]] = value
        self.assertFalse(call(body))

  def test_target_identity_binding_is_enforced(self):
    # A record whose target does not match the grant must stay ineligible. Each
    # field below is otherwise past the earlier repo/status guard, so it isolates
    # the expected/actual tuple comparison.
    mismatches = [
      ("record PR number", "record", ("number",), 999),
      ("record head repository", "record", ("head_repository",), "attacker/mobius"),
      ("record branch", "record", ("plan", "branch"), "fix/other"),
      ("record repo path", "record", ("plan", "repo_path"), "/review/other"),
      ("grant PR number", "grant", ("target_pr_number",), 999),
      ("grant branch", "grant", ("target_branch",), "fix/other"),
    ]
    for label, side, path, value in mismatches:
      with self.subTest(label=label):
        body = fixture()
        target = body[side]
        for key in path[:-1]:
          target = target[key]
        target[path[-1]] = value
        self.assertFalse(call(body))

    # An empty required target field is rejected by the non-empty guard even when
    # the record matches it, so a dropped guard cannot slip through as eligible.
    body = fixture()
    body["grant"]["target_repo_path"] = ""
    body["record"]["plan"]["repo_path"] = ""
    self.assertFalse(call(body), "empty target repo path")


def stopped_on_failed_check():
  """A hand-back raised by a failing-check round, after the checks went green again."""
  body = fixture()
  body["grant"]["blocked_attention_key"] = "checks_failed:FAILURE:" + "a" * 40
  record = body["record"]
  record.pop("quality_review")
  record["needs_attention"] = True
  record["attention"] = {"type": "human_required", "key": "human_required:2026-09-12T10:00:00Z"}
  record["last_check_rollup_state"] = "SUCCESS"
  return body


class ChecksPassingResolutionTests(unittest.TestCase):
  def test_a_failed_check_that_passes_again_releases_the_hand_back(self):
    self.assertEqual(
      answer(stopped_on_failed_check()), {"eligible": True, "resolution": "checks_passing"},
    )

  def test_a_reviewed_repair_still_says_so(self):
    self.assertEqual(answer(fixture()), {"eligible": True, "resolution": "reviewed_repair"})

  def test_it_waits_while_the_checks_still_fail_or_the_cause_was_something_else(self):
    cases = [
      # The sync job drops the key when every failure also fails on the default branch, but GitHub still shows the check red.
      ("only inherited failures", lambda b: b["record"].update(last_check_rollup_state="FAILURE")),
      ("checks still running", lambda b: b["record"].update(last_check_rollup_state="PENDING")),
      ("no rollup recorded", lambda b: b["record"].pop("last_check_rollup_state")),
      ("checks still failing", lambda b: b["record"].update(last_checks_attention_key="checks_failed:FAILURE:x")),
      ("stopped over a review, not a check", lambda b: b["grant"].update(blocked_attention_key="github_activity:2026-09-12")),
      ("no key recorded", lambda b: b["grant"].pop("blocked_attention_key")),
      ("the owner was asked to choose", lambda b: b["record"]["attention"].update(choices=[{"id": "c1"}])),
      ("not a hand-back any more", lambda b: b["record"]["attention"].update(type="checks_failed")),
      ("PR finished", lambda b: b["record"].update(status="merged")),
      ("another repository", lambda b: b["record"].update(repo="other/repo")),
    ]
    for label, change in cases:
      with self.subTest(label=label):
        body = stopped_on_failed_check()
        change(body)
        self.assertEqual(answer(body), {"eligible": False, "resolution": None})


if __name__ == "__main__":
  unittest.main()
