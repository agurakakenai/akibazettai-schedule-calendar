"""facts を重ねて、画面がそのまま描ける月別JSONを作る。"""
import datetime as dt
import hashlib
import json
import shutil
from collections import defaultdict

from .facts import DATA, JST, ROOT, SHIFTS, load_facts, read_json

TRAINEE_DAYS = 180


def drop_reposted(rows):
    """同じ店・同じ枠の公式投稿が2つあり、顔ぶれの半分より多くが重なるなら新しい方が訂正版。

    重ならないときは店名の書き間違いか1人だけのお知らせなので、両方を残す。
    """
    posts = defaultdict(lambda: defaultdict(set))
    for r in rows:
        if r["source"] == "official" and r["kind"] == "work" and r.get("post"):
            posts[r["date"], r["shift"], r.get("store")][r["post"]].add(r["name"])
    dropped = set()
    for slot, by_post in posts.items():
        ids = sorted(by_post, key=int)
        for i, old in enumerate(ids):
            for new in ids[i + 1:]:
                if len(by_post[old] & by_post[new]) * 2 > max(len(by_post[old]), len(by_post[new])):
                    dropped.add((*slot, old))
    return [r for r in rows if r["source"] != "official" or r["kind"] != "work"
            or (r["date"], r["shift"], r.get("store"), r.get("post")) not in dropped]


def resolve(rows):
    """1人・1枠ぶんの行から結論を1つ出す。

    手入力 > 当日の投稿（公式・本人は新しい方） > 半月予定。
    """
    order = sorted(rows, key=lambda r: int(r.get("post") or 0))
    manual = [r for r in order if r["source"] == "manual"]
    today = [r for r in order if r["source"] in ("official", "personal")]
    plans = [r for r in order if r["source"] == "halfmonth"]
    last = (manual or today or plans)[-1]
    sources = [r for r in reversed(order) if r.get("post")]
    result = {"name": last["name"], "src": list(dict.fromkeys(source_ref(r) for r in sources))[:4]}
    if last["kind"] == "cancel":
        return {**result, "state": "cancel"}

    # 休みの連絡より前の投稿は、もう根拠にしない。
    live = []
    for r in today:
        live = [] if r["kind"] == "cancel" else live + [r]
    basis = [last] if manual else live
    store = next((r["store"] for r in reversed(basis) if r.get("store")), None)
    actual = any(r["source"] == "official" for r in live)
    state = "official" if actual else "personal" if live or manual else "plan"
    detail = basis + plans[-1:]
    tags = list(dict.fromkeys(r["tag"] for r in detail if r.get("tag")))
    time = next((r["time"] for r in reversed(plans[-1:] + basis) if r.get("time")), None)
    result.update(state=state, store=store, tag="・".join(tags) or None, time=time)
    return {k: v for k, v in result.items() if v}


def source_ref(r):
    prefix = {"official": "o", "manual": "o"}.get(r["source"], "p" if r["source"] == "personal" else "h")
    return prefix + r["post"]


def build_days(rows, members):
    left = {m["name"]: m["left"] for m in members if m.get("left")}
    slots = defaultdict(list)
    for r in drop_reposted(rows):
        if r["source"] == "halfmonth" and r["date"] > left.get(r["name"], "9999"):
            continue
        slots[r["date"], r["shift"], r["name"]].append(r)
    first = {}
    for r in rows:
        if r["source"] == "official":
            first[r["name"]] = min(first.get(r["name"], "9999"), r["date"])
    start = min(first.values(), default="")
    rank = {m["name"]: i for i, m in enumerate(members)}
    kitchen = {m["name"] for m in members if m.get("kitchen")}

    def trainee(name, date):
        if name in rank or name not in first:
            return False
        age = (dt.date.fromisoformat(date) - dt.date.fromisoformat(first[name])).days
        known_start = (dt.date.fromisoformat(first[name]) - dt.date.fromisoformat(start)).days > 14
        return known_start and age <= TRAINEE_DAYS

    days = {}
    for (date, shift, name), items in slots.items():
        entry = resolve(items)
        if trainee(name, date):
            entry["trainee"] = True
        days.setdefault(date, {}).setdefault(shift, []).append(entry)
    for day in days.values():
        for people in day.values():
            people.sort(key=lambda e: (e["name"] in kitchen, rank.get(e["name"], 999), e["name"]))
    return {d: {s: days[d][s] for s in SHIFTS if s in days[d]} for d in sorted(days)}


def celebrations(month, members, events):
    """誕生日・周年と、投稿で告知された祝い事。"""
    found = [{k: e[k] for k in ("date", "shift", "name", "label", "post") if e.get(k)}
             for e in events if e["date"].startswith(month)]
    named = {(e["date"][:10], e["name"]) for e in found}
    year, mm = month.split("-")
    for m in members:
        for field in ("birthday", "debut"):
            value = m.get(field)
            if not value or value[-5:-3] != mm:
                continue
            date = f"{year}-{value[-5:]}"
            years = int(year) - int(value[:4]) if field == "debut" else None
            if date > m.get("left", "9999") or (date, m["name"]) in named or years is not None and years < 1:
                continue
            found.append({"date": date, "name": m["name"], "label": "誕生日" if years is None else f"{years}周年の日"})
    return sorted(found, key=lambda e: (e["date"], e["name"]))


def build(root=DATA, out=ROOT / "_site", now=None):
    now = now or dt.datetime.now(JST)
    members = read_json(root / "members.json")
    events = read_json(root / "events.json", [])
    seen = read_json(root / "seen.json", {})
    by_month = defaultdict(dict)
    for date, day in build_days(load_facts(root), members).items():
        by_month[date[:7]][date[8:]] = day
    by_month.setdefault(now.strftime("%Y-%m"), {})
    out.mkdir(parents=True, exist_ok=True)
    versions = {}
    for month in sorted(by_month):
        body = json.dumps({"month": month, "days": by_month[month],
                           "events": celebrations(month, members, events)},
                          ensure_ascii=False, separators=(",", ":"))
        (out / f"{month}.json").write_text(body, encoding="utf-8")
        versions[month] = hashlib.sha256(body.encode()).hexdigest()[:10]
    index = {"updated": seen.get("success", {}), "months": versions,
             "members": [{k: v for k, v in m.items() if k in ("name", "handle", "store", "kitchen", "left")}
                         for m in members]}
    (out / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return versions


if __name__ == "__main__":
    shutil.copytree(ROOT / "web", ROOT / "_site", dirs_exist_ok=True)
    build()
