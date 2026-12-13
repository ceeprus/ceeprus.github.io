import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from parse import parse

GOTY = {
    2014: "Dragon Age: Inquisition",
    2015: "The Witcher 3: Wild Hunt",
    2016: "Overwatch",
    2017: "The Legend of Zelda: Breath of the Wild",
    2018: "God of War",
    2019: "Sekiro: Shadows Die Twice",
    2020: "The Last of Us Part II",
    2021: "It Takes Two",
    2022: "Elden Ring",
    2023: "Baldur's Gate 3",
    2024: "Astro Bot",
    2025: "Clair Obscur: Expedition 33",
    2026: "Grand Theft Auto VI",
}

pages = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent / "pages")
years = {int(f.stem): parse(f.read_text(encoding="utf-8")) for f in sorted(pages.glob("*.txt"))}
latest = max(years)
bad = []
for year, cats in years.items():
    for key, games in cats.items():
        wins = [g for g in games if g["win"]]
        if len(wins) > 1 or (not wins and year != latest):
            bad.append(f"{year} {key}: {len(wins)} winners")
        if any(not g["name"] for g in games):
            bad.append(f"{year} {key}: nominee with no name")
        if key == "performance" and any(not g["who"] for g in games):
            bad.append(f"{year} performance: nominee with no performer")
for year, name in GOTY.items():
    got = [g["name"] for g in years[year]["goty"] if g["win"]]
    if got != [name]:
        bad.append(f"{year} goty: expected {name}, got {got}")
print("\n".join(bad) or f"ok: {len(years)} years, GOTY {min(GOTY)}-{max(GOTY)} winners match")
sys.exit(1 if bad else 0)
