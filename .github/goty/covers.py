import json, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

here = Path(sys.argv[1])


def api(**params):
    params.update(action="query", format="json", formatversion=2, redirects=1)
    data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request("https://en.wikipedia.org/w/api.php", data=data,
                                 headers={"User-Agent": "goty-cover-lookup/1.0"})
    for wait in (10, 30, 60):
        try:
            return json.load(urllib.request.urlopen(req))["query"]
        except urllib.error.HTTPError as error:
            if error.code != 429:
                raise
            time.sleep(wait)
    raise SystemExit("rate limited")


def resolve(query, asked):
    back = {t: t for t in asked}
    for m in query.get("normalized", []) + query.get("redirects", []):
        for k, v in back.items():
            if v == m["from"]:
                back[k] = m["to"]
    return back


cats = json.loads((here / "categories.json").read_text(encoding="utf-8"))
old_path = Path(sys.argv[2])
old = json.loads(old_path.read_text(encoding="utf-8")) if old_path.exists() else {}
titles = sorted({g["wiki"] for data in cats.values() for games in data.values() for g in games} - set(old))
print(len(titles), "to look up")
files = {}
for i in range(0, len(titles), 25):
    chunk = titles[i:i + 25]
    q = api(prop="revisions", rvprop="content", rvslots="main", titles="|".join(chunk))
    pages = {p["title"]: p for p in q["pages"]}
    for t, real in resolve(q, chunk).items():
        text = pages.get(real, {}).get("revisions", [{}])[0].get("slots", {}).get("main", {}).get("content", "")
        m = re.search(r"^\s*\|\s*image\s*=\s*(?:\[\[)?(?:File:|Image:)?([^|\]\n<]+?\.(?:jpe?g|png|webp|gif|svg))", text, re.I | re.M)
        if m:
            files[t] = "File:" + m.group(1).strip()
        else:
            print("MISSING", t)
    time.sleep(3)

out = dict(old)
names = sorted(set(files.values()))
info = {}
for i in range(0, len(names), 40):
    chunk = names[i:i + 40]
    q = api(prop="imageinfo", iiprop="url|size", iiurlwidth=300, titles="|".join(chunk))
    pages = {p["title"]: p for p in q["pages"]}
    for f, real in resolve(q, chunk).items():
        info[f] = pages.get(real, {}).get("imageinfo", [{}])[0]
    time.sleep(3)
for t, f in files.items():
    ii = info.get(f, {})
    if not ii.get("thumburl"):
        print("NOFILE", t, f)
        continue
    out[t] = {"src": ii["thumburl"].split("?")[0], "w": ii["thumbwidth"], "h": ii["thumbheight"]}
json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(len(out), "covers total")
