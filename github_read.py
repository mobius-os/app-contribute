"""GitHub reads for the app's background code, through Möbius's read-only routes.

The scheduled job and the helpers it imports (lifecycle_backfill.py, prepared_reconcile.py,
review_again_alerts.py) read GitHub here, with the job's own APP_TOKEN against $API_BASE_URL:
`GET /api/github/api/<path>` for REST and `POST /api/github/graphql` for GraphQL. Möbius adds the
owner's connection on its side and refuses writes on both, so this code never holds or finds a
GitHub credential, and runs with no `gh` program and no particular HOME. Both routes exist on
every Möbius that can install this app.

An `Answer` says what came back the way the callers always judged a read:

- `ok` is a usable answer: a 2xx, and for GraphQL no `errors` in it (GitHub answers 200 when one
  aliased node cannot be read; a caller that keeps a partial answer reads `json()` anyway).
- `status` is None when nothing usable came back: no connection, a timeout, an answer cut short,
  or one as large as the routes' 2 MiB cap (they cut a longer answer there, so it is never taken
  for a whole one).
- GitHub not connected (Möbius answers 401) or this app without `github_access` (403) is an
  ordinary failure: every read fails quietly and the job's other work goes on. After Möbius says
  so once, the rest of the process's reads fail the same way without asking again.

Möbius limits these routes per client (120 REST and 60 GraphQL requests a minute). Its own 429
is waited out politely: the wait it names, or `RATE_WAIT` seconds, at most `RATE_RETRIES` times a
request and `RATE_WAIT_BUDGET` seconds a process; past that it is a failed read like any other.
A 429 or 403 from GitHub itself is passed on as a failure, never retried, as before.
"""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from typing import Any, Callable

CAP = 2 * 1024 * 1024  # the routes' response cap (routes/github_access.py _MAX_BYTES)
RATE_WAIT = 20  # seconds, when Möbius's 429 names no wait (its limits count whole minutes)
RATE_RETRIES = 3
RATE_WAIT_BUDGET = 180  # seconds of waiting per process; the next scheduled pass resumes the rest
REDIRECTS = 3  # a renamed or moved repository answers 301 with its new API URL


class Answer:
  def __init__(self, status: int | None, body: bytes = b"", graphql: bool = False, note: str = ""):
    self.status, self.body, self.graphql, self.note = status, body, graphql, note

  def json(self) -> Any:
    """The parsed body; raises ValueError when it is not JSON (an empty body included)."""
    return json.loads(self.body.decode("utf-8"))

  def text(self) -> str:
    return self.body.decode("utf-8", "replace")

  @property
  def ok(self) -> bool:
    if self.status is None or not 200 <= self.status < 300:
      return False
    if not self.graphql:
      return True
    try:
      body = self.json()
    except ValueError:
      return True  # the caller's own parse decides, as it did when gh exited 0 with garbage
    return not (isinstance(body, dict) and body.get("errors"))

  def error(self) -> str:
    """One line, safe to log: the routes never echo a credential."""
    if self.status is None:
      return "GitHub could not be read (%s)" % (self.note or "no answer")
    try:
      body = self.json()
    except ValueError:
      body = None
    detail = ""
    if isinstance(body, dict):
      detail = str(body.get("message") or body.get("detail") or body.get("error") or "")
      if not detail and isinstance(body.get("errors"), list) and body["errors"]:
        first = body["errors"][0]
        detail = str(first.get("message") if isinstance(first, dict) else first)
    line = "GitHub answered HTTP %d" % self.status + (": " + detail if detail else "")
    return line.replace("\n", " ")[:200]


def _from_mobius(answer: Answer) -> bool:
  # Möbius's own refusals carry `detail` (FastAPI) or `error` (its rate limiter); GitHub's carry `message`.
  try:
    body = answer.json()
  except ValueError:
    return False
  return isinstance(body, dict) and "message" not in body and ("detail" in body or "error" in body)


def _retry_after(headers: Any) -> float | None:
  try:
    value = float(headers.get("Retry-After")) if headers is not None else None
  except (TypeError, ValueError):
    return None
  return value if value is not None and value >= 0 else None


class Reader:
  def __init__(self, api: str, token: str, sleep: Callable[[float], Any] = time.sleep,
               wait_budget: float = RATE_WAIT_BUDGET):
    self.api, self.token, self.sleep = api.rstrip("/"), token, sleep
    self.wait_left = wait_budget
    self.refused: Answer | None = None  # Möbius said GitHub is not connected or not allowed
    self.requests = {"rest": 0, "graphql": 0}  # what this process asked, for its own accounting

  def rest(self, path: str, accept: str | None = None, timeout: float = 20) -> Answer:
    """GET one REST path (`repos/o/r/pulls/1?per_page=10`), following a moved repository."""
    answer = Answer(None)
    for _hop in range(REDIRECTS + 1):
      headers = {"Accept": accept} if accept else {}
      answer = self._send("GET", "/api/github/api/" + path.lstrip("/"), None, headers, timeout, False)
      moved = self._moved_to(answer)
      if not moved:
        return answer
      path = moved
    return answer

  def graphql(self, query: str, variables: dict[str, Any] | None = None, timeout: float = 30) -> Answer:
    payload: dict[str, Any] = {"query": query}
    given = {key: value for key, value in (variables or {}).items() if value is not None}
    if given:
      payload["variables"] = given
    return self._send("POST", "/api/github/graphql", payload, {}, timeout, True)

  @staticmethod
  def _moved_to(answer: Answer) -> str:
    if answer.status not in (301, 302, 307, 308):
      return ""
    try:
      target = answer.json().get("url")
    except (ValueError, AttributeError):
      return ""
    prefix = "https://api.github.com/"
    return target[len(prefix):] if isinstance(target, str) and target.startswith(prefix) else ""

  def _send(self, method: str, path: str, payload: Any, headers: dict[str, str], timeout: float,
            graphql: bool) -> Answer:
    if self.refused is not None:
      return Answer(self.refused.status, self.refused.body, graphql)
    answer = Answer(None, graphql=graphql)
    for attempt in range(RATE_RETRIES + 1):
      answer, wait = self._once(method, path, payload, headers, timeout, graphql)
      if not (answer.status == 429 and _from_mobius(answer)):
        break
      wait = RATE_WAIT if wait is None else wait
      if attempt == RATE_RETRIES or wait > self.wait_left:
        break
      self.wait_left -= wait
      self.sleep(wait)
    if answer.status in (401, 403) and _from_mobius(answer):
      self.refused = answer
    return answer

  def _once(self, method: str, path: str, payload: Any, headers: dict[str, str], timeout: float,
            graphql: bool) -> tuple[Answer, float | None]:
    self.requests["graphql" if graphql else "rest"] += 1
    sent = {"Authorization": "Bearer " + self.token, **headers}
    data = None
    if payload is not None:
      data = json.dumps(payload).encode("utf-8")
      sent["Content-Type"] = "application/json"
    request = urllib.request.Request(self.api + path, data=data, headers=sent, method=method)
    try:
      with urllib.request.urlopen(request, timeout=timeout) as response:
        status, body, received = getattr(response, "status", 200) or 200, response.read(CAP + 1), response.headers
    except urllib.error.HTTPError as error:
      try:
        status, body, received = error.code, error.read(CAP + 1) or b"", error.headers
      except Exception as exc:
        return Answer(None, graphql=graphql, note=type(exc).__name__), None
    except Exception as exc:
      return Answer(None, graphql=graphql, note=type(exc).__name__), None
    if len(body) >= CAP:
      return Answer(None, graphql=graphql, note="answer reached the 2 MiB cap"), None
    return Answer(status, body, graphql), _retry_after(received)


_CURRENT: Reader | None = None


def start(api: str, token: str, **options: Any) -> Reader:
  """A fresh reader for this process (the job calls it once per pass); helpers then share it."""
  global _CURRENT
  _CURRENT = Reader(api, token, **options)
  return _CURRENT


def reader() -> Reader:
  """The process's reader: the job's, or one built from API_BASE_URL and APP_TOKEN."""
  global _CURRENT
  if _CURRENT is None:
    _CURRENT = Reader(os.environ.get("API_BASE_URL", "http://localhost:8000"), os.environ.get("APP_TOKEN", ""))
  return _CURRENT
