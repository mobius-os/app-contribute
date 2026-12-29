"""github_read.py against a real local HTTP server standing in for Möbius's GitHub read routes.

Each test states the answer Möbius or GitHub gives and what the background code must make of it:
the same verdicts `gh` gave, plus the routes' own limits (the 2 MiB cap and Möbius's 429)."""
import json
import threading
import unittest
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import github_read
import prepared_reconcile
import review_again_alerts


class StubServer:
  """A local HTTP server. `answer(method, path, headers, body)` returns (status, body, headers)."""

  def __init__(self, answer):
    stub = self
    self.answer, self.seen = answer, []

    class Handler(BaseHTTPRequestHandler):
      def _serve(self):
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else b""
        stub.seen.append((self.command, self.path, dict(self.headers), body))
        status, content, headers = stub.answer(self.command, self.path, self.headers, body)
        if not isinstance(content, (bytes, bytearray)):
          content = json.dumps(content).encode()
        self.send_response(status)
        for name, value in (headers or {}).items():
          self.send_header(name, value)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

      do_GET = do_POST = do_PUT = _serve

      def log_message(self, *args):
        pass

    self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    self.url = "http://127.0.0.1:%d" % self.server.server_address[1]
    self.thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)

  def __enter__(self):
    self.thread.start()
    return self

  def __exit__(self, *args):
    self.server.shutdown()
    self.server.server_close()


def reader(server, **options):
  waits = []
  return github_read.Reader(server.url, "app-token", sleep=waits.append, **options), waits


class AnswerTest(unittest.TestCase):
  def test_rest_reads_through_the_read_route_with_the_apps_own_token_and_accept(self):
    with StubServer(lambda *a: (200, {"default_branch": "main"}, {})) as server:
      github, _ = reader(server)
      out = github.rest("repos/o/r/contents/a%20b.py?ref=main", accept="application/vnd.github.raw+json")
    self.assertTrue(out.ok)
    self.assertEqual(out.json(), {"default_branch": "main"})
    method, path, headers, _ = server.seen[0]
    self.assertEqual((method, path), ("GET", "/api/github/api/repos/o/r/contents/a%20b.py?ref=main"))
    self.assertEqual(headers["Authorization"], "Bearer app-token")
    self.assertEqual(headers["Accept"], "application/vnd.github.raw+json")

  def test_graphql_sends_the_query_and_only_the_variables_that_have_a_value(self):
    with StubServer(lambda *a: (200, {"data": {"x": 1}}, {})) as server:
      github, _ = reader(server)
      out = github.graphql("query Q($n: Int!) { x }", {"n": 3, "after": None, "owner": "o"})
    self.assertTrue(out.ok)
    method, path, _, body = server.seen[0]
    self.assertEqual((method, path), ("POST", "/api/github/graphql"))
    self.assertEqual(json.loads(body), {"query": "query Q($n: Int!) { x }", "variables": {"n": 3, "owner": "o"}})

  def test_a_graphql_answer_with_errors_is_not_ok_but_its_partial_data_stays_readable(self):
    partial = {"data": {"p0": None, "p1": {"x": 1}}, "errors": [{"message": "Could not resolve to a Repository"}]}
    with StubServer(lambda *a: (200, partial, {})) as server:
      out = reader(server)[0].graphql("query { x }")
    self.assertFalse(out.ok)
    self.assertEqual(out.json()["data"]["p1"], {"x": 1})
    self.assertIn("Could not resolve", out.error())

  def test_github_statuses_pass_through_and_a_404_is_told_apart(self):
    for status in (404, 410, 403, 422, 502):
      with self.subTest(status=status), StubServer(lambda *a: (status, {"message": "nope"}, {})) as server:
        out = reader(server)[0].rest("repos/o/r/issues/comments/1")
        self.assertFalse(out.ok)
        self.assertEqual(out.status, status)
        self.assertEqual(out.error(), "GitHub answered HTTP %d: nope" % status)

  def test_no_server_or_an_answer_at_the_routes_cap_is_no_answer(self):
    github = github_read.Reader("http://127.0.0.1:9", "app-token")
    out = github.rest("repos/o/r", timeout=2)
    self.assertIsNone(out.status)
    self.assertFalse(out.ok)
    with StubServer(lambda *a: (200, b"{" + b" " * github_read.CAP, {})) as server:
      out = reader(server)[0].graphql("query { x }")
    self.assertIsNone(out.status, "a cut answer is never taken for a whole one")
    self.assertIn("2 MiB", out.error())

  def test_a_moved_repository_is_followed_to_its_new_api_url_as_gh_did(self):
    def answer(method, path, *rest):
      if path.startswith("/api/github/api/repos/old/name"):
        return 301, {"message": "Moved Permanently", "url": "https://api.github.com/repositories/42"}, {}
      return 200, {"default_branch": "trunk"}, {}
    with StubServer(answer) as server:
      out = reader(server)[0].rest("repos/old/name")
    self.assertEqual(out.json(), {"default_branch": "trunk"})
    self.assertEqual([seen[1] for seen in server.seen], ["/api/github/api/repos/old/name", "/api/github/api/repositories/42"])


class NotConnectedTest(unittest.TestCase):
  def test_not_connected_fails_every_read_quietly_and_asks_mobius_once(self):
    with StubServer(lambda *a: (401, {"detail": "GitHub not connected."}, {})) as server:
      github, _ = reader(server)
      first = github.graphql("query { x }")
      second = github.rest("repos/o/r")
    self.assertEqual((first.status, second.status), (401, 401))
    self.assertFalse(first.ok or second.ok)
    self.assertEqual(len(server.seen), 1)

  def test_githubs_own_401_is_not_remembered(self):
    with StubServer(lambda *a: (401, {"message": "Bad credentials"}, {})) as server:
      github, _ = reader(server)
      github.rest("repos/o/r")
      github.rest("repos/o/r")
    self.assertEqual(len(server.seen), 2)


class RateLimitTest(unittest.TestCase):
  def limited(self, times, headers=None, body=None):
    count = {"n": 0}

    def answer(*args):
      count["n"] += 1
      if count["n"] <= times:
        return 429, body or {"error": "Rate limit exceeded: 60 per 1 minute"}, headers or {}
      return 200, {"data": {"ok": True}}, {}
    return answer

  def test_mobius_429_is_waited_out_and_the_read_succeeds(self):
    with StubServer(self.limited(2)) as server:
      github, waits = reader(server)
      out = github.graphql("query { x }")
    self.assertTrue(out.ok)
    self.assertEqual(waits, [github_read.RATE_WAIT, github_read.RATE_WAIT])
    self.assertEqual(len(server.seen), 3)

  def test_the_wait_mobius_names_is_the_wait(self):
    with StubServer(self.limited(1, {"Retry-After": "0"})) as server:
      github, waits = reader(server)
      self.assertTrue(github.rest("repos/o/r").ok)
    self.assertEqual(waits, [0.0])

  def test_retries_and_the_process_budget_are_bounded_then_it_is_a_failed_read(self):
    with StubServer(self.limited(99)) as server:
      github, waits = reader(server)
      out = github.rest("repos/o/r")
      self.assertEqual(out.status, 429)
      self.assertEqual(len(server.seen), github_read.RATE_RETRIES + 1)
      self.assertEqual(sum(waits), github_read.RATE_RETRIES * github_read.RATE_WAIT)
      github.rest("repos/o/r")
      github.rest("repos/o/r")
    self.assertLessEqual(sum(waits), github_read.RATE_WAIT_BUDGET)
    self.assertEqual(github.wait_left, github_read.RATE_WAIT_BUDGET - sum(waits))

  def test_githubs_own_rate_limit_is_a_failed_read_never_retried(self):
    with StubServer(self.limited(1, body={"message": "You have exceeded a secondary rate limit"})) as server:
      github, waits = reader(server)
      out = github.rest("repos/o/r")
    self.assertEqual((out.status, waits, len(server.seen)), (429, [], 1))


class CallersTest(unittest.TestCase):
  def tearDown(self):
    github_read._CURRENT = None

  def test_prepared_reconcile_reads_json_and_raw_text_through_the_reader(self):
    def answer(method, path, headers, body):
      if "contents" in path:
        return 200, b"def distinctive_name():\n", {"Content-Type": "text/plain"}
      if path.endswith("/missing"):
        return 404, {"message": "Not Found"}, {}
      return 200, {"default_branch": "main", "sha": "abc"}, {}
    with StubServer(answer) as server:
      github = prepared_reconcile.GitHub(reader(server)[0])
      self.assertEqual(github.repo_info("o/r"), ("main", "abc"))
      self.assertEqual(github.main_file("o/r", "main", "src/a.py"), "def distinctive_name():\n")
      self.assertIsNone(github.json("repos/o/r/missing"))
      self.assertEqual(github.text("repos/o/r/missing", "application/vnd.github.raw+json"), "")
    raw = [seen for seen in server.seen if "contents" in seen[1]][0]
    self.assertEqual(raw[2]["Accept"], "application/vnd.github.raw+json")

  def test_review_again_pages_with_typed_variables(self):
    def answer(method, path, headers, body):
      return 200, {"data": {"echo": json.loads(body).get("variables")}}, {}
    with StubServer(answer) as server:
      github_read.start(server.url, "app-token", sleep=lambda s: None)
      data = review_again_alerts._run_graphql(review_again_alerts.REVIEWS_QUERY,
                                              {"owner": "o", "name": "r", "number": 7, "after": None})
    self.assertEqual(data, {"echo": {"owner": "o", "name": "r", "number": 7}})
    self.assertEqual(urllib.parse.urlsplit(server.url + server.seen[0][1]).path, "/api/github/graphql")


if __name__ == "__main__":
  unittest.main()
