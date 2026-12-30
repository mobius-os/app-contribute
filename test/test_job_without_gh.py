"""The real job.sh, run by bash as the job runner runs it, with no `gh` anywhere and an empty HOME.

A stub server stands in for Möbius: app storage, notifications and the two GitHub read routes. The
job must refresh a record from GitHub through those routes alone, with its own APP_TOKEN. The job
and its modules are copied to a temporary folder with the cron log pointed there, so nothing here
touches the live app, its records or its log."""
import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from test_github_read import StubServer

APP = Path(__file__).resolve().parent.parent
RECORD = {
  "id": "fixture-record", "type": "pr", "status": "open", "title": "Fixture",
  "url": "https://github.com/example/project/pull/1", "repo": "example/project",
  "created_at": "2026-01-01T00:00:00Z", "head_sha": "head-one",
}
MERGED = {
  "__typename": "PullRequest", "state": "MERGED", "isDraft": False, "mergeable": "UNKNOWN",
  "updatedAt": "2026-01-03T00:00:00Z", "comments": {"nodes": []}, "reviews": {"nodes": []},
}
# The programs job.sh and its Python start: nothing else is on PATH.
TOOLS = ("bash", "python3", "git", "mkdir", "dirname")


class Mobius:
  def __init__(self, github_429=0, count=1):
    names = ["fixture-record"] + ["fixture-record-%d" % i for i in range(1, count)]
    self.records = {name: {**RECORD, "id": name, "url": RECORD["url"][:-1] + str(i + 1)}
                    for i, name in enumerate(names)}
    self.versions = {name: 1 for name in names}
    self.github, self.documents, self.sent, self.unexpected = [], [], [], []
    self.github_429 = github_429

  @property
  def record(self):
    return self.records["fixture-record"]

  def answer(self, method, path, headers, body):
    if path.startswith("/api/github/api/") or path == "/api/github/graphql":
      return self.read_github(method, path, headers, body)
    if headers.get("Authorization") != "Bearer app-token":
      return 401, {"detail": "Not authenticated."}, {}
    if method == "GET" and path.split("?")[0] == "/api/storage/apps-list/80/contributions/":
      return 200, {"entries": [{"name": name + ".json", "type": "file", "size": 100,
                                "modified_at": "2026-01-01T00:00:00Z"} for name in self.records]}, {}
    if method == "GET" and path == "/api/storage/apps/80/settings.json":
      return 404, {"detail": "Not found."}, {}
    name = path.rsplit("/", 1)[-1][:-len(".json")] if path.startswith("/api/storage/apps/80/contributions/") else ""
    if name in self.records:
      if method == "GET":
        return 200, self.records[name], {"ETag": str(self.versions[name])}
      if method == "PUT":
        if headers.get("If-Match") != str(self.versions[name]):
          return 412, {"detail": "Changed."}, {}
        self.records[name] = json.loads(body)
        self.versions[name] += 1
        return 200, {}, {"ETag": str(self.versions[name])}
    if method == "POST" and path.endswith("/cleanup-staging"):
      return 200, {"status": "cleaned"}, {}  # a merged record's staging checkout (none here)
    if method == "POST" and path == "/api/notifications/send":
      self.sent.append(json.loads(body))
      return 200, {"id": "notice-%d" % len(self.sent)}, {}
    self.unexpected.append((method, path))
    return 404, {"detail": "Not found."}, {}

  def read_github(self, method, path, headers, body):
    self.github.append((method, path, headers.get("Authorization")))
    if headers.get("Authorization") != "Bearer app-token":
      return 401, {"detail": "Not authenticated."}, {}
    if self.github_429:
      self.github_429 -= 1
      return 429, {"error": "Rate limit exceeded: 60 per 1 minute"}, {"Retry-After": "0"}
    if method == "POST" and path == "/api/github/graphql":
      query = json.loads(body)["query"]
      if "ContributeReviewAgainAlerts" in query:
        return 200, {"data": {"viewer": {"login": "owner"}, "search": {"nodes": []}}}, {}
      if "ContributeNewsAlerts" in query:
        return 200, {"data": {"viewer": {"login": "owner"}, "requested": {"nodes": []}, "mine": {"nodes": []}}}, {}
      aliases = re.findall(r"(r\d+): resource\(", query)
      if aliases:
        self.documents.append(query)
        data = {alias: MERGED for alias in aliases}
        if "viewer { login }" in query:
          data["viewer"] = {"login": "owner"}
        return 200, {"data": data}, {}
    self.unexpected.append((method, path))
    return 404, {"message": "Not Found"}, {}


class JobWithoutGhTest(unittest.TestCase):
  def run_job(self, mobius):
    with tempfile.TemporaryDirectory() as tmp, StubServer(mobius.answer) as server:
      tmp = Path(tmp)
      app, home, bin_dir, logs, state = (tmp / name for name in ("app", "home", "bin", "logs", "state"))
      for folder in (app, home, bin_dir, state):
        folder.mkdir()
      for source in APP.glob("*.py"):
        shutil.copy(source, app / source.name)
      job = (APP / "job.sh").read_text(encoding="utf-8")
      self.assertEqual(job.count("/data/cron-logs"), 2)
      (app / "job.sh").write_text(job.replace("/data/cron-logs", str(logs)), encoding="utf-8")
      for tool in TOOLS:
        found = shutil.which(tool)
        self.assertTrue(found, tool)
        os.symlink(found, bin_dir / tool)
      self.assertIsNone(shutil.which("gh", path=str(bin_dir)))
      env = {"PATH": str(bin_dir), "HOME": str(home), "LANG": "C.UTF-8", "API_BASE_URL": server.url,
             "APP_TOKEN": "app-token", "APP_JOB_STATE_DIR": str(state)}
      done = subprocess.run(["bash", str(app / "job.sh"), "80"], env=env, capture_output=True,
                            text=True, timeout=120)
      log = (logs / "contribute.log").read_text(encoding="utf-8") if (logs / "contribute.log").exists() else ""
      self.assertEqual(list(home.iterdir()), [], "the job wrote nothing into HOME")
    return done, log

  def test_the_job_refreshes_a_record_through_the_read_routes_with_no_gh_and_an_empty_home(self):
    mobius = Mobius()
    done, log = self.run_job(mobius)
    self.assertEqual(done.returncode, 0, done.stderr + log)
    self.assertEqual(mobius.unexpected, [], log)
    self.assertEqual(mobius.record["status"], "merged", log)
    self.assertEqual(len(mobius.sent), 1)
    self.assertNotIn("Traceback", log)
    asked = [call for call in mobius.github if call[1] == "/api/github/graphql"]
    self.assertEqual(len(asked), 3, "the review-again search, the news search and one batched document")
    self.assertTrue(all(call[2] == "Bearer app-token" for call in mobius.github))

  def test_a_long_list_is_asked_in_documents_of_fifty_and_every_record_is_refreshed(self):
    mobius = Mobius(count=120)
    done, log = self.run_job(mobius)
    self.assertEqual(done.returncode, 0, done.stderr + log)
    self.assertEqual(mobius.unexpected, [], log)
    self.assertEqual([len(re.findall(r"r\d+: resource\(", d)) for d in mobius.documents], [50, 50, 20])
    self.assertEqual(["viewer { login }" in d for d in mobius.documents], [True, False, False])
    self.assertEqual({record["status"] for record in mobius.records.values()}, {"merged"})

  def test_mobius_rate_limit_is_waited_out_inside_the_pass(self):
    mobius = Mobius(github_429=2)
    done, log = self.run_job(mobius)
    self.assertEqual(done.returncode, 0, done.stderr + log)
    self.assertEqual(mobius.record["status"], "merged", log)
    self.assertEqual(len([c for c in mobius.github if c[1] == "/api/github/graphql"]), 5)

  def test_not_connected_exits_quietly_and_changes_nothing(self):
    mobius = Mobius()
    mobius.read_github = lambda *a: (mobius.github.append(a[:2]) or (401, {"detail": "GitHub not connected."}, {}))
    done, log = self.run_job(mobius)
    self.assertEqual(done.returncode, 0, done.stderr + log)
    self.assertEqual(mobius.record["status"], "open")
    self.assertEqual(mobius.sent, [])
    self.assertEqual(len(mobius.github), 1, "Möbius said so once; the rest of the pass did not ask again")
    self.assertNotIn("Traceback", log)


if __name__ == "__main__":
  unittest.main()
