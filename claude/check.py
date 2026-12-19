"""Check that the data holds together. Run: python3 -m claude.check   (it prints what is wrong and exits with 1).

Besides the words and the ids, it runs the code of the problems that run: the code as it was must fail a test, the fix
must pass them all, and every wrong line of the code question, put in place of the right one, must fail a test too.
A file that does not run is checked by what it is: JSON must parse, a SKILL.md must pass the rules of a skill."""
import json
import re
import sys

from . import kb

sys.path.insert(0, str(kb.CODE))
from check import check_json  # noqa: E402
from learncore import marks  # noqa: E402

TALK = ["why", "trade-off", "failure", "measure"]
UNITS = {"tok", "usd", "n", "min"}
TABLES = {"features": ["name", "idea", "signs", "why"], "terms": ["name", "what", "example"], "details": ["name", "what"],
          "places": ["name", "what"]}
WHY = ("budget", "feature", "where", "loop", "cond", "code", "cost")


def tests_of(source):
    return re.findall(r"^def (test_\w+)\(", source, re.M)


def run(source, tests):
    out = json.loads(check_json((kb.CODE / "harness.py").read_text(encoding="utf-8"), source, tests))
    return out.get("rows") or [{"name": "load", "ok": False, "said": out.get("error")}]


def skill(text):
    """What is wrong with a SKILL.md by the rules of a skill (kb/facts.toml: skill-name, skill-description)."""
    head = re.match(r"---\n(.*?)\n---\n", text, re.S)
    if not head:
        return ["no frontmatter between --- lines"]
    fields = dict(re.findall(r"^([a-z_-]+):\s*(.*)$", head[1], re.M))
    name, said, out = fields.get("name", ""), fields.get("description", ""), []
    if not re.fullmatch(r"[a-z0-9-]{1,64}", name):
        out.append(f"name {name!r}: up to 64 lowercase letters, digits and hyphens")
    if "claude" in name or "anthropic" in name:
        out.append(f"name {name!r}: the words claude and anthropic are reserved")
    if not said or len(said) > 1024 or re.search(r"<[a-z]", said):
        out.append("description: from 1 to 1024 characters, no XML tags")
    return out


def wrong_file(name, text):
    """Why a file is not right as such, or nothing."""
    if name.endswith(".json"):
        try:
            json.loads(text)
        except ValueError as e:
            return [f"not JSON: {e}"]
    if name == "SKILL.md":
        return skill(text)
    return []


def problem(pid):
    out, P = [], kb.problem(pid)
    tab = {name: kb.table(name) for name in TABLES}
    if P.get("level") not in ("easy", "medium", "hard"):
        out.append(f"{pid}: level must be easy, medium or hard")
    if P.get("main") not in tab["features"]:
        out.append(f"{pid}: main {P.get('main')!r} is not in kb/features.toml")
    out += [f"{pid}: detail {d!r} is not in kb/details.toml" for d in P["details"] if d not in tab["details"]]
    out += [f"{pid}: term {x!r} is not in kb/terms.toml" for x in P["terms"] if x not in tab["terms"]]
    out += [f"{pid}: estimate {e['id']} has unit {e['unit']!r}" for e in P["estimates"] if e["unit"] not in UNITS]
    if P["where"]["right"] not in P["where"]["options"]:
        out.append(f"{pid}: where: the right answer is not among the options")
    out += [f"{pid}: where: {o!r} is not in kb/places.toml" for o in P["where"]["options"] if o not in tab["places"]]
    if P["cond"]["right"] not in P["cond"]["options"]:
        out.append(f"{pid}: cond: the right answer is not among the options")
    for c in kb.costs(pid):
        if c["unit"] not in UNITS:
            out.append(f"{pid}: cost {c['id']} has unit {c['unit']!r}")
        if len({c["answer"], *c["wrong"]}) != 1 + len(c["wrong"]) or len(c["wrong"]) != 3:
            out.append(f"{pid}: cost {c['id']}: three wrong sums, all different from the answer and each other")
    # the code
    code, C = kb.code(pid), P["code"]
    lines = code["fix"].split("\n")
    if lines.count(C["gap"]) != 1:
        out.append(f"{pid}: code.gap is not one line of code/{pid}/{code['file']}")
    elif C.get("run"):
        names = tests_of(code["test"])
        if all(r["ok"] for r in run(code["start"], code["test"])):
            out.append(f"{pid}: code/{pid}/start.py passes every test: the tests do not show the problem")
        out += [f"{pid}: the fix fails {r['name']}: {r.get('said')}" for r in run(code["fix"], code["test"]) if not r["ok"]]
        for wrong in C["wrong"]:
            if all(r["ok"] for r in run(code["fix"].replace(C["gap"], wrong), code["test"])):
                out.append(f"{pid}: the wrong line {wrong.strip()!r} passes every test: it is not wrong, or a test is missing")
    else:
        names = []
        out += [f"{pid}: code/{pid}/{code['file']}: {x}" for x in wrong_file(code["file"], code["fix"])]
        if code["file"] == "SKILL.md":
            out += [f"{pid}: the wrong line {w.strip()!r} makes a valid skill: it is not wrong" for w in C["wrong"]
                    if not skill(code["fix"].replace(C["gap"], w))]
    if C["gap"] in C["wrong"]:
        out.append(f"{pid}: the right line is among the wrong ones")
    # the words
    for lang in kb.LANGS:
        at = f"{pid} ({lang})"
        w = kb.toml(kb.ROOT / "lang" / lang / "problems" / f"{pid}.toml")
        text, marks = kb.marks(w.get("text", ""))
        if "{" in text or "}" in text:
            out.append(f"{at}: a brace is left in the text, a mark is broken")
        keys = [m["key"] for m in marks]
        if keys.count("t") < 2 or keys.count("b") < 1:
            out.append(f"{at}: the text needs two {{t:…}} marks and one {{b:…}}")
        for s in P["swaps"]:
            if f"s-{s}" not in keys:
                out.append(f"{at}: swap {s} has no {{s-{s}:…}} mark")
            if not all(w.get("swap", {}).get(s, {}).get(k) for k in ("from", "to", "why")):
                out.append(f"{at}: [swap.{s}] needs from, to and why")
        out += [f"{at}: [budget] {e['id']} is missing" for e in P["estimates"] if e["id"] not in w.get("budget", {})]
        out += [f"{at}: [cost] {c['id']} is missing" for c in P["cost"] if c["id"] not in w.get("cost", {})]
        out += [f"{at}: [cond] {r} is missing" for r in P["cond"]["options"] if r not in w.get("cond", {})]
        if not 3 <= len(w.get("loop", {}).get("steps", [])) <= 6:
            out.append(f"{at}: [loop] steps must be 3 to 6 lines, in the right order")
        out += [f"{at}: [tests] {n} is missing" for n in names if n not in w.get("tests", {})]
        out += [f"{at}: [talk.{k}] needs q and a" for k in TALK if not all(w.get("talk", {}).get(k, {}).get(x) for x in ("q", "a"))]
        out += [f"{at}: [{s}] why is missing" for s in WHY if not w.get(s, {}).get("why")]
    return out


KINDS = {"f": "features", "term": "terms", "detail": "details", "place": "places"}
PLAIN = {"name", "text", "q", "from", "to", "steps", "title"}    # drawn as they are: names, the statement with its own marks, options


def texts(value, at):
    """The marks of core/web/marks.js: **strong** and *light* key words, [words](kind-id) links to what exists.
    A star of a command pattern, as in Bash(npm run test:*), is a star of its own: such a text keeps to strong marks,
    since a light one would pair with it."""
    if isinstance(value, dict):
        return [x for k, v in value.items() if k not in PLAIN for x in texts(v, f"{at}.{k}")]
    if isinstance(value, list):
        return [x for i, v in enumerate(value) for x in texts(v, f"{at}[{i}]")]
    if isinstance(value, str) and ":*)" in value:
        if re.search(r"(?<!\*)\*[^*\s)][^*]*\*(?!\*)", value.replace(":*)", ":x)")):
            return [f"{at}: a pattern star like :*) and a *light* mark pair up; keep to **strong** marks here"]
        value = value.replace(":*)", ":x)")
    return marks(value, at, lambda kind, name: kind in KINDS and name in kb.table(KINDS[kind]))


def shared():
    out = []
    for lang in kb.LANGS:
        for f in sorted((kb.ROOT / "lang" / lang).glob("**/*.toml")):
            if f.name != "page.toml":
                said = kb.toml(f)
                for x, v in said.items():
                    if x not in PLAIN:
                        out += texts(v, f"{f.relative_to(kb.ROOT / 'lang')}:{x}")
    for lang in kb.LANGS:
        for table, keys in TABLES.items():
            said = kb.toml(kb.ROOT / "lang" / lang / f"{table}.toml")
            out += [f"{table} ({lang}): {x} needs {', '.join(keys)}" for x in kb.table(table) if not all(said.get(x, {}).get(k) for k in keys)]
    facts, used = kb.table("facts"), set()
    for f in kb.ROOT.glob("lang/*/**/*.toml"):
        text = f.read_text(encoding="utf-8")
        used |= set(kb.FACT.findall(text))
        if "—" in text:
            out.append(f"{f.relative_to(kb.ROOT)}: an em dash; say it with a comma, a colon or a new sentence")
    out += [f"facts: {x} is used in lang/ but is not in kb/facts.toml" for x in used - set(facts)]
    for x, f in facts.items():
        if not (f.get("source") and f.get("checked") and f.get("kind") in ("stable", "volatile")):
            out.append(f"facts: {x} needs source, checked and kind = stable or volatile")
    words = kb.toml(kb.ROOT / "lang" / "en" / "page.toml")
    if "independent" not in words.get("foot", {}).get("own", "").lower():
        out.append("page: foot.own must say the course is independent of Anthropic")
    return out


def stale():
    """Facts checked too long ago. Not an error, the page shows them with their date: a reminder to check them again."""
    return [f"facts: {x} was checked on {f['checked']}, more than {kb.STALE} days ago: check it again"
            for x, f in kb.table("facts").items() if f.get("checked") and kb.stale(f)]


if __name__ == "__main__":
    print(*stale(), sep="\n", file=sys.stderr) if stale() else None
    wrong = shared() + [x for pid in kb.path() for x in problem(pid)]
    print(*wrong, sep="\n") if wrong else print("all right:", len(kb.path()), "problems")
    sys.exit(1 if wrong else 0)
