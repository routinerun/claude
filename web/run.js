/* Runs the reader's code in a worker, against the stand-in model of code/harness.py and the tests of the incident.
   The page stays alive, and an endless loop is stopped after a few seconds. Taken from Algorithms' web/run.js. */
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const PYTHON_WORKER = `
  const ready = (async () => {
    const { loadPyodide } = await import("${PYODIDE}pyodide.mjs");
    const py = await loadPyodide({ indexURL: "${PYODIDE}" });
    py.runPython(${JSON.stringify(D.harness.check)});
    return py.globals.get("check_json");
  })();
  ready.then(() => postMessage({ ready: true }), () => postMessage({ failed: true }));
  onmessage = async ({ data: [harness, source, tests] }) => { const check = await ready; postMessage(JSON.parse(check(harness, source, tests))); };`;
// Chrome refuses a module worker from a blob when the page is opened as a local file, but takes one from a data: address.
const address = (code) => location.protocol === "file:" ? "data:text/javascript," + encodeURIComponent(code) : URL.createObjectURL(new Blob([code], { type: "text/javascript" }));

const runner = (() => {
  const SECONDS = 8;
  let worker = null, loaded = false, finish = null, timer = 0;
  const end = (result, kill) => {
    clearTimeout(timer);
    if (kill) { worker?.terminate(); worker = null; loaded = false; }
    finish?.(result);
    finish = null;
  };
  const watch = () => { timer = setTimeout(() => end({ slow: SECONDS }, true), SECONDS * 1000); };
  // tell("loading" | "running"); resolves to { rows } | { error } | { slow } | { failed }
  return (source, tests, tell) => {
    if (!worker) {
      worker = new Worker(address(PYTHON_WORKER), { type: "module" });
      worker.onerror = () => end({ failed: true }, true);
      worker.onmessage = ({ data }) => { if (data.ready) { loaded = true; if (finish) { finish.tell("running"); watch(); } } else end(data, data.failed); };
    }
    return new Promise((resolve) => {
      finish = Object.assign(resolve, { tell });
      worker.postMessage([D.harness.harness, source, tests]);
      if (loaded) { tell("running"); watch(); } else tell("loading");
    });
  };
})();
