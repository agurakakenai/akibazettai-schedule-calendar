import datetime as dt
import json
import shutil
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from collector import main, merge, read, sources
from collector.facts import JST, load_facts, read_json, row, write_json


def post_id(text, n=0):
    ms = int(dt.datetime.fromisoformat(text).replace(tzinfo=JST).timestamp() * 1000)
    return str(((ms - 1288834974657) << 22) + n)


def roster_text(head, *names, foot="お待ちしてるにゃん！"):
    return f"【{head}】\nよるにゃんこ🐈🍓\n\n" + "\n".join(names) + f"\n\n{foot}\n#アキバ絶対領域"


class Roster(unittest.TestCase):
    def parse(self, text, at="2026-12-18 18:00"):
        return read.read_roster({"id": post_id(at), "text": text})

    def test_names_store_and_shift(self):
        rows = self.parse(roster_text("アキバ絶対領域 Ａ.Ｄ.2045", "あむ", "きらり🎉", "あずにゃん", foot="きらりちゃんの周年にゃんね"))
        self.assertEqual([(r["name"], r["store"], r["shift"]) for r in rows],
                         [("あむ", "s4", "夜"), ("きらり", "s4", "夜"), ("あずにゃん", "s4", "夜")])

    def test_one_line_prose_is_not_a_name(self):
        rows = self.parse(roster_text("アキバ絶対領域+e", "あむ", foot="浴衣コスデーにゃんね"))
        self.assertEqual([(r["name"], r["store"]) for r in rows], [("あむ", "s3")])

    def test_after_midnight_belongs_to_previous_day(self):
        self.assertEqual(self.parse(roster_text("アキバ絶対領域", "あむ"), "2026-12-19 01:00")[0]["date"], "2026-12-18")

    def test_other_posts(self):
        self.assertIsNone(self.parse("本日のおすすめメニュー"))


class Merge(unittest.TestCase):
    def one(self, *specs):
        rows = [row("2026-12-18", "昼", "あむ", source, post_id(at), **kw) for source, at, kw in specs]
        return merge.resolve(rows)

    def test_newest_same_day_post_wins(self):
        plan = ("halfmonth", "2026-12-14 12:00", {"tag": "長め"})
        personal = ("personal", "2026-12-18 10:00", {"store": "s1"})
        official = ("official", "2026-12-18 12:00", {"store": "s3"})
        self.assertEqual(self.one(plan)["state"], "plan")
        both = self.one(official, plan, personal)
        self.assertEqual((both["state"], both["store"], both["tag"]), ("official", "s3", "長め"))
        self.assertEqual(self.one(official, personal, ("personal", "2026-12-18 13:00", {"kind": "cancel"}))["state"], "cancel")

    def test_return_after_absence_does_not_revive_old_store(self):
        result = self.one(("official", "2026-12-18 11:00", {"store": "s3"}), ("personal", "2026-12-18 12:00", {"kind": "cancel"}),
                          ("personal", "2026-12-18 13:00", {}))
        self.assertEqual((result["state"], result.get("store")), ("personal", None))

    def test_new_plan_does_not_undo_cancellation_and_manual_wins(self):
        cancel = ("personal", "2026-12-15 12:00", {"kind": "cancel"})
        self.assertEqual(self.one(cancel, ("halfmonth", "2026-12-16 12:00", {}))["state"], "cancel")
        self.assertEqual(self.one(cancel, ("manual", "2026-12-14 12:00", {"store": "s2"}))["store"], "s2")

    def test_corrected_repost_replaces_but_misheaded_roster_is_kept(self):
        def names(*posts):
            rows = [row("2026-12-18", "夜", n, "official", post_id("2026-12-18 18:00", i), store="s2")
                    for i, people in enumerate(posts) for n in people]
            return {r["name"] for r in merge.drop_reposted(rows)}
        self.assertEqual(names(["a", "b", "みりん"], ["a", "b", "うる"]), {"a", "b", "うる"})
        self.assertEqual(names(["a", "b"], ["c", "d"]), {"a", "b", "c", "d"})
        self.assertEqual(names(["a", "b", "c"], ["a"]), {"a", "b", "c"})


class FakeAI:
    calls = 0

    def __init__(self, *answers):
        self.answers = list(answers)

    def ask(self, *args):
        self.calls += 1
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


def plan_day(day, shifts=("昼",), weekday=None, month=1, **kw):
    return {"month": month, "day": day, "weekday": weekday, "shifts": list(shifts), "tag": None, "start": None, "end": None, **kw}


class Plan(unittest.TestCase):
    post = {"id": post_id("2026-12-28 20:00"), "name": "あむ", "text": "", "photos": []}

    def read(self, *days, complete=True):
        return read.read_plan(FakeAI({"is_plan": True, "complete": complete, "days": list(days)}), self.post, [])

    def test_new_year_and_hours(self):
        rows, complete = self.read(plan_day(2, [], start="12:00", end="18:00"), plan_day(3, [], start="16:00", end="22:00"),
                                   plan_day(4, ["昼", "夜"], start="12:00", end="22:00"))
        self.assertTrue(complete)
        self.assertEqual([(r["date"], r["shift"], r.get("tag")) for r in rows],
                         [("2027-01-02", "昼", "長め"), ("2027-01-03", "夜", "早め"), ("2027-01-04", "昼", None), ("2027-01-04", "夜", None)])

    def test_wrong_weekday_or_impossible_day_is_left_out(self):
        rows, complete = self.read(plan_day(2, weekday="土"), plan_day(3, weekday="金"), plan_day(31, month=2))
        self.assertEqual(([r["date"] for r in rows], complete), (["2027-01-02"], False))


class FakeWeb:
    """検索語・URL の一部 → 応答。"""

    def __init__(self, official=(), personal=(), down=()):
        self.official, self.personal, self.down = official, personal, down

    def get(self, url):
        for part in self.down:
            if part in url:
                raise sources.Unavailable(part)
        if "syndication" in url:
            raise sources.Unavailable("X")
        if "pbs.twimg.com" in url:
            return b"image"
        if "yahoo" in url:
            chosen = self.official if "akibazettai" in url else self.personal
            entries = [{"id": p["id"], "screenName": p["handle"], "displayTextBody": p["text"], "media": p.get("media"),
                        "createdAt": int(read.posted_at(p["id"]).timestamp())} for p in chosen]
            data = {"props": {"pageProps": {"pageData": {"timeline": {"entry": entries}}}}}
            return f'<script id="__NEXT_DATA__" type="application/json">{json.dumps(data)}</script>'.encode()
        raise sources.Unavailable("staff")


def tweet(handle, at, text, n=0):
    return {"id": post_id(at, n), "handle": handle, "text": text}


def notice(p, **item):
    base = {"name": "あむ", "kind": "work", "date": "2026-12-18", "shift": "夜", "store": None, "tag": None, "start": None, "end": None}
    return {"id": p["id"], "items": [{**base, **item}] if item else []}


class WholeRun(unittest.TestCase):
    now = dt.datetime(2026, 12, 18, 19, 0, tzinfo=JST)

    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root)
        write_json(self.root / "members.json", [{"name": "あむ", "handle": "amu_zettai", "store": "s3"}])
        write_json(self.root / "seen.json", {"done": [], "tries": {}, "ai": {}, "success": {}})

    def run_once(self, web, *answers):
        run = main.Run(self.root, self.now, web, FakeAI(*answers))
        run.run()
        run.save()
        return run

    def test_reads_each_post_once(self):
        roster = tweet("akibazettai", "2026-12-18 18:00", roster_text("アキバ絶対領域", "あむ", "らん"))
        own = tweet("amu_zettai", "2026-12-18 10:00", "今日は夜お給仕！")
        web = FakeWeb([roster], [own])
        first = self.run_once(web, {"posts": [notice(own, store="s1")]})
        self.assertEqual(first.ai.calls, 1)
        self.assertEqual({(r["name"], r["source"]) for r in load_facts(self.root)},
                         {("あむ", "official"), ("らん", "official"), ("あむ", "personal")})
        self.assertEqual(self.run_once(web).ai.calls, 0)

    def test_one_dead_source_does_not_stop_the_other(self):
        roster = tweet("akibazettai", "2026-12-18 18:00", roster_text("アキバ絶対領域", "あむ"))
        self.run_once(FakeWeb([roster], down=["amu_zettai"]))
        self.assertEqual(len(load_facts(self.root)), 1)
        self.assertEqual(set(read_json(self.root / "seen.json")["success"]), {"official"})

    def test_unreadable_post_is_given_up_after_three_tries(self):
        own = tweet("amu_zettai", "2026-12-18 10:00", "今日は夜お給仕！")
        web = FakeWeb(personal=[own])
        for _ in range(3):
            self.assertEqual(self.run_once(web, ValueError("x")).ai.calls, 1)
        self.assertEqual(self.run_once(web).ai.calls, 0)

    def test_ai_outage_does_not_use_up_tries(self):
        own = tweet("amu_zettai", "2026-12-18 10:00", "今日は夜お給仕！")
        self.run_once(FakeWeb(personal=[own]), read.AIUnavailable("429"), read.AIUnavailable("429"))
        seen = read_json(self.root / "seen.json")
        self.assertEqual((seen["done"], seen["tries"], "personal" in seen["success"]), ([], {}, False))

    def test_other_peoples_dates_and_names_are_refused(self):
        own = tweet("amu_zettai", "2026-12-18 10:00", "今日は夜お給仕！")
        self.run_once(FakeWeb(personal=[own]), {"posts": [{"id": own["id"], "items": [
            notice(own, date="2027-06-01")["items"][0], notice(own, date="きょう")["items"][0], notice(own, shift=None)["items"][0]]}]})
        self.assertEqual(load_facts(self.root), [])

    def test_revised_full_plan_replaces_old_one_but_partial_only_adds(self):
        run = main.Run(self.root, self.now, FakeWeb(), FakeAI(
            {"is_plan": True, "complete": True, "days": [plan_day(20, month=12), plan_day(21, month=12)]},
            {"is_plan": True, "complete": True, "days": [plan_day(20, month=12)]},
            {"is_plan": True, "complete": False, "days": [plan_day(25, month=12)]}))
        for n in range(3):
            run.read_plan({"id": post_id("2026-12-15 12:00", n), "name": "あむ", "text": "", "photos": []})
        self.assertEqual(sorted(f["date"] for f in run.facts), ["2026-12-20", "2026-12-25"])


    def test_late_read_old_plan_does_not_bring_back_withdrawn_days(self):
        run = main.Run(self.root, self.now, FakeWeb(), FakeAI(
            {"is_plan": True, "complete": True, "days": [plan_day(20, month=12)]},
            {"is_plan": True, "complete": True, "days": [plan_day(20, month=12), plan_day(21, month=12)]}))
        for n in (1, 0):
            run.read_plan({"id": post_id("2026-12-15 12:00", n), "name": "あむ", "text": "", "photos": []})
        self.assertEqual([f["date"] for f in run.facts], ["2026-12-20"])

    def test_photo_notice_mentioning_shift_is_still_read(self):
        post = {**tweet("amu_zettai", "2026-12-18 10:00", "シフト変更で夜お休みします"), "name": "あむ", "photos": []}
        run = main.Run(self.root, self.now, FakeWeb(), FakeAI(
            {"is_plan": False, "complete": False, "days": []}, {"posts": [notice(post, kind="cancel")]}))
        run.read_plan(post)
        self.assertEqual([f["kind"] for f in run.facts], ["cancel"])


    def test_x_refusal_does_not_stop_photo_plans(self):
        own = {**tweet("amu_zettai", "2026-12-18 10:00", "1月前半の予定です"),
               "media": [{"item": {"mediaUrl": "https://pbs.twimg.com/media/Ab_1.jpg"}}]}
        answer = {"is_plan": True, "complete": True, "days": [plan_day(2)]}
        self.run_once(FakeWeb(personal=[own], down=["syndication"]), answer)
        self.assertEqual([f["date"] for f in load_facts(self.root)], ["2027-01-02"])

    def test_refused_photo_waits_without_stopping_notices(self):
        plan = {**tweet("amu_zettai", "2026-12-18 10:00", "1月前半の予定です"),
                "media": [{"item": {"mediaUrl": "https://pbs.twimg.com/media/Ab_1.jpg"}}]}
        web = FakeWeb(personal=[plan, tweet("amu_zettai", "2026-12-18 11:00", "今日は夜お給仕！")], down=["pbs.twimg.com"])
        self.run_once(web, {"posts": [notice(web.personal[1], store="s1")]})
        seen = read_json(self.root / "seen.json")
        self.assertEqual((len(load_facts(self.root)), "personal" in seen["success"], plan["id"] in seen["done"]), (1, True, False))
        self.assertIn(plan["id"], seen["tries"])


class Limits(unittest.TestCase):
    def test_ai_refusal_is_remembered(self):
        holds = {}
        refused = urllib.error.HTTPError("u", 429, "", {"Retry-After": "3600"}, None)
        with mock.patch.dict("os.environ", {"AZURE_OPENAI_ENDPOINT": "https://x", "AZURE_OPENAI_API_KEY": "k"}), \
                mock.patch("urllib.request.urlopen", side_effect=refused):
            ai = read.AI(25, holds, pause=0)
            for _ in range(2):
                with self.assertRaises(read.AIUnavailable):
                    ai.ask(read.TEXT_MODEL, "", "", {}, 1)
        self.assertEqual((ai.calls, list(holds)), (1, ["AI"]))

    def test_refused_host_is_left_alone_until_the_hold_ends(self):
        now = dt.datetime.now(JST)
        web = sources.Web({"example.com": (now + dt.timedelta(minutes=5)).isoformat()})
        with self.assertRaises(sources.Unavailable):
            web.get("https://example.com/")
        self.assertEqual(sources.retry_after("120", now), 120)
        self.assertEqual(sources.retry_after(None, now), 1800)

    def test_blocked_search_page_is_not_an_empty_result(self):
        with self.assertRaises(sources.Unavailable):
            sources.parse_search("<html>access denied</html>")


if __name__ == "__main__":
    unittest.main()
