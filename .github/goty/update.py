import re, subprocess, sys
from pathlib import Path

here = Path(__file__).parent
page = here.parents[1] / "site/projects/goty/index.html"
old = page.read_text(encoding="utf-8")
v = re.search(r"style\.css\?v=(\d+)", old)[1]
style = re.search(r"<style data-inline>[\s\S]*?</style>", old)[0]
pages = here / "pages"
pages.mkdir(exist_ok=True)
for args in (["fetch_pages.py", pages], ["test_parse.py", pages], ["parse.py", pages, "categories.json"],
             ["covers.py", ".", "covers.json"], ["gen.py", ".", page, v]):
    subprocess.run([sys.executable, "-X", "utf8", *map(str, args)], cwd=here, check=True)
new = page.read_text(encoding="utf-8")
link = re.search(r'<link rel="stylesheet" href="(/style\.css[^"]*)" />', new)
new = new.replace(link[0], f'{style}\n  <link rel="stylesheet" href="{link[1]}" media="print" onload="this.media=\'all\'" data-full />')
page.write_text(new, encoding="utf-8", newline="\n")
