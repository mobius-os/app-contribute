"""The questions a Respond-to-feedback result can hold for the owner, and the owner's answers (respond-result.md, "Your choice").

A point whose fix could go two or three ways, and where the way changes what people get, is not decided by the agent: it
saves the clear work with `choices`, the result is `choosing` and cannot be posted, and the owner picks in Contribute. The app
writes the picks beside the result (`respond-choices/<slug>.json`, app-written only) and tells the chat to continue; the agent
then saves a normal result whose points that a pick decided carry a `choice` note.

The shapes and caps are the ones the platform checks for a follow-up agent's hand-back (`attention.choices`), so one picker in
the app reads both. They are repeated here because an app cannot import the platform. Every text is plain text: it may quote a
reviewer, so the app renders it as text and never as markdown.
"""

from __future__ import annotations

import re
from typing import Any

MAX_CHOICES = 5
MAX_OPTIONS = 3
MAX_FACTS = 3
LIMITS = {"title": 160, "ask": 800, "reviewer": 64, "where": 200, "label": 140, "detail": 500, "fact": 48, "text": 1000, "note": 160}
CHOICE_ID = re.compile(r"[a-z0-9-]{1,32}")
OPTION_ID = re.compile(r"[a-z0-9-]{1,16}")
# Answers that are not one of a choice's own options, so no option may use them as its id.
OTHER, NONE, AGENT = "other", "none", "agent"
RESERVED = (OTHER, NONE, AGENT)

CHOICE_KEYS = ("id", "title", "ask", "options")
OPTIONAL_CHOICE_KEYS = ("reviewer", "where")
OPTION_KEYS = ("id", "label")
OPTIONAL_OPTION_KEYS = ("detail", "facts", "recommended")
NOTE_KEYS = ("id", "answer", "label")


class ChoiceError(ValueError):
  """The agent's choices or notes break a rule; the message says which and how to fix it."""


def _keys(value: Any, label: str, required: tuple[str, ...], optional: tuple[str, ...] = ()) -> dict[str, Any]:
  if not isinstance(value, dict):
    raise ChoiceError(f"{label} must be a JSON object with {', '.join(required)}.")
  missing = [key for key in required if key not in value]
  unknown = [key for key in value if key not in required + optional]
  if missing:
    raise ChoiceError(f"{label} is missing {', '.join(missing)}.")
  if unknown:
    raise ChoiceError(f"{label} has unknown keys: {', '.join(unknown)}.")
  return value


def _text(value: Any, label: str, limit: int, blank: bool = False) -> str:
  if not isinstance(value, str):
    raise ChoiceError(f"{label} must be text.")
  if len(value) > limit:
    raise ChoiceError(f"{label} has {len(value)} characters; the limit is {limit}.")
  try:
    value.encode("utf-8")
  except UnicodeEncodeError:
    raise ChoiceError(f"{label} contains a lone surrogate, which is not valid Unicode text.") from None
  if not blank and not value.strip():
    raise ChoiceError(f"{label} must not be empty.")
  return value


def _option(value: Any, label: str) -> dict[str, Any]:
  option = _keys(value, label, OPTION_KEYS, OPTIONAL_OPTION_KEYS)
  if not (isinstance(option["id"], str) and OPTION_ID.fullmatch(option["id"])) or option["id"] in RESERVED:
    raise ChoiceError(f"{label}.id must be 1 to 16 characters of a-z, 0-9 and '-', and not {', '.join(RESERVED)}.")
  facts = option.get("facts", [])
  if not isinstance(facts, list) or len(facts) > MAX_FACTS:
    raise ChoiceError(f"{label}.facts must be a list of at most {MAX_FACTS} short texts.")
  if not isinstance(option.get("recommended", False), bool):
    raise ChoiceError(f"{label}.recommended must be true or false.")
  return {
    "id": option["id"],
    "label": _text(option["label"], f"{label}.label", LIMITS["label"]),
    "detail": _text(option["detail"], f"{label}.detail", LIMITS["detail"], blank=True) if "detail" in option else "",
    "facts": [_text(fact, f"{label}.facts[{number}]", LIMITS["fact"]) for number, fact in enumerate(facts, 1)],
    "recommended": option.get("recommended", False),
  }


def _choice(value: Any, label: str) -> dict[str, Any]:
  choice = _keys(value, label, CHOICE_KEYS, OPTIONAL_CHOICE_KEYS)
  if not (isinstance(choice["id"], str) and CHOICE_ID.fullmatch(choice["id"])):
    raise ChoiceError(f"{label}.id must be 1 to 32 characters of a-z, 0-9 and '-'.")
  options = choice["options"]
  if not isinstance(options, list) or not 2 <= len(options) <= MAX_OPTIONS:
    raise ChoiceError(f"{label}.options must be 2 or {MAX_OPTIONS} ways to fix it.")
  parsed = [_option(item, f"{label}.options[{number}]") for number, item in enumerate(options, 1)]
  if len({option["id"] for option in parsed}) != len(parsed):
    raise ChoiceError(f"{label}.options repeats an id.")
  if sum(option["recommended"] for option in parsed) != 1:
    raise ChoiceError(f"{label}.options must mark exactly one option as recommended: your own pick.")
  return {
    "id": choice["id"],
    "title": _text(choice["title"], f"{label}.title", LIMITS["title"]),
    "ask": _text(choice["ask"], f"{label}.ask", LIMITS["ask"]),
    **{key: _text(choice[key], f"{label}.{key}", LIMITS[key]) for key in OPTIONAL_CHOICE_KEYS if key in choice},
    "options": parsed,
  }


def parse_choices(value: Any) -> list[dict[str, Any]]:
  """The agent's questions, checked and normalised (`detail`, `facts` and `recommended` always present)."""
  if not isinstance(value, list) or not 1 <= len(value) <= MAX_CHOICES:
    raise ChoiceError(f"choices must be a list of 1 to {MAX_CHOICES} questions.")
  parsed = [_choice(item, f"choices[{number}]") for number, item in enumerate(value, 1)]
  if len({choice["id"] for choice in parsed}) != len(parsed):
    raise ChoiceError("choices repeats an id.")
  return parsed


def parse_note(value: Any, label: str) -> dict[str, str]:
  """The `choice` note of a point a pick decided: which question, which answer, and the words the card shows."""
  note = _keys(value, label, NOTE_KEYS)
  if not (isinstance(note["id"], str) and CHOICE_ID.fullmatch(note["id"])):
    raise ChoiceError(f"{label}.id must name one of the questions you asked.")
  if not (isinstance(note["answer"], str) and OPTION_ID.fullmatch(note["answer"])):
    raise ChoiceError(f"{label}.answer must be the option id, or other, none or agent, as the owner picked it.")
  return {"id": note["id"], "answer": note["answer"], "label": _text(note["label"], f"{label}.label", LIMITS["note"])}


def _pick_is_valid(pick: Any, choice: dict[str, Any]) -> bool:
  if not isinstance(pick, dict) or pick.get("choice") != choice["id"]:
    return False
  answer = pick.get("answer")
  if answer == OTHER:
    text = pick.get("text")
    return set(pick) == {"choice", "answer", "text"} and isinstance(text, str) and 1 <= len(text) <= LIMITS["text"] and bool(text.strip())
  return set(pick) == {"choice", "answer"} and (answer in (NONE, AGENT) or answer in {option["id"] for option in choice["options"]})


def picks_for(result: Any, raw: Any) -> list[dict[str, Any]] | None:
  """The owner's picks as the app wrote them for this very result (its id and its digest), or None.

  None is any other case: no file, a file for another result or digest, or one that does not hold exactly one valid answer for
  each question. The file belongs to the app alone, so nothing here trusts it beyond what it names."""
  if not (isinstance(result, dict) and isinstance(raw, dict) and result.get("state") == "choosing"):
    return None
  if raw.get("version") != 1 or raw.get("result_id") != result.get("id") or raw.get("digest") != result.get("digest"):
    return None
  choices, picks = result.get("choices") or [], raw.get("picks")
  if not isinstance(picks, list) or len(picks) != len(choices):
    return None
  by_choice = {pick.get("choice"): pick for pick in picks if isinstance(pick, dict)}
  if len(by_choice) != len(choices) or not all(_pick_is_valid(by_choice.get(choice["id"]), choice) for choice in choices):
    return None
  return [by_choice[choice["id"]] for choice in choices]


def check_notes(points: list[dict[str, Any]], picks: list[dict[str, Any]] | None,
                prior_notes: list[dict[str, Any]] | None = None) -> None:
  """A point may say it was decided by the owner's pick only when the owner made exactly that pick: the card shows it as theirs.

  A note identical to one already on the result being replaced also passes. That note was validated here when it was first
  saved, so re-saving the same answer keeps every "Your choice" mark even once the result is no longer `choosing` and
  `picks_for` can no longer match it (a Reply-in-chat tweak, or saving again without screenshots for a private fork)."""
  noted = [point["choice"] for point in points if point.get("choice")]
  if not noted:
    return
  carried = prior_notes or []
  answers = {pick["choice"]: pick["answer"] for pick in picks} if picks else {}
  for note in noted:
    if answers.get(note["id"]) == note["answer"] or note in carried:
      continue
    if picks is None:
      raise ChoiceError("A point carries a \"choice\" note, but the owner has not picked for the saved result. Notes come from picks only.")
    raise ChoiceError(f"The note for question {note['id']} says {note['answer']}, which is not what the owner picked.")
