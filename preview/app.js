/* Static preview mirror of the real app (manual sync). */
const PREFS_KEY = "iedc_prefs_v1";

const notices = [
  { id:"n1", title:"IEDC Orientation Meeting", category:"Important", date:"10 Jun 2026", body:"Orientation for new members. Venue shared on event page.", pinned:true },
  { id:"n2", title:"Project Expo Volunteers Needed", category:"Announcement", date:"08 Jun 2026", body:"Volunteers needed for expo coordination and registration desk.", pinned:false },
  { id:"n3", title:"Workshop Certificates Published", category:"General", date:"05 Jun 2026", body:"Certificates for Design Thinking Workshop are now available.", pinned:false },
];

const importantNotice = { message: "Hackathon registration closes Friday 5:00 PM. Confirm your team at the IEDC desk.", linkLabel: "View events", link: "#events" }; // set to null to hide banner
const quotes = [
  { text: "The best way to predict the future is to create it.", by: "Peter Drucker" },
  { text: "Innovation distinguishes between a leader and a follower.", by: "Steve Jobs" },
  { text: "Make something people want.", by: "Paul Graham" },
  { text: "The secret of getting ahead is getting started.", by: "Mark Twain" },
  { text: "Ideas are easy. Implementation is hard.", by: "Guy Kawasaki" },
  { text: "It always seems impossible until it's done.", by: "Nelson Mandela" },
  { text: "Small deeds done are better than great deeds planned.", by: "Peter Marshall" },
];
function quoteForToday() {
  const d = new Date();
  const key = d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();
  return quotes[Math.abs(key) % quotes.length];
}

const events = [
  { id:"evt_001", title:"Build with AI: Hands-on Workshop", type:"Workshop", date:"20 Jun 2026, 10:00 AM", venue:"IEDC Lab", mode:"Offline", open:true, full:false, fee: 0 },
  { id:"evt_002", title:"Startup Idea Pitch Day", type:"Competition", date:"28 Jun 2026, 2:00 PM", venue:"Seminar Hall", mode:"Offline", open:true, full:false, fee: 100 },
  { id:"evt_003", title:"Design Thinking Bootcamp", type:"Workshop", date:"25 May 2026, 9:30 AM", venue:"Main Block, Room 204", mode:"Offline", open:false, full:false, fee: 0 },
];

const games = [
  { key:"founder-quiz", title:"Founder Quiz", description:"Test your startup basics in 2 minutes.", status:"coming_soon", icon:"?" },
  { key:"idea-puzzle", title:"Idea Puzzle", description:"Match problems to the right solutions.", status:"coming_soon", icon:"[]" },
];

const content = document.getElementById("content");
const menuBtn = document.getElementById("menu-btn");
const menu = document.getElementById("main-menu");
const menuIcon = document.getElementById("menu-icon");
const tabs = Array.from(document.querySelectorAll(".tab[data-route]"));
const loginLink = document.getElementById("login-link");
const authMenuLabel = document.getElementById("auth-menu-label");
const authMenuIcon = document.getElementById("auth-menu-icon");

const defaultPrefs = {
  theme: "system",
  textSize: "m",
  highContrast: false,
  reduceMotion: false,
  colorBlind: false,
  boldText: false,
  notifications: { master:false, newNotices:false, newEvents:false, eventReminders:false, eventChanges:false, certificateReady:false, ideaStatusUpdates:false, quietHours:false },
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...defaultPrefs, notifications:{...defaultPrefs.notifications} };
    const parsed = JSON.parse(raw);
    return { ...defaultPrefs, ...parsed, notifications:{...defaultPrefs.notifications, ...(parsed.notifications||{})} };
  } catch { return { ...defaultPrefs, notifications:{...defaultPrefs.notifications} }; }
}
function savePrefs(p) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch {} }
function resolvedTheme(theme) {
  if (theme === "light" || theme === "dark") return theme;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function applyPrefs(p) {
  const root = document.documentElement;
  const t = resolvedTheme(p.theme);
  root.dataset.theme = t;
  root.dataset.themePreference = p.theme;
  root.dataset.textSize = p.textSize;
  root.dataset.highContrast = String(!!p.highContrast);
  root.dataset.reduceMotion = String(!!p.reduceMotion);
  root.dataset.colorBlind = String(!!p.colorBlind);
  root.dataset.boldText = String(!!p.boldText);
}
let prefs = loadPrefs();
applyPrefs(prefs);
if (window.matchMedia) {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (prefs.theme === "system") applyPrefs(prefs); });
}

function isSignedIn() { return localStorage.getItem("iedc_signed_out") !== "1"; }
function setSignedIn(v) { localStorage.setItem("iedc_signed_out", v ? "0" : "1"); syncAuthUi(); }
function syncAuthUi() {
  const signedIn = isSignedIn();
  loginLink.textContent = signedIn ? "Hi, Student" : "Login";
  authMenuLabel.textContent = signedIn ? "Sign out" : "Sign in";
  authMenuIcon.innerHTML = signedIn
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/></svg>';
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function regState(id) {
  try { return localStorage.getItem("iedc_reg_" + id) === "1"; } catch { return false; }
}
function setRegState(id, v) {
  try { localStorage.setItem("iedc_reg_" + id, v ? "1" : "0"); } catch {}
}
function regPending(id) { try { return localStorage.getItem("iedc_reg_pending_" + id) === "1"; } catch { return false; } }
function setRegPending(id, v) { try { localStorage.setItem("iedc_reg_pending_" + id, v ? "1":"0"); } catch {} }

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2400);
}

function renderHome() {
  const signedIn = isSignedIn();
  const q = quoteForToday();
  return `
    ${importantNotice && importantNotice.message ? `
    <section class="important-banner card" aria-label="Important notice">
      <div class="important-dot">!</div>
      <div style="min-width:0;flex:1;">
        <p class="important-kicker">Important notice</p>
        <p class="important-msg">${esc(importantNotice.message)}</p>
        ${importantNotice.link ? `<p style="margin:6px 0 0;"><a class="accent" href="${esc(importantNotice.link)}">${esc(importantNotice.linkLabel || "Read more")} &rarr;</a></p>` : ""}
      </div>
    </section>` : ""}

    <section class="card hero">
      <p class="eyebrow muted">IEDC TEC CONNECT</p>
      <h1 class="hero-title">Innovate. Build. Participate.</h1>
      <p class="muted hero-copy">Official app of the IEDC cell at Thejus Engineering College — announcements, events, registrations, certificates, and student resources.</p>
      <div class="row" style="margin-top:16px;">
        <a class="btn btn-primary" href="#events" data-route="events">Explore Events</a>
        <span class="muted" style="font-size:12px;">Open to all students</span>
      </div>
    </section>

    ${signedIn ? `
    <section class="card section">
      <div class="section-head"><div><h2 class="section-title">Your status</h2><p class="muted section-desc">Quick view (signed in).</p></div></div>
      <div class="status-grid">
        <a class="status-card" href="#events" data-route="events"><div class="status-value">1</div><div class="muted status-label">Upcoming registrations</div></a>
        <a class="status-card" href="#certificates" data-route="certificates"><div class="status-value">0</div><div class="muted status-label">Certificates available</div></a>
      </div>
    </section>` : ""}

    <section class="card section">
      <div class="section-head">
        <div><p class="eyebrow muted">EXPLORE</p><h2 class="section-title">Sections</h2><p class="muted section-desc">Jump to what you need.</p></div>
      </div>
      <div class="grid">
        <a class="tile" href="#notices" data-route="notices"><div class="tile-title">Notices <span class="muted">&rarr;</span></div><p class="muted tile-desc">Announcements and important updates.</p></a>
        <a class="tile" href="#events" data-route="events"><div class="tile-title">Events <span class="muted">&rarr;</span></div><p class="muted tile-desc">Workshops, hackathons, talks and more.</p></a>
        <a class="tile" href="#gallery" data-route="gallery"><div class="tile-title">Gallery <span class="muted">&rarr;</span></div><p class="muted tile-desc">Photos from IEDC activities.</p></a>
        <a class="tile" href="#team" data-route="team"><div class="tile-title">Team <span class="muted">&rarr;</span></div><p class="muted tile-desc">The people behind IEDC.</p></a>
      </div>
    </section>

    <section class="split">
      <div class="card section">
        <div class="section-head"><h2 class="section-title">Latest Notices</h2><a class="muted link" href="#notices" data-route="notices">View all</a></div>
        <div class="list">
          ${notices.slice(0,3).map(n => `
            <article class="list-item">
              <div class="row space"><span class="pill">${esc(n.category)}</span>${n.pinned?'<span class="pill pin">Pinned</span>':''}</div>
              <div class="item-title">${esc(n.title)}</div>
              <div class="muted item-meta">${esc(n.date)}</div>
            </article>`).join("")}
        </div>
      </div>
      <div class="card section">
        <div class="section-head"><h2 class="section-title">Upcoming Events</h2><a class="muted link" href="#events" data-route="events">View all</a></div>
        <div class="list">
          ${events.filter(e=>e.open).slice(0,3).map(renderEventCard).join("")}
        </div>
      </div>
    </section>

    <section class="quote-block" aria-label="Quote of the day">
      <p class="quote-text">“${esc(q.text)}”</p>
      <p class="muted quote-by">— ${esc(q.by)}</p>
    </section>
  `;
}

function renderEventCard(e) {
  const registered = regState(e.id);
  const pending = regPending(e.id);
  const closed = !e.open;
  const full = !!e.full;
  let action = "";
  if (registered) {
    action = `<span class="badge ${pending ? "warn" : "ok"}">${pending ? "Payment pending" : "Registered"}</span> <button class="btn btn-ghost small" data-cancel-reg="${esc(e.id)}">Cancel</button>`;
  } else if (closed || full) {
    action = `<button class="btn small" disabled>${full ? "Full" : "Closed"}</button>`;
  } else {
    action = `<button class="btn btn-primary small" data-register="${esc(e.id)}">Register</button>`;
  }
  return `
    <article class="list-item" id="event-${esc(e.id)}">
      <div class="row space">
        <span class="eyebrow muted">${esc(e.type.toUpperCase())}</span>
        <div class="row" style="gap:6px;">
          <span class="pill">${e.fee > 0 ? "₹" + e.fee : "Free"}</span>
          <span class="badge ${e.open ? "ok":"muted-badge"}">${e.open ? "Open":"Closed"}</span>
        </div>
      </div>
      <div class="item-title">${esc(e.title)}</div>
      <div class="muted item-meta">${esc(e.date)}</div>
      <div class="muted item-meta">${esc(e.venue)} · ${esc(e.mode)}</div>
      <div class="row space" style="margin-top:10px;">
        <a class="link accent" href="#events" data-route="events">View details</a>
        <div class="row">${action}</div>
      </div>
    </article>`;
}

function renderEvents() {
  return `
    <section class="card section hero">
      <p class="eyebrow muted">IEDC EVENTS</p>
      <h1 class="page-title">Events</h1>
      <p class="muted hero-copy">Upcoming workshops, hackathons and more. Register directly from an event card (one tap). Free events confirm immediately; paid events are marked payment-pending (no online payment yet).</p>
    </section>
    <section class="list">
      ${events.map(renderEventCard).join("")}
    </section>`;
}

function renderProfile() {
  const signedIn = isSignedIn();
  if (!signedIn) {
    return `
      <section class="card section hero">
        <p class="eyebrow muted">ACCOUNT</p>
        <h1 class="page-title">Sign in</h1>
        <p class="muted hero-copy">Sign in to IEDC TEC CONNECT to register for events, manage your profile, and track your ideas.</p>
        <div class="row" style="margin-top:16px;">
          <button class="btn btn-primary" id="sign-in-btn">Continue</button>
          <a class="btn" href="#home" data-route="home">Back to home</a>
        </div>
        <p class="muted" style="font-size:12px;margin-top:14px;">Preview sign-in (real app uses IEDC/college auth; TODO T2/T0).</p>
      </section>`;
  }
  const name = localStorage.getItem("iedc_name") || "Student Name";
  const college = localStorage.getItem("iedc_college") || "Thejus Engineering College";
  const semester = localStorage.getItem("iedc_semester") || "S6";
  const phone = localStorage.getItem("iedc_phone") || "";
  const email = localStorage.getItem("iedc_email") || "student@thejusengg.ac.in";
  const photo = localStorage.getItem("iedc_photo") || "";
  return `
    <section class="card section hero">
      <p class="eyebrow muted">ACCOUNT</p>
      <h1 class="page-title">Profile</h1>
      <p class="muted hero-copy">Manage your details. Your post is assigned by IEDC and shown as a badge.</p>
    </section>
    <section class="card section">
      <div class="row" style="gap:16px; align-items:center;">
        <div class="avatar" aria-label="Profile photo">
          ${photo ? `<img src="${photo}" alt="Profile photo" />` : `<span>${esc(name.trim().charAt(0).toUpperCase() || "U")}</span>`}
        </div>
        <div style="flex:1;">
          <div class="row" style="gap:8px; align-items:center;"><div style="font-size:20px;font-weight:700;">${esc(name)}</div><span class="pill accent-pill">Student</span></div>
          <div class="muted" style="font-size:14px;margin-top:4px;">${esc(email)}</div>
          <div style="margin-top:10px;">
            <label class="btn small" style="cursor:pointer;">
              ${photo ? "Change photo" : "Upload photo"}
              <input id="photo-input" type="file" accept="image/png,image/jpeg,image/webp" style="display:none;" />
            </label>
            <span class="muted" style="font-size:12px;margin-left:8px;">JPG/PNG/WebP, max 2 MB.</span>
          </div>
        </div>
      </div>
    </section>
    <section class="card section">
      <h2 class="section-title">Personal details</h2>
      <p class="muted section-desc">Photo, name, college, semester and phone are editable. Email and post are display-only.</p>
      <p class="muted" style="font-size:12px;margin:6px 0 0;">Your phone number and email ID are visible only to you and IEDC admins (Student Lead / Faculty Coordinator), not to other students.</p>
      <form id="profile-form" style="display:grid;gap:12px;margin-top:14px;">
        <label class="field"><span>Full name</span><input class="input" name="name" value="${esc(name)}" /></label>
        <label class="field"><span>College</span><input class="input" name="college" value="${esc(college)}" /></label>
        <label class="field"><span>Semester</span><input class="input" name="semester" value="${esc(semester)}" /></label>
        <label class="field"><span>Phone number</span><input class="input" name="phone" value="${esc(phone)}" placeholder="10-digit mobile number" inputmode="tel" /><span class="muted" style="font-size:12px;">Indian mobile number (10 digits, optional +91).</span></label>
        <label class="field"><span>Email ID</span><input class="input" value="${esc(email)}" disabled /><span class="muted" style="font-size:12px;">From your sign-in account (read-only).</span></label>
        <label class="field"><span>Post / role</span><input class="input" value="Student" disabled /><span class="muted" style="font-size:12px;">Assigned by IEDC. Contact an admin to change.</span></label>
        <div class="row"><button class="btn btn-primary" type="submit">Save changes</button><a class="btn" href="#settings" data-route="settings">Settings</a></div>
      </form>
    </section>`;
}

function renderSettings() {
  const p = prefs;
  const n = p.notifications;
  const chk = (key, label, hint, checked, action) => `
    <div class="setting-row">
      <div style="flex:1;min-width:180px;"><div class="setting-label">${label}</div>${hint?`<div class="muted" style="font-size:12px;margin-top:3px;">${hint}</div>`:""}</div>
      <button class="switch ${checked?"on":""}" role="switch" aria-checked="${checked}" data-setting="${action}" aria-label="${label}"><span class="knob"></span></button>
    </div>`;
  const seg = (label, hint, name, options, current) => `
    <div class="setting-row">
      <div style="flex:1;min-width:180px;"><div class="setting-label">${label}</div>${hint?`<div class="muted" style="font-size:12px;margin-top:3px;">${hint}</div>`:""}</div>
      <div class="seg">
        ${options.map(o=>`<button type="button" class="seg-btn ${current===o.value?"active":""}" data-pref="${name}" data-value="${o.value}">${o.label}</button>`).join("")}
      </div>
    </div>`;
  return `
    <section class="card section hero">
      <p class="eyebrow muted">ACCOUNT</p>
      <h1 class="page-title">Settings</h1>
      <p class="muted hero-copy">Manage appearance, accessibility, notifications and your account. Saved on this device (TODO: sync to server when signed in).</p>
    </section>

    <section class="card section">
      <h2 class="section-title">Appearance</h2>
      <p class="muted section-desc">Choose how IEDC TEC CONNECT looks.</p>
      ${seg("Theme","System follows your device setting.","theme",[["light","Light"],["dark","Dark"],["system","System"]].map(([value,label])=>({value,label})), p.theme)}
      ${seg("Text size","Adjust text size across the app.","textSize",[["s","S"],["m","M"],["l","L"]].map(([value,label])=>({value,label})), p.textSize)}
      ${chk("highContrast","High contrast","Increase contrast for text and surfaces.", p.highContrast, "highContrast")}
    </section>

    <section class="card section">
      <h2 class="section-title">Accessibility</h2>
      <p class="muted section-desc">Make the app easier to read and use.</p>
      ${chk("boldText","Bold text","Use heavier text weight across the app.", p.boldText, "boldText")}
      ${chk("reduceMotion","Reduce motion","Minimize animations and transitions.", p.reduceMotion, "reduceMotion")}
      ${chk("colorBlind","Colour-blind-friendly status colours","Use blue/orange/purple status cues instead of green/red.", p.colorBlind, "colorBlind")}
    </section>

    <section class="card section">
      <h2 class="section-title">Notifications</h2>
      <p class="muted section-desc">Push alerts and in-app banners (no notification inbox). You choose per type.</p>
      ${chk("master","Master notifications","Turn all notifications on or off.", !!n.master, "notif:master")}
      <div class="muted" style="font-size:12px;margin:10px 0 6px;">Per-type (enable = push + in-app in this preview; full delivery/timing options in the real app):</div>
      ${chk("nEvents","New events","When a new event is published.", !!n.newEvents, "notif:newEvents")}
      ${chk("nRem","Reminders for events I registered for","Timing in real app: 1 day / 1 hour / both.", !!n.eventReminders, "notif:eventReminders")}
      ${chk("nChanges","Changes to events I registered for","Time, venue, or cancellation changes.", !!n.eventChanges, "notif:eventChanges")}
      ${chk("nNotices","Notice board","All notices or pinned only (configurable in real app).", !!n.newNotices, "notif:newNotices")}
      ${chk("nCerts","Certificate ready","When a certificate is available.", !!n.certificateReady, "notif:certificateReady")}
      ${chk("nIdeas","Idea status updates","When your Idea Bin submission status changes.", !!n.ideaStatusUpdates, "notif:ideaStatusUpdates")}
      ${chk("nQuiet","Quiet hours","Silence sound and vibration (default 22:00–07:00, configurable in real app).", !!n.quietHours, "notif:quietHours")}
      <p class="muted" style="margin:10px 0 0; font-size:12px; line-height:1.6;">iPhone/iPad: install IEDC TEC CONNECT to the Home Screen to enable web push. Settings sync to your account when signed in (local fallback when signed out).</p>
    </section>

    <section class="card section">
      <h2 class="section-title">Account</h2>
      <p class="muted section-desc">Manage your account.</p>
      <div style="display:grid;gap:10px;margin-top:10px;">
        <a class="btn row space" href="#profile" data-route="profile"><span>Edit profile</span><span class="muted">&rarr;</span></a>
        <button class="btn row space" id="settings-signout" type="button"><span>Sign out</span><span class="muted">&rarr;</span></button>
      </div>
      <div style="border-top:1px solid var(--border);padding-top:12px;margin-top:14px;">
        <div style="font-size:14px;font-weight:600;color:var(--danger);margin-bottom:8px;">Danger zone</div>
        <button class="btn btn-danger" id="delete-account-btn" type="button">Delete account</button>
        <p class="muted" style="font-size:12px;margin-top:8px;">Confirmation required in real app. TODO: server-side deletion endpoint.</p>
      </div>
    </section>

    <section class="card section">
      <h2 class="section-title">About</h2>
      <p class="muted section-desc">App info and support.</p>
      <div class="setting-row"><div class="setting-label">App name</div><div class="muted">IEDC TEC CONNECT</div></div>
      <div class="setting-row"><div class="setting-label">App version</div><div class="muted">0.1.0 (preview)</div></div>
      <div class="setting-row"><div class="setting-label">IEDC contact</div><div><a class="accent" href="mailto:iedc@thejusengg.ac.in">iedc@thejusengg.ac.in</a></div></div>
      <div class="setting-row"><div class="setting-label">Terms &amp; privacy</div><div class="muted">TODO: add links</div></div>
      <div class="row" style="margin-top:14px;">
        <a class="btn" href="mailto:iedc@thejusengg.ac.in?subject=IEDC%20TEC%20CONNECT%20feedback">Send feedback</a>
        <button class="btn btn-ghost" id="reset-prefs" type="button">Reset preferences</button>
      </div>
    </section>`;
}
function renderGames() {
  return `
    <section class="card section hero">
      <p class="eyebrow muted">PLAY &amp; LEARN</p>
      <h1 class="page-title">Game Center</h1>
      <p class="muted hero-copy">Quick games and challenges for the IEDC community. Config-driven entries (like a games hub) so new games can be added later.</p>
    </section>
    <section class="grid">
      ${games.map(g => `
        <article class="card section">
          <div class="row space">
            <div class="game-icon" aria-hidden="true">${g.icon}</div>
            <span class="badge muted-badge">Coming soon</span>
          </div>
          <h2 class="section-title" style="margin-top:14px;">${esc(g.title)}</h2>
          <p class="muted section-desc">${esc(g.description)}</p>
        </article>`).join("")}
    </section>
    <section class="card section"><p class="muted" style="margin:0;font-size:13px;">Want to suggest a game? Drop it in the <a class="accent" href="#ideas" data-route="ideas">Idea Bin</a>.</p></section>`;
}

function loadIdeas() {
  try { return JSON.parse(localStorage.getItem("iedc_ideas") || "[]"); } catch { return []; }
}
function saveIdeas(list) { try { localStorage.setItem("iedc_ideas", JSON.stringify(list)); } catch {} }

function renderIdeas() {
  const ideas = loadIdeas();
  return `
    <section class="card section hero">
      <p class="eyebrow muted">IEDC IDEA BIN</p>
      <h1 class="page-title">Idea Bin</h1>
      <p class="muted hero-copy">Share an idea with the IEDC team. Submits to POST /api/ideas in the real app and lists your submissions from GET /api/ideas/mine.</p>
    </section>
    <section class="card section">
      <h2 class="section-title">Submit an idea</h2>
      <form id="idea-form" style="display:grid;gap:12px;margin-top:14px;">
        <label class="field"><span>Title</span><input class="input" name="title" placeholder="e.g. Campus waste-to-compost system" required minlength="3" /></label>
        <label class="field"><span>Description</span><textarea class="input textarea" name="description" placeholder="What problem does it solve? Who is it for?" required minlength="10"></textarea></label>
        <div class="row"><button class="btn btn-primary" type="submit">Submit idea</button><span class="muted" style="font-size:12px;">Status starts as "New".</span></div>
      </form>
    </section>
    <section class="card section">
      <div class="row space"><h2 class="section-title">Your submissions</h2><span class="muted" style="font-size:13px;">${ideas.length} item(s)</span></div>
      <div class="list" style="margin-top:12px;">
        ${ideas.length === 0 ? `<div class="empty"><div style="font-weight:600;">No ideas yet</div><div class="muted" style="font-size:14px;margin-top:6px;">Your submitted ideas will appear here with their status.</div></div>` :
          ideas.map(i => `
            <article class="list-item">
              <div class="row space"><div class="item-title">${esc(i.title)}</div><span class="badge ${i.status==="accepted"?"ok":i.status==="declined"?"danger":"muted-badge"}">${esc(i.status||"new")}</span></div>
              <p class="muted" style="margin:6px 0 0;font-size:14px;line-height:1.6;">${esc(i.description)}</p>
              <div class="muted item-meta" style="margin-top:8px;">Submitted ${esc(i.createdAt)}</div>
            </article>`).join("")}
      </div>
    </section>`;
}

function renderSimple(title, body) {
  return `<section class="card section hero"><p class="eyebrow muted">IEDC</p><h1 class="page-title">${esc(title)}</h1><p class="muted hero-copy">${body}</p></section>`;
}

const routes = {
  home: renderHome,
  events: renderEvents,
  profile: renderProfile,
  settings: renderSettings,
  games: renderGames,
  ideas: renderIdeas,
  notices: () => renderSimple("Notices", "Announcements and important updates. (Preview placeholder — real app lists notices from /api/notices.)"),
  gallery: () => renderSimple("Gallery", "Photos from IEDC activities. (Preview placeholder.)"),
  team: () => renderSimple("Team", "The people behind IEDC. (Preview placeholder.)"),
  certificates: () => renderSimple("Certificates", "Your certificates will appear here. (Preview placeholder.)"),
  btech: () => renderSimple("B.Tech", "B.Tech resources and info. (Preview placeholder.)"),
  contacts: () => renderSimple("Contact", "Contact the IEDC team. (Preview placeholder.)"),
  "my-events": () => renderSimple("My Registered Events", "Your registered events appear here. (Preview placeholder.)"),
};

function getRoute() {
  const hash = (window.location.hash || "#home").slice(1);
  return routes[hash] ? hash : "home";
}

function render() {
  const route = getRoute();
  content.innerHTML = routes[route]();
  tabs.forEach(t => {
    const active = t.dataset.route === route;
    t.classList.toggle("active", active);
    if (active) t.setAttribute("aria-current","page"); else t.removeAttribute("aria-current");
  });
  bindRouteHandlers();
  syncAuthUi();
}

function bindRouteHandlers() {
  // Register buttons
  content.querySelectorAll("[data-register]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-register");
      if (!isSignedIn()) { toast("Please sign in to register."); window.location.hash = "#profile"; return; }
      btn.disabled = true; btn.textContent = "Registering...";
      setTimeout(() => {
        const ev = events.find(x => x.id === id);
        setRegState(id, true);
        setRegPending(id, !!(ev && ev.fee > 0));
        toast(ev && ev.fee > 0 ? "Spot reserved. Payment pending (no online payment yet)." : "Registered successfully.");
        render();
      }, 350);
    });
  });
  content.querySelectorAll("[data-cancel-reg]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-cancel-reg");
      setRegState(id, false); setRegPending(id, false); toast("Registration cancelled."); render();
    });
  });

  const signInBtn = document.getElementById("sign-in-btn");
  if (signInBtn) signInBtn.addEventListener("click", () => { setSignedIn(true); toast("Signed in (preview)."); render(); });

  const signOutBtn = document.getElementById("settings-signout");
  if (signOutBtn) signOutBtn.addEventListener("click", () => { setSignedIn(false); toast("Signed out."); window.location.hash = "#profile"; });

  const delBtn = document.getElementById("delete-account-btn");
  if (delBtn) delBtn.addEventListener("click", () => {
    if (confirm("Delete your account? This cannot be undone. (Preview: local state only)")) { setSignedIn(false); toast("Account deletion requested (TODO server)."); window.location.hash = "#home"; }
  });

  const resetBtn = document.getElementById("reset-prefs");
  if (resetBtn) resetBtn.addEventListener("click", () => { prefs = { ...defaultPrefs, notifications:{...defaultPrefs.notifications} }; savePrefs(prefs); applyPrefs(prefs); toast("Preferences reset."); render(); });

  content.querySelectorAll("[data-pref]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-pref");
      const value = btn.getAttribute("data-value");
      prefs = { ...prefs, [key]: value };
      savePrefs(prefs); applyPrefs(prefs); render();
    });
  });
  content.querySelectorAll("[data-setting]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-setting");
      if (key.startsWith("notif:")) {
        const n = key.split(":")[1];
        prefs = { ...prefs, notifications: { ...prefs.notifications, [n]: !prefs.notifications[n] } };
      } else {
        prefs = { ...prefs, [key]: !prefs[key] };
      }
      savePrefs(prefs); applyPrefs(prefs); render();
    });
  });

  const profileForm = document.getElementById("profile-form");
  if (profileForm) profileForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(profileForm);
    localStorage.setItem("iedc_name", String(fd.get("name")||"").trim() || "Student Name");
    localStorage.setItem("iedc_college", String(fd.get("college")||"").trim());
    localStorage.setItem("iedc_semester", String(fd.get("semester")||"").trim());
    localStorage.setItem("iedc_phone", String(fd.get("phone")||"").trim());
    toast("Profile updated."); render();
  });

  const photoInput = document.getElementById("photo-input");
  if (photoInput) photoInput.addEventListener("change", () => {
    const file = photoInput.files && photoInput.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast("Photo is too large (max 2 MB)."); return; }
    const reader = new FileReader();
    reader.onload = () => { try { localStorage.setItem("iedc_photo", String(reader.result)); toast("Photo updated."); render(); } catch { toast("Could not save photo."); } };
    reader.readAsDataURL(file);
  });

  const ideaForm = document.getElementById("idea-form");
  if (ideaForm) ideaForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!isSignedIn()) { toast("Please sign in to submit an idea."); window.location.hash = "#profile"; return; }
    const fd = new FormData(ideaForm);
    const title = String(fd.get("title")||"").trim();
    const description = String(fd.get("description")||"").trim();
    if (title.length < 3 || description.length < 10) { toast("Please fill in title and description."); return; }
    const list = loadIdeas();
    list.unshift({ id: "idea_" + Date.now(), title, description, status: "new", createdAt: new Date().toLocaleString() });
    saveIdeas(list);
    toast("Idea submitted. Thank you!");
    render();
  });
}

// Menu
function openMenu() { menu.hidden = false; menuBtn.setAttribute("aria-expanded","true"); menuBtn.setAttribute("aria-label","Close menu"); menuIcon.innerHTML = '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>'; }
function closeMenu() { menu.hidden = true; menuBtn.setAttribute("aria-expanded","false"); menuBtn.setAttribute("aria-label","Open menu"); menuIcon.innerHTML = '<path d="M4 7h16"></path><path d="M4 12h16"></path><path d="M4 17h16"></path>'; }

menuBtn.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden ? openMenu() : closeMenu(); });
document.addEventListener("mousedown", (e) => { if (!menu.hidden && !menu.contains(e.target) && !menuBtn.contains(e.target)) closeMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { closeMenu(); menuBtn.focus(); } });
window.addEventListener("hashchange", () => { closeMenu(); render(); });

menu.addEventListener("click", (e) => {
  const item = e.target.closest("[data-menu-action]");
  if (!item) return;
  const action = item.getAttribute("data-menu-action");
  closeMenu();
  if (action === "auth") {
    if (isSignedIn()) { setSignedIn(false); toast("Signed out."); window.location.hash = "#profile"; }
    else { window.location.hash = "#profile"; }
    return;
  }
  const map = { games: "#games", ideas: "#ideas", settings: "#settings", "my-events": "#my-events", certificates: "#certificates" };
  if (map[action]) window.location.hash = map[action];
});

syncAuthUi();
render();
