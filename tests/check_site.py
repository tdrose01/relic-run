"""Check the static game locally or compare it with a published project site."""
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import urlopen
import argparse
import re

SITE = Path(__file__).resolve().parents[1] / "docs"
PROJECT = "https://example.invalid/relic-run/"


def check_link(source, url):
    if url.startswith("data:") or url.startswith("#"):
        return
    resolved = urljoin(PROJECT + source, url)
    assert resolved.startswith(PROJECT), f"{source} link leaves project: {url}"
    link = urlsplit(resolved[len(PROJECT):])
    path = SITE / (link.path or "index.html")
    assert path.is_file(), f"{source} missing {path}"
    if link.query.startswith("v="):
        expected = sha256(path.read_bytes()).hexdigest()[:9]
        assert link.query == "v=" + expected, f"Stale asset version in {source}: {url}"


class Links(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key == "id":
                assert value not in self.ids, f"Duplicate id in {self.source}: {value}"
                self.ids.add(value)
            if key in ("href", "src", "poster") and value:
                check_link(self.source, value)


def main(live=None):
    assert (SITE / ".nojekyll").exists()
    for name in ("index", "jungle", "creek", "falls", "temple", "ridge", "coral", "frost", "eclipse",
                 "practice", "classic-jungle", "classic-creek", "watch"):
        page = SITE / (name + ".html")
        links = Links(page.name)
        links.feed(page.read_text(encoding="utf-8"))
        links.close()
        if name != "watch":
            assert "full" in links.ids, f"No fullscreen control in {page.name}"
    for css in SITE.glob("*.css"):
        for url in re.findall(r'url\(([^)]+)\)', css.read_text(encoding="utf-8")):
            check_link(css.name, url.strip("'\" "))
    for name in ("jungle", "creek", "falls", "temple", "ridge", "coral", "frost", "eclipse", "outer", "atlas", "plants",
                 "crown", "granite", "path", "sandstone", "materials"):
        assert (SITE / (name + ".png")).read_bytes().startswith(b"\x89PNG")
    for item in ("ranger.bin", "steps.bin", "suit.webp", "face.webp", "pack.webp",
                 "brim.webp", "explorer.mp4", "poster.webp", "credits.txt"):
        assert (SITE / "expedition" / item).stat().st_size > 0, item
    terrain = SITE / "terrain"
    for scan in ("red_sandstone_pavement", "monastery_stone_floor", "stone_pavers",
                 "cliff_side", "rock_05", "bark_brown_02"):
        channels = ["Diffuse", "nor_gl"]
        if scan != "bark_brown_02":
            channels.append("arm")
        if scan in ("monastery_stone_floor", "red_sandstone_pavement", "stone_pavers"):
            channels.append("Displacement")
        assert scan in (terrain / "credits.txt").read_text(), scan
        for channel in channels:
            asset = terrain / f"{scan}_{channel}.jpg"
            assert asset.read_bytes().startswith(b"\xff\xd8\xff"), asset
    files = sorted(p for p in SITE.rglob("*") if p.is_file() and p.name != ".nojekyll")
    print(f"Checked {len(files)} site files, including all route links and versioned assets.")
    if live:
        base = live.rstrip("/") + "/"
        for path in files:
            name = path.relative_to(SITE).as_posix()
            url = urljoin(base, "" if name == "index.html" else name)
            with urlopen(url, timeout=35) as res:
                assert res.status == 200 and res.read() == path.read_bytes(), url
        print(f"All files at {base} match the release.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", help="Published site URL, including the project subpath")
    main(parser.parse_args().url)
