"""Runs the tests of a problem on the reader's code. The page's worker calls check_json(harness, source, tests)
and gets {"rows": [{name, ok, said}]} or {"error": "..."} as JSON."""
import json


def check_json(harness, source, tests):
    space = {}
    try:
        exec(harness, space)
        exec(source, space)
    except Exception as e:  # the reader's code does not even load
        return json.dumps({"error": f"{type(e).__name__}: {e}"})
    before = set(space)
    exec(tests, space)
    rows = []
    for name in [n for n in space if n.startswith("test_") and n not in before]:
        try:
            space[name]()
            rows.append({"name": name, "ok": True})
        except AssertionError as e:
            rows.append({"name": name, "ok": False, "said": str(e)})
        except Exception as e:
            rows.append({"name": name, "ok": False, "said": f"{type(e).__name__}: {e}"})
    return json.dumps({"rows": rows})
