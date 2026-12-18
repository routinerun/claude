# Claude in practice

The answers to the tickets are right but the bill is $1,050 a day too high. The cache is on and reads nothing. Claude Code pushed to main after a yes nobody read. This section walks such situations with the Claude apps, the Claude API and Claude Code through the same ten steps, from the words that point to a feature to the fix and what it costs. What you know comes back as a question before you forget it.

**An independent course.** Not affiliated with or endorsed by Anthropic. Claude is a trademark of Anthropic. The official docs are at [platform.claude.com/docs](https://platform.claude.com/docs) and [code.claude.com/docs](https://code.claude.com/docs).

**[Open the page](https://learn.routinerun.com/claude/)** · part of [learn.routinerun.com](https://learn.routinerun.com)

This is the launch: twelve problems. The plan has 28.

## What is on the page

- **Learn.** Every problem goes through the same steps: details, terms, budget, feature, where, round trip, conditions, code, price, review. Mark what you know: it folds away here and in the next problems.
- **The problem with its words marked.** On every step the words that answer it light up: "the same system prompt" for the feature, "10,000 tokens" for the budget.
- **The code.** Two problems run in your browser (Pyodide): your tool loop against a stand-in for the Messages API that answers with recorded replies and refuses what the real API refuses. No key, no network, no cost. The others show the file of the fix: a request, a CLAUDE.md, a SKILL.md, a settings.json, a hook.
- **The price.** Sums over the prices of the day. Prices are facts with a date in `kb/facts.toml`; when a price changes, the answer changes with it.
- **Check.** What you know comes back the next day, then in 3, 7, 16, 35 and 90 days. The page checks the answer itself: tap the words, pick the feature, the place, the condition, the missing line, the right sum, put the round trip in order. Nobody grades free text.
- **Features, terms, facts.** A fact older than 60 days is flagged on the page, and a question that leans on it is not asked until it is checked again.
- **Your progress** stays in your browser. Save a copy as text, or turn on sync: one code serves every section of learn.routinerun.com.

The page speaks English and Russian.

## Build it yourself

You need Python 3.11 or newer and nothing else.

```bash
git clone --recurse-submodules https://github.com/routinerun/claude
python3 -m claude.check
python3 -m claude.build
```

Then open `dist/index.html`.

## What is where

| Path | What is inside |
|---|---|
| `kb/problems/<id>.toml` | the facts of a problem: estimates, the feature, the place, the condition, the line of the fix, the sums |
| `kb/facts.toml` | prices, limits and rules, each with its source and the day it was checked; `num` feeds the sums |
| `kb/*.toml` | features, terms, details, places, the order of the problems, the steps |
| `code/harness.py` | the stand-in for the Messages API |
| `code/<id>/` | the file of the fix; for a problem that runs, `start.py`, `fix.py`, `test.py` |
| `lang/<en,ru>/` | every word of the page |
| `web/` | the page and its script |
| `core/` | the shared engine, [routinerun/learn-core](https://github.com/routinerun/learn-core) |
| `claude/` | build and check |

`python3 -m claude.check` runs the code of the problems that run: the code as it was must fail a test, the fix must pass them all, and every wrong line of the code question must fail a test too. A SKILL.md must pass the rules of a skill and each of its wrong lines must break them. It also flags facts not checked for 60 days.

## License

Code: MIT (`LICENSE`). Texts: CC BY 4.0 (`LICENSE-CONTENT`). Data in `kb/`: CC0 (`LICENSE-DATA`).
