import datetime, json, sys, time, urllib.parse, urllib.request
from pathlib import Path

out = Path(sys.argv[1])
years = range(2014, datetime.date.today().year + 1)
titles = [f"The Game Awards {y}" for y in years]
for i in range(0, len(titles), 4):
    chunk = titles[i:i + 4]
    data = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "utf8": 1, "redirects": 1,
                                   "prop": "revisions", "rvprop": "content", "rvslots": "main", "titles": "|".join(chunk)}).encode()
    req = urllib.request.Request("https://en.wikipedia.org/w/api.php", data=data, headers={"User-Agent": "goty-cover-lookup/1.0"})
    q = json.load(urllib.request.urlopen(req))["query"]
    for p in q["pages"]:
        y = p["title"].rsplit(" ", 1)[-1]
        text = p.get("revisions", [{}])[0].get("slots", {}).get("main", {}).get("content")
        if not text:
            print("MISSING", p["title"])
            continue
        (out / f"{y}.txt").write_text(text, encoding="utf-8")
    time.sleep(4)
print(sorted(f.name for f in out.glob("*.txt")))
