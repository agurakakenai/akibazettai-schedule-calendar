"""data/ の読み書き。行の形はここだけで決める。"""
import datetime as dt
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
JST = dt.timezone(dt.timedelta(hours=9))
SHIFTS = ("昼", "夜")
SOURCES = ("halfmonth", "personal", "official", "manual")


def row(date, shift, name, source, post, kind="work", store=None, tag=None, time=None):
    value = {"date": date, "shift": shift, "name": name, "kind": kind, "store": store,
             "tag": tag, "time": time, "source": source, "post": post}
    return {k: v for k, v in value.items() if v is not None}


def sort_key(r):
    return (r["date"], SHIFTS.index(r["shift"]), r["name"], SOURCES.index(r["source"]),
            int(r.get("post") or 0), r["kind"])


def posted_at(post_id):
    """投稿IDに埋め込まれた投稿時刻（日本時間）。"""
    ms = (int(post_id) >> 22) + 1288834974657
    return dt.datetime.fromtimestamp(ms / 1000, JST)


def read_json(path, default=None):
    path = Path(path)
    if default is not None and not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def load_facts(root=DATA):
    return [r for p in sorted((root / "facts").glob("*.json")) for r in read_json(p)]


def save_facts(rows, root=DATA):
    """1行1事実。git の差分がそのまま変更履歴になる。"""
    months = {}
    for r in {json.dumps(r, ensure_ascii=False, sort_keys=True): r for r in rows}.values():
        months.setdefault(r["date"][:7], []).append(r)
    folder = root / "facts"
    folder.mkdir(parents=True, exist_ok=True)
    for month, items in months.items():
        lines = ",\n".join(json.dumps(r, ensure_ascii=False) for r in sorted(items, key=sort_key))
        text = f"[\n{lines}\n]\n"
        path = folder / f"{month}.json"
        if not path.exists() or path.read_text(encoding="utf-8") != text:
            path.write_text(text, encoding="utf-8")
