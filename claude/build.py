"""Glue everything into dist/index.html: one file that works offline, every language inside.

Run: python3 -m claude.build
"""
import sys

from . import kb  # first: it finds core/
from learncore import check_words, glue, head, routine, say, worker  # noqa: E402

WEB, OUT = kb.ROOT / "web", kb.ROOT / "dist"
TABLES = ("features", "terms", "details", "places")


def ready():
    """The problems whose files are all there: the page is built while the others are still being written."""
    return [pid for pid in kb.path() if (kb.KB / "problems" / f"{pid}.toml").exists()
            and all((kb.ROOT / "lang" / lang / "problems" / f"{pid}.toml").exists() for lang in kb.LANGS)]


def data():
    path = ready()
    langs = kb.languages(kb.ROOT, kb.LANGS)
    for lang in kb.LANGS:
        langs[lang]["problems"] = {}
        for pid in path:
            said = kb.toml(kb.ROOT / "lang" / lang / "problems" / f"{pid}.toml")
            said["text"], said["marks"] = kb.marks(said["text"])
            langs[lang]["problems"][pid] = said
        langs[lang] = kb.facts_in(langs[lang], lang)
    site = kb.table("site")
    facts = {k: {**f, "checked": f["checked"].isoformat(), "stale": kb.stale(f)} for k, f in kb.table("facts").items()}
    return {
        "section": {"key": site["key"], "site": site["url"], "sync": site["sync"], "privacy": site.get("privacy"), **routine(site)},
        "lang": langs, "path": path, "steps": kb.table("steps"), "facts": facts,
        "problems": {pid: {**kb.problem(pid), "cost": kb.costs(pid)} for pid in path},
        "code": {pid: kb.code(pid) for pid in path},
        "harness": {name: (kb.CODE / f"{name}.py").read_text(encoding="utf-8") for name in ("harness", "check")},
        **{name: kb.table(name) for name in TABLES},
    }


def build(out=OUT):
    everything = data()
    missing = check_words(everything["lang"])
    if missing:
        print("words missing:", *missing[:20], sep="\n  ", file=sys.stderr)
    page = (WEB / "index.html").read_text(encoding="utf-8")
    page = page.replace("<!--{{head}}-->", head(everything["section"]["site"], kb.LANGS))
    page = say(page, everything["lang"][kb.LANGS[0]]["page"])
    page = glue(page, everything, [WEB / "run.js", WEB / "app.js"], [WEB / "style.css"])
    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(page, encoding="utf-8")
    worker(out, kb.table("site"))
    return out / "index.html"


if __name__ == "__main__":
    page = build()
    print(page, page.stat().st_size // 1024, "KB,", len(ready()), "problems")
