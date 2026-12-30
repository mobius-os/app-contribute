"""What the scheduled job's GitHub alerts share (review_again_alerts.py, news_alerts.py).

Each alert reads GitHub through github_read.py, keeps what it already told in its own file in the
runner's per-app ``APP_JOB_STATE_DIR``, and sends through ``/api/notifications/send``. Without a
state directory an alert sends nothing, because a repeat could not be prevented.
"""
from __future__ import annotations

import json
import os
import re
import tempfile
from typing import Any, Callable

import github_read

SCHEMA = 1
REPO = re.compile(r"[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}")
INTENT_MAX = 128  # the shell keeps an intent of at most this many characters (sw-push.js _safeTarget)

Call = Callable[..., Any]


def run_graphql(query: str, variables: dict[str, Any] | None = None) -> dict[str, Any] | None:
    """One GraphQL request's ``data``, or None when GitHub cannot be read (github_read.py).

    A variable that is None is left out of the request; the others keep their JSON types."""
    try:
        out = github_read.reader().graphql(query, variables, timeout=30)
        return out.json().get("data") if out.ok else None
    except (OSError, ValueError, AttributeError):
        return None


def same(left: Any, right: Any) -> bool:
    return bool(left) and str(left).lower() == str(right).lower()


def pull_key(repo: str, number: Any) -> str:
    return "%s#%s" % (repo.lower(), number)


def app_target(app_id: str, intent: str) -> str | None:
    """The shell link that opens this app on ``intent``, or None when the intent is too long."""
    return "/shell/?app=%s&intent=%s" % (app_id, intent) if len(intent) <= INTENT_MAX else None


class AlertPass:
    """The state file and the send of one alert. ``FIELD`` names the saved value, of type ``KIND``."""

    STATE_FILE = ""
    FIELD = ""
    KIND: type = dict

    def __init__(self, call: Call, app_id: str, state_dir: str | None):
        self._call = call
        self._app_id = app_id
        self._path = os.path.join(state_dir, self.STATE_FILE) if state_dir else None
        self.sent: list[str] = []

    def _load(self) -> Any:
        """What the last pass saved, or None when no pass has saved anything readable yet."""
        try:
            with open(self._path, encoding="utf-8") as handle:
                state = json.load(handle)
        except (OSError, ValueError):
            return None
        value = state.get(self.FIELD) if isinstance(state, dict) and state.get("schema") == SCHEMA else None
        return value if isinstance(value, self.KIND) else None

    def _save(self, value: Any) -> None:
        directory = os.path.dirname(self._path)
        os.makedirs(directory, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=directory, prefix="." + self.STATE_FILE.rsplit(".", 1)[0] + "-")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                json.dump({"schema": SCHEMA, self.FIELD: value}, handle)
            os.replace(tmp, self._path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise

    def _send(self, payload: dict[str, Any], key: str) -> bool:
        """Send one notification; False when it could not be sent, so the caller retries next pass."""
        try:
            self._call("POST", "/api/notifications/send", payload)
        except Exception:
            return False
        self.sent.append(key)
        return True
