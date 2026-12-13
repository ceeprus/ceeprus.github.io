import html, json, sys
from pathlib import Path

here = Path(sys.argv[1])
out = Path(sys.argv[2])
V = sys.argv[3]

CATS = [
    ("goty", "Game of the Year"),
    ("direction", "Game Direction"),
    ("narrative", "Narrative"),
    ("art", "Art Direction"),
    ("music", "Score and Music"),
    ("audio", "Audio Design"),
    ("performance", "Performance"),
    ("indie", "Independent Game"),
]
GENRES = [
    ("action", "Action"),
    ("adventure", "Action/Adventure"),
    ("rpg", "RPG"),
    ("fighting", "Fighting"),
    ("family", "Family"),
    ("strategy", "Sim/Strategy"),
    ("sports", "Sports/Racing"),
    ("multiplayer", "Multiplayer"),
]

data = {int(y): v for y, v in json.loads((here / "categories.json").read_text(encoding="utf-8")).items() if v.get("goty")}
covers = json.loads((here / "covers.json").read_text(encoding="utf-8"))
CURRENT = max(data)
CATS = [c for c in CATS if any(data[y].get(c[0]) for y in data)]
GENRES = [c for c in GENRES if any(data[y].get(c[0]) for y in data)]
e = html.escape
SHORT = {"Marvel vs. Capcom Fighting Collection: Arcade Classics": "Marvel vs. Capcom Fighting Collection"}
FIT = {
    "Fire Emblem Fates": ("#a49490", "#000000"),
    "Lego Dimensions": ("#035ca8", "#061321"),
    "Rise of Incarnates": ("#abb5c1", "#4d5258"),
    "Rising Thunder (video game)": ("#87b2c6", "#090807"),
    "Super Smash Bros. for Nintendo 3DS": ("#ffffff", "#ffffff"),
    "Super Smash Bros. for Wii U": ("#ffffff", "#ffffff"),
}
LOGO = {
    "Hearthstone": "#1d150c",
    "2XKO": "#141618",
    "Fortnite": "#ececec",
    "Genshin Impact": "#ececec",
    "Nintendo Labo": "#f4f4f4",
    "Pokémon Go": "#f4f4f4",
    "Valorant": "#ece8e1",
}


def tile(g, lazy):
    c = covers.get(g["wiki"])
    img = ""
    box = '<span class="goty-cover">'
    if c:
        cls = ""
        if g["wiki"] in LOGO:
            cls = ' class="goty-logo"'
            box = f'<span class="goty-cover" style="background:{LOGO[g["wiki"]]}">'
        elif g["wiki"] in FIT:
            top, bottom = FIT[g["wiki"]]
            cls = ' class="goty-fit"'
            band = max(0.0, (1 - c["h"] / c["w"] * 3 / 4) / 2 * 100)
            box = f'<span class="goty-cover" style="background:linear-gradient({top} {band:.1f}%,{bottom} {100 - band:.1f}%)">'
        elif c["src"].endswith(".svg.png"):
            cls = ' class="goty-logo"'
            box = '<span class="goty-cover" style="background:#ececec">'
        img = (f'<img src="{e(c["src"])}" width="{c["w"]}" height="{c["h"]}" alt="" draggable="false"{cls}'
               f'{" loading=\"lazy\"" if lazy else ""} decoding="async" referrerpolicy="no-referrer">')
    label = g["name"] + (" - " + g["who"] if g["who"] else "")
    tip = f' title="{e(label)}"' if len(g["name"]) > 22 or g["who"] else ""
    who = f'<span class="goty-who">{e(g["who"])}</span>' if g["who"] else ""
    win = '<span class="goty-star"><span aria-hidden="true">&#9733; </span>Winner</span>' if g["win"] else ""
    cls = "goty-game goty-win" if g["win"] else "goty-game"
    return (f'<li class="{cls}"{tip}>'
            f'{box}{img}</span><span class="goty-name">{e(SHORT.get(g["name"], g["name"]))}</span>{who}{win}</li>')


def row(games, lazy):
    return '<ul class="goty-row">' + "".join(tile(g, lazy) for g in games) + "</ul>"


def category(key, label, first):
    now = data[CURRENT].get(key)
    parts = [f'<div class="goty-cat" data-cat="{key}"{"" if first else " hidden"}>'
             f'<p class="goty-cat-name">{e(label)}</p>']
    if now:
        decided = any(g["win"] for g in now)
        note = "" if decided else '<p class="goty-note">Winner announced at The Game Awards.</p>'
        parts.append(f'<section class="goty-now" aria-labelledby="goty-{key}-{CURRENT}">'
                     f'<h2 id="goty-{key}-{CURRENT}">{CURRENT} nominees</h2>'
                     f'{note}{row(now, not first)}</section>')
    past = [f'<section class="goty-year" aria-labelledby="goty-{key}-{year}">'
            f'<h3 id="goty-{key}-{year}">{year}</h3>{row(data[year][key], True)}</section>'
            for year in sorted(data, reverse=True) if year != CURRENT and data[year].get(key)]
    first_year = min(y for y in data if data[y].get(key))
    since = (f'<p class="goty-note goty-since">{e(label)} has been awarded since {first_year}.</p>'
             if first_year > min(data) else "")
    if past:
        parts.append('<h2 class="goty-past">Past years</h2><div class="goty-years">')
        parts.extend(past)
        parts.append(since + "</div>")
    else:
        parts.append(since)
    parts.append("</div>")
    return "\n".join(parts)


ALL = CATS + GENRES


def chip_row(group, label):
    buttons = "".join(f'<button type="button" class="goty-chip" data-cat-pick="{k}" aria-pressed="{str(k == ALL[0][0]).lower()}">{e(l)}</button>'
                      for k, l in group)
    return (f'<div class="goty-chip-row"><p class="goty-chip-label" aria-hidden="true">{label}</p>'
            f'<div class="mtg-chips goty-chips" role="group" aria-label="{label}">{buttons}</div></div>')


chips = chip_row(CATS, "Awards") + chip_row(GENRES, "Genres")
cats = "\n".join(category(k, l, i == 0) for i, (k, l) in enumerate(ALL))

page = f'''<!DOCTYPE html>
<html lang="en">

<head>
  <title>GOTY</title>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#1e1e1e" />
  <link rel="stylesheet" href="/style.css?v={V}" />
  <script src="/js/projects.js?v={V}" defer></script>
  <link rel="icon" type="image/png" href="/img/favicon-white.png" />
  <noscript><style>.goty-cat[hidden],.goty-cat-name{{display:block}}.goty-picker,.goty-pick-hint{{display:none}}</style></noscript>
</head>

<body>
  <header class="bar ceeNoSelect">
    <nav aria-label="Main">
      <a href="/index.html">Home</a>
      <a href="/site/about.html">About</a>
      <a href="????????????">404</a>
      <a href="/site/fun.html">Okayu</a>
      <a href="/site/projects.html" aria-current="page">Projects</a>
      <a href="/site/cevap.html" tabindex="-1" aria-hidden="true"> </a>
    </nav>
    <h1 class="sr-only">GOTY</h1>
  </header>

  <main class="page">
    <div class="goty">
      <div class="project-top">
        <a class="reset project-back" href="/site/projects.html">Back</a>
      </div>
      <p class="goty-intro">The Game Awards nominees since 2014, winners marked.<span class="goty-pick-hint"> Pick an award or genre.</span></p>
      <div class="goty-picker">{chips}</div>
{cats}
    </div>
  </main>
  <footer class="mtg-foot ceeNoSelect">
    <p>Nominees from <a href="https://en.wikipedia.org/wiki/The_Game_Awards" target="_blank" rel="noopener">Wikipedia</a>, cover art from Wikipedia and <a href="https://store.steampowered.com/" target="_blank" rel="noopener">Steam</a>.</p>
  </footer>
</body>

</html>
'''
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding="utf-8", newline="\n")
print("wrote", out, round(len(page.encode()) / 1024), "KB")
