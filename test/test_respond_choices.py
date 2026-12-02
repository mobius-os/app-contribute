"""Tests for respond_choices.py: the questions a Respond result asks the owner, and the picks that answer them.

The shapes and caps are the shared contract with the app's picker (respond-choices.js) and the platform's hand-back
(`attention.choices`); the owner's picks come from a file the app writes, so nothing here trusts it beyond what it names.
"""

import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
  sys.path.insert(0, str(ROOT))

import respond_choices as choices  # noqa: E402


def option(option_id: str = "a", recommended: bool = False, **changes) -> dict:
  return {"id": option_id, "label": f"Way {option_id}", "detail": "What changes for people.", "facts": ["Small", "Low risk"],
          "recommended": recommended, **changes}


def choice(choice_id: str = "c1", **changes) -> dict:
  return {"id": choice_id, "title": "A working connection is removed before the new one is proven",
          "ask": "How should switching work?", "reviewer": "sam", "where": "ui/Connection.jsx:54",
          "options": [option("a", True), option("b")], **changes}


def result(*questions: dict) -> dict:
  return {"id": "r-0123456789ab", "digest": "d" * 64, "state": "choosing", "choices": list(questions or [choice("c1"), choice("c2")])}


def picks_file(saved: dict, picks: list[dict], **changes) -> dict:
  return {"version": 1, "result_id": saved["id"], "digest": saved["digest"], "picks": picks, "at": "2026-12-01T10:00:00Z", **changes}


class ParseChoicesTests(unittest.TestCase):
  def test_a_question_is_kept_whole_and_an_option_without_detail_or_facts_gets_plain_defaults(self):
    parsed = choices.parse_choices([choice("c1", options=[option("a", True), {"id": "b", "label": "Way b"}])])
    self.assertEqual(parsed[0]["options"][1], {"id": "b", "label": "Way b", "detail": "", "facts": [], "recommended": False})
    self.assertEqual({key: parsed[0][key] for key in ("id", "reviewer", "where")}, {"id": "c1", "reviewer": "sam", "where": "ui/Connection.jsx:54"})

  def test_an_option_may_have_an_empty_detail_as_the_platform_allows_for_a_hand_back(self):
    parsed = choices.parse_choices([choice(options=[option("a", True, detail=""), option("b")])])
    self.assertEqual(parsed[0]["options"][0]["detail"], "")

  def test_the_reviewer_and_the_place_are_optional_and_leave_no_empty_key_behind(self):
    plain = {key: value for key, value in choice().items() if key not in ("reviewer", "where")}
    self.assertEqual(sorted(choices.parse_choices([plain])[0]), ["ask", "id", "options", "title"])

  def test_every_rule_break_is_refused_with_the_place_it_broke(self):
    broken = {
      "no questions": ([], "1 to 5"),
      "six questions": ([choice(f"c{n}") for n in range(6)], "1 to 5"),
      "not a list": ({"id": "c1"}, "1 to 5"),
      "a question id in capitals": ([choice("C1")], "choices[1].id"),
      "a question id that is too long": ([choice("c" * 33)], "choices[1].id"),
      "the same question twice": ([choice("c1"), choice("c1")], "repeats an id"),
      "one option": ([choice(options=[option("a", True)])], "2 or 3"),
      "four options": ([choice(options=[option(name, name == "a") for name in "abcd"])], "2 or 3"),
      "no recommended option": ([choice(options=[option("a"), option("b")])], "exactly one option as recommended"),
      "two recommended options": ([choice(options=[option("a", True), option("b", True)])], "exactly one option as recommended"),
      "the same option twice": ([choice(options=[option("a", True), option("a")])], "repeats an id"),
      "an option named other": ([choice(options=[option("a", True), option("other")])], "options[2].id"),
      "an option named none": ([choice(options=[option("none", True), option("b")])], "options[1].id"),
      "an option named agent": ([choice(options=[option("a", True), option("agent")])], "options[2].id"),
      "an option id in capitals": ([choice(options=[option("A", True), option("b")])], "options[1].id"),
      "four facts": ([choice(options=[option("a", True, facts=["1", "2", "3", "4"]), option("b")])], "at most 3"),
      "a long fact": ([choice(options=[option("a", True, facts=["f" * 49]), option("b")])], "facts[1] has 49 characters"),
      "a long title": ([choice(title="t" * 161)], "title has 161 characters"),
      "a long ask": ([choice(ask="a" * 801)], "ask has 801 characters"),
      "a long reviewer": ([choice(reviewer="r" * 65)], "reviewer has 65 characters"),
      "a long place": ([choice(where="w" * 201)], "where has 201 characters"),
      "a long label": ([choice(options=[option("a", True, label="l" * 141), option("b")])], "label has 141 characters"),
      "a long detail": ([choice(options=[option("a", True, detail="d" * 501), option("b")])], "detail has 501 characters"),
      "an empty title": ([choice(title="  ")], "title must not be empty"),
      "a title that is not text": ([choice(title=7)], "title must be text"),
      "a recommended that is not true or false": ([choice(options=[option("a", "yes"), option("b")])], "true or false"),
      "an unknown key": ([choice(colour="red")], "unknown keys: colour"),
      "a missing ask": ([{key: value for key, value in choice().items() if key != "ask"}], "missing ask"),
    }
    for name, (value, fragment) in broken.items():
      with self.subTest(name), self.assertRaises(choices.ChoiceError) as raised:
        choices.parse_choices(value)
      self.assertIn(fragment, str(raised.exception), name)

  def test_the_limits_themselves_are_accepted(self):
    widest = choice("c" * 32, title="t" * 160, ask="a" * 800, reviewer="r" * 64, where="w" * 200,
                    options=[option("o" * 16, True, label="l" * 140, detail="d" * 500, facts=["f" * 48] * 3), option("b"), option("c")])
    self.assertEqual(len(choices.parse_choices([widest] * 1 + [choice(f"c{n}") for n in range(4)])), 5)

  def test_a_lone_surrogate_is_refused_because_it_cannot_be_saved_as_text(self):
    with self.assertRaises(choices.ChoiceError):
      choices.parse_choices([choice(ask="broken \ud800")])


SHARED = json.loads((Path(__file__).parent / "fixtures" / "respond-choices.cases.json").read_text(encoding="utf-8"))


class SharedCasesTests(unittest.TestCase):
  """The same questions respond-choices.js reads (respond-choices.test.mjs): a change on either side that the other cannot read fails here."""

  def test_the_questions_the_app_accepts_are_accepted_here_and_kept_as_the_app_keeps_them(self):
    self.assertEqual(choices.parse_choices(SHARED["valid"][:2]), SHARED["normalized"][:2])
    self.assertEqual(choices.parse_choices([SHARED["valid"][2]] + SHARED["valid"][:1]), [SHARED["normalized"][2], SHARED["normalized"][0]])

  def test_the_questions_the_app_refuses_are_refused_here(self):
    for name, value in SHARED["invalid"].items():
      with self.subTest(name), self.assertRaises(choices.ChoiceError):
        choices.parse_choices(value)


class ParseNoteTests(unittest.TestCase):
  def test_a_note_names_the_question_the_answer_and_the_words_the_card_shows(self):
    note = {"id": "c1", "answer": "a", "label": "Keep the old connection until the new one passes its check"}
    self.assertEqual(choices.parse_note(note, "points[1].choice"), note)
    for answer in ("other", "none", "agent", "b"):
      self.assertEqual(choices.parse_note({**note, "answer": answer}, "x")["answer"], answer)

  def test_a_note_with_anything_else_in_it_is_refused(self):
    note = {"id": "c1", "answer": "a", "label": "Way a"}
    for name, bad in {"a missing label": {key: value for key, value in note.items() if key != "label"}, "a question id in capitals": {**note, "id": "C1"},
                      "an answer with a space": {**note, "answer": "way a"}, "a long label": {**note, "label": "l" * 161},
                      "an unknown key": {**note, "text": "x"}, "not an object": "a"}.items():
      with self.subTest(name), self.assertRaises(choices.ChoiceError):
        choices.parse_note(bad, "points[1].choice")


class PicksForTests(unittest.TestCase):
  def setUp(self) -> None:
    self.saved = result()
    self.picks = [{"choice": "c1", "answer": "a"}, {"choice": "c2", "answer": "other", "text": "Keep both, and show which one is active."}]

  def test_picks_that_name_this_result_and_answer_every_question_are_returned_in_the_questions_order(self):
    reversed_file = picks_file(self.saved, list(reversed(self.picks)))
    self.assertEqual(choices.picks_for(self.saved, reversed_file), self.picks)

  def test_every_kind_of_answer_counts(self):
    for answer in ("a", "b", "none", "agent"):
      picks = [{"choice": "c1", "answer": answer}, {"choice": "c2", "answer": "agent"}]
      self.assertEqual(choices.picks_for(self.saved, picks_file(self.saved, picks)), picks, answer)

  def test_picks_for_another_result_or_another_digest_or_version_are_none(self):
    for name, changes in {"another result": {"result_id": "r-ffffffffffff"}, "another digest": {"digest": "0" * 64}, "another version": {"version": 2}}.items():
      self.assertIsNone(choices.picks_for(self.saved, picks_file(self.saved, self.picks, **changes)), name)

  def test_a_result_that_is_not_waiting_for_choices_has_no_picks(self):
    self.assertIsNone(choices.picks_for({**self.saved, "state": "ready"}, picks_file(self.saved, self.picks)))
    self.assertIsNone(choices.picks_for(None, picks_file(self.saved, self.picks)))
    self.assertIsNone(choices.picks_for(self.saved, None))

  def test_picks_that_do_not_answer_exactly_one_valid_answer_for_each_question_are_none(self):
    bad = {
      "a question left out": self.picks[:1],
      "a question answered twice": [self.picks[0], self.picks[0]],
      "an answer that is no option": [self.picks[0], {"choice": "c2", "answer": "z"}],
      "another question": [self.picks[0], {"choice": "c9", "answer": "a"}],
      "other without words": [self.picks[0], {"choice": "c2", "answer": "other"}],
      "other with empty words": [self.picks[0], {"choice": "c2", "answer": "other", "text": "  "}],
      "other with too many words": [self.picks[0], {"choice": "c2", "answer": "other", "text": "w" * 1001}],
      "words beside an option": [self.picks[0], {"choice": "c2", "answer": "a", "text": "why"}],
      "not a list": "a",
    }
    for name, picks in bad.items():
      with self.subTest(name):
        self.assertIsNone(choices.picks_for(self.saved, picks_file(self.saved, picks)))

  def test_the_longest_words_the_owner_may_type_are_accepted(self):
    picks = [self.picks[0], {"choice": "c2", "answer": "other", "text": "w" * 1000}]
    self.assertEqual(choices.picks_for(self.saved, picks_file(self.saved, picks)), picks)


class CheckNotesTests(unittest.TestCase):
  def test_a_note_must_say_what_the_owner_picked(self):
    picks = [{"choice": "c1", "answer": "a"}, {"choice": "c2", "answer": "none"}]
    note = lambda question, answer: {"choice": {"id": question, "answer": answer, "label": "x"}}  # noqa: E731
    choices.check_notes([note("c1", "a"), note("c2", "none"), {}], picks)
    for name, points in {"another answer": [note("c1", "b")], "an unknown question": [note("c3", "a")]}.items():
      with self.subTest(name), self.assertRaises(choices.ChoiceError):
        choices.check_notes(points, picks)

  def test_a_note_without_any_picks_is_refused_and_no_note_needs_none(self):
    choices.check_notes([{"reviewer": "sam"}], None)
    with self.assertRaises(choices.ChoiceError):
      choices.check_notes([{"choice": {"id": "c1", "answer": "a", "label": "x"}}], None)

  def test_checking_never_changes_what_it_reads(self):
    points = [{"choice": {"id": "c1", "answer": "a", "label": "x"}}]
    before = copy.deepcopy(points)
    choices.check_notes(points, [{"choice": "c1", "answer": "a"}])
    self.assertEqual(points, before)

  def test_a_note_already_on_the_replaced_result_is_kept_even_when_the_picks_no_longer_match(self):
    # After Continue, the saved result is no longer `choosing`, so `picks_for` returns None; re-saving the same answer
    # (a Reply-in-chat tweak, or saving again without screenshots) must still keep its "Your choice" notes.
    note = {"choice": {"id": "c1", "answer": "a", "label": "x"}}
    choices.check_notes([note], None, prior_notes=[note["choice"]])
    with self.assertRaises(choices.ChoiceError):  # a different note is not carried and has no pick to justify it
      choices.check_notes([{"choice": {"id": "c1", "answer": "b", "label": "x"}}], None, prior_notes=[note["choice"]])


if __name__ == "__main__":
  unittest.main()
