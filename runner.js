// Test pages only. Load before the application so even its first read is isolated.
// Use real Web Storage, with a private key prefix for every tab and run.
const qaStorage = (() => {
  const prefix = "unilib-qa-" + Date.now() + "-" + Math.random().toString(36).slice(2) + "-";
  const written = new Map();
  function isolate(name) {
    const storage = window[name];
    const keys = new Set();
    written.set(storage, keys);
    Object.defineProperty(window, name, { configurable: true, value: {
      getItem(key) { return storage.getItem(prefix + key); },
      setItem(key, value) { keys.add(prefix + key); storage.setItem(prefix + key, value); },
      removeItem(key) { storage.removeItem(prefix + key); }
    }});
  }
  function clean() {
    for (const [storage, keys] of written) {
      for (const key of keys) storage.removeItem(key);
      keys.clear();
    }
  }
  isolate("localStorage");
  isolate("sessionStorage");
  window.addEventListener("pagehide", clean);
  return { clean };
})();

const cases = [];
const results = [];
const q = s => document.querySelector(s);
const qa = s => Array.from(document.querySelectorAll(s));
const txt = s => q(s).textContent.trim();
const check = (id, name, fn) => cases.push({ id, name, fn });
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function equal(actual, expected, label) {
  assert(actual === expected, label + " — expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
}
function go(hash) {
  // Exercise the same router without hitting browser limits on rapid history changes.
  renderRoute(hash);
}
function login(user, password = "1234") {
  setSession(null);
  go("");
  q("#u").value = user;
  q("#p").value = password;
  q("#lf .gp-btn").click();
}
function student(id = "441002", page = "catalog") {
  login("s" + id);
  equal(getSession()?.username, "s" + id, "Student sign-in");
  if (page !== "catalog") go("#/me/" + page);
}
function admin(page = "dashboard") {
  login("admin", "admin123");
  equal(getSession()?.role, "admin", "Admin sign-in");
  if (page !== "dashboard") go("#/admin/" + page);
}
function submit(form, values) {
  for (const [key, value] of Object.entries(values)) form.elements.namedItem(key).value = value;
  form.requestSubmit();
}
function typeInto(selector, value) {
  q(selector).value = value;
  q(selector).dispatchEvent(new Event("input", { bubbles: true }));
}
const plusDays = (iso, days) => new Date(Date.parse(iso) + 86400000 * days).toISOString().slice(0, 10);
const saved = () => JSON.parse(localStorage.getItem(KEY));
const loanById = id => db.loans.find(l => l.id === id);
const storedLoan = id => saved().loans.find(l => l.id === id);
const borrowButton = id => q('[data-b="' + id + '"]');
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const normalConfirm = window.confirm;
let handlerError = "";
window.addEventListener("error", event => { handlerError = event.message; });

function resetCase() {
  window.confirm = () => true;
  loanFilter = "";
  setSession(null);
  db = structuredClone(SEED);
  assert(save(), "Could not save isolated test data");
  if (window.UniLibLang && UniLibLang.get() !== "en") UniLibLang.set("en");
  qa(".reader-modal").forEach(node => node.remove());
  q("#toast").textContent = "";
  q("#toast").classList.remove("show");
  go("");
}

function renderCase(result) {
  const row = document.createElement("li");
  row.className = result.status;
  for (const [cls, value] of [["number",result.id],["name",result.name],["badge",result.status.toUpperCase()]]) {
    const el = document.createElement("span");
    el.className = cls;
    el.textContent = value;
    row.append(el);
  }
  if (result.detail) {
    const note = document.createElement("small");
    note.textContent = result.detail;
    row.append(note);
  }
  q("#list").append(row);
}

function exportResults() {
  const rows = [["ID","Test case","Status","Details"], ...results.map(r => [r.id,r.name,r.status,r.detail])];
  const csv = rows.map(row => row.map(cell => '"' + cell.replace(/"/g, '""') + '"').join(",")).join("\r\n");
  downloadFile("unilib-" + document.body.dataset.suite + ".csv", "\uFEFF" + csv, "text/csv;charset=utf-8");
}
async function runSuite() {
  const suite = document.body.dataset.suite;
  const links = [["core","tests.html","Core"],["ui","ui-tests.html","Interface"],["features","feature-tests.html","Features"]];
  const title = {"core":"Core workflows","ui":"User interface","features":"Sprint 3 features"}[suite];
  q("#results").innerHTML = `
    <header><div class="qa-wrap">
      <a class="home" href="index.html"><img src="assets/uqu-logo.png" alt="">UniLib</a>
      <nav aria-label="Test suites">${links.map(([id,url,name]) =>
        `<a href="${url}" ${id===suite ? 'aria-current="page"' : ""}>${name}</a>`).join("")}</nav>
    </div></header>
    <div class="qa-wrap">
      <div class="heading"><div><small>AUTOMATED TESTS &nbsp; / &nbsp; SPRINT 3</small><h1>${title}</h1></div>
        <div class="tools"><button id="export" disabled>Save CSV</button><button id="rerun">Run again</button></div>
      </div>
      <section class="summary" aria-live="polite"><strong id="sum">Running tests…</strong>
        <span id="notes"></span><progress id="bar" max="${cases.length}" value="0"></progress></section>
      <ol id="list"></ol>
      <footer>Tests use isolated demo records. <a href="index.html">Open UniLib</a></footer>
    </div>`;
  q("#rerun").onclick = () => location.reload();
  window.removeEventListener("hashchange", route);
  try {
    for (const test of cases) {
      handlerError = "";
      let status = "pass", detail = "";
      try {
        resetCase();
        const outcome = await test.fn();
        if (outcome === false) throw new Error("The expected state was not reached.");
        if (outcome?.skip) { status = "skipped"; detail = outcome.skip; }
        if (handlerError) throw new Error(handlerError);
      } catch (error) {
        status = "fail";
        detail = error.message || String(error);
      }
      const result = { id:test.id, name:test.name, status, detail };
      results.push(result);
      renderCase(result);
      q("#bar").value = results.length;
    }
  } finally {
    window.confirm = normalConfirm;
    qa(".reader-modal").forEach(modal => modal.remove());
    q("#app").replaceChildren();
    q("#toast").replaceChildren();
    history.replaceState(null, "", location.pathname + location.search);
    qaStorage.clean();
  }
  const passed = results.filter(r => r.status === "pass").length;
  const failed = results.filter(r => r.status === "fail").length;
  const skipped = results.length - passed - failed;
  q("#sum").textContent = passed + " / " + results.length + " tests passed";
  q("#notes").textContent = failed + " failed  ·  " + skipped + " skipped";
  if (failed) {
    const first = q("#list .fail");
    first.tabIndex = -1;
    const jump = document.createElement("button");
    jump.type = "button";
    jump.textContent = "View " + first.querySelector(".number").textContent;
    jump.onclick = () => {
      first.focus({preventScroll:true});
      first.scrollIntoView({block:"center"});
    };
    q(".summary").insertBefore(jump, q("#bar"));
  }
  q("#bar").value = passed;
  q(".summary").classList.toggle("attention", passed !== results.length);
  q("#export").onclick = exportResults;
  q("#export").disabled = false;
  document.title = passed + "/" + results.length + " passed | " + title;
  q("#results").dataset.complete = "true";
}
window.addEventListener("DOMContentLoaded", () => {
  runSuite().catch(error => {
    q("#results").textContent = "Test setup failed — " + error.message + ". Check the project folders and open with a local server.";
    console.error(error);
  });
});
