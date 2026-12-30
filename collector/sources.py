"""外のサイトから取ってくるだけ。意味の解釈はしない。"""
import datetime as dt
import html
import http.client
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request

from .facts import JST

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
SEARCH = "https://search.yahoo.co.jp/realtime/search?"
POST = "https://cdn.syndication.twimg.com/tweet-result?id=%s&lang=ja&token=a"
STAFF = "https://akibazettai.com/staff/"
OFFICIAL = "akibazettai"
PAGE_SIZE = 40
GROUP_SIZE = 8
MAX_BYTES = 8_000_000


class Unavailable(Exception):
    """そのサイトから今回は取れない。"""


class Web:
    """1サイトずつ間隔を空けて取る。断られたら、その回はもう行かない。"""

    def __init__(self, holds=None, pause=2.0):
        self.holds = holds if holds is not None else {}
        self.pause = pause
        self.last = {}

    def get(self, url):
        host = urllib.parse.urlsplit(url).netloc
        now = dt.datetime.now(JST)
        if self.holds.get(host, "") > now.isoformat():
            raise Unavailable(f"{host}: {self.holds[host]} まで休止")
        wait = self.last.get(host, 0) + self.pause - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        try:
            request = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ja,en;q=0.8"})
            with urllib.request.urlopen(request, timeout=40) as response:
                return response.read(MAX_BYTES)
        except urllib.error.HTTPError as error:
            if error.code in (403, 429):
                self.holds[host] = hold_until(error, now)
                raise Unavailable(f"{host}: HTTP {error.code}") from None
            if error.code == 404:
                return None
            raise Unavailable(f"{host}: HTTP {error.code}") from None
        except (OSError, http.client.HTTPException) as error:
            raise Unavailable(f"{host}: {type(error).__name__}") from None
        finally:
            self.last[host] = time.monotonic()


def hold_until(error, now):
    seconds = retry_after(error.headers.get("Retry-After"), now)
    return (now + dt.timedelta(seconds=seconds)).isoformat(timespec="seconds")


def retry_after(value, now):
    """指定がなければ30分。長くても1日。"""
    seconds = 1800
    if value and value.isdigit():
        seconds = int(value)
    elif value:
        try:
            when = dt.datetime.strptime(value, "%a, %d %b %Y %H:%M:%S GMT").replace(tzinfo=dt.timezone.utc)
            seconds = (when - now).total_seconds()
        except ValueError:
            pass
    return min(max(seconds, 60), 86400)


def flatten(value):
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "".join(map(flatten, value))
    if isinstance(value, dict):
        return "".join(flatten(value[k]) for k in ("text", "body", "displayTextBody") if k in value)
    return ""


def parse_search(page):
    """検索結果を {id, handle, text, at, photo, photos, reply_to} にそろえる。"""
    match = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S)
    try:
        data = json.loads(match[1])["props"]["pageProps"]["pageData"]
        error = (data.get("searchError") or {}).get("errorType")
        entries = (data.get("timeline") or {}).get("entry") or []
        if error not in (None, "", "zeromatch"):
            raise Unavailable(f"検索エラー: {error}")
    except (TypeError, KeyError, ValueError, AttributeError):
        raise Unavailable("検索ページの形が変わりました") from None
    found = []
    for e in entries:
        if not re.fullmatch(r"\d{10,25}", str(e.get("id"))) or not re.fullmatch(r"\d{10}", str(e.get("createdAt"))):
            continue
        if any(e.get(k) for k in ("retweetedStatus", "retweeted_status", "isRetweet")):
            continue
        text = flatten(e.get("displayTextBody") or e.get("displayText") or "")
        found.append({
            "id": str(e["id"]), "handle": str(e.get("screenName", "")).lower(),
            "text": html.unescape(re.sub(r"\t(START|END)\t", "", text)),
            "photo": bool(e.get("media")), "photos": photo_urls(json.dumps(e.get("media") or [])),
            "at": dt.datetime.fromtimestamp(int(e["createdAt"]), JST),
            "reply_to": [str(m).lower() for m in e.get("replyMentions") or [] if isinstance(m, str)]
            if e.get("inReplyTo") else [],
        })
    return found


def photo_urls(text):
    found = re.findall(r"https://pbs\.twimg\.com/media/([\w-]+)(?:\.|\?format=)(jpg|png)", text)
    return [photo(name, kind) for name, kind in dict.fromkeys(found)]


def photo(name, kind, alt=""):
    return {"url": f"https://pbs.twimg.com/media/{name}?format={kind}&name=medium",
            "mime": "image/png" if kind == "png" else "image/jpeg", "alt": alt}


def search(web, query):
    body = web.get(SEARCH + urllib.parse.urlencode({"p": query, "ei": "UTF-8"}))
    if body is None:
        raise Unavailable("search.yahoo.co.jp: HTTP 404")
    return parse_search(body.decode("utf-8", "replace"))


def account_posts(web, handles, since):
    """各アカウントの since 以降の投稿。まとめて検索し、溢れた組だけ1人ずつ取り直す。"""
    found = {}
    handles = [h.lower() for h in handles]
    for i in range(0, len(handles), GROUP_SIZE):
        group = handles[i:i + GROUP_SIZE]
        posts = search(web, "(" + " OR ".join(f"id:{h}" for h in group) + ")")
        full = len(posts) >= PAGE_SIZE and min(p["at"] for p in posts) > since
        if full and len(group) > 1:
            for h in group:
                posts += search(web, f"id:{h}")
        found.update((p["id"], p) for p in posts if p["handle"] in group and p["at"] >= since)
    return sorted(found.values(), key=lambda p: int(p["id"]))


def fetch_post(web, post_id, handle):
    """X から見た投稿。検索結果に無い ALT がある。本人の投稿でないもの・消えたものは None。"""
    body = web.get(POST % post_id)
    try:
        data = json.loads(body) if body else {}
    except ValueError:
        raise Unavailable("cdn.syndication.twimg.com: 不正な応答") from None
    if (data.get("user") or {}).get("screen_name", "").lower() != handle.lower() or data.get("id_str") != post_id:
        return None
    if data.get("retweeted_tweet") or data.get("retweeted_status"):
        return None
    photos = []
    for media in data.get("mediaDetails") or []:
        match = re.fullmatch(r"https://pbs\.twimg\.com/media/([\w-]+)\.(jpg|png)", media.get("media_url_https") or "")
        if media.get("type") == "photo" and match:
            photos.append(photo(match[1], match[2], media.get("ext_alt_text") or ""))
    return {"id": post_id, "handle": handle, "text": html.unescape(data.get("text") or ""), "photos": photos}


def staff(web):
    """公式サイトの在籍一覧 [(名前, 店, 紹介ページ)]。"""
    page = (web.get(STAFF) or b"").decode("utf-8", "replace")
    found = []
    for block in re.findall(r"<li\b[^>]*\bshopNum0?[1-4]\b.*?</li>", page, re.S):
        store = re.search(r"shopNum0?([1-4])", block)[1]
        name = re.search(r"<p[^>]*>\s*([^<\s][^<]*?)\s*</p>", block)
        link = re.search(r'href="(https://akibazettai\.com/staff/detail_\d+/?)"', block)
        if name:
            found.append((html.unescape(name[1]), f"s{store}", link and link[1]))
    if len(found) < 20:
        raise Unavailable("在籍一覧の形が変わりました")
    return found


def staff_handle(web, link):
    page = (web.get(link) or b"").decode("utf-8", "replace")
    match = re.search(r"<em>\s*(?:Twitter|X|Ｘ)\s*</em>\s*<p>\s*<a href=\"https://(?:twitter|x)\.com/(\w{1,15})", page)
    return match and match[1]
