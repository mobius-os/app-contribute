import copy
import datetime
import importlib
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import types
import unittest
import urllib.error
import urllib.parse
from contextlib import redirect_stderr
from unittest.mock import patch

JOB = os.path.join(os.path.dirname(__file__), "..", "job.sh")


def _job_python():
  with open(JOB, encoding="utf-8") as source:
    text = source.read()
  start = text.index("python3 - <<'PY'")
  body = text[text.index("\n", start) + 1:]
  return body[:body.index("\nPY\n")]


def _load_record_target(app_id="80"):
  source = _job_python()
  start = source.index("_RECORD_INTENT_ID = ")
  end = source.index("\ndef _notify_attention")
  scope = {"re": re, "APP_ID": app_id}
  exec(source[start:end], scope)
  return scope["_record_target"]


def _http_error(code, detail=None):
  body = io.BytesIO(json.dumps({"detail": detail}).encode()) if detail else None
  return urllib.error.HTTPError("https://fixture.invalid", code, "fixture", {}, body)


# The modules job.sh imports, loaded with the real datetime before a pass runs on a fixed clock.
_JOB_MODULES = (
  "ledger_scan", "github_events", "job_github", "review_again_alerts", "lifecycle_job",
  "lifecycle_backfill", "lifecycle_shadow", "prepared_reconcile", "publication_observe",
)


def _clock_module(at):
  # The `datetime` module job.sh imports, whose now() is the pass's fixed time.
  class Clock(datetime.datetime):
    @classmethod
    def now(cls, tz=None):
      return at if tz is None else at.astimezone(tz)

  shim = types.ModuleType("datetime")
  shim.__dict__.update({k: v for k, v in vars(datetime).items() if not k.startswith("__")})
  shim.datetime = Clock
  return shim


class FakeResponse:
  def __init__(self, body=None, headers=None):
    self.body = json.dumps(body).encode() if body is not None else b""
    self.headers = headers or {}

  def read(self):
    return self.body

  def __enter__(self):
    return self

  def __exit__(self, *args):
    pass


class RawResponse(FakeResponse):
  def __init__(self, body, status=200):
    super().__init__(headers={})
    self.body, self.status = body, status

  def read(self, size=-1):
    return self.body if size is None or size < 0 else self.body[:size]


def github_request_as_gh(request):
  """(args, graphql): the `gh api` command a fixture answers for one request to Möbius's read routes.

  The fixtures describe GitHub as `gh api` printed it (args, exit code, stdout, stderr), so each read
  the job now makes through /api/github/... is shown to them in that shape. The query stays last."""
  path = urllib.parse.urlsplit(request.full_url).path
  if path == "/api/github/graphql":
    body = json.loads(request.data)
    args = ["gh", "api", "graphql"]
    for key, value in (body.get("variables") or {}).items():
      args += ["-F" if isinstance(value, int) else "-f", "%s=%s" % (key, value)]
    return args + ["-f", "query=" + body["query"]], True
  endpoint = request.full_url.split("/api/github/api/", 1)[1]
  accept = request.get_header("Accept")
  return ["gh", "api"] + (["-H", "Accept: " + accept] if accept else []) + [endpoint], False


def github_answer_from_gh(url, done, graphql):
  """What Möbius's read route answers for the fixture's `gh` outcome: GitHub's own status and body.

  gh exits non-zero both for a GraphQL answer holding `errors` (GitHub said 200) and for an HTTP
  failure (its stderr ends "(HTTP 404)"); with neither, it never reached GitHub (the route's 502)."""
  out = done.stdout if isinstance(done.stdout, str) else (done.stdout or b"").decode()
  if done.returncode == 0:
    return RawResponse(out.encode())
  if graphql:
    try:
      body = json.loads(out)
    except ValueError:
      body = None
    if isinstance(body, dict) and ("errors" in body or "data" in body):
      return RawResponse(out.encode())
  status = re.search(r"\(HTTP (\d{3})\)", done.stderr or "")
  if status:
    raise urllib.error.HTTPError(url, int(status.group(1)), "fixture", {}, io.BytesIO(out.encode()))
  raise urllib.error.HTTPError(url, 502, "fixture", {}, io.BytesIO(b'{"detail": "GitHub request failed."}'))


class JobEndpoints:
  """Run the entire heredoc, real ledger scan and loop, with no external I/O.

  The supervisor serializes scheduled runs; storage writers can still race
  either refresh or delivery confirmation. Hooks model those interleavings.
  Notification sends deliberately have NO idempotency, matching the endpoint.
  """
  def __init__(self):
    self.record = {
      "id": "fixture-record", "type": "pr", "status": "open",
      "title": "Fixture", "url": "https://github.com/example/project/pull/1",
      "created_at": "2026-01-01T00:00:00Z", "head_sha": "head-one",
    }
    self.node = {
      "__typename": "PullRequest", "state": "OPEN", "mergeable": "MERGEABLE",
      "comments": {"nodes": [{
        "url": "https://github.com/example/project/pull/1#comment",
        "createdAt": "2026-01-02T00:00:00Z", "author": {"login": "reviewer"},
        "authorAssociation": "MEMBER",
      }]},
    }
    self.version = 1
    self.state_dir = None  # a folder that outlives a pass (the job's own job-state); None: a fresh one per pass
    self.version_available = True
    self.settings = None  # the app's settings.json; None answers 404, as an app that never saved one
    self.news = None  # what the review-news search answers (news_alerts.py); None: it cannot be read
    self.viewer = None  # the signed-in GitHub login the batched read returns
    self.send_results = []
    self.respond_results = []
    self.platform = None  # an AutopilotPlatform answering /respond instead of respond_results
    self.clock = None  # an aware datetime: each pass runs at it, then it moves on 15 minutes
    self.sent = []
    self.send_attempts = []
    self.responded = []
    self.puts = []
    self.unexpected = []
    self.on_send = None
    self.on_put = None
    self.on_read = None
    self.record_reads = 0
    self.lookups = []
    self.lookup_failures = []
    self.github_requests = []  # every read through Möbius's GitHub routes, as the gh command it replaced
    self.processes = []  # programs the job tried to start: it must start none
    self.errors = io.StringIO()

  def change(self, **fields):
    self.record.update(copy.deepcopy(fields))
    self.version += 1

  def urlopen(self, request, **kwargs):
    assert request.full_url.startswith("https://fixture.invalid/")
    method = request.get_method()
    path = urllib.parse.urlsplit(request.full_url).path
    if path.startswith("/api/github/api/") or path == "/api/github/graphql":
      assert request.get_header("Authorization") == "Bearer fixture-token"
      args, graphql = github_request_as_gh(request)
      self.github_requests.append(args)
      return github_answer_from_gh(request.full_url, self.gh(args), graphql)
    body = json.loads(request.data) if request.data else None
    if method == "GET" and path == "/api/storage/apps-list/80/contributions/":
      return FakeResponse({"entries": [{
        "name": "fixture-record.json", "type": "file", "size": 100,
        "modified_at": "2026-01-01T00:00:00Z",
      }]})
    if method == "GET" and path == "/api/storage/apps/80/settings.json":
      if self.settings is None:
        raise _http_error(404)
      return FakeResponse(self.settings)
    if path == "/api/storage/apps/80/contributions/fixture-record.json":
      if method == "GET":
        self.record_reads += 1
        self.assert_versioned_read(request)
        if self.on_read:
          self.on_read(self.record_reads)
        return FakeResponse(self.record, {"ETag": str(self.version)}
                            if self.version_available else {})
      if method == "PUT":
        self.puts.append(copy.deepcopy(body))
        if self.on_put:
          self.on_put(body)
        if request.get_header("If-match") != str(self.version):
          raise _http_error(412)
        self.change(**body)
        return FakeResponse(headers={"ETag": str(self.version)})
    if method == "POST" and path == "/api/notifications/send":
      self.send_attempts.append(body)
      result = self.send_results.pop(0) if self.send_results else None
      if isinstance(result, Exception):
        raise result
      self.sent.append(body)
      if self.on_send:
        self.on_send()
      return FakeResponse({"id": "notice-%d" % len(self.sent)})
    if method == "POST" and path.endswith("/respond"):
      self.responded.append(body)
      if self.platform:
        return FakeResponse(self.platform.respond(body["attention"]))
      result = self.respond_results.pop(0) if self.respond_results else {"status": "not_granted"}
      if isinstance(result, Exception):
        raise result
      return FakeResponse(result)
    if method == "POST" and path.endswith("/cleanup-staging"):
      return FakeResponse({"status": "cleaned"})
    self.unexpected.append((method, path))
    raise AssertionError(self.unexpected[-1])

  @staticmethod
  def assert_versioned_read(request):
    assert request.get_header("X-mobius-version") == "1"

  def gh(self, args, **kwargs):
    if args[:3] == ["gh", "api", "graphql"]:
      if self.news and "ContributeNewsAlerts" in args[-1]:
        return subprocess.CompletedProcess(args, 0, json.dumps({"data": self.news}), "")
      data = {"r0": self.fetched_node(args[-1])}
      if self.viewer:
        data["viewer"] = {"login": self.viewer}
      return subprocess.CompletedProcess(args, 0, json.dumps({"data": data}), "")
    if len(args) == 3 and args[:2] == ["gh", "api"]:
      return self.rest_event(args)
    self.unexpected.append(args)
    raise AssertionError(args)

  def fetched_node(self, query):
    # GitHub returns only the requested tail of each connection, oldest first.
    node = copy.deepcopy(self.node)
    for field in ("comments", "reviews"):
      window = re.search(r"%s\(last: (\d+)\)" % field, query)
      if window and isinstance(node.get(field), dict):
        node[field]["nodes"] = node[field]["nodes"][-int(window.group(1)):]
    return node

  def rest_event(self, args):
    # The REST view of one exact comment or review, read from the whole thread.
    path = args[2]
    self.lookups.append(path)
    failure = self.lookup_failures.pop(0) if self.lookup_failures else None
    if failure:
      return subprocess.CompletedProcess(args, 1, "", "gh: %s\n" % failure)
    found = None
    comment = re.fullmatch(r"repos/example/project/issues/comments/(\d+)", path)
    review = re.fullmatch(r"repos/example/project/pulls/1/reviews/(\d+)", path)
    if comment:
      for item in (self.node.get("comments") or {}).get("nodes") or []:
        if item["url"].endswith("#issuecomment-" + comment.group(1)):
          found = {"html_url": item["url"], "created_at": item["createdAt"]}
          found["author_association"] = item.get("authorAssociation")
    elif review:
      for item in (self.node.get("reviews") or {}).get("nodes") or []:
        if item["url"].endswith("#pullrequestreview-" + review.group(1)):
          found = {"html_url": item["url"], "submitted_at": item["submittedAt"],
                   "state": item["state"]}
          found["author_association"] = item.get("authorAssociation")
    else:
      self.unexpected.append(args)
      raise AssertionError(args)
    if not found:
      return subprocess.CompletedProcess(
        args, 1, json.dumps({"message": "Not Found", "status": "404"}),
        "gh: Not Found (HTTP 404)\n",
      )
    return subprocess.CompletedProcess(args, 0, json.dumps(found), "")

  def no_process(self, args, **kwargs):
    self.processes.append(args)
    raise AssertionError("the job started %r" % (args,))

  def run(self):
    # No shell, live token, gh process, or real urlopen is ever used. Each pass
    # loses process memory, so retries can succeed only from durable records.
    modules = {}
    if self.clock:
      with patch.object(sys, "path", [os.path.abspath(os.path.dirname(JOB))] + sys.path):
        for name in _JOB_MODULES:
          importlib.import_module(name)
      modules = {"datetime": _clock_module(self.clock)}
      self.clock += datetime.timedelta(minutes=15)
    with tempfile.TemporaryDirectory() as fresh, patch.dict(sys.modules, modules), patch.dict(os.environ, {
      "API_BASE_URL": "https://fixture.invalid", "APP_TOKEN": "fixture-token",
      "APP_ID": "80", "SCRIPT_DIR": os.path.abspath(os.path.dirname(JOB)),
      "APP_JOB_STATE_DIR": self.state_dir or fresh,
    }), patch("urllib.request.urlopen", self.urlopen), patch("subprocess.run", self.no_process), \
        patch.object(sys, "path", list(sys.path)), redirect_stderr(self.errors):
      try:
        exec(compile(_job_python(), JOB, "exec"), {"__name__": "__main__"})
      except SystemExit as exc:
        assert exc.code in (None, 0)
    assert not self.unexpected, self.unexpected
    assert not self.processes, self.processes


class ContributionPushTest(unittest.TestCase):
  def test_complete_intent_boundaries_and_app_fallback(self):
    target = _load_record_target()
    for value in ("a", "fixture-record_20260101.v2", "a" * 121):
      with self.subTest(value=value):
        self.assertEqual(target({"id": value}), "/shell/?app=80&intent=review:" + value)
    for value in ("", "../x y", "a\n", "a\r\n", "a\tb", "a/b", "a&x=y",
                  "a%0A", "é", ".a", "-a", "a:b", "a?b", "a#b", "a" * 122,
                  "a" * 127, "a" * 128, "a" * 129):
      with self.subTest(value=value):
        self.assertEqual(target({"id": value}), "/shell/?app=80")
    self.assertEqual(target({}), "/shell/?app=80")

  def test_published_record_opens_its_pull_request_page(self):
    target = _load_record_target()
    rec = {"id": "fixture-record", "type": "pr", "repo": "mobius-os/mobius", "number": 2041}
    self.assertEqual(target(rec), "/shell/?app=80&intent=pr:mobius-os:mobius:2041")
    for bad in ({"type": "issue"}, {"number": None}, {"number": 0}, {"number": True}, {"number": "7"},
                {"repo": "mobius-os"}, {"repo": "../x/y"}, {"repo": "a/b/c"},
                {"repo": "o" * 39 + "/" + "n" * 100, "number": 1234567890}):
      with self.subTest(bad=bad):
        self.assertEqual(
          target({**rec, **bad}), "/shell/?app=80&intent=review:fixture-record")

  def test_failed_send_retries_standing_attention_then_stays_quiet(self):
    job = JobEndpoints()
    job.send_results = [_http_error(503)]
    job.run()
    self.assertEqual(len(job.send_attempts), 1)
    self.assertNotIn("announced_at", job.record["attention"])
    job.run()
    self.assertEqual(len(job.sent), 1)
    self.assertTrue(job.record["attention"]["announced_at"])
    job.run()
    job.node["mergeable"] = "UNKNOWN"  # unrelated refresh must also stay quiet
    job.run()
    self.assertEqual(len(job.sent), 1)
    self.assertEqual(job.sent[0]["target"], "/shell/?app=80&intent=review:fixture-record")

  def test_failed_send_retries_when_the_next_pass_also_changes_metadata(self):
    job = JobEndpoints()
    job.send_results = [TimeoutError("fixture")]
    job.run()
    job.node["mergeable"] = "UNKNOWN"
    job.run()
    self.assertEqual(len(job.sent), 1)

  def test_autopilot_transients_retain_fallback_until_it_is_announced(self):
    for failure in (_http_error(409), _http_error(429), _http_error(503), TimeoutError("fixture")):
      for fallback in ({"status": "not_granted"}, _http_error(404), _http_error(403)):
        with self.subTest(failure=failure, fallback=fallback):
          job = JobEndpoints()
          job.change(autopilot={"enabled": True})
          job.respond_results = [failure, fallback, fallback, fallback]
          job.send_results = [_http_error(503)]
          job.run()
          self.assertEqual(job.send_attempts, [])
          job.run()
          self.assertEqual(len(job.send_attempts), 1)
          job.run()
          job.run()
          self.assertEqual(len(job.sent), 1)
          self.assertTrue(job.record["attention"]["announced_at"])

  def test_autopilot_claimed_or_deduped_attention_is_not_classic_delivery(self):
    job = JobEndpoints()
    job.change(autopilot={"enabled": True})
    job.respond_results = [{"status": "claimed"}, {"status": "deduped"}]
    job.run()
    job.run()
    self.assertEqual(len(job.responded), 2)
    self.assertEqual(job.sent, [])
    self.assertNotIn("announced_at", job.record["attention"])

  def test_an_outside_comment_reaches_the_owner_but_never_starts_autopilot(self):
    job = JobEndpoints()
    job.node["comments"]["nodes"][0].update(
      authorAssociation="NONE", author={"login": "drive-by"},
    )
    job.change(autopilot={"enabled": True})
    job.run()
    job.run()
    self.assertEqual(job.responded, [])
    self.assertOutsideNote(job)
    self.assertEqual(len(job.sent), 1)
    self.assertIn("drive-by", job.sent[0]["body"])

  def test_an_approval_is_announced_once_with_and_without_automatic_follow_up(self):
    review = {"url": "https://github.com/example/project/pull/1#pullrequestreview-5", "state": "APPROVED",
              "submittedAt": "2026-01-03T00:00:00Z", "author": {"login": "reviewer"}}
    for association, autopilot in (("MEMBER", True), ("MEMBER", False), ("NONE", True)):
      with self.subTest(association=association, autopilot=autopilot), tempfile.TemporaryDirectory() as state:
        job = JobEndpoints()
        job.state_dir = state
        job.change(autopilot={"enabled": autopilot})
        job.node["comments"]["nodes"] = []
        job.news = {"viewer": {"login": "me"}, "requested": {"nodes": []}, "mine": {"nodes": []}}
        job.run()
        job.node["reviews"] = {"nodes": [dict(review, authorAssociation=association)]}
        job.news["mine"]["nodes"] = [{
          "number": 1, "title": "Fixture", "repository": {"nameWithOwner": "example/project"},
          "latestOpinionatedReviews": {"nodes": [dict(review, id="PRR_5")]},
        }]
        job.run()
        job.run()
        self.assertEqual([sent["title"] for sent in job.sent], ["reviewer approved your PR"])

  def test_a_change_request_switched_off_is_recorded_without_telling_and_still_followed_up(self):
    review = {"url": "https://github.com/example/project/pull/1#pullrequestreview-6", "state": "CHANGES_REQUESTED",
              "submittedAt": "2026-01-03T00:00:00Z", "author": {"login": "reviewer"}, "authorAssociation": "MEMBER"}
    for news in ({"viewer": {"login": "me"}, "requested": {"nodes": []}, "mine": {"nodes": []}}, None):
      for on, autopilot in ((True, False), (False, False), (False, True)):
        with self.subTest(github_news=bool(news), on=on, autopilot=autopilot), tempfile.TemporaryDirectory() as state:
          job = JobEndpoints()
          job.state_dir, job.news = state, news
          job.settings = {"news_alerts": {"changes_requested": on}}
          job.change(autopilot={"enabled": autopilot})
          job.node["comments"]["nodes"] = []
          job.node["reviewDecision"] = "CHANGES_REQUESTED"
          job.node["reviews"] = {"nodes": [review]}
          job.run()
          self.assertEqual(len(job.sent), 1 if on else 0)
          self.assertEqual(job.record["attention"]["type"], "changes_requested")
          self.assertTrue(job.record["attention"].get("announced_at"))
          self.assertEqual(len(job.responded), 1 if autopilot else 0, "following up does not depend on the switch")
          job.settings = None
          job.run()
          self.assertEqual(len(job.sent), 1 if on else 0, "switching it on later tells nothing old")

  def assertOutsideNote(self, job):
    # Outside activity is information beside the record: announced once, and
    # never a reason the contribution "needs attention".
    self.assertEqual(job.record["outside_activity"]["type"], "outside_activity")
    self.assertFalse(job.record.get("needs_attention"))
    self.assertIsNone(job.record.get("attention"))

  def _legacy_pending(self, job, association, attention_type):
    # A record written before authors were classified: its pending attention
    # names the newest comment, which the activity cursor already covers.
    comment = job.node["comments"]["nodes"][0]
    comment.update(authorAssociation=association, author={"login": "commenter"})
    job.change(
      autopilot={"enabled": True},
      last_github_activity_at=comment["createdAt"],
      needs_attention=True,
      attention={
        "type": attention_type,
        "key": "%s:%s" % (attention_type, comment["createdAt"]),
        "title": "New GitHub activity", "message": "New comment from commenter.",
        "url": comment["url"], "event_at": comment["createdAt"],
        "detected_at": "2026-01-02T00:05:00Z",
      },
    )
    job.respond_results = [{"status": "claimed"}] * 3

  def test_legacy_pending_activity_without_trusted_provenance_is_notification_only(self):
    for attention_type in ("github_activity", "changes_requested"):
      with self.subTest(attention_type=attention_type):
        job = JobEndpoints()
        self._legacy_pending(job, "NONE", attention_type)
        job.run()
        job.run()
        self.assertEqual(job.responded, [])
        self.assertOutsideNote(job)
        self.assertEqual(job.record["outside_activity"]["downgraded_from"], attention_type)
        self.assertEqual(len(job.sent), 1)
        job.run()
        self.assertEqual(len(job.sent), 1)

  def test_downgrading_an_already_announced_legacy_attention_stays_quiet(self):
    job = JobEndpoints()
    self._legacy_pending(job, "NONE", "github_activity")
    job.change(
      autopilot={"enabled": False},
      attention=dict(job.record["attention"], announced_at="2026-01-02T00:06:00Z"),
    )
    job.run()
    job.run()
    self.assertOutsideNote(job)
    self.assertEqual(job.record["outside_activity"]["announced_at"], "2026-01-02T00:06:00Z")
    self.assertEqual(job.sent, [])
    self.assertEqual(job.responded, [])

  def test_legacy_pending_activity_from_a_maintainer_still_reaches_autopilot(self):
    job = JobEndpoints()
    self._legacy_pending(job, "MEMBER", "github_activity")
    key = job.record["attention"]["key"]
    job.run()
    self.assertEqual([r["attention"]["key"] for r in job.responded], [key])
    self.assertEqual(job.record["attention"]["type"], "github_activity")
    self.assertEqual(job.sent, [])

  def test_a_newer_outside_comment_keeps_an_undelivered_trusted_retry(self):
    job = JobEndpoints()  # one MEMBER comment
    job.change(autopilot={"enabled": True})
    job.respond_results = [TimeoutError("fixture")] + [{"status": "claimed"}] * 3
    job.run()
    trusted_key = job.record["attention"]["key"]
    job.node["comments"]["nodes"].append({
      "url": "https://github.com/example/project/pull/1#outside",
      "createdAt": "2026-01-03T00:00:00Z", "author": {"login": "drive-by"},
      "authorAssociation": "NONE",
    })
    job.run()
    self.assertEqual(
      [r["attention"]["key"] for r in job.responded], [trusted_key, trusted_key],
    )
    self.assertEqual(job.record["attention"]["key"], trusted_key)
    self.assertEqual(len(job.sent), 1)
    self.assertIn("drive-by", job.sent[0]["body"])
    job.run()
    self.assertEqual(len(job.sent), 1)

  def _trusted_comment_then_outside_flood(self, job, association="MEMBER"):
    # A maintainer comments, its round's /respond times out, then more outside
    # comments than the job's fetched window (last: 10) push it off the tail.
    trusted = job.node["comments"]["nodes"][0]
    trusted.update(url="https://github.com/example/project/pull/1#issuecomment-1")
    job.change(autopilot={"enabled": True})
    job.respond_results = [TimeoutError("fixture")] + [{"status": "claimed"}] * 4
    job.run()
    self.assertEqual(job.lookups, [])  # an event on the fetched page proves itself
    key = job.record["attention"]["key"]
    trusted["authorAssociation"] = association
    job.node["comments"]["nodes"] += [{
      "url": "https://github.com/example/project/pull/1#issuecomment-%d" % (100 + i),
      "createdAt": "2026-01-03T00:%02d:00Z" % i, "author": {"login": "drive-by-%d" % i},
      "authorAssociation": "NONE",
    } for i in range(11)]
    return key

  def test_more_outside_comments_than_the_fetched_window_keep_a_trusted_retry(self):
    job = JobEndpoints()
    trusted_key = self._trusted_comment_then_outside_flood(job)
    job.run()
    job.run()
    # Every pass retries the maintainer's event; no outsider ever starts a round.
    self.assertEqual(
      [r["attention"]["key"] for r in job.responded], [trusted_key] * 3,
    )
    self.assertEqual(job.record["attention"]["type"], "github_activity")
    self.assertEqual(job.record["attention"]["key"], trusted_key)
    # Each cursor names the event its own class last raised or filed.
    self.assertEqual(job.record["last_github_activity_at"], "2026-01-02T00:00:00Z")
    self.assertEqual(job.record["last_outside_activity_at"], "2026-01-03T00:10:00Z")
    # The trusted event was resolved by its own ID, once per pass, not by
    # scanning the thread.
    self.assertEqual(job.lookups, ["repos/example/project/issues/comments/1"] * 2)
    # The newest outside comment is reported once, beside the pending retry.
    self.assertEqual(len(job.sent), 1)
    self.assertIn("drive-by-10", job.sent[0]["body"])
    self.assertEqual(job.record["outside_activity"]["key"], "outside_activity:2026-01-03T00:10:00Z")

  def test_an_off_page_event_whose_author_lost_standing_is_notification_only(self):
    job = JobEndpoints()
    self._trusted_comment_then_outside_flood(job, association="NONE")
    job.run()
    job.run()
    # Revalidated by its own ID, then refused: only the first, failed attempt
    # ever reached /respond, and the owner hears about the newest comment.
    self.assertIn("repos/example/project/issues/comments/1", job.lookups)
    self.assertEqual(len(job.responded), 1)
    self.assertOutsideNote(job)
    self.assertEqual(len(job.sent), 1)

  def test_a_deleted_off_page_event_is_notification_only(self):
    job = JobEndpoints()
    self._trusted_comment_then_outside_flood(job)
    del job.node["comments"]["nodes"][0]
    job.run()
    job.run()
    self.assertIn("repos/example/project/issues/comments/1", job.lookups)
    self.assertEqual(len(job.responded), 1)
    self.assertOutsideNote(job)
    self.assertEqual(len(job.sent), 1)

  def test_an_unavailable_lookup_holds_the_trusted_retry_without_running_it(self):
    job = JobEndpoints()
    trusted_key = self._trusted_comment_then_outside_flood(job)
    job.lookup_failures = ["Bad Gateway (HTTP 502)"]
    job.run()
    # Unproven this pass: no round, no downgrade, no notice for the trusted
    # event; the outside comment is still reported on its own.
    self.assertEqual(len(job.responded), 1)
    self.assertEqual(job.record["attention"]["key"], trusted_key)
    self.assertEqual(job.record["attention"]["type"], "github_activity")
    self.assertEqual(len(job.sent), 1)
    self.assertIn("drive-by-10", job.sent[0]["body"])
    job.run()
    self.assertEqual([r["attention"]["key"] for r in job.responded], [trusted_key] * 2)
    self.assertEqual(len(job.sent), 1)

  def test_platform_human_required_remains_platform_owned(self):
    for autopilot in (False, True):
      with self.subTest(autopilot=autopilot):
        job = JobEndpoints()
        job.node["comments"] = {"nodes": []}
        attention = {"type": "human_required", "key": "human_required:fixture"}
        job.change(needs_attention=True, attention=attention, autopilot={"enabled": autopilot})
        job.run()  # writes mergeable metadata
        job.run()  # no refresh patch
        self.assertEqual(job.record["attention"], attention)
        self.assertEqual(job.sent, [])
        self.assertEqual(job.responded, [])

  def test_unconfirmed_legacy_attention_is_announced_once_not_assumed_delivered(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.change(needs_attention=True, attention={"type": "github_activity", "key": "legacy"})
    job.run()
    job.run()
    self.assertEqual(len(job.sent), 1)

  def test_refresh_cas_conflict_does_not_notify_or_overwrite_another_writer(self):
    job = JobEndpoints()
    def race(body):
      job.on_put = None
      job.change(title="Concurrent title", needs_attention=False)
    job.on_put = race
    job.run()
    self.assertEqual(job.sent, [])
    self.assertEqual(job.record["title"], "Concurrent title")
    job.run()
    self.assertEqual(len(job.sent), 1)

  def test_missing_storage_version_never_writes_or_sends(self):
    job = JobEndpoints()
    job.version_available = False
    job.run()
    self.assertEqual(job.sent, [])
    self.assertEqual(job.puts, [])

  def test_confirmation_cas_preserves_concurrent_fields_without_resending(self):
    job = JobEndpoints()
    job.on_send = lambda: job.change(title="Concurrent title", chat_ids=["fixture-chat"])
    job.run()
    self.assertEqual(job.record["title"], "Concurrent title")
    self.assertEqual(job.record["chat_ids"], ["fixture-chat"])
    self.assertTrue(job.record["attention"]["announced_at"])
    job.run()
    self.assertEqual(len(job.sent), 1)

  def test_confirmation_retries_a_second_cas_race_without_sending_again(self):
    job = JobEndpoints()
    conflicts = []
    def race(body):
      if (body.get("attention") or {}).get("announced_at") and len(conflicts) < 2:
        conflicts.append(True)
        job.change(summary="Concurrent edit %d" % len(conflicts))
    job.on_put = race
    job.run()
    self.assertEqual(len(conflicts), 2)
    self.assertEqual(job.record["summary"], "Concurrent edit 2")
    self.assertTrue(job.record["attention"]["announced_at"])
    job.run()
    self.assertEqual(len(job.sent), 1)

  def test_lost_confirmation_is_retryable_but_cannot_promise_exactly_once(self):
    job = JobEndpoints()
    def fail_confirmation(body):
      if (body.get("attention") or {}).get("announced_at"):
        raise _http_error(503)
    job.on_put = fail_confirmation
    job.run()
    self.assertEqual(len(job.sent), 1)
    self.assertNotIn("announced_at", job.record["attention"])
    self.assertIn("attention delivery", job.errors.getvalue())
    job.on_put = None
    job.run()
    # The send API accepts no idempotency key. A successful send followed by
    # lost confirmation may repeat, rather than permanently losing failures.
    self.assertEqual(len(job.sent), 2)
    self.assertTrue(job.record["attention"]["announced_at"])
    job.run()
    self.assertEqual(len(job.sent), 2)

  def test_no_version_on_pending_delivery_read_does_not_send(self):
    job = JobEndpoints()
    job.send_results = [_http_error(503)]
    job.run()
    job.version_available = False
    job.run()
    self.assertEqual(len(job.send_attempts), 1)
    self.assertNotIn("announced_at", job.record["attention"])

  def test_confirmation_cas_never_resurrects_dismissed_or_replaced_attention(self):
    for attention in (None, {"type": "human_required", "key": "human_required:fixture"},
                      {"type": "github_activity", "key": "new-event"}):
      with self.subTest(attention=attention):
        job = JobEndpoints()
        job.on_send = lambda: job.change(needs_attention=bool(attention), attention=attention)
        job.run()
        self.assertEqual(job.record["attention"], attention)
        self.assertEqual(job.record["needs_attention"], bool(attention))
        self.assertEqual(len(job.sent), 1)

  def test_fresh_routing_read_respects_concurrent_dismiss_escalation_and_close(self):
    for fields in ({"needs_attention": False, "attention": None},
                   {"attention": {"type": "human_required", "key": "human_required:fixture"}},
                   {"status": "closed"}):
      with self.subTest(fields=fields):
        job = JobEndpoints()
        def race(read_count):
          if read_count == 2:
            job.change(**fields)
        job.on_read = race
        job.run()
        self.assertEqual(job.sent, [])

  def test_new_attention_key_is_announced_after_an_earlier_success(self):
    job = JobEndpoints()
    job.run()
    job.node["comments"]["nodes"][0]["createdAt"] = "2026-01-03T00:00:00Z"
    job.run()
    job.run()
    self.assertEqual(len(job.sent), 2)

  def test_checks_recovery_then_failure_can_announce_the_same_head_again(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    rollup = {"state": "FAILURE"}
    job.node["commits"] = {"nodes": [{"commit": {"statusCheckRollup": rollup}}]}
    job.run()
    job.run()
    rollup["state"] = "SUCCESS"
    job.run()
    self.assertIsNone(job.record["attention"])
    rollup["state"] = "FAILURE"
    job.run()
    job.run()
    self.assertEqual(len(job.sent), 2)

  def test_resolved_conflict_leaves_needs_you_when_the_pr_can_merge_again(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.node["mergeable"] = "CONFLICTING"
    job.run()
    self.assertEqual(job.record["attention"]["type"], "merge_conflict")
    job.node["mergeable"] = "MERGEABLE"
    job.run()
    self.assertFalse(job.record["needs_attention"])
    self.assertIsNone(job.record["attention"])

  def test_approval_clears_an_earlier_changes_request(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [{
      "url": "https://github.com/example/project/pull/1#pullrequestreview-1",
      "submittedAt": "2026-01-02T00:00:00Z", "state": "CHANGES_REQUESTED",
      "author": {"login": "reviewer"}, "authorAssociation": "MEMBER",
    }]}
    job.run()
    self.assertEqual(job.record["attention"]["type"], "changes_requested")
    job.node["reviewDecision"] = "APPROVED"
    job.run()
    self.assertFalse(job.record["needs_attention"])
    self.assertIsNone(job.record["attention"], "a resolved request is not kept as outside activity")

  def test_conflict_masked_by_failing_checks_is_raised_once_checks_pass(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    rollup = {"state": "FAILURE"}
    job.node["commits"] = {"nodes": [{"commit": {"statusCheckRollup": rollup}}]}
    job.node["mergeable"] = "CONFLICTING"
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    rollup["state"] = "SUCCESS"
    job.run()
    self.assertTrue(job.record["needs_attention"])
    self.assertEqual(job.record["attention"]["type"], "merge_conflict")
    job.run()
    self.assertEqual(job.record["attention"]["type"], "merge_conflict")

  def test_raised_conflict_returns_unannounced_again_after_failing_checks_pass(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.node["mergeable"] = "CONFLICTING"
    job.run()
    conflict = copy.deepcopy(job.record["attention"])
    self.assertEqual(conflict["type"], "merge_conflict")
    rollup = {"state": "FAILURE"}
    job.node["commits"] = {"nodes": [{"commit": {"statusCheckRollup": rollup}}]}
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    sent = len(job.sent)
    rollup["state"] = "SUCCESS"
    job.run()
    job.run()
    self.assertTrue(job.record["needs_attention"])
    self.assertEqual(job.record["attention"]["key"], conflict["key"])
    self.assertEqual(job.record["attention"]["detected_at"], conflict["detected_at"])
    self.assertEqual(len(job.sent), sent, "a returning blocker was already announced")
    self.assertFalse(job.record.get("waiting_attention"))
    job.node["mergeable"] = "MERGEABLE"
    job.run()
    self.assertFalse(job.record["needs_attention"])

  def test_changes_request_returns_after_failing_checks_pass(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [{
      "url": "https://github.com/example/project/pull/1#pullrequestreview-1",
      "submittedAt": "2026-01-02T00:00:00Z", "state": "CHANGES_REQUESTED",
      "author": {"login": "reviewer"}, "authorAssociation": "MEMBER",
    }]}
    job.run()
    rollup = {"state": "FAILURE"}
    job.node["commits"] = {"nodes": [{"commit": {"statusCheckRollup": rollup}}]}
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    rollup["state"] = "SUCCESS"
    job.run()
    self.assertEqual(job.record["attention"]["type"], "changes_requested")

  def test_a_waiting_blocker_resolved_on_github_does_not_return(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.node["mergeable"] = "CONFLICTING"
    job.run()
    rollup = {"state": "FAILURE"}
    job.node["commits"] = {"nodes": [{"commit": {"statusCheckRollup": rollup}}]}
    job.run()
    job.node["mergeable"] = "MERGEABLE"
    rollup["state"] = "SUCCESS"
    job.run()
    self.assertFalse(job.record["needs_attention"])
    self.assertFalse(job.record.get("waiting_attention"))

  def test_dismissed_conflict_is_not_raised_again_for_the_same_head(self):
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.node["mergeable"] = "CONFLICTING"
    job.run()
    sent = len(job.sent)
    job.change(needs_attention=False)
    job.run()
    job.run()
    self.assertFalse(job.record["needs_attention"])
    self.assertEqual(len(job.sent), sent)

  def test_terminal_notifications_target_the_record_without_stale_attention(self):
    for state in ("MERGED", "CLOSED"):
      for record_id in ("fixture-record", "a" * 121, "a" * 122, "bad\n"):
        with self.subTest(state=state, record_id=record_id):
          job = JobEndpoints()
          job.change(id=record_id)
          job.node["state"] = state
          job.run()
          job.run()
          self.assertEqual(len(job.sent), 1)
          self.assertEqual(job.sent[0]["target"], _load_record_target()({"id": record_id}))
          self.assertEqual(job.record["status"], state.lower())
          self.assertIsNone(job.record["attention"])


PULL = "https://github.com/example/project/pull/1"


def _comment(number, at, login="maintainer", association="MEMBER"):
  return {
    "url": "%s#issuecomment-%d" % (PULL, number), "createdAt": at,
    "author": {"login": login}, "authorAssociation": association,
  }


def _review(number, state, at, login="reviewer", association="MEMBER"):
  return {
    "url": "%s#pullrequestreview-%d" % (PULL, number), "submittedAt": at,
    "state": state, "author": {"login": login}, "authorAssociation": association,
  }


def _quiet_job():
  # A sent contribution: activity is new when it is later than submitted_at.
  job = JobEndpoints()
  job.change(submitted_at="2026-01-01T00:00:00Z")
  job.node["comments"] = {"nodes": []}
  job.run()
  assert not job.record.get("needs_attention") and job.sent == []
  return job


def _failing(job):
  rollup = {"state": "FAILURE"}
  job.node["commits"] = {"nodes": [{"commit": {"statusCheckRollup": rollup}}]}
  return rollup


class SimultaneousReasonsTest(unittest.TestCase):
  """One slot raises one reason per pass. A reason that lost the slot keeps its
  own cursor unacknowledged, so a later pass raises it: once, never zero times."""

  def titles(self, job):
    return [sent["title"] for sent in job.sent]

  def test_a_changes_request_arriving_with_failing_checks_is_raised_by_the_next_pass(self):
    job = _quiet_job()
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]}
    rollup = _failing(job)
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    self.assertFalse(job.record.get("last_changes_attention_key"), "not acknowledged while unseen")
    job.run()
    request = job.record["attention"]
    self.assertEqual(request["key"], "changes_requested:2026-01-02T00:00:00Z")
    self.assertEqual([item["type"] for item in job.record["waiting_attention"]], ["checks_failed"])
    self.assertEqual(self.titles(job), ["Checks failed", "Changes requested"])
    job.run()
    rollup["state"] = "SUCCESS"
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["key"], request["key"])
    self.assertFalse(job.record.get("waiting_attention"))
    self.assertEqual(self.titles(job), ["Checks failed", "Changes requested"], "each reason once")

  def test_a_followed_pr_starts_one_round_for_each_simultaneous_reason(self):
    job = _quiet_job()
    job.change(autopilot={"enabled": True})
    job.respond_results = [{"status": "claimed"}] * 6
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]}
    _failing(job)
    job.run()
    job.run()
    self.assertEqual(
      {body["attention"]["type"] for body in job.responded},
      {"checks_failed", "changes_requested"},
    )
    self.assertEqual(job.sent, [])

  def test_a_maintainer_comment_arriving_with_failing_checks_is_raised_by_the_next_pass(self):
    job = _quiet_job()
    job.node["comments"] = {"nodes": [_comment(5, "2026-01-03T00:00:00Z")]}
    rollup = _failing(job)
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    self.assertLess(job.record["last_github_activity_at"], "2026-01-03T00:00:00Z")
    job.run()
    self.assertEqual(job.record["attention"]["key"], "github_activity:2026-01-03T00:00:00Z")
    self.assertEqual(job.record["last_github_activity_at"], "2026-01-03T00:00:00Z")
    rollup["state"] = "SUCCESS"
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["type"], "github_activity")
    self.assertEqual(self.titles(job), ["Checks failed", "New GitHub activity"])

  def test_held_activity_survives_other_writers_moving_updated_at(self):
    # No cursor and no submitted_at: the baseline would fall back to updated_at,
    # which the job's own write of the checks failure just moved to now.
    job = JobEndpoints()
    job.node["comments"] = {"nodes": [_comment(5, "2026-01-03T00:00:00Z")]}
    _failing(job)
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    self.assertGreater(job.record["updated_at"], "2026-01-03T00:00:00Z")
    job.run()
    self.assertEqual(job.record["attention"]["type"], "github_activity")

  def test_a_second_changes_request_is_raised_under_its_own_key(self):
    job = _quiet_job()
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]}
    job.run()
    job.run()
    job.node["reviews"]["nodes"].append(_review(2, "CHANGES_REQUESTED", "2026-01-04T00:00:00Z", "second"))
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["key"], "changes_requested:2026-01-04T00:00:00Z")
    self.assertEqual(self.titles(job), ["Changes requested", "Changes requested"])

  REQUEST_KEY = "changes_requested:2026-01-02T00:00:00Z"

  def legacy(self, **fields):
    # A record the older job wrote: it saw CHANGES_REQUESTED and consumed the
    # review and activity cursors, and has no last_changes_attention_key.
    job = JobEndpoints()
    job.node["comments"] = {"nodes": []}
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]}
    job.change(last_review_decision="CHANGES_REQUESTED",
               last_github_activity_at="2026-01-02T00:00:00Z", **fields)
    self.assertNotIn("last_changes_attention_key", job.record)
    return job

  def request_note(self, **fields):
    return dict({
      "type": "changes_requested", "key": self.REQUEST_KEY, "title": "Changes requested",
      "message": "A GitHub review requested changes.",
      "url": PULL + "#pullrequestreview-1", "detected_at": "2026-01-02T00:05:00Z",
      "announced_at": "2026-01-02T00:05:30Z",
    }, **fields)

  def checks_note(self):
    return {
      "type": "checks_failed", "key": "checks_failed:FAILURE:head-one", "title": "Checks failed",
      "message": "The latest GitHub checks are failing.", "url": PULL,
      "detected_at": "2026-01-02T00:05:00Z", "announced_at": "2026-01-02T00:05:30Z",
    }

  def test_a_request_the_older_job_consumed_behind_failing_checks_surfaces_once(self):
    # The verified loss: the checks took the slot, and the older job recorded
    # the review decision and the activity cursor without raising the request.
    job = self.legacy(
      needs_attention=True, attention=self.checks_note(),
      last_check_rollup_state="FAILURE", last_checks_attention_key="checks_failed:FAILURE:head-one",
    )
    rollup = _failing(job)
    job.run()
    self.assertEqual(job.record["attention"]["key"], self.REQUEST_KEY)
    self.assertEqual([item["type"] for item in job.record["waiting_attention"]], ["checks_failed"])
    self.assertEqual(self.titles(job), ["Changes requested"])
    job.run()
    rollup["state"] = "SUCCESS"
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["key"], self.REQUEST_KEY)
    self.assertEqual(self.titles(job), ["Changes requested"], "once, and the checks are not announced again")

  def test_a_consumed_request_with_no_proof_of_handling_surfaces_once(self):
    for label, fields in {
      "nothing names it": {},
      "the last update came before it": {"last_updated_pr_at": "2026-01-01T23:59:59.900000Z"},
    }.items():
      with self.subTest(label):
        job = self.legacy(needs_attention=False, **fields)
        job.run()
        job.run()
        self.assertEqual(job.record["attention"]["key"], self.REQUEST_KEY)
        self.assertEqual(self.titles(job), ["Changes requested"])

  def test_a_legacy_request_with_exact_proof_of_handling_is_not_repeated(self):
    proofs = {
      "it holds the slot": {"needs_attention": True, "attention": self.request_note()},
      "it holds the slot, dismissed": {"needs_attention": False, "attention": self.request_note()},
      "it waits behind another reason": {
        "needs_attention": True, "attention": self.checks_note(),
        "last_checks_attention_key": "checks_failed:FAILURE:head-one",
        "waiting_attention": [self.request_note()],
      },
      "a settled round named it": {"needs_attention": False, "autopilot": {
        "enabled": True, "rounds": [{"attention_key": self.REQUEST_KEY, "outcome": "replied"}],
      }},
      # Re-preparing the update cleared the request; GitHub still shows it
      # until the reviewer looks again.
      "an update was published after it": {
        "needs_attention": False, "last_updated_pr_at": "2026-01-02T08:30:00.250000Z",
      },
    }
    for label, fields in proofs.items():
      with self.subTest(label):
        job = self.legacy(**fields)
        job.respond_results = [{"status": "claimed"}] * 4
        if "last_checks_attention_key" in fields:
          _failing(job)
        slot = (fields.get("attention") or {}).get("key")
        job.run()
        job.run()
        self.assertEqual(job.sent, [])
        self.assertEqual(job.record["last_changes_attention_key"], self.REQUEST_KEY)
        self.assertEqual((job.record.get("attention") or {}).get("key"), slot, "the slot is left as it was")

  def test_an_update_published_before_a_new_request_was_raised_is_no_proof(self):
    # Every record lacks the cursor until its first request is raised, and an
    # update can be for anything: here the failing checks, or nothing named.
    published = "2026-01-02T08:30:00.250000Z"
    review = _review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "first")
    with self.subTest("the checks fix is published before the next pass"):
      job = _quiet_job()
      job.node.update(reviewDecision="CHANGES_REQUESTED", reviews={"nodes": [review]})
      _failing(job)
      job.run()
      job.change(last_updated_pr_at=published)
      job.run()
      job.run()
      self.assertEqual(job.record["attention"]["key"], self.REQUEST_KEY)
      self.assertEqual(self.titles(job), ["Checks failed", "Changes requested"])
    with self.subTest("the request, another approval and the update fall between two passes"):
      job = _quiet_job()
      job.node.update(reviewDecision="CHANGES_REQUESTED", reviews={"nodes": [
        review, _review(2, "APPROVED", "2026-01-02T01:00:00Z", "second")]})
      job.change(last_updated_pr_at=published)
      job.run()
      self.assertEqual(self.titles(job), ["Changes requested"])

  def test_the_first_pass_over_an_older_record_ends_the_update_proof(self):
    published = "2026-01-06T00:00:00Z"
    with self.subTest("an unproven request waiting behind failing checks"):
      job = self.legacy()
      _failing(job)
      job.run()
      self.assertEqual(job.record["attention"]["type"], "checks_failed")
      job.change(last_updated_pr_at=published)
      job.run()
      self.assertEqual(self.titles(job), ["Checks failed", "Changes requested"])
    with self.subTest("a request made after the older one was approved"):
      job = self.legacy()
      job.node["reviewDecision"] = "APPROVED"
      job.node["reviews"]["nodes"][0]["state"] = "APPROVED"
      job.run()
      job.node["reviewDecision"] = "CHANGES_REQUESTED"
      job.node["reviews"]["nodes"].append(_review(2, "CHANGES_REQUESTED", "2026-01-05T00:00:00Z"))
      job.change(last_updated_pr_at=published)
      job.run()
      self.assertEqual(self.titles(job), ["Changes requested"])

  def test_a_repeat_request_the_older_job_raised_as_activity_is_proof(self):
    # The older job raised a changes request that arrived while the decision
    # already stood as github_activity:<same time>; that key is proof too.
    note = self.request_note(type="github_activity", key="github_activity:2026-01-02T00:00:00Z",
                             title="New GitHub activity")
    proofs = {
      "it holds the slot": {"needs_attention": True, "attention": note},
      "it waits behind another reason": {
        "needs_attention": True, "attention": self.checks_note(),
        "last_checks_attention_key": "checks_failed:FAILURE:head-one",
        "waiting_attention": [note],
      },
      "a settled round named it": {"needs_attention": False, "autopilot": {
        "enabled": True, "rounds": [{"attention_key": note["key"], "outcome": "replied"}],
      }},
    }
    for label, fields in proofs.items():
      with self.subTest(label):
        job = self.legacy(**fields)
        job.respond_results = [{"status": "claimed"}] * 4
        if "last_checks_attention_key" in fields:
          _failing(job)
        job.run()
        job.run()
        self.assertEqual(job.sent, [])
        self.assertEqual(job.record["last_changes_attention_key"], self.REQUEST_KEY)
        self.assertNotEqual((job.record.get("attention") or {}).get("key"), self.REQUEST_KEY)

  def test_a_round_that_did_not_settle_or_named_another_request_is_no_proof(self):
    for rounds in ([{"attention_key": self.REQUEST_KEY, "outcome": "failed"}],
                   [{"attention_key": "changes_requested:2025-12-31T00:00:00Z", "outcome": "replied"}]):
      with self.subTest(rounds=rounds):
        job = self.legacy(needs_attention=False, autopilot={"enabled": False, "rounds": rounds})
        job.run()
        self.assertEqual(job.record["attention"]["key"], self.REQUEST_KEY)

  def test_a_newer_changes_review_on_the_first_upgraded_pass_is_raised(self):
    # The older request is proven handled; the review that arrived since is not.
    job = self.legacy(needs_attention=True, attention=self.request_note())
    job.node["reviews"]["nodes"].append(_review(2, "CHANGES_REQUESTED", "2026-01-05T00:00:00Z", "second"))
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["key"], "changes_requested:2026-01-05T00:00:00Z")
    self.assertEqual(self.titles(job), ["Changes requested"])
    self.assertEqual(job.record["last_github_activity_at"], "2026-01-05T00:00:00Z")


class OutsideActivityTest(unittest.TestCase):
  """Outside activity is told once and kept beside the record. Nothing could
  ever clear it, so it never sets the "needs attention" flag."""

  STRANGER = _comment(9, "2026-01-03T00:00:00Z", "drive-by", "NONE")

  def test_an_outside_comment_never_flags_the_contribution_through_later_passes(self):
    job = _quiet_job()
    job.node["comments"] = {"nodes": [self.STRANGER]}
    rollup = _failing(job)
    rollup["state"] = "SUCCESS"
    for _ in range(3):
      job.run()
    self.assertFalse(job.record.get("needs_attention"))
    self.assertIsNone(job.record.get("attention"))
    self.assertEqual(job.record["outside_activity"]["key"], "outside_activity:2026-01-03T00:00:00Z")
    self.assertTrue(job.record["outside_activity"]["announced_at"])
    self.assertEqual(len(job.sent), 1)
    self.assertIn("drive-by", job.sent[0]["body"])

  def test_an_outside_comment_does_not_displace_a_standing_blocker(self):
    job = _quiet_job()
    _failing(job)
    job.run()
    job.node["comments"] = {"nodes": [self.STRANGER]}
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["type"], "checks_failed")
    self.assertFalse(job.record.get("waiting_attention"))
    self.assertEqual([sent["title"] for sent in job.sent], ["Checks failed", "New GitHub activity"])

  def test_a_conflict_arriving_with_an_outside_comment_is_raised_at_once(self):
    job = _quiet_job()
    job.node["comments"] = {"nodes": [self.STRANGER]}
    job.node["mergeable"] = "CONFLICTING"
    job.run()
    self.assertEqual(job.record["attention"]["type"], "merge_conflict")
    self.assertEqual(job.record["outside_activity"]["type"], "outside_activity")
    self.assertEqual(len(job.sent), 2)

  def notices(self, job):
    return [sent["body"] for sent in job.sent if sent["title"] == "New GitHub activity"]

  def test_a_maintainer_and_an_outsider_in_one_read_both_reach_the_owner_once(self):
    maintainer = _comment(5, "2026-01-03T00:00:00Z")
    for outsider_at in ("2026-01-03T00:30:00Z", "2026-01-02T12:00:00Z"):  # after, and before
      with self.subTest(outsider_at=outsider_at):
        job = _quiet_job()
        job.node["comments"] = {"nodes": sorted(
          [maintainer, _comment(9, outsider_at, "drive-by", "NONE")], key=lambda c: c["createdAt"])}
        for _ in range(3):
          job.run()
        self.assertEqual(job.record["attention"]["key"], "github_activity:2026-01-03T00:00:00Z")
        self.assertEqual(job.record["outside_activity"]["key"], "outside_activity:" + outsider_at)
        self.assertEqual(job.record["last_github_activity_at"], "2026-01-03T00:00:00Z")
        self.assertEqual(job.record["last_outside_activity_at"], outsider_at)
        notices = self.notices(job)
        self.assertEqual(len(notices), 2, "one each, never repeated")
        self.assertEqual(sum("drive-by" in body for body in notices), 1)
        self.assertEqual(sum("from maintainer." in body for body in notices), 1)

  def test_a_followed_pr_starts_the_maintainers_round_and_still_tells_of_the_outsider(self):
    job = _quiet_job()
    job.change(autopilot={"enabled": True})
    job.respond_results = [{"status": "claimed"}] * 4
    job.node["comments"] = {"nodes": [
      _comment(5, "2026-01-03T00:00:00Z"), _comment(9, "2026-01-03T00:30:00Z", "drive-by", "NONE")]}
    job.run()
    job.run()
    self.assertEqual({body["attention"]["key"] for body in job.responded},
                     {"github_activity:2026-01-03T00:00:00Z"})
    self.assertEqual(len(self.notices(job)), 1)
    self.assertIn("drive-by", self.notices(job)[0])

  def test_a_changes_request_moves_the_cursor_only_to_its_own_review(self):
    job = _quiet_job()
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]}
    job.node["comments"] = {"nodes": [_comment(5, "2026-01-02T01:00:00Z", "second-maintainer")]}
    job.run()
    self.assertEqual(job.record["attention"]["type"], "changes_requested")
    self.assertEqual(job.record["last_github_activity_at"], "2026-01-02T00:00:00Z")
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["key"], "github_activity:2026-01-02T01:00:00Z")
    self.assertEqual([item["type"] for item in job.record["waiting_attention"]], ["changes_requested"])
    self.assertEqual([sent["title"] for sent in job.sent], ["Changes requested", "New GitHub activity"])

  def test_a_notice_whose_send_failed_is_not_replaced_by_the_next_outsider(self):
    job = _quiet_job()
    job.node["comments"] = {"nodes": [self.STRANGER]}
    job.send_results = [TimeoutError("fixture")]
    job.run()
    first = job.record["outside_activity"]
    self.assertNotIn("announced_at", first)
    self.assertEqual(job.sent, [])
    job.node["comments"]["nodes"].append(_comment(10, "2026-01-04T00:00:00Z", "second-stranger", "NONE"))
    job.run()
    # The waiting note is sent first; the newer event is not acknowledged yet.
    self.assertEqual(job.record["outside_activity"]["key"], first["key"])
    self.assertTrue(job.record["outside_activity"]["announced_at"])
    self.assertEqual(job.record["last_outside_activity_at"], "2026-01-03T00:00:00Z")
    job.run()
    self.assertEqual(job.record["outside_activity"]["key"], "outside_activity:2026-01-04T00:00:00Z")
    job.run()
    notices = self.notices(job)
    self.assertEqual(len(notices), 2, "both, once each")
    self.assertIn("drive-by", notices[0])
    self.assertIn("second-stranger", notices[1])
    self.assertFalse(job.record.get("needs_attention"))

  def test_a_note_an_older_job_left_in_the_slot_stops_blocking_without_a_second_notice(self):
    for announced in ("2026-01-03T00:06:00Z", None):
      with self.subTest(announced=announced):
        job = _quiet_job()
        job.node["comments"] = {"nodes": [self.STRANGER]}
        note = {
          "type": "outside_activity", "key": "outside_activity:2026-01-03T00:00:00Z",
          "title": "New GitHub activity", "message": "New comment from drive-by.",
          "url": self.STRANGER["url"], "event_at": "2026-01-03T00:00:00Z",
          "detected_at": "2026-01-03T00:05:00Z",
        }
        if announced:
          note["announced_at"] = announced
        job.change(needs_attention=True, attention=note,
                   last_github_activity_at="2026-01-03T00:00:00Z",
                   waiting_attention=[{"type": "merge_conflict", "key": "merge_conflict:head-one"}])
        job.node["mergeable"] = "CONFLICTING"
        job.run()
        job.run()
        self.assertEqual(job.record["outside_activity"]["key"], note["key"])
        notices = [sent for sent in job.sent if sent["title"] == "New GitHub activity"]
        self.assertEqual(len(notices), 0 if announced else 1)
        # The blocker that waited behind the note returns now the slot is free.
        self.assertEqual(job.record["attention"]["type"], "merge_conflict")
        self.assertTrue(job.record["needs_attention"])


def _canonical_event_at(value):
  # contribution_autopilot.canonical_event_at: one UTC spelling, compared as strings.
  raw = str(value or "").strip()
  if not raw:
    return None
  parsed = datetime.datetime.fromisoformat(raw.replace("Z", "+00:00"))
  if parsed.tzinfo is None:
    parsed = parsed.replace(tzinfo=datetime.timezone.utc)
  return parsed.astimezone(datetime.timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


class AutopilotPlatform:
  """The platform's side of a followed PR, mirrored rule for rule from mobius backend/app:

  - routes/github.py autopilot_respond: the claim's time is `event_at`, else `detected_at`;
    a "duplicate" or "busy" verdict answers 409 "Round duplicate." / "Round busy.".
  - contribution_autopilot.claim_for_round: refused as a duplicate when the key is the last
    handled one, or the claim's time is no later than the last handled time, or the same key is
    in flight; busy when another key is in flight.
  - contribution_autopilot.complete_round: a settled round moves the handled key and time to
    the ones it claimed, and is logged in the mirrored `autopilot.rounds`.
  - autopilot_complete: a productive round clears the GitHub flag on show only when it is the
    reason the round claimed (contribution_attention.clear_flags with the round's key).
  """

  GITHUB_FLAGS = ("merge_conflict", "checks_failed", "changes_requested", "github_activity", "outside_activity")

  def __init__(self, job):
    self.job = job
    self.state = "idle"
    self.claimed = None  # (key, time) of the live round
    self.last_handled_attention_key = None
    self.last_handled_event_at = None
    self.rounds = []
    self.claims = []  # every key granted a round, in order
    self.refusals = []
    self.mirror()

  def mirror(self):
    self.job.change(autopilot={"enabled": True, "state": self.state, "rounds": list(self.rounds)})

  def respond(self, attention):
    key = attention["key"]
    claimed_event = _canonical_event_at(attention.get("event_at") or attention.get("detected_at"))
    verdict = None
    if self.last_handled_attention_key == key:
      verdict = "duplicate"
    elif claimed_event and self.last_handled_event_at and claimed_event <= self.last_handled_event_at:
      verdict = "duplicate"
    elif self.state == "responding":
      verdict = "duplicate" if self.claimed[0] == key else "busy"
    if verdict:
      self.refusals.append((key, verdict))
      raise _http_error(409, "Round %s." % verdict)
    self.state = "responding"
    # The pass that claims runs at the clock before its 15-minute step.
    started = self.job.clock - datetime.timedelta(minutes=15)
    self.claimed = (key, claimed_event, started)
    self.claims.append(key)
    self.mirror()
    return {"status": "responding", "run_id": "run-%d" % len(self.claims)}

  def complete(self, outcome="pushed"):
    key, claimed_event, started = self.claimed
    finished = self.job.clock - datetime.timedelta(minutes=10)  # between the last pass and the next
    naive = lambda moment: moment.astimezone(datetime.timezone.utc).replace(tzinfo=None).isoformat()
    self.rounds.append({
      "attention_key": key, "outcome": outcome,
      "started_at": naive(started), "finished_at": naive(finished),
    })
    self.state, self.claimed = "idle", None
    # Like complete_round and autopilot_complete: only a settled round moves the handled cursor,
    # and it clears only the reason it claimed.
    if outcome in ("pushed", "replied", "handled", "prepared"):
      if claimed_event:
        self.last_handled_event_at = claimed_event
      self.last_handled_attention_key = key
      shown = self.job.record.get("attention")
      if isinstance(shown, dict) and shown.get("type") in self.GITHUB_FLAGS and shown.get("key") == key:
        self.job.change(attention=None, needs_attention=False)
    self.mirror()


def _followed_job(**node):
  job = _quiet_job()
  job.clock = datetime.datetime(2026, 1, 10, tzinfo=datetime.timezone.utc)
  job.platform = AutopilotPlatform(job)
  job.node.update(copy.deepcopy(node))
  return job


class PlatformClaimTest(unittest.TestCase):
  """A followed PR's reasons against the platform's own claim, completion and clearing rules:
  each reason that lost the slot still gets its round, once, whatever finished before it."""

  def test_a_comment_raised_after_a_finished_checks_round_still_gets_its_round(self):
    # The checks round is claimed at the pass that raised it, later than the comment.
    job = _followed_job(comments={"nodes": [_comment(5, "2026-01-03T00:00:00Z")]})
    _failing(job)
    job.run()
    self.assertEqual(job.platform.claims, ["checks_failed:FAILURE:head-one"])
    job.platform.complete()
    job.run()
    self.assertEqual(job.platform.claims, ["checks_failed:FAILURE:head-one", "github_activity:2026-01-03T00:00:00Z"])
    self.assertEqual(job.platform.refusals, [])
    job.run()  # while its round runs, a retry is the in-flight duplicate and stays quiet
    self.assertEqual(len(job.platform.claims), 2)
    self.assertEqual(job.sent, [])

  def test_a_comment_that_took_the_slot_during_another_round_keeps_it_and_gets_its_round(self):
    job = _followed_job(comments={"nodes": [_comment(5, "2026-01-03T00:00:00Z")]})
    _failing(job)
    job.run()
    job.run()  # the comment takes the slot while the checks round is busy
    self.assertEqual(job.platform.refusals, [("github_activity:2026-01-03T00:00:00Z", "busy")])
    job.platform.complete()
    self.assertEqual(job.record["attention"]["key"], "github_activity:2026-01-03T00:00:00Z",
                     "the checks round clears only its own reason")
    job.run()
    self.assertEqual(job.platform.claims[-1], "github_activity:2026-01-03T00:00:00Z")
    self.assertEqual(job.record["attention"]["key"], "github_activity:2026-01-03T00:00:00Z")
    job.platform.complete(outcome="replied")
    job.run()
    job.run()
    self.assertEqual(len(job.platform.claims), 2, "done once its own round settled")
    self.assertFalse(job.record.get("needs_attention"))
    self.assertEqual(job.sent, [])

  def test_a_comment_written_before_a_feedback_round_started_shares_that_round(self):
    # A maintainer requests changes, then adds a note minutes later: the round
    # for the request reads both, so the note gets no second round or reply.
    job = _followed_job(
      reviewDecision="CHANGES_REQUESTED",
      reviews={"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]},
      comments={"nodes": [_comment(5, "2026-01-02T00:05:00Z")]},
    )
    job.run()
    job.run()
    self.assertEqual(job.platform.claims, ["changes_requested:2026-01-02T00:00:00Z"])
    job.platform.complete(outcome="replied")
    job.run()
    job.run()
    self.assertEqual(len(job.platform.claims), 1)
    self.assertFalse(job.record.get("needs_attention"))
    self.assertFalse(job.record.get("waiting_attention"))

  def test_a_comment_whose_round_finished_before_the_next_pass_is_not_raised(self):
    job = _followed_job(
      reviewDecision="CHANGES_REQUESTED",
      reviews={"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]},
      comments={"nodes": [_comment(5, "2026-01-02T00:05:00Z")]},
    )
    job.run()
    job.platform.complete(outcome="replied")
    job.run()
    job.run()
    self.assertEqual(job.platform.claims, ["changes_requested:2026-01-02T00:00:00Z"])
    self.assertFalse(job.record.get("needs_attention"))
    self.assertEqual(job.record["last_github_activity_at"], "2026-01-02T00:05:00Z")
    job.node["comments"]["nodes"].append(_comment(6, "2026-01-10T00:40:00Z"))
    job.run()
    self.assertEqual(job.platform.claims[-1], "github_activity:2026-01-10T00:40:00Z", "a later one still is")

  def two_requests(self):
    job = _followed_job(reviewDecision="CHANGES_REQUESTED", reviews={"nodes": [
      _review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "first"),
      _review(2, "CHANGES_REQUESTED", "2026-01-03T00:00:00Z", "second"),
    ]})
    job.run()
    self.assertEqual(job.platform.claims, ["changes_requested:2026-01-03T00:00:00Z"])
    return job

  def test_an_older_request_a_settled_round_read_gets_no_second_round(self):
    for label, passes_during_round in {"settled before the next pass": 0, "still running at the next pass": 1}.items():
      with self.subTest(label):
        job = self.two_requests()
        job.node["reviews"]["nodes"][1]["state"] = "DISMISSED"
        for _ in range(passes_during_round):
          job.run()
        job.platform.complete()
        job.run()
        job.run()
        self.assertEqual(job.platform.claims, ["changes_requested:2026-01-03T00:00:00Z"])
        self.assertFalse(job.record.get("needs_attention"))
        self.assertFalse(job.record.get("waiting_attention"))
        self.assertIn("changes_requested:2026-01-02T00:00:00Z", job.record["changes_attention_keys"])

  def test_an_older_request_still_gets_its_round_when_the_first_one_failed(self):
    job = self.two_requests()
    job.platform.complete(outcome="failed")
    job.node["reviews"]["nodes"][1]["state"] = "DISMISSED"
    job.run()
    self.assertEqual(job.platform.claims[-1], "changes_requested:2026-01-02T00:00:00Z")

  def test_a_comment_written_during_a_feedback_round_gets_its_own(self):
    job = _followed_job(
      reviewDecision="CHANGES_REQUESTED",
      reviews={"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]},
    )
    job.run()
    job.node["comments"]["nodes"].append(_comment(5, "2026-01-10T00:20:00Z"))
    job.run()
    job.platform.complete(outcome="replied")
    job.run()
    self.assertEqual(job.platform.claims[-1], "github_activity:2026-01-10T00:20:00Z")

  def test_a_checks_round_does_not_cover_a_comment_written_before_it(self):
    job = _followed_job(comments={"nodes": [_comment(5, "2026-01-02T00:05:00Z")]})
    _failing(job)
    job.run()
    job.run()
    job.platform.complete()
    job.run()
    self.assertEqual(job.platform.claims[-1], "github_activity:2026-01-02T00:05:00Z")

  def test_a_parked_comment_that_lost_its_standing_never_returns(self):
    # A comment parked behind failing checks is gone (deleted, or its author lost standing) by
    # the time the checks pass: it is dropped, with no notice about a comment that no longer counts.
    for lose in ("deleted", "outsider"):
      with self.subTest(lose):
        job = _followed_job(comments={"nodes": [_comment(5, "2026-01-03T00:00:00Z")]})
        job.run()
        self.assertEqual(job.record["attention"]["type"], "github_activity")
        job.platform.complete(outcome="failed")  # its round ended without settling it
        rollup = _failing(job)
        job.run()
        self.assertEqual(job.record["attention"]["type"], "checks_failed")
        self.assertEqual([item["type"] for item in job.record["waiting_attention"]], ["github_activity"])
        if lose == "deleted":
          job.node["comments"]["nodes"] = []
        else:
          job.node["comments"]["nodes"][0]["authorAssociation"] = "NONE"
        job.platform.complete()
        rollup["state"] = "SUCCESS"
        sent = len(job.sent)
        job.run()
        job.run()
        self.assertFalse(job.record.get("needs_attention"))
        self.assertFalse(job.record.get("waiting_attention"))
        self.assertEqual(len(job.sent), sent)

  def test_a_changes_request_cleared_by_a_checks_round_stays_pending_until_its_own_round(self):
    request = "changes_requested:2026-01-02T00:00:00Z"
    job = _followed_job(reviewDecision="CHANGES_REQUESTED",
                        reviews={"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z")]})
    _failing(job)
    job.run()
    job.run()  # the standing request is promoted while the checks round is busy
    self.assertEqual(job.record["last_changes_attention_key"], request)
    self.assertEqual(job.platform.refusals, [(request, "busy")])
    job.platform.complete()
    job.run()
    self.assertEqual(job.platform.claims, ["checks_failed:FAILURE:head-one", request])
    self.assertEqual(job.record["attention"]["key"], request)
    job.platform.complete(outcome="pushed")
    job.run()
    job.run()
    self.assertEqual(len(job.platform.claims), 2)
    self.assertEqual(job.sent, [])

  def test_a_refused_claim_nobody_handled_is_told_to_the_owner_and_kept(self):
    job = JobEndpoints()
    job.change(autopilot={"enabled": True, "state": "idle", "rounds": []})
    job.respond_results = [_http_error(409, "Round duplicate.")] * 3
    job.run()
    job.run()
    job.run()
    self.assertEqual(len(job.sent), 1)
    self.assertTrue(job.record["needs_attention"])
    self.assertTrue(job.record["attention"]["announced_at"])

  def test_a_busy_or_owned_duplicate_stays_a_quiet_retry(self):
    for detail, block in (("Round busy.", {"state": "idle"}), ("Round duplicate.", {"state": "responding"}), (None, {})):
      with self.subTest(detail=detail, block=block):
        job = JobEndpoints()
        job.change(autopilot=dict(block, enabled=True, rounds=[]))
        job.respond_results = [_http_error(409, detail)] * 2
        job.run()
        job.run()
        self.assertEqual(job.sent, [])
        self.assertTrue(job.record["needs_attention"])


class StandingRequestTest(unittest.TestCase):
  """A change request is picked, kept and acknowledged by its own reviewer's standing review."""

  def titles(self, job):
    return [sent["title"] for sent in job.sent]

  def test_a_request_its_reviewer_has_since_approved_starts_no_round(self):
    job = _quiet_job()
    job.change(autopilot={"enabled": True}, last_changes_attention_key="changes_requested:2026-01-02T00:00:00Z",
               last_github_activity_at="2026-01-02T00:00:00Z", last_review_decision="CHANGES_REQUESTED")
    job.respond_results = [{"status": "responding"}] * 4
    job.node["reviewDecision"] = "CHANGES_REQUESTED"  # still, because of the second reviewer
    job.node["reviews"] = {"nodes": [
      _review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "second"),
      _review(2, "CHANGES_REQUESTED", "2026-01-03T00:00:00Z", "first"),
      _review(3, "APPROVED", "2026-01-03T01:00:00Z", "first"),
    ]}
    job.run()
    job.run()
    keys = [body["attention"]["key"] for body in job.responded]
    self.assertNotIn("changes_requested:2026-01-03T00:00:00Z", keys)
    self.assertEqual(set(keys), {"github_activity:2026-01-03T01:00:00Z"}, "the approval, as ordinary activity")

  def test_a_queued_request_its_reviewer_superseded_is_dropped(self):
    first = _review(2, "CHANGES_REQUESTED", "2026-01-03T00:00:00Z", "first")
    job = _quiet_job()
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "second"), first]}
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["key"], "changes_requested:2026-01-03T00:00:00Z")
    job.change(autopilot={"enabled": True})
    job.respond_results = [{"status": "responding"}] * 4
    job.node["reviews"]["nodes"].append(_review(3, "APPROVED", "2026-01-03T01:00:00Z", "first"))
    job.run()
    job.run()
    queued = [job.record["attention"]] + (job.record.get("waiting_attention") or [])
    self.assertNotIn("changes_requested:2026-01-03T00:00:00Z", [item["key"] for item in queued],
                     "neither shown nor parked to start a round later")
    self.assertNotIn("changes_requested:2026-01-03T00:00:00Z", [body["attention"]["key"] for body in job.responded])

  def test_an_already_raised_request_stays_quiet_when_a_newer_one_is_dismissed(self):
    job = _quiet_job()
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "first")]}
    job.run()
    job.node["reviews"]["nodes"].append(_review(2, "CHANGES_REQUESTED", "2026-01-03T00:00:00Z", "second"))
    job.run()
    self.assertEqual(self.titles(job), ["Changes requested", "Changes requested"])
    job.node["reviews"]["nodes"][1]["state"] = "DISMISSED"
    job.run()
    job.run()
    self.assertEqual(self.titles(job), ["Changes requested", "Changes requested"], "A -> B -> A: A once")
    self.assertTrue(job.record["needs_attention"], "quiet, but A still stands")
    self.assertEqual(job.record["attention"]["key"], self.FIRST)
    self.assertFalse(job.record.get("waiting_attention"))
    job.node["reviewDecision"] = "APPROVED"
    job.node["reviews"]["nodes"].append(_review(3, "APPROVED", "2026-01-04T00:00:00Z", "first"))
    job.run()
    self.assertNotEqual((job.record.get("attention") or {}).get("key"), self.FIRST, "gone once A approves")

  FIRST, SECOND = "changes_requested:2026-01-02T00:00:00Z", "changes_requested:2026-01-03T00:00:00Z"

  def test_requests_arriving_behind_an_escalation_all_wait_newest_first(self):
    job = _quiet_job()
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "first")]}
    job.run()
    escalation = {"type": "human_required", "key": "human_required:fixture"}
    job.change(attention=escalation, waiting_attention=[job.record["attention"]])
    job.node["reviews"]["nodes"].append(_review(2, "CHANGES_REQUESTED", "2026-01-03T00:00:00Z", "second"))
    job.run()
    self.assertEqual(job.record["attention"], escalation)
    self.assertEqual([item["key"] for item in job.record["waiting_attention"]], [self.SECOND, self.FIRST])
    dismissed = copy.deepcopy(job.node)
    dismissed["reviews"]["nodes"][1]["state"] = "DISMISSED"
    for label, node, slot in (("both stand", job.node, self.SECOND), ("the newer one was dismissed", dismissed, self.FIRST)):
      with self.subTest(label):
        resumed = copy.copy(job)
        resumed.record, resumed.node, resumed.sent = copy.deepcopy(job.record), node, []
        resumed.run()
        resumed.change(attention=None, needs_attention=False)  # the owner resumes
        resumed.run()
        self.assertTrue(resumed.record["needs_attention"])
        self.assertEqual(resumed.record["attention"]["key"], slot)
        self.assertEqual(len(resumed.sent), 1 if slot == self.SECOND else 0, "only the one never announced is told")

  def test_an_older_request_gets_its_round_after_a_checks_round_when_the_newer_one_is_dismissed(self):
    job = _followed_job(reviewDecision="CHANGES_REQUESTED")
    _failing(job)
    job.run()
    self.assertEqual(job.platform.claims, ["checks_failed:FAILURE:head-one"])
    job.node["reviews"] = {"nodes": [_review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "first")]}
    job.run()
    job.node["reviews"]["nodes"].append(_review(2, "CHANGES_REQUESTED", "2026-01-03T00:00:00Z", "second"))
    job.run()
    job.node["reviews"]["nodes"][1]["state"] = "DISMISSED"
    job.run()
    job.platform.complete()
    job.run()
    self.assertEqual(job.platform.claims, ["checks_failed:FAILURE:head-one", self.FIRST])

  def test_an_older_request_never_raised_surfaces_when_the_newer_one_is_dismissed(self):
    job = _quiet_job()
    job.node["reviewDecision"] = "CHANGES_REQUESTED"
    job.node["reviews"] = {"nodes": [
      _review(1, "CHANGES_REQUESTED", "2026-01-02T00:00:00Z", "first"),
      _review(2, "CHANGES_REQUESTED", "2026-01-03T00:00:00Z", "second"),
    ]}
    job.run()
    self.assertEqual(job.record["attention"]["key"], "changes_requested:2026-01-03T00:00:00Z")
    job.node["reviews"]["nodes"][1]["state"] = "DISMISSED"
    job.run()
    job.run()
    self.assertEqual(job.record["attention"]["key"], "changes_requested:2026-01-02T00:00:00Z")
    self.assertEqual(self.titles(job), ["Changes requested", "Changes requested"])


if __name__ == "__main__":
  unittest.main()
