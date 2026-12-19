/* Claude in practice: problems, ten steps each. The engine (what is known, the check, the copy, sync) is core/; here is what is special:
   the steps of a problem, its file or its code with tests, its sums over dated facts, its questions, and the pages of features, terms and facts. */
const STEPS = D.steps.order;
const OWN = STEPS.filter((s) => D.steps[s].own);
const PROB = D.problems;
const W = () => X.problems;                                      // the words of the problems in the language of the page
const name = (table, id) => X[table]?.[id]?.name ?? id;
const sname = (s) => txt(`step.${s}.name`);
const title = (pid) => W()[pid].title;
const num = (pid) => D.path.indexOf(pid) + 1;
const number = (v) => new Intl.NumberFormat(U.lang, { maximumSignificantDigits: 3 }).format(v);
const fmt = (v, unit) => (unit === "usd" ? `$${number(v)}` : `${number(v)}${txt("units." + unit) ? " " + txt("units." + unit) : ""}`);
const listOf = (items) => `<ul class="plain">${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
const TALK = ["why", "trade-off", "failure", "measure"];
const surface = (pid) => txt("surface." + D.features[PROB[pid].main].surface);
// A sum that leans on a fact nobody has checked for 60 days is not asked.
const staleCost = (pid) => PROB[pid].cost.some((c) => c.facts.some((f) => D.facts[f]?.stale));

/* ---------- what there is to know ---------- */
const SHARED = {
  details: (pid) => PROB[pid].details.map((d) => "detail-" + d),
  terms: (pid) => PROB[pid].terms.map((t) => "term-" + t),
  budget: () => ["how-budget"],
  feature: (pid) => ["how-feature", "f-" + PROB[pid].main],
  where: () => ["how-where"],
  loop: () => ["how-loop"],
  cond: () => [],
  code: () => [],
  cost: () => ["how-cost"],
  talk: () => [],
};
// An address: detail-<id>, term-<id>, how-<step>, f-<feature>, place-<id>, or <problem>-<step>.
const KINDS = { detail: "details", term: "terms", how: null, f: "features", place: "places" };
function spot(id) {
  const own = id.match(new RegExp(`^(.+)-(${OWN.join("|")})$`));
  if (own && PROB[own[1]]) return { kind: "own", pid: own[1], step: own[2] };
  const cut = id.indexOf("-"), kind = id.slice(0, cut), n = id.slice(cut + 1);
  return kind in KINDS ? { kind, name: n } : null;
}
const Sec = {
  path: D.path,
  steps: () => STEPS,
  items: (pid, step) => [...SHARED[step](pid), ...(D.steps[step].own ? [`${pid}-${step}`] : [])],
  group: (id) => { const s = spot(id); return s?.kind === "own" ? s.pid : s?.kind ?? id; },
  face, question, home,
  summary: () => [`## ${txt("learn.met", { n: D.path.filter(passed).length, all: D.path.length })}`, D.path.filter((pid) => doneIn(pid).length).map((pid) => `- ${title(pid)}: ${passed(pid) ? txt("learn.passed") : txt("learn.steps", { n: doneIn(pid).length, all: STEPS.length })}`).join("\n")],
  redraw: () => route(),
};
redraw = () => route();

/* ---------- the parts of a step ---------- */
const plainBody = (table, id) => `<p>${say(X[table]?.[id]?.what)}</p>${X[table]?.[id]?.example ? `<p class="soft"><code class="ex">${say(X[table][id].example)}</code></p>` : ""}`;
const featBody = (f) => `<p class="small soft">${esc(txt("surface." + D.features[f].surface))}</p><p>${say(X.features?.[f]?.idea)}</p><p><b>${esc(txt("features.signs"))}</b> ${say(X.features?.[f]?.signs)}</p><p><b>${esc(txt("features.why"))}</b> ${say(X.features?.[f]?.why)}</p>`;
const codeBlock = (code) => `<pre class="code"><code>${esc(code)}</code></pre>`;
// The file with one line left out: the picture of the code question.
const withGap = (pid) => {
  const lines = D.code[pid].fix.split("\n"), at = lines.indexOf(PROB[pid].code.gap), from = Math.max(0, at - 6), part = lines.slice(from, at + 4);
  const cut = Math.min(...part.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length));
  return `<p class="small soft">${esc(D.code[pid].file)}</p>` + codeBlock(part.map((l, i) => (from + i === at ? l.match(/^\s*/)[0] + "▢▢▢" : l).slice(cut)).join("\n"));
};
const testName = (pid, t) => W()[pid].tests?.[t] ?? t;
const costLine = (pid, c) => `${say(W()[pid].cost[c.id])} <b>${esc(fmt(c.answer, c.unit))}</b>`;

function ownBody(pid, step, live = false) {
  const P = PROB[pid], w = W()[pid], id = `${pid}-${step}`;
  const ask = (body, at = id) => live ? asked(at, pid, step, body) : body;
  if (step === "budget") return `<h3>${esc(txt("own.estimates"))}</h3>${listOf(P.estimates.map((e) => `${say(w.budget[e.id])}${ask(`<p><b>≈ ${esc(fmt(e.answer, e.unit))}</b></p>`, `${id}-${e.id}`)}`))}<p>${say(w.budget.why)}</p>`;
  if (step === "feature") return ask(`<p class="chip">${esc(name("features", P.main))}</p><p>${say(w.feature.why)}</p>`);
  if (step === "where") return ask(`<p class="chip">${esc(name("places", P.where.right))}</p><p class="soft">${say(X.places?.[P.where.right]?.what)}</p><p>${say(w.where.why)}</p>`);
  if (step === "loop") return `<ol class="round">${w.loop.steps.map((x) => `<li>${say(x)}</li>`).join("")}</ol><p>${say(w.loop.why)}</p>`;
  if (step === "cond") return ask(`<ul class="plain rules">${P.cond.options.map((r) => `<li class="${r === P.cond.right ? "on" : "off"}">${r === P.cond.right ? "✓" : "✗"} ${say(w.cond[r])}</li>`).join("")}</ul><p>${say(w.cond.why)}</p>`);
  if (step === "code") return live && P.code.run ? `${codePanel(pid)}<p>${say(w.code.why)}</p>`
    : ask(`<p class="small soft">${esc(txt("own.file"))}: <code>${esc(D.code[pid].file)}</code></p>${codeBlock(D.code[pid].fix)}<p>${say(w.code.why)}</p>`);
  if (step === "cost") return `<h3>${esc(txt("own.sums"))}</h3>${listOf(P.cost.map((c) => live ? `${say(w.cost[c.id])}${ask(`<p><b>${esc(fmt(c.answer, c.unit))}</b></p>`, `${id}-${c.id}`)}` : costLine(pid, c)))}<p>${say(w.cost.why)}</p>${staleCost(pid) ? `<p class="small miss">${esc(txt("own.noask"))}</p>` : ""}`;
  if (step === "talk") return TALK.map((k) => `<details class="qa"${live ? " open" : ""}><summary>${esc(w.talk[k].q)}</summary>${ask(`<p>${say(w.talk[k].a)}</p>`, `${id}-${k}`)}</details>`).join("")
    + `<h3>${esc(txt("own.swaps"))}</h3>${Object.entries(P.swaps).map(([s, { fits }]) => `<p><b>«${esc(w.swap[s].from)}» → «${esc(w.swap[s].to)}»</b></p>${ask(`<p><b>${esc(txt(fits ? "own.fits" : "own.nofit"))}.</b> ${say(w.swap[s].why)}</p>`, `${id}-s-${s}`)}`).join("")}`;
  return "";
}
// A question shown with its answer asks first, with the options of its check. Known, it shows the answer at once.
function asked(at, pid, step, body) {
  if (knows(knownNow()[`${pid}-${step}`])) return body;
  const pick = ownPick(pid, step, at, at + today());
  return pick ? tryFirst(at, pick, body) : body;
}
function part(id, pid) {
  const s = spot(id);
  if (s.kind === "detail") return block(id, name("details", s.name), plainBody("details", s.name));
  if (s.kind === "term") return block(id, name("terms", s.name), plainBody("terms", s.name));
  if (s.kind === "place") return block(id, name("places", s.name), plainBody("places", s.name));
  if (s.kind === "how") return block(id, txt("how.title"), `<p>${say(txt(`step.${s.name}.how`))}</p>`);
  if (s.kind === "f") return block(id, name("features", s.name), featBody(s.name));
  return block(id, `${title(pid)}: ${sname(s.step)}`, ownBody(pid, s.step, true));
}

/* ---------- the code of a problem that runs: change it, run the tests ---------- */
const typed = {};                                                 // what the reader typed, by problem, until the page is closed
const R = { pid: "", state: "", result: null };
function codePanel(pid) {
  const code = typed[pid] ?? D.code[pid].start, res = R.pid === pid ? R.result : null, rows = res?.rows;
  const said = R.pid === pid && R.state ? `<p class="small soft">${esc(txt("own." + R.state))}</p>`
    : res?.slow ? `<p class="miss">${esc(txt("own.slow", { n: res.slow }))}</p>` : res?.failed ? `<p class="miss">${esc(txt("own.failed"))}</p>`
    : res?.error ? `<p class="miss">${esc(txt("own.error"))} <code>${esc(res.error)}</code></p>` : rows ? `<p><b>${esc(txt("own.passed", { n: rows.filter((r) => r.ok).length, all: rows.length }))}</b></p>` : "";
  const tests = Object.keys(W()[pid].tests).map((t) => { const r = rows?.find((x) => x.name === t); return `<li class="${r ? (r.ok ? "ok" : "bad") : ""}">${r ? (r.ok ? "✓" : "✗") : "·"} ${say(testName(pid, t))}${r && !r.ok && r.said ? `<br><code class="small">${esc(r.said)}</code>` : ""}</li>`; }).join("");
  return `<p class="small soft">${esc(txt("own.edit"))}</p><textarea class="editor" id="ed" spellcheck="false" rows="${code.split("\n").length + 1}">${esc(code)}</textarea>
    <p class="tools"><button class="btn main" data-run>${esc(txt("own.run"))}</button><button class="btn" data-code="fix">${esc(txt("own.showfix"))}</button><button class="btn flat" data-code="start">${esc(txt("own.reset"))}</button></p>
    <div aria-live="polite">${said}</div><h3>${esc(txt("own.tests"))}</h3><ul class="plain tests">${tests}</ul>`;
}
async function runCode(pid) {
  typed[pid] = $("ed").value;
  Object.assign(R, { pid, state: "loading", result: null });
  drawOne();
  const result = await runner(typed[pid], D.code[pid].test, (state) => { R.state = state; drawOne(); });
  Object.assign(R, { state: "", result });
  drawOne();
}

/* ---------- the page of one problem ---------- */
const O = { pid: D.path[0], step: STEPS[0] };
const MARKS = { budget: (k) => k === "b", feature: (k) => k === "t", cost: (k) => k === "b", talk: (k) => k.startsWith("s-") };
const marksFor = (pid, step) => W()[pid].marks.filter((m) => MARKS[step]?.(m.key));
const nextOf = (pid, step) => { const i = STEPS.indexOf(step); if (i < STEPS.length - 1) return `${pid}-${STEPS[i + 1]}`; return D.path[D.path.indexOf(pid) + 1] ?? ""; };
function drawOne() {
  const { pid, step } = O, P = PROB[pid], marks = marksFor(pid, step), next = nextOf(pid, step);
  const tabs = STEPS.map((s, i) => `<a href="#${pid}-${s}" class="tab${s === step ? " now" : ""}${!openIn(pid, s).length ? " done" : ""}${lostIn(pid).includes(s) ? " lost" : ""}"${s === step ? ' aria-current="step"' : ""}><span>${i + 1}</span>${esc(sname(s))}</a>`).join("");
  $("one").innerHTML = `<div class="phead"><p class="small soft">${num(pid)} / ${D.path.length} · ${esc(surface(pid))} · ${esc(txt("level." + P.level))}</p><h1>${esc(title(pid))}</h1></div>
    <nav class="tabs" aria-label="${esc(txt("problem.steps"))}">${tabs}</nav>
    <div class="two"><div class="left"><h3>${esc(txt("problem.statement"))}</h3><p class="sheet">${marked(W()[pid].text, marks)}</p>
      <p class="small soft">${esc(MARKS[step] ? (marks.length ? txt("problem.marked") : txt("problem.nomarks")) : "")}</p></div>
    <div class="right"><h2>${esc(txt(`step.${step}.ask`))}</h2><div class="shares">${Sec.items(pid, step).map((id) => part(id, pid)).join("")}</div>
      ${passed(pid) && step === "talk" ? `<div class="note"><p>${esc(txt("learn.done"))}</p></div>` : ""}
      ${next ? `<p class="tools gap"><a class="btn main" href="#${next}">${esc(next.startsWith(pid + "-") ? txt("learn.next") + ": " + sname(next.slice(pid.length + 1)) : txt("learn.nextproblem") + ": " + title(next))}</a></p>` : ""}</div></div>`;
  const now = document.querySelector(".tab.now"), bar = now?.parentElement;
  if (bar) bar.scrollLeft = now.offsetLeft - (bar.clientWidth - now.offsetWidth) / 2;   // the step stands in view on a phone
}
$("one").addEventListener("click", (e) => {
  const run = e.target.closest("[data-run]"), code = e.target.closest("[data-code]");
  if (run) runCode(O.pid);
  if (code) { typed[O.pid] = D.code[O.pid][code.dataset.code]; if (R.pid === O.pid) R.result = null; drawOne(); }
});
$("one").addEventListener("input", (e) => { if (e.target.id === "ed") typed[O.pid] = e.target.value; });

/* ---------- learning: the path ---------- */
function drawLearn() {
  const first = firstOpen(), due = dueNow(Object.fromEntries(Object.entries(knownNow()).filter(([id]) => exists(id))), today()).length;
  $("today").innerHTML = `<p class="tools gap">${first ? `<a class="btn main" href="#${first}-${openStep(first)}">${esc(Object.keys(knownNow()).length ? txt("learn.go") : txt("learn.start"))}</a>` : ""}${due ? `<a class="btn" href="#check">${esc(txt("check.due", { n: due }))}</a>` : ""}</p>`;
  $("path").innerHTML = D.path.map((pid) => `<li><a href="#${pid}"><span class="small soft">${num(pid)} · ${esc(surface(pid))} · ${esc(name("features", PROB[pid].main))}</span><b>${esc(title(pid))}</b>${dashes(STEPS.length, passed(pid) ? STEPS.length : STEPS.indexOf(openStep(pid)), txt("learn.steps", { n: doneIn(pid).length, all: STEPS.length }))}</a></li>`).join("");
  drawCopy();
  drawSync();
}

/* ---------- the pages of shared things ---------- */
const inProblems = (test) => D.path.filter(test).map((pid) => `<a href="#${pid}">${esc(title(pid))}</a>`).join(", ");
function drawFeatures() {
  $("features").innerHTML = `<h1>${esc(txt("features.title"))}</h1><p class="lead">${esc(txt("features.lead"))}</p><div class="grid">${Object.keys(D.features).map((f) => block("f-" + f, name("features", f), featBody(f) + `<p class="small soft">${esc(txt("features.in"))} ${inProblems((pid) => PROB[pid].main === f) || esc(txt("features.none"))}</p>`)).join("")}</div>`;
}
function drawTerms() {
  const group = (head, ids, kind, table) => `<h2 class="gap">${esc(head)}</h2><div class="grid">${ids.map((x) => block(`${kind}-${x}`, name(table, x), plainBody(table, x))).join("")}</div>`;
  $("terms").innerHTML = `<h1>${esc(txt("terms.title"))}</h1><p class="lead">${esc(txt("terms.lead"))}</p>`
    + STEPS.filter((s) => Object.values(D.terms).some((t) => t.step === s)).map((s) => group(sname(s), Object.keys(D.terms).filter((t) => D.terms[t].step === s), "term", "terms")).join("")
    + group(txt("terms.details"), Object.keys(D.details), "detail", "details") + group(txt("terms.places"), Object.keys(D.places), "place", "places");
}
function drawFacts() {
  $("facts").innerHTML = `<h1>${esc(txt("facts.title"))}</h1><p class="lead">${esc(txt("facts.lead"))}</p><ul class="plain facts">${Object.entries(D.facts).map(([id, f]) => `<li id="fact-${id}"><b>${esc(typeof f.value === "string" ? f.value : f.value[U.lang])}</b><br><span class="small soft">${esc(txt("facts." + f.kind))} · ${esc(txt("facts.checked"))} ${esc(f.checked)}${f.stale ? ` · <span class="miss">${esc(txt("facts.stale"))}</span>` : ""} · <a href="${esc(f.source)}" target="_blank" rel="noopener">${esc(txt("facts.source"))}</a></span></li>`).join("")}</ul>`;
}

/* ---------- faces and questions: what the check asks about every address ---------- */
function face(id) {
  const s = spot(id);
  if (!s) return null;
  const n = s.name;
  if (s.kind === "detail") return D.details[n] && { name: name("details", n), ask: txt("ask.detail"), back: () => plainBody("details", n) };
  if (s.kind === "term") return D.terms[n] && { name: name("terms", n), ask: txt("ask.term"), back: () => plainBody("terms", n) };
  if (s.kind === "place") return D.places[n] && { name: name("places", n), ask: txt("ask.place"), back: () => plainBody("places", n) };
  if (s.kind === "how") return D.steps[n]?.shared.includes("how") ? { name: sname(n), ask: txt("ask.how"), back: () => `<p>${say(txt(`step.${n}.how`))}</p>` } : null;
  if (s.kind === "f") return D.features[n] && { name: name("features", n), ask: txt("ask.feature"), back: () => featBody(n) };
  if (s.step === "cost" && staleCost(s.pid)) return null;
  return { name: `${title(s.pid)}: ${sname(s.step)}`, ask: txt(`step.${s.step}.ask`), back: () => ownBody(s.pid, s.step) };
}
function home(id) {
  const s = spot(id);
  if (!s) return "learn";
  if (s.kind === "own") return id;
  if (s.kind === "how") return `${D.path[0]}-${s.name}`;
  return id;
}
const textPick = (title, right, all, text, seed) => ({ kind: "pick", title, right, options: amongFour(right, all.filter((x) => x !== right), seed).map((v) => ({ v, label: plain(text(v)), long: true })) });
const namePick = (title, right, all, label, seed) => ({ kind: "pick", title, right, options: amongFour(right, all.filter((x) => x !== right), seed).map((v) => ({ v, label: label(v) })) });
const sizes = (value, unit, seed) => ({ kind: "pick", title: txt("check.estimate"), right: value, options: amongFour(value, [0.01, 0.1, 10, 100].map((f) => +(value * f).toPrecision(3)), seed).map((v) => ({ v, label: fmt(v, unit) })) });
const daily = (list) => list[today() % list.length];
function words(pid, test, title = "") {
  const all = W()[pid].marks, marks = all.filter((m) => test(m.key)), near = all.filter((m) => !test(m.key));
  return marks.length ? [{ kind: "words", title, marks, near, need: Math.min(2, marks.length) }] : [];
}
function question(id) {
  const s = spot(id), f = face(id), seed = id + today(), q = { name: f.name, ask: f.ask, back: f.back }, n = s.name;
  if (s.kind === "detail") return { ...q, steps: [textPick(q.ask, n, Object.keys(D.details), (x) => X.details?.[x]?.what ?? x, seed)] };
  if (s.kind === "term") { const same = Object.keys(D.terms).filter((t) => D.terms[t].step === D.terms[n].step); return { ...q, steps: [textPick(q.ask, n, same.length > 3 ? same : Object.keys(D.terms), (t) => X.terms?.[t]?.what ?? t, seed)] }; }
  if (s.kind === "place") return { ...q, steps: [textPick(q.ask, n, Object.keys(D.places), (x) => X.places?.[x]?.what ?? x, seed)] };
  if (s.kind === "how") return { ...q, steps: [textPick(q.ask, n, STEPS.filter((x) => D.steps[x].shared.includes("how")), (x) => txt(`step.${x}.how`), seed)] };
  if (s.kind === "f") return { ...q, steps: [textPick(txt("ask.feature"), n, Object.keys(D.features), (x) => X.features?.[x]?.idea ?? x, seed), textPick(txt("ask.signs"), n, Object.keys(D.features), (x) => X.features?.[x]?.signs ?? x, seed + "s")] };
  return { ...q, ...ownQuestion(s.pid, s.step, seed) };
}
function ownQuestion(pid, step, seed) {
  const P = PROB[pid], w = W()[pid], text = w.text, pick = step === "talk" ? null : ownPick(pid, step, "", seed);
  if (step === "budget") return { text, steps: [...words(pid, (k) => k === "b"), pick] };
  if (step === "feature") return { text, steps: [...words(pid, (k) => k === "t"), pick] };
  if (step === "loop") return { text, steps: [{ kind: "order", title: txt("ask.loop"), right: w.loop.steps.map(plain), options: mixUp(w.loop.steps.map(plain), seed) }] };
  if (step === "code") return { figure: () => withGap(pid), steps: [pick] };
  if (step !== "talk") return { text, steps: [pick] };
  const kind = daily(TALK);
  return { lead: w.talk[kind].q, steps: [ownPick(pid, step, `${pid}-talk-${kind}`, seed), ...Object.keys(P.swaps).map((sw) => ownPick(pid, step, `${pid}-talk-s-${sw}`, seed))] };
}
// The pick of a step, the same in the check and before an answer on the page; at names one part of the talk step.
function ownPick(pid, step, at, seed) {
  const P = PROB[pid], w = W()[pid], why = (t) => plain(t);
  const one = (list) => list.find((x) => at.endsWith(`-${step}-${x.id}`)) ?? daily(list);
  if (step === "budget") { const e = one(P.estimates); return { ...sizes(e.answer, e.unit, seed), title: plain(w.budget[e.id]) }; }
  if (step === "feature") return { ...namePick(txt("ask.pick"), P.main, Object.keys(D.features), (x) => name("features", x), seed), why: why(w.feature.why) };
  if (step === "where") return { kind: "pick", title: txt("ask.where"), right: P.where.right, why: why(w.where.why), options: mixUp(P.where.options, seed).map((v) => ({ v, label: name("places", v), sub: plain(X.places?.[v]?.what) })) };
  if (step === "cond") return { ...textPick(txt("ask.cond"), P.cond.right, P.cond.options, (r) => w.cond[r], seed), why: why(w.cond.why) };
  if (step === "code") return { kind: "pick", title: txt("ask.gap"), right: P.code.gap.trim(), why: why(w.code.why), options: mixUp([P.code.gap, ...P.code.wrong].map((l) => l.trim()), seed).map((v) => ({ v, code: v })) };
  if (step === "cost") { const c = one(P.cost); return { kind: "pick", title: plain(w.cost[c.id]), right: c.answer, why: why(w.cost.why), options: mixUp([c.answer, ...c.wrong], seed).map((v) => ({ v, label: fmt(v, c.unit) })) }; }
  if (step !== "talk") return null;
  const sw = at.match(/-talk-s-(.+)$/)?.[1];
  if (sw) { const { fits } = P.swaps[sw]; return { kind: "pick", title: `«${w.swap[sw].from}» → «${w.swap[sw].to}». ${txt("ask.swap")}`, right: fits, why: why(w.swap[sw].why), options: [true, false].map((v) => ({ v, label: txt(v ? "own.fits" : "own.nofit") })) }; }
  const kind = at.match(/-talk-(.+)$/)[1], others = D.path.filter((x) => x !== pid && W()[x].talk?.[kind]);
  return textPick(txt("ask.talk"), pid, [pid, ...others], (x) => W()[x].talk[kind].a, seed);
}

/* ---------- routing: every view has an address ---------- */
const VIEWS = { learn: drawLearn, one: drawOne, check: drawCheck, features: drawFeatures, terms: drawTerms, facts: drawFacts };
const PAGES = { detail: "terms", term: "terms", place: "terms", f: "features" };
let shown = "";
function route() {
  const id = decodeURIComponent(location.hash.slice(1)) || "learn", s = spot(id);
  // A step of a problem, any of the ten: details and terms have no question of their own, so spot() does not know them.
  const at = id.match(new RegExp(`^(.+)-(${STEPS.join("|")})$`)), stepAt = at && PROB[at[1]] ? { pid: at[1], step: at[2] } : null;
  let view = VIEWS[id] ? id : "learn", focus = "";
  if (id.startsWith("sync-")) { offerCode(readCode(id.slice(5))); view = "learn"; }
  else if (PROB[id]) { Object.assign(O, { pid: id, step: openStep(id) ?? STEPS[0] }); view = "one"; }
  else if (stepAt) { Object.assign(O, stepAt); view = "one"; }
  else if (s && PAGES[s.kind]) { view = PAGES[s.kind]; focus = "b-" + id; }
  else if (s) { location.replace("#" + home(id)); return; }
  if (view === "check" && shown !== "check" && (!Q.q || Q.over)) startCheck();
  for (const el of document.querySelectorAll("main>section")) el.classList.toggle("on", el.id === "v-" + view);
  for (const a of document.querySelectorAll("nav a")) a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + (view === "one" ? "learn" : view));
  VIEWS[view]();
  if (focus && $(focus)) { $(focus).querySelector("details").open = true; $(focus).scrollIntoView({ block: "start" }); }
  else if (shown !== view + O.pid + O.step) scrollTo(0, 0);
  shown = view === "one" ? view + O.pid + O.step : view;
  document.title = view === "one" ? `${title(O.pid)}: ${sname(O.step)} | ${txt("nav.home")}` : txt("page.title");
}
addEventListener("hashchange", route);
route();
