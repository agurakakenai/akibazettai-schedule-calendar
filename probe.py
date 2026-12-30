import json, re, time, urllib.parse, urllib.request
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept-Language':'ja,en;q=0.8'}
def get(u):
    time.sleep(3)
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40) as r: return r.read().decode('utf8','replace')
    except Exception as e: print('ERR',u,e); return ''
def search(q):
    s=get('https://search.yahoo.co.jp/realtime/search?'+urllib.parse.urlencode({'p':q,'ei':'UTF-8'}))
    m=re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',s,re.S)
    if not m: print('NO DATA',len(s)); return []
    d=json.loads(m[1])['props']['pageProps']['pageData']; print('PAGE',q,list(d),d.get('searchError'))
    return (d.get('timeline') or {}).get('entry') or []
def show(e,n=1500): print(json.dumps(e,ensure_ascii=False)[:n]); print('--')
a=search('id:akibazettai'); print(len(a)); 
if a: show(a[0],4000)
for e in a[:25]: print(e['id'],e['createdAt'],repr(e.get('displayTextBody') or e.get('displayText'))[:400])
b=search('(id:amu_zettai OR id:hikari_zettai OR id:koi_zettai OR id:rarako_zettai OR id:chiyu_zettai OR id:kon1_zettai OR id:seno_zettai OR id:noa1_zettai)'); print(len(b))
for e in b[:40]: print(e['screenName'],e['id'],e['createdAt'],{k:e.get(k) for k in('inReplyTo','replyMentions','isReply')},len(e.get('media') or []),repr(e.get('displayTextBody'))[:300])
for e in [x for x in b if x.get('media')][:2]: show(e,3500)
c=search('(id:amu_zettai OR id:hikari_zettai OR id:koi_zettai OR id:rarako_zettai OR id:chiyu_zettai OR id:kon1_zettai) 1月前半'); print(len(c))
for e in c[:6]: show({k:e.get(k) for k in('screenName','id','displayTextBody','media','createdAt')},2500)
for e in (c or b)[:2]: show(json.loads(get(f"https://cdn.syndication.twimg.com/tweet-result?id={e['id']}&lang=ja&token=a") or '{}'),5000)
s=get('https://akibazettai.com/staff/'); i=s.find('maidList'); print(len(s),s[i-50:i+1800]); print(s.count('shopNum'))
