"""1回ぶんの収集。取る → 新しい投稿だけ読む → 保存する。

途中で落ちたら何も保存されず、次の回が同じところからやり直す。
"""
import argparse
import calendar
import datetime as dt
import json
import sys

from . import read, sources
from .facts import DATA, JST, load_facts, posted_at, read_json, save_facts, write_json

AI_PER_RUN = 25
AI_PER_MONTH = 1500
MAX_TRIES = 3
LOOKBACK = dt.timedelta(days=14)
OVERLAP = dt.timedelta(hours=3)
KEEP_SEEN = dt.timedelta(days=40)
GONE_DAYS = 3


class Run:
    def __init__(self, root=DATA, now=None, web=None, ai=None):
        self.root = root
        self.now = now or dt.datetime.now(JST)
        self.members = read_json(root / "members.json")
        self.facts = load_facts(root)
        self.seen = read_json(root / "seen.json")
        self.done = set(self.seen["done"])
        self.month = self.now.strftime("%Y-%m")
        used = self.seen["ai"].get(self.month, 0)
        holds = self.seen.setdefault("holds", {})
        self.web = web or sources.Web(holds)
        self.ai = ai or read.AI(min(AI_PER_RUN, max(0, AI_PER_MONTH - used)), holds)
        self.names = {n: m["name"] for m in self.members for n in [m["name"], *m.get("aliases", [])]}
        self.failed_now = set()

    def say(self, text):
        print(text, flush=True)

    # ---- 共通 ----
    def since(self, step):
        last = self.seen["success"].get(step)
        start = dt.datetime.fromisoformat(last) - OVERLAP if last else self.now - LOOKBACK
        # 前に読めなかった投稿があれば、そこまで戻る。
        return max(min([start, *map(posted_at, self.seen["tries"])]), self.now - LOOKBACK)

    def skip(self, post_id):
        return post_id in self.done or post_id in self.failed_now

    def active(self):
        today = self.now.date().isoformat()
        return [m for m in self.members if m.get("handle") and m.get("left", "9999") >= today]

    def add(self, rows):
        for r in rows:
            self.facts.append({**r, "name": self.names.get(r["name"], r["name"])})

    def finish(self, post_id):
        self.done.add(post_id)
        self.seen["tries"].pop(post_id, None)

    def failed(self, post_id, why):
        """読めない投稿は3回まで。そのあとは諦める。"""
        self.failed_now.add(post_id)
        tries = self.seen["tries"].get(post_id, 0) + 1
        self.seen["tries"][post_id] = tries
        self.say(f"  読めず({tries}/{MAX_TRIES}) {post_id}: {why}")
        if tries >= MAX_TRIES:
            self.finish(post_id)

    # ---- 公式 ----
    def official(self):
        since = self.since("official")
        found = sources.search(self.web, f"id:{sources.OFFICIAL}")
        if len(found) >= sources.PAGE_SIZE and min(p["at"] for p in found) > since:
            for word in ("ひるにゃんこ", "よるにゃんこ"):
                found += sources.search(self.web, f"id:{sources.OFFICIAL} {word}")
        posts = {p["id"]: p for p in found if p["handle"] == sources.OFFICIAL and p["at"] >= since}
        added, notices = 0, []
        for p in sorted(posts.values(), key=lambda p: int(p["id"])):
            roster = "にゃんこ" in p["text"]
            if self.skip(p["id"]) or not (roster or read.NOTICE_WORDS.search(p["text"])):
                continue
            rows = read.read_roster(p)
            self.add(rows or [])
            added += len(rows or [])
            if read.NOTICE_WORDS.search(p["text"]) or roster and not rows:
                notices.append(p)
            else:
                self.finish(p["id"])
        self.say(f"公式: 新しい出勤 {added}件、お知らせ候補 {len(notices)}件")
        self.read_notices(notices)

    # ---- 本人 ----
    def personal(self):
        by_handle = {m["handle"].lower(): m["name"] for m in self.active()}
        posts = sources.account_posts(self.web, by_handle, self.since("personal"))
        self.read_posts(posts, by_handle, missing=())

    def plans(self):
        """半月予定がまだ無い人だけ、予定表の投稿をさかのぼって探す。"""
        start, end = self.target_half()
        have = {f["name"] for f in self.facts if f["source"] == "halfmonth" and start <= f["date"] <= end}
        by_handle = {m["handle"].lower(): m["name"] for m in self.active() if m["name"] not in have}
        since = dt.datetime.fromisoformat(start).replace(tzinfo=JST) - dt.timedelta(days=6)
        self.say(f"半月予定: {start}〜 が未取得 {len(by_handle)}人")
        posts = [p for h in by_handle for p in sources.account_posts(self.web, [h], since)]
        # 言葉のない画像だけの予定表もある。半月が始まる前日になっても見つからない人だけ、写真も読む。
        near = self.now.date() >= dt.date.fromisoformat(start) - dt.timedelta(days=1)
        self.read_posts(posts, by_handle, missing=set(by_handle.values()) if near else ())

    def target_half(self):
        """今の半月。残り4日を切ったら次の半月。"""
        day = self.now.date() + dt.timedelta(days=4)
        last = calendar.monthrange(day.year, day.month)[1]
        first, final = (1, 15) if day.day <= 15 else (16, last)
        return day.replace(day=first).isoformat(), day.replace(day=final).isoformat()

    def read_posts(self, posts, by_handle, missing):
        plans, notices = [], []
        for p in posts:
            if self.skip(p["id"]):
                continue
            name, text = by_handle[p["handle"]], p["text"]
            to_others = p["reply_to"] and p["handle"] not in p["reply_to"]
            is_plan = (len(read.DATES.findall(text)) >= 3 or p["photo"] and read.PLAN_WORDS.search(text)
                       or p["photo"] and name in missing) and not to_others
            # 返信は欠勤などの連絡だけ、普通の投稿は勤務の言葉があるものだけ読む。
            if is_plan or (read.NOTICE_WORDS if to_others else read.WORK_WORDS).search(text):
                (plans if is_plan else notices).append({**p, "name": name})
            elif p["photo"]:
                continue  # 予定が未取得になったとき plans() が拾えるよう、済みにしない
            else:
                self.finish(p["id"])
        self.say(f"本人: 予定表の候補 {len(plans)}件、連絡の候補 {len(notices)}件")
        # 当日の連絡を先に読む。AIの枠が足りないときも、今日の情報は落とさない。
        self.read_notices(notices)
        for p in sorted(plans, key=lambda p: not read.PLAN_WORDS.search(p["text"])):
            try:
                self.read_plan(p)
            except sources.Unavailable as error:
                self.seen["tries"].setdefault(p["id"], 0)  # 次の回も、この投稿までさかのぼる
                self.say(f"  予定表 {p['name']} {p['id']}: あとで読む（{error}）")

    # ---- 読む ----
    def read_notices(self, posts):
        # 一度読めなかった投稿は1件ずつ読み、ほかの投稿を巻き添えにしない。
        again = [p for p in posts if p["id"] in self.seen["tries"]]
        fresh = [p for p in posts if p["id"] not in self.seen["tries"]]
        batches = [fresh[i:i + read.BATCH] for i in range(0, len(fresh), read.BATCH)] + [[p] for p in again]
        for batch in batches:
            try:
                result = read.read_notices(self.ai, batch, self.facts, set(self.names))
            except ValueError as error:
                for p in batch:
                    self.failed(p["id"], error)
                continue
            for p in batch:
                if p["id"] not in result:
                    self.failed(p["id"], "AIの応答に含まれていません")
                    continue
                for r in result[p["id"]]:
                    if r["kind"] == "graduate":
                        self.leave(r["name"], r["date"])
                    else:
                        self.add([r])
                self.finish(p["id"])
            self.say(f"  連絡 {len(batch)}件を読み、{sum(map(len, result.values()))}件の事実")

    def with_alt(self, post):
        """写真の説明文（ALT）は X にしか無い。X に断られたら、検索結果の写真で読む。"""
        try:
            full = sources.fetch_post(self.web, post["id"], post["handle"])
        except sources.Unavailable:
            full = None
        return {**post, "photos": full["photos"]} if full else {**post, "no_alt": True}

    def read_plan(self, post):
        if post.get("photo"):
            post = self.with_alt(post)
            if not post["photos"] and len(read.DATES.findall(post["text"])) < 3:
                raise sources.Unavailable("写真の場所が分かりません")
        photos = []
        # ALT に予定が書いてあれば、画像は要らない。
        if len(read.DATES.findall(" ".join(p["alt"] for p in post["photos"]))) < 3:
            for p in post["photos"][:4]:
                data = self.web.get(p["url"])
                if data:
                    photos.append((p["mime"], data))
        try:
            rows, complete = read.read_plan(self.ai, post, photos)
        except ValueError as error:
            return self.failed(post["id"], error)
        if rows is None and read.WORK_WORDS.search(post["text"]):
            return self.read_notices([post])  # 写真つきの「シフト変更でお休み」など
        if rows is None and post.get("no_alt"):
            return self.failed(post["id"], "ALT を読めず、写真は予定表ではない")
        self.finish(post["id"])
        if rows is None:
            return
        rows = self.replace_plan(post, rows, complete)
        self.add(rows)
        self.say(f"  予定表 {post['name']} {post['id']}: {len(rows)}枠{'' if complete else '（一部だけ）'}")

    def replace_plan(self, post, rows, complete):
        """全部読めた新しい予定表は、同じ半月の古い予定表と入れ替える。あとから読んだ古い予定表は使わない。"""
        half = lambda date: (date[:7], date[8:] > "15")
        others = [f for f in self.facts if f["source"] == "halfmonth" and f["name"] == post["name"]]
        newer = {half(f["date"]) for f in others if int(f.get("post") or 0) > int(post["id"])}
        rows = [r for r in rows if half(r["date"]) not in newer]
        if complete:
            halves = {half(r["date"]) for r in rows}
            self.facts = [f for f in self.facts if f not in others or half(f["date"]) not in halves]
        return rows

    # ---- 名簿 ----
    def leave(self, name, date):
        member = next((m for m in self.members if m["name"] == name), None)
        if member and "left" not in member:
            member["left"] = date
            self.say(f"  卒業: {name} {date}")

    def roster(self):
        listed = sources.staff(self.web)
        today = self.now.date().isoformat()
        for name, store, link in listed:
            if name in self.names:
                member = next(m for m in self.members if m["name"] == self.names[name])
                if "left" not in member:
                    member["listed"] = True
                    member.pop("missing", None)
                    if link and not member.get("handle"):
                        handle = sources.staff_handle(self.web, link)
                        member.update({"handle": handle} if handle else {})
                continue
            handle = sources.staff_handle(self.web, link) if link else None
            spot = next((i for i, m in enumerate(self.members) if m.get("kitchen")), len(self.members))
            self.members.insert(spot, {"name": name, **({"handle": handle} if handle else {}), "store": store, "listed": True})
            self.names[name] = name
            self.say(f"  新しい名前: {name} {store} @{handle}")
        current = {self.names[name] for name, _, _ in listed}
        for m in self.members:
            if m.get("listed") and m["name"] not in current and "left" not in m:
                since = m.setdefault("missing", today)
                if (self.now.date() - dt.date.fromisoformat(since)).days >= GONE_DAYS:
                    self.leave(m["name"], today)
        self.say(f"名簿: {len(listed)}人")

    # ---- 全体 ----
    def step(self, name, action, every=0):
        """1つの取得元が落ちても、ほかは続ける。"""
        last = self.seen["success"].get(name)
        if every and last and self.now - dt.datetime.fromisoformat(last) < dt.timedelta(hours=every):
            return True
        try:
            action()
        except (sources.Unavailable, read.AIUnavailable) as error:
            self.say(f"{name}: 今回は中断（{error}）")
            return False
        self.seen["success"][name] = self.now.isoformat(timespec="seconds")
        return True

    def run(self):
        ok = [self.step("official", self.official), self.step("personal", self.personal),
              self.step("plans", self.plans, every=6), self.step("roster", self.roster, every=20)]
        self.seen["ai"][self.month] = self.seen["ai"].get(self.month, 0) + self.ai.calls
        self.say(f"AI {self.ai.calls}回（今月 {self.seen['ai'][self.month]}回）")
        return any(ok[:2])

    def save(self):
        oldest = self.now - KEEP_SEEN
        self.seen["done"] = sorted(i for i in self.done if posted_at(i) >= oldest)
        self.seen["tries"] = {i: n for i, n in self.seen["tries"].items() if posted_at(i) >= oldest}
        self.seen["holds"] = {h: t for h, t in self.seen.get("holds", {}).items() if t > self.now.isoformat()}
        save_facts(self.facts, self.root)
        write_json(self.root / "members.json", self.members)
        write_json(self.root / "seen.json", self.seen)


def stale(root=DATA, now=None):
    """公式・本人のどちらかが丸1日取れていなければ、その名前を返す。"""
    now = now or dt.datetime.now(JST)
    success = read_json(root / "seen.json")["success"]
    return [s for s in ("official", "personal")
            if s not in success or now - dt.datetime.fromisoformat(success[s]) > dt.timedelta(hours=24)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="保存しない")
    parser.add_argument("--check-stale", action="store_true", help="24時間更新が無ければ失敗で終わる")
    args = parser.parse_args()
    if args.check_stale:
        old = stale()
        if old:
            sys.exit(f"24時間以上更新できていません: {', '.join(old)}")
        return
    run = Run()
    before = {json.dumps(f, sort_keys=True) for f in run.facts}
    run.run()
    if not args.dry_run:
        return run.save()
    for f in run.facts:
        if json.dumps(f, sort_keys=True) not in before:
            print(" ".join(f"{v}" for v in f.values()))


if __name__ == "__main__":
    main()
