"""Tell the owner GitHub news about review: requests, approvals, change requests, ready to merge.

One notification per event, from one GraphQL request a pass:

- ``review_requested``: an open, non-draft PR by someone else asks for the owner's review. Each
  request event is its own news, so asking again after a review notifies again. It offers "Open"
  and "Have my agent review" (the app's ``pr-review:`` intent).
- ``approved``: someone else approved one of the owner's open PRs (one per review).
- ``changes_requested``: someone else asked changes on one of the owner's open PRs.
  Those of a PR in the ledger are not told here: the job's attention handling already tells or
  answers them (job.sh). An approval is always told here, and ``approvals`` names the ones this
  alert spoke for, so that handling does not announce them a second time.
- ``ready_to_merge``: one of the owner's open PRs can be merged now (approved, checks green, no
  conflict, not a draft, not in a merge queue), once per head. An approval found in the same pass
  is told together with it.

The owner switches kinds off in settings.json ``news_alerts`` (an object of booleans; anything
missing is on). A kind that is off is still recorded, so switching it on later floods nothing.

It only reads GitHub and sends notifications. State is the set of event keys already told, in the
runner's ``APP_JOB_STATE_DIR``; a pass with no saved state records what it sees without notifying,
and a failed send is not recorded, so the next pass tries it again. Each search is one page of the
most recently updated PRs: a key whose PR a truncated search did not return, or whose reviews ran
past the page read, is kept rather than forgotten, so its return is never news again.
"""
from __future__ import annotations

import json
import re
import urllib.error
from typing import Any, Callable, Iterable

from scheduled_alerts import REPO, AlertPass, Call, app_target, pull_key, run_graphql, same

STATE_FILE = "news-alerts.json"
KINDS = ("review_requested", "approved", "changes_requested", "ready_to_merge")
_MERGE_RIGHTS = {"WRITE", "MAINTAIN", "ADMIN"}
_REVIEWS = {"approved": "APPROVED", "changes_requested": "CHANGES_REQUESTED"}
# The ledger's live PR statuses: job.sh tells or answers their change requests.
_LEDGER_LIVE = ("draft", "open", "landing")
_PULL_URL = re.compile(r"https://github\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)/pull/(\d+)/?")
QUERY = """
query ContributeNewsAlerts {
  viewer { login }
  requested: search(query: "is:pr is:open draft:false review-requested:@me -author:@me archived:false sort:updated-desc", type: ISSUE, first: 50) {
    pageInfo { hasNextPage }
    nodes { ... on PullRequest {
      number title isDraft additions deletions
      repository { nameWithOwner }
      author { login }
      timelineItems(last: 20, itemTypes: [REVIEW_REQUESTED_EVENT]) {
        nodes { ... on ReviewRequestedEvent {
          id actor { login }
          requestedReviewer { __typename ... on User { login } }
        } }
      }
    } }
  }
  mine: search(query: "is:pr is:open author:@me archived:false sort:updated-desc", type: ISSUE, first: 50) {
    pageInfo { hasNextPage }
    nodes { ... on PullRequest {
      number title isDraft headRefOid mergeable reviewDecision isInMergeQueue additions deletions
      repository { nameWithOwner viewerPermission }
      commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      latestOpinionatedReviews(first: 30) {
        pageInfo { hasNextPage }
        nodes { id state url author { login } }
      }
    } }
  }
}
"""


def read_github(run: Callable[..., Any] = run_graphql) -> dict[str, Any] | None:
    """Both searches as GitHub shows them now, or None when they cannot be read."""
    data = run(QUERY)
    if not data or not all(isinstance(data.get(name), dict) for name in ("requested", "mine")):
        return None
    return data


def ledger_pulls(records: Iterable[dict[str, Any]]) -> set[str]:
    """The keys of the live PRs in the ledger, whose change requests job.sh already handles."""
    keys = set()
    for rec in records:
        if rec.get("type") != "pr" or rec.get("status") not in _LEDGER_LIVE:
            continue
        repo, number = str(rec.get("repo") or ""), rec.get("number")
        url = _PULL_URL.fullmatch(str(rec.get("url") or ""))
        if not (REPO.fullmatch(repo) and isinstance(number, int)) and url:
            repo, number = url.group(1), int(url.group(2))
        if REPO.fullmatch(repo) and isinstance(number, int):
            keys.add(pull_key(repo, number))
    return keys


def _pulls(data: dict[str, Any], search: str) -> list[tuple[str, dict[str, Any], dict[str, Any]]]:
    """(key, summary, node) for every PR the search returned."""
    found = []
    for node in (data.get(search) or {}).get("nodes") or []:
        repo = (node.get("repository") or {}).get("nameWithOwner") or ""
        if REPO.fullmatch(repo) and isinstance(node.get("number"), int):
            summary = {"repo": repo, "number": node["number"], "title": node.get("title") or "",
                       "additions": node.get("additions"), "deletions": node.get("deletions")}
            found.append((pull_key(repo, node["number"]), summary, node))
    return found


def _request(node: dict[str, Any], me: Any) -> dict[str, Any]:
    """The request event that asks the owner: their own newest, else a team's, else unknown."""
    events = [e for e in (node.get("timelineItems") or {}).get("nodes") or [] if e and e.get("id")]
    asked = lambda e: e.get("requestedReviewer") or {}
    return (next((e for e in reversed(events) if same(asked(e).get("login"), me)), None)
            or next((e for e in reversed(events) if asked(e).get("__typename") == "Team"), None) or {})


def _ready(node: dict[str, Any], opinions: list[dict[str, Any]]) -> bool:
    """Approved, green and the owner's to merge: without merge rights the approval is the whole news."""
    may_merge = (node.get("repository") or {}).get("viewerPermission") in _MERGE_RIGHTS
    commits = (node.get("commits") or {}).get("nodes") or []
    rollup = ((commits[-1] or {}).get("commit") or {}).get("statusCheckRollup") if commits else None
    decision = node.get("reviewDecision")
    states = {review.get("state") for review in opinions}
    approved = decision == "APPROVED" or (not decision and "APPROVED" in states and "CHANGES_REQUESTED" not in states)
    return bool(may_merge and approved and node.get("headRefOid") and not node.get("isDraft") and not node.get("isInMergeQueue")
                and node.get("mergeable") == "MERGEABLE" and (rollup is None or rollup.get("state") == "SUCCESS"))


def news(data: dict[str, Any], ledger: set[str]) -> list[dict[str, Any]]:
    """Every event standing now: key, kind, who, the PR, and ``quiet`` when job.sh tells it."""
    me = (data.get("viewer") or {}).get("login")
    found = []
    for key, pull, node in _pulls(data, "requested"):
        author = (node.get("author") or {}).get("login")
        if node.get("isDraft") or same(author, me):
            continue
        request = _request(node, me)
        found.append({"key": "review_requested:%s:%s" % (key, request.get("id") or "pending"),
                      "kind": "review_requested", "pull": pull, "quiet": False,
                      "who": (request.get("actor") or {}).get("login") or author or "Someone"})
    for key, pull, node in _pulls(data, "mine"):
        opinions = [review for review in (node.get("latestOpinionatedReviews") or {}).get("nodes") or []
                    if review and not same((review.get("author") or {}).get("login"), me)]
        for kind, state in _REVIEWS.items():
            for review in opinions:
                if review.get("state") == state and review.get("id"):
                    found.append({"key": "%s:%s:%s" % (kind, key, review["id"]), "kind": kind, "pull": pull,
                                  "who": (review.get("author") or {}).get("login") or "Someone",
                                  "url": review.get("url") or "",
                                  "quiet": kind == "changes_requested" and key in ledger})
        if _ready(node, opinions):
            found.append({"key": "ready_to_merge:%s:%s" % (key, node["headRefOid"]), "kind": "ready_to_merge",
                          "pull": pull, "who": "", "quiet": False})
    return found


def held(data: dict[str, Any], known: Iterable[str]) -> set[str]:
    """The saved keys this pass could not judge, or whose news still stands without being read as such:

    a PR a truncated search did not return, an own PR whose reviews ran past the page read, and the
    ready key of an own PR still on that head (a merge state that flickers is not news again)."""
    windows = {search: {key: node for key, _pull, node in _pulls(data, search)} for search in ("requested", "mine")}
    truncated = {search: bool(((data.get(search) or {}).get("pageInfo") or {}).get("hasNextPage"))
                 for search in windows}
    kept = set()
    for saved in known:
        kind, _, rest = saved.partition(":")
        key, _, ident = rest.partition(":")
        search = "requested" if kind == "review_requested" else "mine"
        node = windows[search].get(key)
        if node is None:
            keep = truncated[search]
        elif kind == "ready_to_merge":
            keep = node.get("headRefOid") == ident
        else:
            keep = kind in _REVIEWS and bool(
                ((node.get("latestOpinionatedReviews") or {}).get("pageInfo") or {}).get("hasNextPage"))
        if keep:
            kept.add(saved)
    return kept


def _grouped(events: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    """One notification per event, except that a PR's ready event rides with its first new approval."""
    groups = [[event] for event in events if event["kind"] != "ready_to_merge"]
    for ready in (event for event in events if event["kind"] == "ready_to_merge"):
        first = next((group for group in groups if group[0]["kind"] == "approved"
                      and group[0]["pull"]["repo"] == ready["pull"]["repo"]
                      and group[0]["pull"]["number"] == ready["pull"]["number"]), None)
        if first is not None:
            first.append(ready)
        else:
            groups.append([ready])
    return groups


def notification(app_id: str, group: list[dict[str, Any]]) -> dict[str, Any]:
    first, kinds = group[0], {event["kind"] for event in group}
    pull = first["pull"]
    owner, _, name = pull["repo"].partition("/")
    parts = ["#%s" % pull["number"] + (" " + pull["title"] if pull["title"] else ""), name]
    if isinstance(pull["additions"], int) and isinstance(pull["deletions"], int):
        parts.append("+%d \u2212%d" % (pull["additions"], pull["deletions"]))
    if kinds == {"approved", "ready_to_merge"}:
        title = "%s approved your PR \u00b7 ready to merge" % first["who"]
    else:
        title = {"review_requested": "%s asked for your review", "approved": "%s approved your PR",
                 "changes_requested": "%s asked for changes on your PR",
                 "ready_to_merge": "Your PR is ready to merge"}[first["kind"]]
        title = title % first["who"] if "%s" in title else title
    intent = "pr:%s:%s:%s" % (owner, name, pull["number"])
    target = app_target(app_id, intent)
    sent: dict[str, Any] = {"title": title[:200], "body": " \u00b7 ".join(parts)[:1000],
                            "target": target or "/shell/?app=%s" % app_id}
    if target:
        sent["tag"] = intent
    review = app_target(app_id, "pr-review:%s:%s:%s" % (owner, name, pull["number"]))
    if first["kind"] == "review_requested" and target and review:
        sent["actions"] = [{"action": "open", "title": "Open", "target": target},
                           {"action": "agent_review", "title": "Have my agent review", "target": review}]
    return sent


class Alerts(AlertPass):
    STATE_FILE = STATE_FILE
    FIELD = "told"  # the event keys already told (or recorded without telling)
    KIND = list

    def __init__(self, call: Call, app_id: str, state_dir: str | None, ledger: set[str],
                 read: Callable[[], dict[str, Any] | None] = read_github):
        super().__init__(call, app_id, state_dir)
        self._ledger = ledger
        self._read = read
        self.approvals: set[str] = set()  # the standing approvals this alert has spoken for, by URL
        self.off: set[str] = set()  # the kinds the owner switched off, for the job's own notifications; none when unknown

    def _enabled(self) -> dict[str, bool] | None:
        """Which kinds the owner wants, or None when the settings could not be read this pass."""
        try:
            raw, _ = self._call("GET", "/api/storage/apps/%s/settings.json" % self._app_id)
            settings = json.loads(raw) if raw else {}
        except urllib.error.HTTPError as exc:
            if exc.code != 404:
                return None
            settings = {}
        except Exception:
            return None
        choice = settings.get("news_alerts") if isinstance(settings, dict) else None
        choice = choice if isinstance(choice, dict) else {}
        return {kind: choice.get(kind) is not False for kind in KINDS}

    def run(self) -> None:
        enabled = self._enabled()
        self.off = {kind for kind, on in (enabled or {}).items() if not on}
        if not self._path:
            return
        data = self._read() if enabled is not None else None
        if not data:
            return
        saved = self._load()
        found = news(data, self._ledger)
        if saved is None:
            self._save(sorted({event["key"] for event in found}))
            return
        known = {key for key in saved if isinstance(key, str)}
        told = known & held(data, known)
        fresh = []
        for event in found:
            if event["key"] in known or event["quiet"] or not enabled[event["kind"]]:
                told.add(event["key"])
            else:
                fresh.append(event)
        for group in _grouped(fresh):
            if self._send(notification(self._app_id, group), group[0]["key"]):
                told.update(event["key"] for event in group)
        self.approvals = {event["url"] for event in found
                          if event["kind"] == "approved" and event["url"] and event["key"] in told}
        self._save(sorted(told))
