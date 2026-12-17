// UniLib – prototype data lives in localStorage.
const KEY = "unilib-data-v2";   // v2: new PDF books + loan "renewed" flag
const LOAN_DAYS = 14;
const RENEW_DAYS = 14;   // one renewal only
const MAX_ACTIVE = 3;    // max borrowed + requested books per student
const SOON_DAYS = 3;     // yellow alert when due in 3 days or fewer
const DEFAULT_PASSWORD = "1234";   // new students and password resets

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) return d; } catch (e) { }
  return structuredClone(SEED);
}
let db = load();
function save(data = db) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch (e) { return false; }
}

function getSession() { try { return JSON.parse(sessionStorage.getItem("unilib-session")); } catch (e) { return null; } }
function setSession(s) { try { s ? sessionStorage.setItem("unilib-session", JSON.stringify(s)) : sessionStorage.removeItem("unilib-session"); } catch (e) { } }

// ?demo=admin or ?demo=borrower logs in directly (used for report screenshots)
const demo = new URLSearchParams(location.search).get("demo");
if (demo) setSession(DEMO_ACCOUNTS.find(a => a.role === demo));

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const book = id => db.books.find(b => b.id === id);
const borrower = id => db.borrowers.find(b => b.id === id);
const activeLoans = bookId => db.loans.filter(l => l.bookId === bookId && (l.status === "Borrowed" || l.status === "Requested")).length;
const available = b => b.copies - activeLoans(b.id);
const isOverdue = l => l.status === "Borrowed" && l.due && l.due < today();
const daysLeft = l => Math.round((new Date(l.due) - new Date(today())) / 864e5);
const isDueSoon = l => l.status === "Borrowed" && !!l.due && !isOverdue(l) && daysLeft(l) <= SOON_DAYS;
const canRenew = l => l.status === "Borrowed" && !l.renewed && !isOverdue(l);
const myActive = id => db.loans.filter(l => l.borrowerId === id && (l.status === "Requested" || l.status === "Borrowed")).length;
const isActive = l => l.status === "Requested" || l.status === "Borrowed";
// late = overdue now, or returned after the due date (loans returned before "returned" was saved count as on time)
const wasLate = l => isOverdue(l) || (l.status === "Returned" && !!l.returned && !!l.due && l.returned > l.due);
const hasOverdue = id => db.loans.some(l => l.borrowerId === id && isOverdue(l));
// "" = can borrow, otherwise the reason the student is blocked
const borrowBlock = id => hasOverdue(id) ? "overdue" : myActive(id) >= MAX_ACTIVE ? "limit" : "";
const BLOCK_MSG = {
  overdue: "You have an overdue book. Return it before requesting new books.",
  limit: `You have reached the limit of ${MAX_ACTIVE} books (borrowed + requested).`
};
const rowCls = l => isOverdue(l) ? "row-bad" : isDueSoon(l) ? "row-warn" : "";
const alertBox = (cls, icon, msg) => `<div class="alert ${cls}" role="${cls === "bad" ? "alert" : "status"}">${AI[icon]}<div>${msg}</div></div>`;

const bookCover = b => b.cover || (b.isbn ? `https://covers.openlibrary.org/b/isbn/${b.isbn.replace(/-/g, "")}-L.jpg` : "");

function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1800); }

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Animate explicit filter changes without replaying the effect on each search keystroke.
function revealResults(selector) {
  if (reducedMotion.matches) return;
  $(selector).animate([{ opacity: 0.45, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }],
    { duration: 180, easing: "ease-out" });
}

function statusPill(l) {
  if (isOverdue(l)) return `<span class="pill p-bad">Overdue</span>`;
  if (isDueSoon(l)) return `<span class="pill p-warn">Due soon</span>`;
  const cls = { Requested: "p-warn", Borrowed: "p-info", Returned: "p-ok", Rejected: "p-bad", Cancelled: "p-muted" }[l.status];
  return `<span class="pill ${cls}">${l.status}</span>`;
}

function openReader(bookId) {
  const b = book(bookId);
  if (!b) return;
  const modal = document.createElement("div");
  modal.className = "reader-modal";
  modal.innerHTML = `
    <div class="reader-box">
      <div class="reader-head">
        <h3>${esc(b.title)} — ${esc(b.author)}</h3>
        <button type="button" class="btn small ghost" id="closeReader">Close</button>
      </div>
      <div class="reader-body">
        ${b.pdfUrl
      ? `<iframe src="${esc(b.pdfUrl)}" title="${esc(b.title)}"></iframe>`
      : `<div class="reader-message">
               <h3>📖 Reading Mode: ${esc(b.title)}</h3>
               <p style="color:#aaa;margin-top:10px">No digital PDF file is attached to this prototype entry yet. You can attach a PDF link via Admin or enjoy reading the physical copy!</p>
             </div>`}
      </div>
    </div>`;
  document.body.appendChild(modal);
  const close = () => {
    if (reducedMotion.matches) return modal.remove();
    modal.inert = true;
    const fade = modal.animate({ opacity: 0 }, { duration: 140, easing: "ease-in", fill: "forwards" });
    fade.onfinish = fade.oncancel = () => modal.remove();
  };
  modal.querySelector("#closeReader").onclick = close;
  modal.onclick = e => { if (e.target === modal) close(); };
}

// ---------- Login ----------
const LI = {
  user: `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`,
  lock: `<svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  eye: `<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  ext: `<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>`,
  info: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>`
};
function resetDemoData() {
  if (!confirm("Reset demo data? This will discard all changes to books, borrowers and loans.")) return;
  const original = structuredClone(SEED);
  if (!save(original)) return toast("Could not reset demo data.");
  db = original;
  setSession(null);
  renderLogin();
  toast("Demo data restored.");
}

// Who can sign in: the admin demo account, or a registered student (username = "s" + student ID).
// A student's password is stored on the borrower record (borrower.password) so the admin can reset it.
function findAccount(username, password) {
  const admin = DEMO_ACCOUNTS.find(a => a.role === "admin" && a.username === username && a.password === password);
  if (admin) return admin;
  const b = db.borrowers.find(x => "s" + x.studentId === username);
  if (b && (b.password ?? DEFAULT_PASSWORD) === password) return { username, role: "borrower", name: b.name, borrowerId: b.id };
  return null;
}

function renderLogin() {
  $("#app").innerHTML = `
  <div class="gp">
    <div class="gp-strip"><div class="gp-in"><span><i class="gp-flag"></i>An official service of Umm Al-Qura University</span><span>English</span></div></div>
    <header class="gp-head"><div class="gp-in">
      <div class="gp-brand"><img class="gp-mark" src="assets/uqu-logo.png" alt="Umm Al-Qura University logo"><div><b>UniLib</b><small>Umm Al-Qura University Library</small></div></div>
      <a class="gp-link" href="https://uqu.edu.sa" target="_blank" rel="noopener">Library website ${LI.ext}</a>
    </div></header>
    <div class="gp-main"><div class="gp-card">
      <img class="gp-icon" src="assets/uqu-logo.png" alt="">
      <h1>Sign in to UniLib</h1>
      <p class="gp-sub">University Library Borrowing System</p>
      <form id="lf">
        <label for="u">Username</label>
        <div class="gp-field">${LI.user}<input id="u" autocomplete="username" placeholder="s441001 or admin"></div>
        <label for="p">Password</label>
        <div class="gp-field">${LI.lock}<input id="p" type="password" autocomplete="current-password" placeholder="••••••••">
          <button type="button" class="gp-eye" aria-label="Show password">${LI.eye}</button></div>
        <div class="err" id="err"></div>
        <button class="gp-btn">Sign in ${LI.arrow}</button>
      </form>
      <div class="gp-note">${LI.info}<div><b>Prototype demo accounts</b>
        Borrower: s441001 / 1234 &nbsp;·&nbsp; s441002 / 1234<br>
        Admin: admin / admin123
        <button type="button" class="gp-reset" id="resetDemo">Reset demo data</button></div></div>
    </div></div>
    <footer class="gp-foot"><div class="gp-in"><span>© 2026 Umm Al-Qura University. All rights reserved.</span><b>UniLib · University Library Borrowing</b></div></footer>
  </div>`;
  $("#resetDemo").onclick = resetDemoData;
  $(".gp-eye").onclick = () => {
    const p = $("#p");
    p.type = p.type === "password" ? "text" : "password";
    $(".gp-eye").setAttribute("aria-label", p.type === "password" ? "Show password" : "Hide password");
  };
  $("#lf").onsubmit = e => {
    e.preventDefault();
    const acc = findAccount($("#u").value.trim(), $("#p").value);
    if (!acc) { $("#err").textContent = "Invalid username or password."; return; }
    setSession(acc);
    location.hash = acc.role === "admin" ? "#/admin/dashboard" : "#/me/catalog";
    route();
  };
}

// ---------- Admin (UQU portal style, scoped under .adm) ----------
const AI = {
  dash: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
  book: `<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>`,
  users: `<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/></svg>`,
  swap: `<svg viewBox="0 0 24 24"><path d="M7 4v16M3 8l4-4 4 4"/><path d="M17 20V4M13 16l4 4 4-4"/></svg>`,
  clock: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  alert: `<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17h.01"/></svg>`,
  out: `<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>`,
  search: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>`,
  plus: `<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>`,
  chev: `<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>`,
  check: `<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>`,
  read: `<svg viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`
};
const ADMIN_LINKS = [["admin/dashboard", "Dashboard", "dash"], ["admin/books", "Books", "book"], ["admin/borrowers", "Borrowers", "users"], ["admin/loans", "Loans", "swap"]];
const initials = n => String(n || "").split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const daysLate = l => Math.round((new Date(today()) - new Date(l.due)) / 864e5);
const dueNote = l => isOverdue(l) ? `<small class="late">${daysLate(l)} days late</small>`
  : isDueSoon(l) ? `<small class="soon">${daysLeft(l) === 0 ? "Due today" : daysLeft(l) === 1 ? "Due tomorrow" : `Due in ${daysLeft(l)} days`}</small>` : "";
let loanFilter = "";

function adminShell(u, current, title, lead, body) {
  const pending = db.loans.filter(l => l.status === "Requested").length;
  $("#app").innerHTML = `
  <div class="gp adm">
    <div class="gp-strip"><div class="gp-in"><span><i class="gp-flag"></i>An official service of Umm Al-Qura University</span><span>English</span></div></div>
    <header class="gp-head"><div class="gp-in">
      <div class="gp-brand"><img class="gp-mark" src="assets/uqu-logo.png" alt="Umm Al-Qura University logo"><div><b>UniLib</b><small>Library Administration</small></div></div>
      <div class="adm-who"><span class="adm-av" aria-hidden="true">${esc(initials(u.name))}</span>
        <div class="adm-id"><b>${esc(u.name)}</b><span class="role">Admin</span></div>
        <button type="button" class="gp-link" id="logout">${AI.out}Sign out</button></div>
    </div></header>
    <nav class="adm-nav" aria-label="Administration"><div class="gp-in">
      ${ADMIN_LINKS.map(([h, t, i]) => `<a href="#/${h}" class="${h === current ? "on" : ""}"${h === current ? ' aria-current="page"' : ""}>${AI[i]}${t}${h === "admin/loans" && pending ? `<em title="Pending requests">${pending}</em>` : ""}</a>`).join("")}
    </div></nav>
    <main>
      <section class="adm-hero"><div class="adm-in">
        <div class="adm-crumb">Admin portal ${AI.chev} ${title}</div>
        <h1>${title}</h1><p>${lead}</p>
      </div></section>
      <div class="adm-in adm-body">${body}</div>
    </main>
    <footer class="gp-foot"><div class="gp-in"><span>© 2026 Umm Al-Qura University. All rights reserved.</span><b>UniLib · Library Administration</b></div></footer>
  </div>`;
  $("#logout").onclick = () => { setSession(null); location.hash = ""; route(); };
}

const searchBox = (id, ph) => `<label class="adm-search">${AI.search}<input id="${id}" type="search" placeholder="${ph}" aria-label="${ph}"></label>`;

// Books with the most loan records (every request or direct loan counts once, whatever happened to it).
function topRequested(n = 5) {
  const count = {};
  db.loans.forEach(l => { count[l.bookId] = (count[l.bookId] || 0) + 1; });
  return Object.entries(count).map(([id, k]) => ({ b: book(id), k })).filter(x => x.b)
    .sort((a, b) => b.k - a.k || a.b.title.localeCompare(b.b.title)).slice(0, n);
}

function adminDashboard(u) {
  const borrowed = db.loans.filter(l => l.status === "Borrowed").length;
  const req = db.loans.filter(l => l.status === "Requested").length;
  const over = db.loans.filter(isOverdue).length;
  const recent = [...db.loans].reverse().slice(0, 5);
  const attention = db.loans.filter(l => l.status === "Requested" || isOverdue(l)).sort((a, b) => isOverdue(b) - isOverdue(a));
  const top = topRequested(5), max = top[0]?.k || 1;
  const stat = (n, l, icon, cls, go, f) => `<button type="button" class="card stat ${cls}" data-go="${go}" data-f="${f}">
      <span class="stat-ic">${AI[icon]}</span><span><span class="n">${n}</span><span class="l">${l}</span></span><span class="stat-go">${AI.chev}</span></button>`;
  adminShell(u, "admin/dashboard", "Dashboard", "Overview of the library today.", `
    <div class="stats">
      ${stat(db.books.length, "Book titles", "book", "", "admin/books", "")}
      ${stat(borrowed, "Books on loan", "swap", "teal", "admin/loans", "Borrowed")}
      ${stat(req, "Pending requests", "clock", "warn", "admin/loans", "Requested")}
      ${stat(over, "Overdue", "alert", "bad", "admin/loans", "Overdue")}
    </div>
    <div class="adm-grid">
      <section><div class="sec"><h2>Recent activity</h2><a href="#/admin/loans">View all loans</a></div>${loanTable(recent, false)}</section>
      <aside class="card att"><div class="sec"><h2>Needs attention</h2></div>
        ${attention.length ? `<ul>${attention.slice(0, 6).map(l => {
    const o = isOverdue(l);
    return `<li><span class="att-ic ${o ? "bad" : "warn"}">${o ? AI.alert : AI.clock}</span>
            <div class="att-t"><b>${esc(book(l.bookId)?.title || "—")}</b><small>${esc(borrower(l.borrowerId)?.name || "—")} · ${o ? `${daysLate(l)} days overdue` : `requested ${l.requested}`}</small></div></li>`;
  }).join("")}</ul>` : `<p class="att-ok">${AI.check}All caught up. Nothing needs action.</p>`}
        <a class="btn ghost small att-more" href="#/admin/loans">Open loans ${AI.chev}</a>
      </aside>
    </div>
    <section class="card top5" aria-labelledby="top5-h"><div class="sec"><h2 id="top5-h">Most requested books</h2><span class="cnt">Top 5 by number of requests</span></div>
      ${top.length ? `<ol>${top.map((x, i) => `<li><span class="top-r">${i + 1}</span>
        <div class="top-t"><b>${esc(x.b.title)}</b><small>${esc(x.b.author)}</small></div>
        <div class="top-bar" aria-hidden="true"><i style="width:${x.k / max * 100}%"></i></div>
        <span class="top-n">${x.k} ${x.k === 1 ? "request" : "requests"}</span></li>`).join("")}</ol>`
      : `<p class="att-ok">No requests yet.</p>`}
    </section>`);
  document.querySelectorAll("[data-go]").forEach(x => x.onclick = () => { loanFilter = x.dataset.f; location.hash = "#/" + x.dataset.go; });
}

function adminBooks(u) {
  const cats = [...new Set(db.books.map(b => b.category))];
  adminShell(u, "admin/books", "Books", "Add, edit and remove books in the catalog.", `
    <section class="card panel"><div class="sec"><h2 id="bft">Add a book</h2></div>
    <form class="form" id="bf">
      <div><label for="bf-t">Title</label><input id="bf-t" name="title" required></div>
      <div><label for="bf-a">Author</label><input id="bf-a" name="author" required></div>
      <div><label for="bf-c">Category</label><input id="bf-c" name="category" list="cats" required><datalist id="cats">${cats.map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
      <div><label for="bf-n">Copies</label><input id="bf-n" name="copies" type="number" min="1" value="1" required></div>
      <div><label for="bf-i">ISBN (for cover)</label><input id="bf-i" name="isbn" placeholder="978-..."></div>
      <div style="grid-column:1/-1"><label for="bf-pdf">PDF / Read URL (optional)</label><input id="bf-pdf" name="pdfUrl" placeholder="https://... or local path"></div>
      <div class="form-btns" style="grid-column:1/-1"><button class="btn" id="bsave">${AI.plus}Add book</button><button type="button" class="btn ghost" id="bcancel" hidden>Cancel</button></div>
      <input type="hidden" name="id">
    </form></section>
    <div class="sec"><h2>Catalog <span class="cnt" id="bcnt"></span></h2></div>
    <div class="bar">${searchBox("q", "Search by title or author")}</div>
    <div id="bt"></div>`);
  const f = $("#bf").elements, form = $("#bf");
  const resetForm = () => { form.reset(); f.id.value = ""; $("#bsave").innerHTML = `${AI.plus}Add book`; $("#bft").textContent = "Add a book"; $("#bcancel").hidden = true; };
  const draw = () => {
    const q = $("#q").value.toLowerCase();
    const rows = db.books.filter(b => (b.title + b.author).toLowerCase().includes(q));
    $("#bcnt").textContent = `${rows.length} of ${db.books.length}`;
    $("#bt").innerHTML = rows.length ? `<div class="tbl"><table><tr><th>Book</th><th>Category</th><th>Copies</th><th>Available</th><th></th></tr>
      ${rows.map(b => {
      const av = available(b);
      const img = bookCover(b);
      return `<tr>
          <td><div class="who-cell">
            ${img ? `<img src="${esc(img)}" alt="" style="width:36px;height:48px;object-fit:cover;border-radius:4px;flex:none">` : `<span class="adm-av">${esc(b.title[0])}</span>`}
            <div><b>${esc(b.title)}</b><small>${esc(b.author)}</small></div>
          </div></td>
          <td>${esc(b.category)}</td><td>${b.copies}</td>
          <td><span class="pill ${av > 0 ? "p-ok" : "p-bad"}">${av > 0 ? av + " available" : "None left"}</span></td>
          <td class="actions">
            <button class="btn ghost small" data-read="${b.id}">${AI.read}Read</button>
            <button class="btn ghost small" data-e="${b.id}">Edit</button>
            <button class="btn danger small" data-d="${b.id}">Delete</button>
          </td></tr>`;
    }).join("")}</table></div>`
      : `<div class="card empty">No books match your search.</div>`;

    document.querySelectorAll("[data-read]").forEach(x => x.onclick = () => openReader(x.dataset.read));
    document.querySelectorAll("[data-e]").forEach(x => x.onclick = () => {
      const b = book(x.dataset.e);
      ["id", "title", "author", "category", "copies", "isbn", "pdfUrl"].forEach(k => { if (f[k]) f[k].value = b[k] || ""; });
      $("#bsave").textContent = "Save changes"; $("#bft").textContent = "Edit book"; $("#bcancel").hidden = false;
      form.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "center" }); f.title.focus();
    });
    document.querySelectorAll("[data-d]").forEach(x => x.onclick = () => {
      if (activeLoans(x.dataset.d)) return toast("Cannot delete: book has active loans.");
      if (!confirm("Delete this book?")) return;
      db.books = db.books.filter(b => b.id !== x.dataset.d); save(); draw(); toast("Book deleted");
    });
  };
  form.onsubmit = e => {
    e.preventDefault();
    const data = {
      title: f.title.value.trim(),
      author: f.author.value.trim(),
      category: f.category.value.trim(),
      copies: +f.copies.value,
      isbn: f.isbn ? f.isbn.value.trim() : "",
      pdfUrl: f.pdfUrl ? f.pdfUrl.value.trim() : ""
    };
    if (f.id.value) { Object.assign(book(f.id.value), data); toast("Book updated"); }
    else { db.books.push({ id: uid("BK"), ...data }); toast("Book added"); }
    save(); resetForm(); draw();
  };
  $("#bcancel").onclick = resetForm;
  $("#q").oninput = draw; draw();
}

function adminBorrowers(u) {
  adminShell(u, "admin/borrowers", "Borrowers", "Register students who can borrow books.", `
    <section class="card panel"><div class="sec"><h2 id="rft">Register a borrower</h2></div>
    <form class="form" id="rf">
      <div><label for="rf-n">Full name</label><input id="rf-n" name="name" required></div>
      <div><label for="rf-s">Student ID</label><input id="rf-s" name="studentId" required pattern="[0-9]{6,10}" title="6–10 digits" inputmode="numeric"></div>
      <div><label for="rf-e">Email</label><input id="rf-e" name="email" type="email" required></div>
      <div><label for="rf-p">Phone</label><input id="rf-p" name="phone" type="tel" required></div>
      <div class="form-btns"><button class="btn" id="rsave">${AI.plus}Register</button><button type="button" class="btn ghost" id="rcancel" hidden>Cancel</button></div>
      <input type="hidden" name="id">
    </form></section>
    <div id="hist"></div>
    <div class="sec"><h2>Registered students <span class="cnt" id="rcnt"></span></h2></div>
    <div class="bar">${searchBox("rq", "Search by name or student ID")}</div>
    <div id="rt"></div>`);
  const form = $("#rf"), f = form.elements;
  let histId = "";
  const resetForm = () => { form.reset(); f.id.value = ""; $("#rsave").innerHTML = `${AI.plus}Register`; $("#rft").textContent = "Register a borrower"; $("#rcancel").hidden = true; };

  // Loan history of one student: current loans, previous loans and how many times they were late.
  const showHistory = id => {
    histId = id;
    const b = borrower(id);
    if (!b) { histId = ""; $("#hist").innerHTML = ""; return; }
    const mine = db.loans.filter(l => l.borrowerId === id).reverse();
    const cur = mine.filter(isActive), past = mine.filter(l => !isActive(l)), late = mine.filter(wasLate).length;
    const table = (list, withReturned) => list.length ? `<div class="tbl"><table><tr><th>Book</th><th>Requested</th><th>Due</th>${withReturned ? "<th>Returned</th>" : ""}<th>Status</th></tr>
      ${list.map(l => `<tr class="${rowCls(l)}"><td><b>${esc(book(l.bookId)?.title || "—")}</b></td><td>${l.requested}</td><td>${l.due || "—"}${dueNote(l)}</td>
        ${withReturned ? `<td>${l.returned || "—"}${l.status === "Returned" && wasLate(l) ? `<small class="late">Returned late</small>` : ""}</td>` : ""}<td>${statusPill(l)}</td></tr>`).join("")}</table></div>`
      : `<div class="card empty">No loans.</div>`;
    $("#hist").innerHTML = `<section class="card panel hist" aria-labelledby="hist-h">
      <div class="sec"><h2 id="hist-h">Loan history: ${esc(b.name)}</h2><button type="button" class="btn ghost small" id="hclose">Close</button></div>
      <div class="hist-n">
        <div><span class="n">${cur.length}</span><span class="l">Current loans</span></div>
        <div><span class="n">${past.length}</span><span class="l">Previous loans</span></div>
        <div class="${late ? "bad" : ""}"><span class="n">${late}</span><span class="l">Times late</span></div>
      </div>
      <h3>Current loans</h3>${table(cur, false)}
      <h3>Previous loans</h3>${table(past, true)}
    </section>`;
    $("#hclose").onclick = () => { histId = ""; $("#hist").innerHTML = ""; };
  };

  const draw = () => {
    const q = $("#rq").value.toLowerCase();
    const rows = db.borrowers.filter(b => (b.name + b.studentId + b.email).toLowerCase().includes(q));
    $("#rcnt").textContent = `${rows.length} of ${db.borrowers.length}`;
    $("#rt").innerHTML = rows.length ? `<div class="tbl"><table><tr><th>Student</th><th>Student ID</th><th>Phone</th><th>Active loans</th><th>Times late</th><th></th></tr>
      ${rows.map(b => {
      const n = db.loans.filter(l => l.borrowerId === b.id && l.status === "Borrowed").length;
      const late = db.loans.filter(l => l.borrowerId === b.id && wasLate(l)).length;
      return `<tr><td><div class="who-cell"><span class="adm-av" aria-hidden="true">${esc(initials(b.name))}</span><div><b>${esc(b.name)}</b><small>${esc(b.email)}</small></div></div></td>
        <td>${esc(b.studentId)}</td><td>${esc(b.phone)}</td><td><span class="pill ${n ? "p-info" : "p-muted"}">${n}</span></td>
        <td><span class="pill ${late ? "p-bad" : "p-muted"}">${late}</span></td>
        <td class="actions">
          <button type="button" class="btn ghost small" data-h="${b.id}">History</button>
          <button type="button" class="btn ghost small" data-e="${b.id}">Edit</button>
          <button type="button" class="btn ghost small" data-pw="${b.id}">Reset password</button>
          <button type="button" class="btn danger small" data-d="${b.id}">Delete</button>
        </td></tr>`;
    }).join("")}</table></div>`
      : `<div class="card empty">No students match your search.</div>`;

    document.querySelectorAll("[data-h]").forEach(x => x.onclick = () => {
      showHistory(x.dataset.h);
      $("#hist").scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "start" });
    });
    document.querySelectorAll("[data-e]").forEach(x => x.onclick = () => {
      const b = borrower(x.dataset.e);
      ["id", "name", "studentId", "email", "phone"].forEach(k => { f[k].value = b[k] || ""; });
      $("#rsave").textContent = "Save changes"; $("#rft").textContent = "Edit borrower"; $("#rcancel").hidden = false;
      form.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth", block: "center" }); f.name.focus();
    });
    document.querySelectorAll("[data-pw]").forEach(x => x.onclick = () => {
      if (!confirm(`Reset this student's password to ${DEFAULT_PASSWORD}?`)) return;
      borrower(x.dataset.pw).password = DEFAULT_PASSWORD; save(); toast(`Password reset to ${DEFAULT_PASSWORD}`);
    });
    document.querySelectorAll("[data-d]").forEach(x => x.onclick = () => {
      const id = x.dataset.d;
      if (myActive(id)) return toast("Cannot delete: this student has an active loan or pending request.");
      if (!confirm("Delete this student? Their past loans stay in the loan records.")) return;
      db.borrowers = db.borrowers.filter(b => b.id !== id); save();
      if (f.id.value === id) resetForm();
      if (histId === id) showHistory("");
      draw(); toast("Borrower deleted");
    });
  };
  form.onsubmit = e => {
    e.preventDefault();
    const id = f.id.value, studentId = f.studentId.value.trim();
    if (db.borrowers.some(b => b.studentId === studentId && b.id !== id)) return toast("This student is already registered.");
    const data = { name: f.name.value.trim(), studentId, email: f.email.value.trim(), phone: f.phone.value.trim() };
    if (id) { Object.assign(borrower(id), data); toast("Borrower updated"); }
    else { db.borrowers.push({ id: uid("B"), ...data, password: DEFAULT_PASSWORD }); toast("Borrower registered"); }
    save(); resetForm(); draw();
    if (histId) showHistory(histId);
  };
  $("#rcancel").onclick = resetForm;
  $("#rq").oninput = draw; draw();
}

function loanTable(rows, withActions) {
  if (!rows.length) return `<div class="card empty">No loans to show.</div>`;
  return `<div class="tbl"><table><tr><th>Book</th><th>Borrower</th><th>Requested</th><th>Due</th><th>Status</th>${withActions ? "<th></th>" : ""}</tr>
    ${rows.map(l => {
    const br = borrower(l.borrowerId); return `<tr class="${rowCls(l)}"><td><b>${esc(book(l.bookId)?.title || "—")}</b></td>
    <td data-i18n-skip>${esc(br?.name || "—")}${br ? `<small>${esc(br.studentId)}</small>` : ""}</td>
    <td>${l.requested}</td><td>${l.due || "—"}${dueNote(l)}</td><td>${statusPill(l)}</td>
    ${withActions ? `<td class="actions">${l.status === "Requested" ? `<button class="btn small" data-a="${l.id}">Approve</button><button class="btn ghost small" data-r="${l.id}">Reject</button>`
        : l.status === "Borrowed" ? `<button class="btn ghost small" data-ret="${l.id}">Mark returned</button>` : ""}</td>` : ""}</tr>`;
  }).join("")}</table></div>`;
}

// CSV of loan rows. A BOM keeps Arabic names readable in Excel; cells that start with = + - @ are
// prefixed with ' so a spreadsheet does not run them as formulas.
function loansCSV(rows) {
  const cell = v => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const label = window.UniLibLang?.label ?? (text => text);
  const head = ["Loan ID", "Book", "Author", "Student", "Student ID", "Requested", "Due", "Returned", "Status"].map(key => label(key, true));
  const lines = rows.map(l => {
    const b = book(l.bookId), br = borrower(l.borrowerId);
    return [l.id, b?.title, b?.author, br?.name, br?.studentId, l.requested, l.due, l.returned, label(isOverdue(l) ? "Overdue" : l.status)];
  });
  return "﻿" + [head, ...lines].map(r => r.map(cell).join(",")).join("\r\n");
}
function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// Why the admin cannot lend this book to this student right now ("" = allowed). Same rules as a student request.
function directLoanBlock(studentId, bookId) {
  if (!studentId) return "Choose a student.";
  if (!bookId) return "Choose a book.";
  if (available(book(bookId)) < 1) return "No copies of this book are available.";
  if (db.loans.some(l => l.borrowerId === studentId && l.bookId === bookId && isActive(l))) return "This student already has this book or a pending request for it.";
  if (hasOverdue(studentId)) return "This student has an overdue book and cannot borrow until it is returned.";
  if (myActive(studentId) >= MAX_ACTIVE) return `This student has reached the limit of ${MAX_ACTIVE} books.`;
  return "";
}

function adminLoans(u) {
  let s = loanFilter; loanFilter = "";
  let shown = [];
  adminShell(u, "admin/loans", "Loans", "Approve borrow requests and record returns.", `
    <section class="card panel"><div class="sec"><h2>Record a loan</h2><span class="cnt">For a student at the desk, without a request</span></div>
    <form class="form loan-form" id="df">
      <div><label for="df-s">Student</label><select id="df-s" name="borrowerId"></select></div>
      <div><label for="df-b">Book</label><select id="df-b" name="bookId"></select></div>
      <div class="form-btns"><button class="btn">${AI.plus}Record loan</button></div>
    </form>
    <p class="err" id="df-err" role="alert"></p></section>
    <div class="adm-tabs" id="fs" role="tablist"></div>
    <div class="bar">${searchBox("lq", "Search by book or borrower")}<button type="button" class="btn ghost" id="csv">Export CSV</button></div>
    <div id="lt"></div>`);
  const TABS = [["", "All"], ["Requested", "Requested"], ["Borrowed", "Borrowed"], ["Overdue", "Overdue"], ["Returned", "Returned"], ["Rejected", "Rejected"], ["Cancelled", "Cancelled"]];
  const match = (l, k) => !k || (k === "Overdue" ? isOverdue(l) : l.status === k);
  const fillDirect = () => {
    const sSel = $("#df-s"), bSel = $("#df-b"), sv = sSel.value, bv = bSel.value;
    const avail = db.books.filter(b => available(b) > 0);
    sSel.innerHTML = `<option value="">Choose a student</option>` + [...db.borrowers].sort((a, b) => a.name.localeCompare(b.name))
      .map(b => `<option value="${esc(b.id)}">${esc(b.name)} · ${esc(b.studentId)}</option>`).join("");
    bSel.innerHTML = `<option value="">Choose a book</option>` + avail.map(b => `<option value="${esc(b.id)}">${esc(b.title)} (${available(b)} available)</option>`).join("");
    sSel.value = db.borrowers.some(b => b.id === sv) ? sv : "";
    bSel.value = avail.some(b => b.id === bv) ? bv : "";
  };
  const draw = () => {
    $("#fs").innerHTML = TABS.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === s}" class="${k === s ? "on" : ""}" data-s="${k}">${t}<i>${db.loans.filter(l => match(l, k)).length}</i></button>`).join("");
    document.querySelectorAll("[data-s]").forEach(x => x.onclick = () => { s = x.dataset.s; draw(); revealResults("#lt"); });
    const q = $("#lq").value.toLowerCase();
    shown = db.loans.filter(l => match(l, s) && ((book(l.bookId)?.title || "") + (borrower(l.borrowerId)?.name || "") + (borrower(l.borrowerId)?.studentId || "")).toLowerCase().includes(q));
    $("#lt").innerHTML = loanTable(shown, true);
    const L = id => db.loans.find(l => l.id === id);
    document.querySelectorAll("[data-a]").forEach(x => x.onclick = () => { const l = L(x.dataset.a); l.status = "Borrowed"; l.due = addDays(today(), LOAN_DAYS); save(); draw(); refreshBadge(); toast("Request approved"); });
    document.querySelectorAll("[data-r]").forEach(x => x.onclick = () => { L(x.dataset.r).status = "Rejected"; save(); draw(); fillDirect(); refreshBadge(); toast("Request rejected"); });
    document.querySelectorAll("[data-ret]").forEach(x => x.onclick = () => { const l = L(x.dataset.ret); l.status = "Returned"; l.returned = today(); save(); draw(); fillDirect(); toast("Book marked as returned"); });
  };
  const refreshBadge = () => { const n = db.loans.filter(l => l.status === "Requested").length, em = $(".adm-nav a.on em"); if (em) n ? em.textContent = n : em.remove(); };
  $("#df").onsubmit = e => {
    e.preventDefault();
    const sid = $("#df-s").value, bid = $("#df-b").value, msg = directLoanBlock(sid, bid);
    $("#df-err").textContent = msg;
    if (msg) return;
    const l = { id: uid("L"), bookId: bid, borrowerId: sid, requested: today(), due: addDays(today(), LOAN_DAYS), status: "Borrowed", direct: true };
    db.loans.push(l); save();
    $("#df-b").value = ""; fillDirect(); draw();
    toast(`Loan recorded. Due ${l.due}`);
  };
  $("#df-s").onchange = $("#df-b").onchange = () => { $("#df-err").textContent = ""; };
  $("#csv").onclick = () => {
    if (!shown.length) return toast("No loans to export.");
    downloadFile(`unilib-loans-${today()}.csv`, loansCSV(shown), "text/csv;charset=utf-8");
    toast(`Exported ${shown.length} loans`);
  };
  $("#lq").oninput = draw; fillDirect(); draw();
}

// ---------- Borrower (UQU portal style, matching Admin) ----------
const ME_LINKS = [
  ["me/catalog", "Browse books", "book"],
  ["me/loans", "My loans", "swap"],
  ["me/profile", "My profile", "users"]
];
const UQU_COLORS = ["#1d4d33", "#1f6f6b", "#3a8159", "#8f6a33", "#1c8354", "#285e61", "#4a6b53", "#7c5e32"];

function borrowerShell(u, current, title, lead, body) {
  const activeCount = db.loans.filter(l => l.borrowerId === u.borrowerId && (l.status === "Requested" || l.status === "Borrowed")).length;
  $("#app").innerHTML = `
  <div class="gp adm">
    <div class="gp-strip"><div class="gp-in"><span><i class="gp-flag"></i>An official service of Umm Al-Qura University</span><span>English</span></div></div>
    <header class="gp-head"><div class="gp-in">
      <div class="gp-brand"><img class="gp-mark" src="assets/uqu-logo.png" alt="Umm Al-Qura University logo"><div><b>UniLib</b><small>Student Library Portal</small></div></div>
      <div class="adm-who"><span class="adm-av" aria-hidden="true">${esc(initials(u.name))}</span>
        <div class="adm-id"><b data-i18n-skip>${esc(u.name)}</b><span class="role">Borrower</span></div>
        <button type="button" class="gp-link" id="logout">${AI.out}Sign out</button></div>
    </div></header>
    <nav class="adm-nav" aria-label="Borrower"><div class="gp-in">
      ${ME_LINKS.map(([h, t, i]) => `<a href="#/${h}" class="${h === current ? "on" : ""}"${h === current ? ' aria-current="page"' : ""}>${AI[i]}${t}${h === "me/loans" && activeCount ? `<em title="Active requests & loans">${activeCount}</em>` : ""}</a>`).join("")}
    </div></nav>
    <main>
      <section class="adm-hero"><div class="adm-in">
        <div class="adm-crumb">Borrower portal ${AI.chev} ${title}</div>
        <h1>${title}</h1><p>${lead}</p>
      </div></section>
      <div class="adm-in adm-body">${body}</div>
    </main>
    <footer class="gp-foot"><div class="gp-in"><span>© 2026 Umm Al-Qura University. All rights reserved.</span><b>UniLib · Student Library Portal</b></div></footer>
  </div>`;
  $("#logout").onclick = () => { setSession(null); location.hash = ""; route(); };
}

function meCatalog(u) {
  const cats = [...new Set(db.books.map(b => b.category))];
  borrowerShell(u, "me/catalog", "Browse books", "Search the university catalog and request a book to borrow.", `
    <div id="blk"></div>
    <div class="sec"><h2>Library catalog <span class="cnt" id="mcnt"></span></h2></div>
    <div class="bar">
      ${searchBox("q", "Search by title or author")}
      <select id="c" aria-label="Filter by category"><option value="">All categories</option>${cats.map(c => `<option>${esc(c)}</option>`).join("")}</select>
    </div>
    <div class="books" id="bk"></div>`);

  const draw = () => {
    const q = $("#q").value.toLowerCase(), c = $("#c").value;
    const rows = db.books.filter(b => (b.title + b.author).toLowerCase().includes(q) && (!c || b.category === c));
    $("#mcnt").textContent = `${rows.length} of ${db.books.length}`;
    const block = borrowBlock(u.borrowerId);
    $("#blk").innerHTML = block ? alertBox(block === "overdue" ? "bad" : "warn", block === "overdue" ? "alert" : "clock", BLOCK_MSG[block]) : "";
    $("#bk").innerHTML = rows.length ? rows.map(b => {
      const av = available(b);
      const mine = db.loans.find(l => l.bookId === b.id && l.borrowerId === u.borrowerId && isActive(l));
      const color = UQU_COLORS[db.books.indexOf(b) % UQU_COLORS.length];
      const img = bookCover(b);
      return `<div class="card book">
        <div class="cover" style="background:${color}">
          ${img ? `<img src="${esc(img)}" alt="${esc(b.title)}" onerror="this.outerHTML='<span>${esc(b.title[0])}</span>'">` : `<span>${esc(b.title[0])}</span>`}
          <small>${esc(b.category)}</small>
        </div>
        <div class="t">${esc(b.title)}</div>
        <div class="a">${esc(b.author)}</div>
        <div class="row">
          <span class="pill ${av > 0 ? "p-ok" : "p-bad"}">${av > 0 ? av + " available" : "Unavailable"}</span>
          <div style="display:flex;gap:4px">
            <button type="button" class="btn ghost small" data-read="${b.id}" title="Read book">${AI.read} Read</button>
            <button class="btn small" data-b="${b.id}" ${av < 1 || mine || block ? "disabled" : ""}${block ? ` title="${esc(BLOCK_MSG[block])}"` : ""}>${mine ? mine.status : `${AI.plus}Borrow`}</button>
          </div>
        </div>
      </div>`;
    }).join("") : `<div class="card empty">No books match your search.</div>`;

    document.querySelectorAll("[data-read]").forEach(btn => btn.onclick = () => openReader(btn.dataset.read));
    document.querySelectorAll("[data-b]").forEach(x => x.onclick = () => {
      const blk = borrowBlock(u.borrowerId);
      if (blk) { draw(); return toast(BLOCK_MSG[blk]); }
      db.loans.push({ id: uid("L"), bookId: x.dataset.b, borrowerId: u.borrowerId, requested: today(), due: "", status: "Requested" });
      save();
      draw();
      const activeCount = db.loans.filter(l => l.borrowerId === u.borrowerId && (l.status === "Requested" || l.status === "Borrowed")).length;
      const loanTab = document.querySelector('.adm-nav a[href="#/me/loans"]');
      if (loanTab) {
        let em = loanTab.querySelector("em");
        if (!em) { em = document.createElement("em"); loanTab.appendChild(em); }
        em.textContent = activeCount;
      }
      toast(borrowBlock(u.borrowerId) === "limit" ? BLOCK_MSG.limit : "Borrow request sent to the library");
    });
  };
  $("#q").oninput = draw;
  $("#c").onchange = () => { draw(); revealResults("#bk"); };
  draw();
}

function refreshMeBadge(u) {
  const a = document.querySelector('.adm-nav a[href="#/me/loans"]');
  if (!a) return;
  let em = a.querySelector("em");
  const n = myActive(u.borrowerId);
  if (!n) return em && em.remove();
  if (!em) { em = document.createElement("em"); em.title = "Active requests & loans"; a.appendChild(em); }
  em.textContent = n;
}

function meLoans(u) {
  let statusTab = "";
  const allMine = () => db.loans.filter(l => l.borrowerId === u.borrowerId).reverse();

  const stat = (n, l, icon, cls, filterVal) => `<button type="button" class="card stat ${cls}" data-lf="${filterVal}">
    <span class="stat-ic">${AI[icon]}</span><span><span class="n">${n}</span><span class="l">${l}</span></span><span class="stat-go">${AI.chev}</span></button>`;

  borrowerShell(u, "me/loans", "My loans", "Track your requests, borrowed books, and read online.", `
    <div id="mal"></div>
    <div class="stats" id="mst"></div>
    <div class="adm-tabs" id="mfs" role="tablist"></div>
    <div id="mlt"></div>`);

  const TABS = [["", "All"], ["Requested", "Requested"], ["Borrowed", "Borrowed"], ["Overdue", "Overdue"], ["Returned", "Returned"], ["Rejected", "Rejected"], ["Cancelled", "Cancelled"]];
  const match = (l, k) => !k || (k === "Overdue" ? isOverdue(l) : l.status === k);
  const byId = id => db.loans.find(l => l.id === id);

  const draw = () => {
    const list = allMine();
    const count = k => list.filter(l => match(l, k)).length;
    const od = count("Overdue"), soon = list.filter(isDueSoon).length;

    // red alert for overdue books, yellow alert for books due in 3 days or fewer
    $("#mal").innerHTML =
      (od ? alertBox("bad", "alert", `Overdue books: ${od}. Return them as soon as possible; new requests are blocked until you do.`) : "") +
      (soon ? alertBox("warn", "clock", `Due within ${SOON_DAYS} days: ${soon}. Return or renew them soon.`) : "");

    $("#mst").innerHTML =
      stat(count("Borrowed"), "Currently borrowed", "swap", "teal", "Borrowed") +
      stat(count("Requested"), "Pending requests", "clock", "warn", "Requested") +
      stat(od, "Overdue books", "alert", "bad", "Overdue") +
      stat(count("Returned"), "Returned", "check", "", "Returned");
    document.querySelectorAll("[data-lf]").forEach(x => x.onclick = () => { statusTab = x.dataset.lf; draw(); revealResults("#mlt"); });

    $("#mfs").innerHTML = TABS.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === statusTab}" class="${k === statusTab ? "on" : ""}" data-ms="${k}">${t}<i>${count(k)}</i></button>`).join("");
    document.querySelectorAll("[data-ms]").forEach(x => x.onclick = () => { statusTab = x.dataset.ms; draw(); revealResults("#mlt"); });

    const rows = list.filter(l => match(l, statusTab));
    $("#mlt").innerHTML = rows.length ? `<div class="tbl"><table>
      <tr><th>Book</th><th>Category</th><th>Requested</th><th>Due date</th><th>Status</th><th>Action</th></tr>
      ${rows.map(l => {
      const b = book(l.bookId);
      const acts = [];
      if (b) acts.push(`<button type="button" class="btn ghost small" data-read="${b.id}">${AI.read} Read</button>`);
      if (l.status === "Requested") acts.push(`<button type="button" class="btn danger small" data-cancel="${l.id}">Cancel request</button>`);
      if (l.status === "Borrowed") acts.push(canRenew(l)
        ? `<button type="button" class="btn ghost small" data-renew="${l.id}">Renew +${RENEW_DAYS} days</button>`
        : `<button type="button" class="btn ghost small" disabled title="${l.renewed ? "Already renewed once" : "Overdue books cannot be renewed"}">${l.renewed ? "Renewed" : `Renew +${RENEW_DAYS} days`}</button>`);
      return `<tr class="${rowCls(l)}">
          <td><b>${esc(b?.title || "—")}</b>${b ? `<small>${esc(b.author)}</small>` : ""}</td>
          <td>${esc(b?.category || "—")}</td>
          <td>${l.requested}</td>
          <td>${l.due || "—"}${dueNote(l)}</td>
          <td>${statusPill(l)}</td>
          <td class="actions">${acts.join("")}</td>
        </tr>`;
    }).join("")}
    </table></div>` : `<div class="card empty">No loans to show in this category.</div>`;

    document.querySelectorAll("[data-read]").forEach(btn => btn.onclick = () => openReader(btn.dataset.read));
    document.querySelectorAll("[data-cancel]").forEach(x => x.onclick = () => {
      const l = byId(x.dataset.cancel);
      if (!l || l.status !== "Requested") return;
      if (!confirm("Cancel this borrow request?")) return;
      l.status = "Cancelled"; save(); draw(); toast("Request cancelled");
    });
    document.querySelectorAll("[data-renew]").forEach(x => x.onclick = () => {
      const l = byId(x.dataset.renew);
      if (!l || !canRenew(l)) return toast("This loan cannot be renewed.");
      l.due = addDays(l.due, RENEW_DAYS); l.renewed = true;
      save(); draw(); toast(`Loan renewed until ${l.due}`);
    });
    refreshMeBadge(u);
  };
  draw();
}

// Personal details are read from the registered student, not copied into the session.
function meProfile(u) {
  const b = borrower(u.borrowerId);
  borrowerShell(u, "me/profile", "My profile", "View your personal information and manage your password.", `
    <section class="card panel profile-panel" aria-labelledby="profile-title">
      <h2 id="profile-title">Personal information</h2>
      <dl class="profile-details">
        <div><dt>Full name</dt><dd dir="auto" data-i18n-skip>${esc(b.name)}</dd></div>
        <div><dt>Student ID</dt><dd dir="ltr" data-i18n-skip>${esc(b.studentId)}</dd></div>
        <div><dt>Email</dt><dd dir="ltr" data-i18n-skip>${esc(b.email)}</dd></div>
        <div><dt>Phone</dt><dd dir="ltr" data-i18n-skip>${esc(b.phone)}</dd></div>
      </dl>
    </section>
    <section class="card panel profile-panel" aria-labelledby="password-title">
      <h2 id="password-title">Change password</h2>
      <form id="pf" class="profile-form" novalidate>
        <label for="pf-old">Current password</label>
        <input id="pf-old" name="oldPassword" type="password" autocomplete="current-password" required aria-describedby="pf-err">
        <label for="pf-new">New password</label>
        <input id="pf-new" name="newPassword" type="password" autocomplete="new-password" required aria-describedby="pf-hint pf-err">
        <p id="pf-hint" class="profile-hint">Use 8–32 characters. Allowed: <bdi dir="ltr">A-Z, 0-9, @#^&lt;&gt;~|\\/</bdi></p>
        <label for="pf-confirm">Confirm new password</label>
        <input id="pf-confirm" name="confirmPassword" type="password" autocomplete="new-password" required aria-describedby="pf-err">
        <div class="err" id="pf-err" role="alert"></div>
        <button type="submit" class="btn">Change password</button>
        <div id="pf-status" role="status"></div>
      </form>
    </section>`);
  const form = $("#pf");
  form.onsubmit = e => {
    e.preventDefault();
    $("#pf-err").textContent = "";
    $("#pf-status").textContent = "";
    const old = $("#pf-old"), next = $("#pf-new"), confirmation = $("#pf-confirm");
    const fail = (msg, field) => { $("#pf-err").textContent = msg; field.focus(); };
    const student = borrower(u.borrowerId);
    if (!student) return route();
    if ((student.password ?? DEFAULT_PASSWORD) !== old.value) return fail("Current password is incorrect.", old);
    if (!next.value.trim()) return fail("Enter a new password.", next);
    if (next.value !== confirmation.value) return fail("New passwords do not match.", confirmation);
    if (next.value.length < 8) return fail("New password must be at least 8 characters.", next);
    if (next.value.length > 32) return fail("New password must be at most 32 characters.", next);
    if (/[^A-Z0-9@#^<>~|\\\/]/.test(next.value)) return fail("New password contains disallowed characters.", next);
    const previous = student.password;
    student.password = next.value;
    if (!save()) {
      // Restore the previous password if persistent storage is unavailable.
      if (previous === undefined) delete student.password;
      else student.password = previous;
      return fail("Could not save the password. Please try again.", next);
    }
    form.reset();
    $("#pf-status").textContent = "Password changed successfully.";
  };
}

// ---------- Router ----------
const ROUTES = {
  admin: { "admin/dashboard": adminDashboard, "admin/books": adminBooks, "admin/borrowers": adminBorrowers, "admin/loans": adminLoans },
  borrower: { "me/catalog": meCatalog, "me/loans": meLoans, "me/profile": meProfile }
};
function route() {
  renderRoute(location.hash);
}
function renderRoute(hash) {
  const u = getSession();
  if (!u) return renderLogin();
  if (!Object.hasOwn(ROUTES, u.role) || (u.role === "borrower" && !borrower(u.borrowerId))) {
    setSession(null);
    return renderLogin();
  }
  if (u.role === "borrower") {
    const b = borrower(u.borrowerId);
    u.name = b.name;
    u.username = "s" + b.studentId;
  }
  const h = hash.replace(/^#\//, "");
  const r = ROUTES[u.role];
  (Object.hasOwn(r, h) ? r[h] : Object.values(r)[0])(u);
}
window.addEventListener("hashchange", route);
route();
