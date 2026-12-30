import io
import json
import os
import tempfile
import unittest
import urllib.error

import news_alerts
from news_alerts import Alerts, ledger_pulls, read_github

ROOT = os.path.join(os.path.dirname(__file__), "..")
HEAD, NEWER = "a" * 40, "b" * 40


def asked(number=7, event="RRE_1", actor="mona", reviewer="Me", author="mona", draft=False, repo="Team/Repo"):
    return {"number": number, "title": "Fix the thing", "isDraft": draft, "additions": 40, "deletions": 12,
            "repository": {"nameWithOwner": repo}, "author": {"login": author},
            "timelineItems": {"nodes": [
                {"id": "RRE_other", "actor": {"login": actor}, "requestedReviewer": {"login": "someone"}},
                {"id": event, "actor": {"login": actor}, "requestedReviewer": {"login": reviewer}}]}}


def mine(number=9, reviews=(), head=HEAD, mergeable="MERGEABLE", decision=None, checks="SUCCESS",
         draft=False, queued=False, more_reviews=False, rights="WRITE"):
    return {"number": number, "title": "My change", "isDraft": draft, "headRefOid": head,
            "mergeable": mergeable, "reviewDecision": decision, "isInMergeQueue": queued,
            "additions": 3, "deletions": 1, "repository": {"nameWithOwner": "Team/Repo", "viewerPermission": rights},
            "commits": {"nodes": [{"commit": {"statusCheckRollup": {"state": checks}}}]},
            "latestOpinionatedReviews": {"pageInfo": {"hasNextPage": more_reviews}, "nodes": [
                {"id": rid, "state": state, "url": "https://github.com/Team/Repo/pull/%s#pullrequestreview-%s" % (number, rid),
                 "author": {"login": who}} for rid, state, who in reviews]}}


def github(requested=(), own=(), more_requested=False, more_mine=False):
    return {"viewer": {"login": "me"},
            "requested": {"pageInfo": {"hasNextPage": more_requested}, "nodes": list(requested)},
            "mine": {"pageInfo": {"hasNextPage": more_mine}, "nodes": list(own)}}


APPROVED = ("PRR_a", "APPROVED", "mona")
CHANGES = ("PRR_c", "CHANGES_REQUESTED", "mona")


class Platform:
    def __init__(self, fail=False, settings=None):
        self.sent, self.fail, self.settings = [], fail, settings

    def __call__(self, method, path, body=None, **_):
        if method == "GET" and path == "/api/storage/apps/10/settings.json":
            if self.settings is None:
                raise urllib.error.HTTPError(path, 404, "missing", {}, io.BytesIO(b""))
            return json.dumps(self.settings).encode(), {}
        if self.fail:
            raise OSError("offline")
        self.sent.append((method, path, body))
        return b"{}", {}


class NewsAlertsTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.platform = Platform()

    def run_pass(self, data, platform=None, ledger=(), state_dir="default"):
        alerts = Alerts(platform or self.platform, "10", self.dir.name if state_dir == "default" else state_dir,
                        set(ledger), read=lambda: data)
        alerts.run()
        return alerts

    def told(self):
        with open(os.path.join(self.dir.name, news_alerts.STATE_FILE), encoding="utf-8") as handle:
            return json.load(handle)["told"]

    def test_the_first_pass_records_what_stands_without_telling_it(self):
        self.assertEqual(self.run_pass(github([asked()], [mine(reviews=[APPROVED])])).sent, [])
        self.assertEqual(self.platform.sent, [])
        self.assertEqual(self.run_pass(github([asked()], [mine(reviews=[APPROVED])])).sent, [])

    def test_a_new_review_request_is_told_once_with_open_and_agent_review(self):
        self.run_pass(github())
        self.assertEqual(self.run_pass(github([asked()])).sent, ["review_requested:team/repo#7:RRE_1"])
        self.assertEqual(self.run_pass(github([asked()])).sent, [])
        self.assertEqual(self.platform.sent[0][2], {
            "title": "mona asked for your review",
            "body": "#7 Fix the thing \u00b7 Repo \u00b7 +40 \u221212",
            "target": "/shell/?app=10&intent=pr:Team:Repo:7",
            "tag": "pr:Team:Repo:7",
            "actions": [
                {"action": "open", "title": "Open", "target": "/shell/?app=10&intent=pr:Team:Repo:7"},
                {"action": "agent_review", "title": "Have my agent review",
                 "target": "/shell/?app=10&intent=pr-review:Team:Repo:7"}]})

    def test_asking_again_after_a_review_is_new_news(self):
        self.run_pass(github())
        self.run_pass(github([asked()]))
        self.run_pass(github())  # reviewed: the request is gone from a complete search
        self.assertEqual(self.run_pass(github([asked(event="RRE_2")])).sent, ["review_requested:team/repo#7:RRE_2"])

    def test_drafts_and_the_owners_own_prs_are_not_review_requests(self):
        self.run_pass(github())
        self.assertEqual(self.run_pass(github([asked(draft=True), asked(8, author="ME")])).sent, [])

    def test_a_team_request_is_keyed_by_its_event(self):
        team = asked()
        team["timelineItems"]["nodes"][1]["requestedReviewer"] = {"__typename": "Team"}
        self.run_pass(github())
        self.assertEqual(self.run_pass(github([team])).sent, ["review_requested:team/repo#7:RRE_1"])

    def test_an_approval_is_told_once_per_review(self):
        self.run_pass(github())
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[APPROVED], checks="PENDING")])).sent,
                         ["approved:team/repo#9:PRR_a"])
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[APPROVED], checks="PENDING")])).sent, [])
        self.assertEqual(self.platform.sent[0][2]["title"], "mona approved your PR")
        self.assertNotIn("actions", self.platform.sent[0][2])
        again = ("PRR_b", "APPROVED", "mona")
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[again], checks="PENDING")])).sent,
                         ["approved:team/repo#9:PRR_b"])

    def test_the_owners_own_review_is_never_news(self):
        self.run_pass(github())
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[("PRR_m", "APPROVED", "Me")])])).sent, [])

    def test_approved_and_ready_in_one_pass_are_one_notification(self):
        self.run_pass(github())
        alerts = self.run_pass(github(own=[mine(reviews=[APPROVED], decision="APPROVED")]))
        self.assertEqual(alerts.sent, ["approved:team/repo#9:PRR_a"])
        self.assertEqual(len(self.platform.sent), 1)
        self.assertEqual(self.platform.sent[0][2]["title"], "mona approved your PR \u00b7 ready to merge")
        self.assertIn("ready_to_merge:team/repo#9:" + HEAD, self.told())

    def test_ready_to_merge_is_told_once_per_head(self):
        self.run_pass(github())
        self.run_pass(github(own=[mine(reviews=[APPROVED], checks="PENDING")]))
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[APPROVED])])).sent,
                         ["ready_to_merge:team/repo#9:" + HEAD])
        self.assertEqual(self.platform.sent[-1][2]["title"], "Your PR is ready to merge")
        self.run_pass(github(own=[mine(reviews=[APPROVED], mergeable="UNKNOWN")]))  # a flicker
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[APPROVED])])).sent, [])
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[APPROVED], head=NEWER)])).sent,
                         ["ready_to_merge:team/repo#9:" + NEWER])

    def test_an_approval_without_merge_rights_is_not_called_ready(self):
        self.run_pass(github())
        for rights in ("READ", "TRIAGE", None):
            self.run_pass(github(own=[mine(reviews=[APPROVED], rights=rights)]))
        self.assertEqual([body["title"] for _, _, body in self.platform.sent], ["mona approved your PR"])

    def test_not_ready_while_draft_queued_conflicting_failing_or_unapproved(self):
        self.run_pass(github())
        for pull in (mine(reviews=[APPROVED], draft=True), mine(reviews=[APPROVED], queued=True),
                     mine(reviews=[APPROVED], mergeable="CONFLICTING"), mine(reviews=[APPROVED], checks="FAILURE"),
                     mine(), mine(reviews=[APPROVED], decision="REVIEW_REQUIRED")):
            with self.subTest(pull=pull):
                found = news_alerts.news(github(own=[pull]), set())
                self.assertNotIn("ready_to_merge", [event["kind"] for event in found])

    def test_changes_requested_is_told_unless_the_ledger_already_tells_it(self):
        self.run_pass(github())
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[CHANGES])]), ledger={"team/repo#9"}).sent, [])
        self.assertIn("changes_requested:team/repo#9:PRR_c", self.told(), "recorded, so it never comes later")
        self.assertEqual(self.run_pass(github(own=[mine(10, reviews=[CHANGES])]), ledger={"team/repo#9"}).sent,
                         ["changes_requested:team/repo#10:PRR_c"])
        self.assertEqual(self.platform.sent[0][2]["title"], "mona asked for changes on your PR")

    def test_an_approval_is_told_even_when_the_ledger_has_the_pr(self):
        # With automatic follow-up on, the attention handling answers a review without telling anyone.
        self.run_pass(github())
        alerts = self.run_pass(github(own=[mine(reviews=[APPROVED], checks="PENDING")]), ledger={"team/repo#9"})
        self.assertEqual(alerts.sent, ["approved:team/repo#9:PRR_a"])
        url = "https://github.com/Team/Repo/pull/9#pullrequestreview-PRR_a"
        self.assertEqual(alerts.approvals, {url})
        again = self.run_pass(github(own=[mine(reviews=[APPROVED], checks="PENDING")]), ledger={"team/repo#9"})
        self.assertEqual((again.sent, again.approvals), ([], {url}), "still spoken for on later passes")

    def test_an_approval_nobody_was_told_of_is_not_spoken_for(self):
        own = [mine(reviews=[APPROVED], checks="PENDING")]
        self.assertEqual(self.run_pass(github(own=own)).approvals, set(), "a first pass only records")
        os.unlink(os.path.join(self.dir.name, news_alerts.STATE_FILE))
        self.run_pass(github())
        self.assertEqual(self.run_pass(github(own=own), platform=Platform(fail=True)).approvals, set())

    def test_ledger_pulls_are_its_live_prs(self):
        self.assertEqual(ledger_pulls([
            {"type": "pr", "status": "open", "repo": "Team/Repo", "number": 9},
            {"type": "pr", "status": "draft", "url": "https://github.com/Team/Other/pull/3"},
            {"type": "pr", "status": "merged", "repo": "Team/Repo", "number": 4},
            {"type": "issue", "status": "open", "repo": "Team/Repo", "number": 5},
        ]), {"team/repo#9", "team/other#3"})

    def test_a_kind_switched_off_stays_silent_but_is_recorded(self):
        off = Platform(settings={"news_alerts": {"review_requested": False}})
        self.run_pass(github(), platform=off)
        self.assertEqual(self.run_pass(github([asked()]), platform=off).sent, [])
        self.assertEqual(off.sent, [])
        self.assertEqual(self.run_pass(github([asked()])).sent, [], "switching it on later floods nothing")
        self.assertEqual(self.run_pass(github([asked(event="RRE_2")])).sent, ["review_requested:team/repo#7:RRE_2"])

    def test_the_job_hears_which_kinds_are_off_even_when_github_cannot_be_read(self):
        off = Platform(settings={"news_alerts": {"changes_requested": False}})
        self.assertEqual(self.run_pass(None, platform=off).off, {"changes_requested"})
        self.assertEqual(self.run_pass(github()).off, set())

    def test_approved_off_still_tells_ready(self):
        off = Platform(settings={"news_alerts": {"approved": False}})
        self.run_pass(github(), platform=off)
        alerts = self.run_pass(github(own=[mine(reviews=[APPROVED])]), platform=off)
        self.assertEqual(alerts.sent, ["ready_to_merge:team/repo#9:" + HEAD])
        self.assertEqual(off.sent[0][2]["title"], "Your PR is ready to merge")

    def test_unreadable_settings_skip_the_pass(self):
        class Broken(Platform):
            def __call__(self, method, path, body=None, **_):
                if method == "GET":
                    raise urllib.error.HTTPError(path, 503, "busy", {}, io.BytesIO(b""))
                return super().__call__(method, path, body)

        self.run_pass(github())
        self.assertEqual(self.run_pass(github([asked()]), platform=Broken()).sent, [])
        self.assertEqual(self.run_pass(github([asked()])).sent, ["review_requested:team/repo#7:RRE_1"])

    def test_a_failed_send_is_tried_again_next_pass(self):
        self.run_pass(github())
        self.assertEqual(self.run_pass(github([asked()]), platform=Platform(fail=True)).sent, [])
        self.assertEqual(self.run_pass(github([asked()])).sent, ["review_requested:team/repo#7:RRE_1"])

    def test_a_truncated_search_neither_repeats_nor_loses_an_entry(self):
        self.run_pass(github())
        self.run_pass(github([asked()], [mine(reviews=[APPROVED])]))
        self.run_pass(github(more_requested=True, more_mine=True))  # both PRs drop out of short windows
        self.assertEqual(self.run_pass(github([asked()], [mine(reviews=[APPROVED])])).sent, [])

    def test_reviews_past_the_page_keep_their_keys(self):
        self.run_pass(github())
        self.run_pass(github(own=[mine(reviews=[APPROVED], checks="PENDING")]))
        self.run_pass(github(own=[mine(checks="PENDING", more_reviews=True)]))
        self.assertEqual(self.run_pass(github(own=[mine(reviews=[APPROVED], checks="PENDING")])).sent, [])

    def test_unreadable_github_or_no_state_dir_sends_nothing(self):
        self.run_pass(github())
        self.run_pass(None)
        self.assertEqual(self.run_pass(github([asked()]), state_dir=None).sent, [])
        self.assertIsNone(read_github(run=lambda query: {"viewer": {"login": "me"}}))
        self.assertEqual(self.run_pass(github([asked()])).sent, ["review_requested:team/repo#7:RRE_1"])

    def test_an_overlong_link_falls_back_to_the_app_without_actions(self):
        def sent(repo):
            return news_alerts.notification("10", [news_alerts.news(github([asked(repo=repo)]), set())[0]])

        fits = sent("o" * 60 + "/" + "r" * 60)  # pr: fits in 128, pr-review: does not
        self.assertTrue(fits["target"].endswith("&intent=pr:" + "o" * 60 + ":" + "r" * 60 + ":7"))
        self.assertNotIn("actions", fits)
        long = sent("o" * 90 + "/" + "r" * 90)
        self.assertEqual(long["target"], "/shell/?app=10")
        self.assertNotIn("tag", long)
        self.assertNotIn("actions", long)

    def test_the_job_runs_this_pass_before_it_can_exit_for_an_empty_ledger(self):
        with open(os.path.join(ROOT, "job.sh"), encoding="utf-8") as handle:
            job = handle.read()
        self.assertLess(job.index("records = LEDGER.records_needing_work()"), job.index("news_alerts.Alerts("))
        self.assertLess(job.index("news_alerts.Alerts("), job.index("if not records:"))


if __name__ == "__main__":
    unittest.main()
