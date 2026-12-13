import json, re, sys
from pathlib import Path

CATS = [
    ("goty", "Game of the Year", lambda n: n == "game of the year"),
    ("direction", "Game Direction", lambda n: "game direction" in n),
    ("narrative", "Narrative", lambda n: "narrative" in n),
    ("art", "Art Direction", lambda n: "art direction" in n),
    ("music", "Score and Music", lambda n: "score" in n or "music" in n and "audio" not in n),
    ("audio", "Audio Design", lambda n: "audio" in n),
    ("performance", "Performance", lambda n: "performance" in n),
    ("indie", "Independent Game", lambda n: ("independent game" in n or n == "indie game") and "debut" not in n),
    ("action", "Action", lambda n: n in ("action game", "shooter")),
    ("adventure", "Action/Adventure", lambda n: "action/adventure" in n),
    ("rpg", "RPG", lambda n: "role playing" in n),
    ("fighting", "Fighting", lambda n: "fighting" in n),
    ("family", "Family", lambda n: "family" in n),
    ("strategy", "Sim/Strategy", lambda n: "strategy" in n),
    ("sports", "Sports/Racing", lambda n: "sports/racing" in n),
    ("multiplayer", "Multiplayer", lambda n: "multiplayer" in n or n == "online experience"),
]
Q2 = "''"
Q3 = "'''"
LINK = re.compile(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\](?:''(?!')|''''')")
PLAIN = re.compile(r"(?<!')''([^'\[\]]+)''(?!')")
PERSON = re.compile(r"^\*+\s*(.+?)\s+'*as\b")
FIRST = re.compile(r"^\*+\s*'*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]")
WIKILINK = re.compile(r"\[\[(?:[^\]|]+\|)?([^\]]+)\]\]")


def clean(t):
    t = t.replace("&nbsp;", " ")
    if t.count("[") > t.count("]"):
        t += "]"
    return re.sub(r"\s*\((?:\d{4} )?video game\)$", "", t).strip()


def person(text):
    text = WIKILINK.sub(r"\1", text).replace(Q3, "").replace(Q2, "")
    return clean(text.strip())


def header(line):
    h = line[1:]
    h = re.sub(r"\{\{efn\|.*?\}\}|<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", h)
    h = WIKILINK.sub(r"\1", h)
    h = re.sub(r"\{\{color\|[^|]*\|([^}]+)\}\}", r"\1", h)
    if re.match(r"\s*style=", h):
        h = h.split("|", 1)[1]
    return h.strip(" '")


def game_of(line):
    m = LINK.search(line)
    if m:
        wiki = m.group(1).strip().replace("&nbsp;", " ")
        return wiki, clean(m.group(2) or wiki)
    m = PLAIN.search(line)
    if m:
        return None, clean(m.group(1))
    m = FIRST.match(line)
    if m:
        wiki = m.group(1).strip().replace("&nbsp;", " ")
        return wiki, clean(m.group(2) or wiki)
    return None, None


def parse(text):
    found = {}
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        if lines[i].startswith("!"):
            heads = []
            while i < len(lines) and lines[i].startswith("!"):
                heads.append(header(lines[i]))
                i += 1
            if i < len(lines) and lines[i].startswith("|-"):
                i += 1
            cells = []
            while i < len(lines) and not lines[i].startswith(("|-", "|}", "!")):
                if lines[i].startswith("|"):
                    cells.append([])
                elif lines[i].startswith("*") and cells:
                    cells[-1].append(lines[i])
                i += 1
            for head, cell in zip(heads, cells):
                n = re.sub(r"[^a-z/ ]", "", head.replace("&nbsp;", " ").lower()).replace("best ", "")
                n = re.sub(r"\s*/\s*", "/", re.sub(r"\s+", " ", n)).strip()
                for key, _, match in CATS:
                    if key not in found and match(n) and cell:
                        games = []
                        for line in cell:
                            wiki, name = game_of(line)
                            p = PERSON.match(line) if key == "performance" else None
                            games.append({"wiki": wiki, "name": name, "win": not line.startswith("**"),
                                          "who": person(p.group(1)) if p else None})
                        if all(g["win"] for g in games):
                            for g in games:
                                g["win"] = False
                        found[key] = games
            continue
        i += 1
    return found


if __name__ == "__main__":
    out = {}
    for f in sorted(Path(sys.argv[1]).glob("*.txt")):
        year = int(f.stem)
        out[year] = parse(f.read_text(encoding="utf-8"))
    known = {}
    for data in out.values():
        for games in data.values():
            for g in games:
                if g["wiki"]:
                    known.setdefault(g["name"], g["wiki"])
    for year, data in out.items():
        for key, games in data.items():
            for g in games:
                if not g["wiki"]:
                    g["wiki"] = known.get(g["name"])
                if not g["wiki"] or not g["name"]:
                    print("NO GAME", year, key, g)
        print(year, {k: len(v) for k, v in data.items()},
              "odd wins:", {k: sum(g["win"] for g in v) for k, v in data.items() if sum(g["win"] for g in v) != 1})
    json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), indent=1, ensure_ascii=False)
