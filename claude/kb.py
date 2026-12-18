"""Everything the section knows, loaded from data files.

kb/*.toml             facts with no words: steps, features, terms, details, places, the order of the problems, dated facts
kb/problems/<id>.toml the facts of one problem
code/                 harness.py (a stand-in for the Messages API), check.py (runs the tests);
                      code/<id>/ the file of the fix, and for a problem that runs: start.py, fix.py, test.py
lang/<language>/      all the words, one folder per language; problems/<id>.toml = the words of one problem
"""
import datetime
import re
import sys
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "core"))
from learncore import languages, toml  # noqa: E402,F401

KB, CODE = ROOT / "kb", ROOT / "code"
LANGS = ["en", "ru"]                       # the first is built into the markup
MARK = re.compile(r"\{([a-z]+(?:-[a-z-]+)?):([^{}]+)\}")
FACT = re.compile(r"\{fact:([a-z0-9-]+)\}")
STALE = 60                                 # days after which a volatile fact must be checked again


@cache
def table(name):
    return toml(KB / f"{name}.toml")


def path():
    return table("path")["order"]


@cache
def problem(pid):
    return toml(KB / "problems" / f"{pid}.toml")


def code(pid):
    """The file a problem shows: fix = the right one, file = its name. A problem that runs has start and test too."""
    c = problem(pid)["code"]
    out = {"file": c["file"], "lang": c["lang"], "fix": (CODE / pid / c["file"]).read_text(encoding="utf-8")}
    if c.get("run"):
        out |= {name: (CODE / pid / f"{name}.py").read_text(encoding="utf-8") for name in ("start", "test")}
    return out


def marks(text):
    """The text without the braces, and [{key, a, b}] of every marked piece in it."""
    out, plain, at = [], [], 0
    for m in MARK.finditer(text):
        plain.append(text[at:m.start()])
        start = sum(map(len, plain))
        plain.append(m[2])
        out.append({"key": m[1], "a": start, "b": start + len(m[2])})
        at = m.end()
    plain.append(text[at:])
    return "".join(plain), out


def stale(fact, today=None):
    """A volatile fact that nobody has checked for STALE days."""
    today = today or datetime.date.today()
    return fact["kind"] == "volatile" and (today - fact["checked"]).days > STALE


# ---------- the cost step: sums over the numbers of facts, so a new price changes the answer by itself ----------
NAME = re.compile(r"[a-z_][a-z0-9_]*")


def numbers():
    """{name: number} of every fact that has num; the name is the id with _ for -."""
    return {k.replace("-", "_"): f["num"] for k, f in table("facts").items() if "num" in f}


def used(calc):
    """The ids of the facts a sum leans on."""
    names = numbers()
    return sorted({n.replace("_", "-") for n in NAME.findall(calc) if n in names})


def value(calc):
    return round(eval(calc, {"__builtins__": {}}, numbers()), 6)


def costs(pid):
    """[{id, unit, answer, wrong: [..], facts: [..]}] of a problem, with the sums done."""
    return [{"id": c["id"], "unit": c["unit"], "answer": value(c["calc"]), "wrong": [value(w) for w in c["wrong"]],
             "facts": sorted({f for x in [c["calc"], *c["wrong"]] for f in used(x)})} for c in problem(pid)["cost"]]


def facts_in(words, lang):
    """Put the value of every {fact:id} into the words. A volatile fact says the day it was checked."""
    facts = table("facts")

    def one(m):
        f = facts[m[1]]
        v = f["value"][lang] if isinstance(f["value"], dict) else str(f["value"])
        return v if f["kind"] == "stable" else f"{v}, {words_of_date(f['checked'], lang)}"

    def walk(x):
        if isinstance(x, str):
            return FACT.sub(one, x)
        if isinstance(x, dict):
            return {k: walk(v) for k, v in x.items()}
        if isinstance(x, list):
            return [walk(v) for v in x]
        return x
    return walk(words)


def words_of_date(day, lang):
    return {"en": f"as of {day:%Y-%m-%d}", "ru": f"на {day:%d.%m.%Y}"}[lang]
