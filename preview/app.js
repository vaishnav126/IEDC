/* Static preview mirror of the real app (manual sync). */
const PREFS_KEY = "iedc_prefs_v1";
const notices = [
  { id:"n1", title:"IEDC Orientation Meeting", category:"Important", date:"10 Jun 2026", body:"Orientation for new members. Venue details will be shared on the event page. Bring your ideas and questions.", pinned:true },
  { id:"n2", title:"Project Expo Volunteers Needed", category:"Announcement", date:"08 Jun 2026", body:"Volunteers needed for expo coordination and registration desk. Contact the student lead if interested.", pinned:false },
  { id:"n3", title:"Workshop Certificates Published", category:"General", date:"05 Jun 2026", body:"Certificates for Design Thinking Workshop are now available. Check the Certificates section after sign-in.", pinned:false },
];
const importantNotice = { message: "Hackathon registration closes Friday 5:00 PM. Confirm your team at the IEDC desk.", linkLabel: "View events", link: "#events" };
const quotes = [
  { text: "The best way to predict the future is to create it.", by: "Peter Drucker" },
  { text: "Innovation distinguishes between a leader and a follower.", by: "Steve Jobs" },
  { text: "Make something people want.", by: "Paul Graham" },
  { text: "The secret of getting ahead is getting started.", by: "Mark Twain" },
  { text: "Ideas are easy. Implementation is hard.", by: "Guy Kawasaki" },
  { text: "It always seems impossible until it's done.", by: "Nelson Mandela" },
  { text: "Small deeds done are better than great deeds planned.", by: "Peter Marshall" },
];
function quoteForToday(){ const d=new Date(); const key=d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate(); return quotes[Math.abs(key)%quotes.length]; }
const events = [
  { id:"evt_001", title:"Build with AI: Hands-on Workshop", type:"Workshop", date:"20 Jun 2026, 10:00 AM", dateIso:"2026-06-20T10:00:00+05:30", endIso:"2026-06-20T13:00:00+05:30", venue:"IEDC Lab", mode:"Offline", open:true, full:false, fee: 0, description:"Hands-on workshop on building with AI tools for student projects." },
  { id:"evt_002", title:"Startup Idea Pitch Day", type:"Competition", date:"28 Jun 2026, 2:00 PM", dateIso:"2026-06-28T14:00:00+05:30", endIso:"2026-06-28T17:00:00+05:30", venue:"Seminar Hall", mode:"Offline", open:true, full:false, fee: 100, description:"Pitch your startup idea to mentors and get feedback." },
  { id:"evt_003", title:"Design Thinking Bootcamp", type:"Workshop", date:"25 May 2026, 9:30 AM", dateIso:"2026-05-25T09:30:00+05:30", endIso:"2026-05-25T12:30:00+05:30", venue:"Main Block, Room 204", mode:"Offline", open:false, full:false, fee: 0, description:"A practical bootcamp on design thinking and prototyping." },
];
const games = [
  { key:"word-guess", title:"Word Guess", description:"Guess the 5-letter word in 6 tries. New puzzle daily.", status:"available", daily:true, icon:"T", route:"word-guess" },
  { key:"mini-sudoku", title:"Mini Sudoku", description:"Fill the 6×6 grid. A fresh daily puzzle.", status:"available", daily:true, icon:"#", route:"mini-sudoku" },
  { key:"number-merge", title:"Number Merge", description:"Slide and merge tiles to reach a bigger number.", status:"available", icon:"+", route:"number-merge" },
  { key:"memory-match", title:"Memory Match", description:"Flip cards and find matching pairs.", status:"available", icon:"M", route:"memory-match" },
  { key:"logic-gates", title:"Logic Gates", description:"Flip inputs, light the bulb. Learn gates hands-on.", status:"available", icon:"&", route:"logic-gates" },
  { key:"tech-quiz", title:"Startup & Tech Quiz", description:"10 quick questions on startups, electronics and tech.", status:"available", icon:"Q", route:"tech-quiz" },
  { key:"logic-grid", title:"Logic Grid", description:"Quick logic puzzles to warm up your brain.", status:"coming_soon", icon:"[]" },
  { key:"word-sprint", title:"Word Sprint", description:"Build words against the clock.", status:"coming_soon", icon:"W" },
  { key:"number-dash", title:"Number Dash", description:"Fast mental math challenges.", status:"coming_soon", icon:"N" },
];
const GAME_CONFIG_KEY = "iedc_preview_game_config_v1";
const LB_PREF_KEY = "iedc_show_on_leaderboard";
function getDateKeyIST(date = new Date()){ const d = new Date(date.getTime() + 330 * 60000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}`; }
function loadGameConfig(){ try { const raw = localStorage.getItem(GAME_CONFIG_KEY); return raw ? JSON.parse(raw) : {}; } catch { return {}; } }
function saveGameConfig(cfg){ try { localStorage.setItem(GAME_CONFIG_KEY, JSON.stringify(cfg)); } catch {} }
function isGameEnabled(key){ const cfg = loadGameConfig(); return cfg[key] !== false; }
function getShowOnLeaderboard(){ try { return localStorage.getItem(LB_PREF_KEY) !== "0"; } catch { return true; } }
function setShowOnLeaderboard(v){ try { localStorage.setItem(LB_PREF_KEY, v ? "1" : "0"); } catch {} }
function loadGamesStore(){ try { const raw = JSON.parse(localStorage.getItem("iedc_games_v1") || "null"); if (raw && raw.version === 1 && raw.games) return raw; } catch {} return { version: 1, games: {} }; }
function saveGamesStore(s){ try { localStorage.setItem("iedc_games_v1", JSON.stringify(s)); } catch {} }
function displayNameForPreview(name){ const parts = String(name || "").trim().split(/\s+/).filter(Boolean); if (!parts.length) return "Student"; return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0]; }
function recordPreviewResult(gameId, { won, score, timeMs, daily }){
  const dk = getDateKeyIST();
  const store = loadGamesStore();
  const prev = store.games[gameId] || { stats: { played: 0, wins: 0, currentStreak: 0, bestStreak: 0 } };
  const st = { played: 0, wins: 0, currentStreak: 0, bestStreak: 0, ...(prev.stats || {}) };
  st.played += 1;
  if (won) st.wins += 1;
  st.lastPlayedDate = dk;
  if (typeof score === "number" && Number.isFinite(score)) {
    if (gameId === "word-guess") st.bestScore = st.bestScore == null ? score : Math.min(st.bestScore, score);
    else st.bestScore = st.bestScore == null ? score : Math.max(st.bestScore, score);
  }
  if (typeof timeMs === "number" && timeMs > 0) st.bestTimeMs = st.bestTimeMs == null ? timeMs : Math.min(st.bestTimeMs, timeMs);
  if (daily) {
    if (won) {
      if (st.lastWinDate !== dk) {
        const y = new Date(Date.now() + 330 * 60000 - 86400000);
        const yKey = `${y.getUTCFullYear()}-${String(y.getUTCMonth()+1).padStart(2,"0")}-${String(y.getUTCDate()).padStart(2,"0")}`;
        st.currentStreak = st.lastWinDate === yKey ? (st.currentStreak || 0) + 1 : 1;
      }
      st.lastWinDate = dk;
      st.bestStreak = Math.max(st.bestStreak || 0, st.currentStreak);
    } else if (st.lastWinDate !== dk) {
      st.currentStreak = 0;
    }
  }
  store.games[gameId] = { ...prev, stats: st };
  saveGamesStore(store);
  return st;
}
function fmtLbValue(gameId, e){
  if (gameId === "mini-sudoku") return e.timeMs ? `${Math.round(e.timeMs/1000)}s` : "-";
  if (gameId === "memory-match") return e.timeMs ? `${Math.round(e.timeMs/1000)}s / ${e.moves ?? "-"} moves` : "-";
  if (gameId === "word-guess") return e.attempts ? `${e.attempts}/6` : (e.score ? `${e.score}/6` : "-");
  return typeof e.score === "number" ? String(e.score) : "-";
}
function getPreviewResetKey(gameId){ return `iedc_preview_lb_reset_${gameId}`; }
function getPreviewLeaderboard(gameId, period){
  if (localStorage.getItem(getPreviewResetKey(gameId)) === "1") return { entries: [], me: null };
  const sample = [
    { name: "Ananya R.", semester: "S6", wg: 2, sud: 78000, nm: 16480, mm: [22000, 9], lg: 20, tq: 10 },
    { name: "Rahul M.", semester: "S4", wg: 3, sud: 94000, nm: 12160, mm: [27000, 11], lg: 20, tq: 9 },
    { name: "Meera K.", semester: "S8", wg: 3, sud: 112000, nm: 8420, mm: [31000, 12], lg: 18, tq: 9 },
    { name: "Arjun S.", semester: "S2", wg: 4, sud: 128000, nm: 5280, mm: [38000, 14], lg: 15, tq: 8 },
    { name: "Anonymous", semester: undefined, wg: 5, sud: 149000, nm: 3120, mm: [44000, 16], lg: 12, tq: 7 },
  ];
  const periodFactor = period === "daily" ? 0.6 : period === "weekly" ? 0.85 : 1;
  const rows = sample.slice(0, period === "daily" ? 3 : period === "weekly" ? 4 : 5).map((u) => {
    if (gameId === "word-guess") return { name: u.name, semester: u.semester, attempts: Math.min(6, u.wg + (period === "daily" ? 0 : 0)), isMe: false };
    if (gameId === "mini-sudoku") return { name: u.name, semester: u.semester, timeMs: Math.round(u.sud * (period === "daily" ? 1.05 : 1)), isMe: false };
    if (gameId === "number-merge") return { name: u.name, semester: u.semester, score: Math.round(u.nm * periodFactor), isMe: false };
    if (gameId === "memory-match") return { name: u.name, semester: u.semester, timeMs: u.mm[0], moves: u.mm[1], isMe: false };
    if (gameId === "logic-gates") return { name: u.name, semester: u.semester, score: u.lg, isMe: false };
    return { name: u.name, semester: u.semester, score: Math.max(1, Math.round(u.tq * periodFactor)), isMe: false };
  });
  // Include signed-in user's best local result if available
  let me = null;
  if (isSignedIn()) {
    const store = loadGamesStore();
    const st = store.games[gameId]?.stats;
    if (st && (st.bestScore != null || st.bestTimeMs != null)) {
      const show = getShowOnLeaderboard();
      const myName = show ? displayNameForPreview(localStorage.getItem("iedc_name") || "Student Name") : "Anonymous";
      const mySem = show ? (localStorage.getItem("iedc_semester") || "S6") : undefined;
      const entry = { name: myName, semester: mySem, isMe: true };
      if (gameId === "word-guess" && st.bestScore != null) entry.attempts = st.bestScore;
      else if (gameId === "mini-sudoku" && st.bestTimeMs != null) entry.timeMs = st.bestTimeMs;
      else if (gameId === "memory-match" && st.bestTimeMs != null) { entry.timeMs = st.bestTimeMs; entry.moves = st.bestScore; }
      else if (st.bestScore != null) entry.score = st.bestScore;
      if (entry.attempts != null || entry.timeMs != null || entry.score != null) rows.push(entry);
    }
  }
  rows.sort((a, b) => {
    if (gameId === "word-guess") return (a.attempts ?? 99) - (b.attempts ?? 99);
    if (gameId === "mini-sudoku") return (a.timeMs ?? 1e9) - (b.timeMs ?? 1e9);
    if (gameId === "memory-match") return (a.timeMs ?? 1e9) - (b.timeMs ?? 1e9) || (a.moves ?? 999) - (b.moves ?? 999);
    return (b.score ?? -1) - (a.score ?? -1);
  });
  const entries = rows.map((r, i) => {
    const e = { ...r, rank: i + 1 };
    if (e.isMe) me = e;
    return e;
  });
  return { entries, me };
}
const content=document.getElementById("content"), menuBtn=document.getElementById("menu-btn"), menu=document.getElementById("main-menu"), menuIcon=document.getElementById("menu-icon"), tabs=Array.from(document.querySelectorAll(".tab[data-route]")), loginLink=document.getElementById("login-link"), authMenuLabel=document.getElementById("auth-menu-label"), authMenuIcon=document.getElementById("auth-menu-icon");
const defaultPrefs={theme:"system",textSize:"m",highContrast:false,reduceMotion:false,colorBlind:false,boldText:false,notifications:{master:false,newNotices:false,newEvents:false,eventReminders:false,eventChanges:false,certificateReady:false,ideaStatusUpdates:false,quietHours:false}};
function loadPrefs(){try{const raw=localStorage.getItem(PREFS_KEY); if(!raw) return {...defaultPrefs,notifications:{...defaultPrefs.notifications}}; const parsed=JSON.parse(raw); return {...defaultPrefs,...parsed,notifications:{...defaultPrefs.notifications,...(parsed.notifications||{})}};}catch{return {...defaultPrefs,notifications:{...defaultPrefs.notifications}};}}
function savePrefs(p){try{localStorage.setItem(PREFS_KEY,JSON.stringify(p));}catch{}}
function resolvedTheme(theme){ if(theme==="light"||theme==="dark") return theme; return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark":"light"; }
function textSizePx(size){ return size==="s"?"14px":size==="l"?"18px":"16px"; }
function applyPrefs(p){ const root=document.documentElement; const t=resolvedTheme(p.theme); root.dataset.theme=t; root.dataset.themePreference=p.theme; root.dataset.textSize=p.textSize; root.dataset.highContrast=String(!!p.highContrast); root.dataset.reduceMotion=String(!!p.reduceMotion); root.dataset.colorBlind=String(!!p.colorBlind); root.dataset.boldText=String(!!p.boldText); root.style.fontSize=textSizePx(p.textSize); }
let prefs=loadPrefs(); applyPrefs(prefs); if(window.matchMedia){ window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{ if(prefs.theme==="system") applyPrefs(prefs); }); }
function isSignedIn(){ return localStorage.getItem("iedc_signed_out")!=="1"; }
function setSignedIn(v){ localStorage.setItem("iedc_signed_out", v?"0":"1"); syncAuthUi(); }
function syncAuthUi(){ const signedIn=isSignedIn(); loginLink.textContent=signedIn?"Hi, Student":"Login"; authMenuLabel.textContent=signedIn?"Sign out":"Sign in"; authMenuIcon.innerHTML=signedIn?'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>':'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/></svg>'; }
function esc(s){ return String(s).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function regState(id){ try{return localStorage.getItem("iedc_reg_"+id)==="1";}catch{return false;} }
function setRegState(id,v){ try{localStorage.setItem("iedc_reg_"+id,v?"1":"0");}catch{} }
function regPending(id){ try{return localStorage.getItem("iedc_reg_pending_"+id)==="1";}catch{return false;} }
function setRegPending(id,v){ try{localStorage.setItem("iedc_reg_pending_"+id,v?"1":"0");}catch{} }
function toast(msg){ const el=document.getElementById("toast"); el.textContent=msg; el.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(()=>el.classList.remove("show"),2400); }function renderHome() {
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
      <div class="row" style="margin-top:16px;"><a class="btn btn-primary" href="#events">Explore Events</a><span class="muted" style="font-size:12px;">Open to all students</span></div>
    </section>
    ${signedIn ? `<section class="card section"><div class="section-head"><div><div class="section-title-row"><h2 class="section-title">Your status</h2></div><p class="muted section-desc" style="margin-left:13px;">Quick view (signed in).</p></div></div><div class="status-grid"><a class="status-card" href="#my-events"><div class="status-value">1</div><div class="muted status-label">Upcoming registrations</div></a><a class="status-card" href="#certificates"><div class="status-value">0</div><div class="muted status-label">Certificates available</div></a></div></section>` : ""}
    <section class="card section"><div class="section-head"><div><p class="eyebrow muted">EXPLORE</p><div class="section-title-row section-title-row-lg"><h2 class="section-title">Sections</h2></div><p class="muted section-desc" style="margin-left:14px;">Jump to what you need.</p></div></div><div class="grid">
      <a class="tile" href="#notices"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-6v14l-18-6v-2l18 6"/><path d="M7 13v4a2 2 0 0 0 2 2h1"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>Notices</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">Announcements and important updates.</p></div></a>
      <a class="tile" href="#events"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>Events</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">Workshops, hackathons, talks and more.</p></div></a>
      <a class="tile" href="#gallery"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.9-3.9a2 2 0 0 0-2.8 0L5 20"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>Gallery</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">Photos from IEDC activities.</p></div></a>
      <a class="tile" href="#team"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>Team</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">The people behind the IEDC cell.</p></div></a>
      <a class="tile" href="#my-events"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/><path d="m4 6 1 1 2-2"/><path d="m4 12 1 1 2-2"/><path d="m4 18 1 1 2-2"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>My Registered Events</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">Your registrations and status.</p></div></a>
      <a class="tile" href="#certificates"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5"/><path d="m9 9 2 2 4-4"/><path d="M8 13.5 7 22l5-2 5 2-1-8.5"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>Certificates</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">Download certificates you've earned.</p></div></a>
      <a class="tile" href="#btech"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-3"/><path d="M22 9v4"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>B.Tech</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">Academic resources and useful links.</p></div></a>
      <a class="tile" href="#contacts"><span class="tile-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 5.17 12.8 19.8 19.8 0 0 1 2.11 4.14 2 2 0 0 1 4.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L8.09 10a16 16 0 0 0 5.91 5.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.9Z"/></svg></span><div style="min-width:0;"><div class="tile-title"><span>Contacts</span><span class="muted">&rarr;</span></div><p class="muted tile-desc">Who to reach in the IEDC cell.</p></div></a>
    </div></section>
    <section class="split">
      <div class="card section"><div class="section-head"><div class="section-title-row"><h2 class="section-title">Latest Notices</h2></div><a class="muted link" href="#notices">View all</a></div><div class="list">${notices.slice(0,3).map(n => `<a class="list-item notice-link" href="#notice/${esc(n.id)}" style="display:block;"><div class="row space"><span class="pill">${esc(n.category)}</span>${n.pinned?'<span class="pill pin">Pinned</span>':''}</div><div class="item-title">${esc(n.title)}</div><div class="muted item-meta">${esc(n.date)}</div></a>`).join("")}</div></div>
      <div class="card section"><div class="section-head"><div class="section-title-row"><h2 class="section-title">Upcoming Events</h2></div><a class="muted link" href="#events">View all</a></div><div class="list">${events.filter(e=>e.open).slice(0,3).map(e => renderEventCard(e)).join("")}</div></div>
    </section>
    <section class="quote-block" aria-label="Quote of the day"><p class="quote-text">“${esc(q.text)}”</p><p class="muted quote-by">— ${esc(q.by)}</p></section>`;
}

function renderEventCard(e) {
  const registered = regState(e.id); const pending = regPending(e.id); const closed = !e.open; const full = !!e.full;
  let action = "";
  if (registered) action = `<span class="badge ${pending ? "warn" : "ok"}">${pending ? "Payment pending" : "Registered"}</span> <button class="btn btn-ghost small" data-cancel-reg="${esc(e.id)}">Cancel</button>`;
  else if (closed || full) action = `<button class="btn small" disabled>${full ? "Full" : "Closed"}</button>`;
  else action = `<button class="btn btn-primary small" data-register="${esc(e.id)}">Register</button>`;
  return `<article class="list-item" id="event-${esc(e.id)}"><div class="row space"><span class="pill accent-type">${esc(e.type.toUpperCase())}</span><div class="row" style="gap:6px;"><span class="pill">${e.fee > 0 ? "₹" + e.fee : "Free"}</span><span class="badge ${e.open ? "ok":"muted-badge"}">${e.open ? "Open":"Closed"}</span></div></div><div class="item-title"><a href="#event/${esc(e.id)}" style="color:inherit;text-decoration:none;">${esc(e.title)}</a></div><div class="muted item-meta">${esc(e.date)}</div><div class="muted item-meta">${esc(e.venue)} · ${esc(e.mode)}</div><div class="row space" style="margin-top:10px;"><a class="link accent" href="#event/${esc(e.id)}">View details</a><div class="row">${action}</div></div></article>`;
}

function renderEvents() {
  const filter = window.__eventsFilter || "all"; const q = (window.__eventsQuery || "").toLowerCase().trim(); const type = window.__eventsType || "all";
  const visible = events.filter(e => { if (filter === "open" && !e.open) return false; if (type !== "all" && e.type.toLowerCase() !== type) return false; if (q && !`${e.title} ${e.description} ${e.venue} ${e.type}`.toLowerCase().includes(q)) return false; return true; });
  return `<section class="card section hero"><p class="eyebrow muted">IEDC EVENTS</p><h1 class="page-title">Events</h1><p class="muted hero-copy">Upcoming workshops, hackathons and more. Register directly from an event card (one tap). Free events confirm immediately; paid events are marked payment-pending (no online payment yet).</p>
    <div class="filters" style="margin-top:14px;"><button class="btn ${filter==="all"?"btn-primary":""}" data-events-filter="all">All</button><button class="btn ${filter==="open"?"btn-primary":""}" data-events-filter="open">Open for registration</button></div>
    <div class="filters" style="margin-top:10px;"><input class="input" id="events-search" placeholder="Search events..." value="${esc(window.__eventsQuery||"")}" aria-label="Search events" style="flex:1 1 220px;" /><select class="input" id="events-type" aria-label="Filter by type" style="flex:0 0 180px;"><option value="all"${type==="all"?" selected":""}>All types</option><option value="workshop"${type==="workshop"?" selected":""}>Workshop</option><option value="competition"${type==="competition"?" selected":""}>Competition</option></select></div></section>
    <section class="list">${visible.length ? visible.map(e => renderEventCard(e)).join("") : `<div class="card section" style="text-align:center;"><p style="margin:0;font-weight:600;">No events found</p><p class="muted" style="margin:6px 0 0;">Try a different search or filter.</p></div>`}</section>`;
}
function downloadIcs(ev) { const pad=n=>String(n).padStart(2,"0"); const toIcs=(iso)=>{const d=new Date(iso); return d.getUTCFullYear()+pad(d.getUTCMonth()+1)+pad(d.getUTCDate())+"T"+pad(d.getUTCHours())+pad(d.getUTCMinutes())+pad(d.getUTCSeconds())+"Z";}; const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//IEDC TEC CONNECT//EN","BEGIN:VEVENT",`UID:${ev.id}@iedc`,`DTSTAMP:${toIcs(new Date().toISOString())}`,`DTSTART:${toIcs(ev.dateIso)}`,`DTEND:${toIcs(ev.endIso)}`,`SUMMARY:${ev.title}`,`DESCRIPTION:${ev.description||""}`,`LOCATION:${ev.venue||""}`,"END:VEVENT","END:VCALENDAR"].join("\r\n"); const blob=new Blob([ics],{type:"text/calendar;charset=utf-8"}); const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=ev.title.toLowerCase().replace(/[^a-z0-9]+/g,"-")+".ics"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); }
async function shareEvent(ev){ const url=location.href; try { if(navigator.share){ await navigator.share({title:ev.title,text:`Check out this IEDC event: ${ev.title}`,url}); return; } if(navigator.clipboard&&navigator.clipboard.writeText){ await navigator.clipboard.writeText(url); toast("Event link copied."); return; } } catch { return; } prompt("Copy event link:", url); }

function renderEventDetail(id) {
  const e = events.find(x=>x.id===id); if(!e) return renderSimple("Event not found", "This event may have been removed.");
  const registered = regState(e.id); const pending = regPending(e.id);
  return `<section class="card section hero"><p class="eyebrow muted">EVENT DETAILS</p><div class="row" style="gap:8px; margin-top:8px; flex-wrap:wrap;"><span class="pill accent-type">${esc(e.type.toUpperCase())}</span><span class="badge ${e.open?"ok":"muted-badge"}">${e.open?"Open":"Closed"}</span>${registered?`<span class="badge ${pending?"warn":"ok"}">${pending?"Payment pending":"Registered"}</span>`:""}</div><h1 class="page-title" style="margin-top:10px;">${esc(e.title)}</h1><p class="muted hero-copy">${esc(e.description||"")}</p></section>
  <section class="card section"><h2 class="section-title">Schedule & venue</h2><div style="display:grid;gap:10px;margin-top:14px;"><div class="row space"><span class="muted">Date & time</span><span>${esc(e.date)}</span></div><div class="row space"><span class="muted">Venue</span><span>${esc(e.venue)}</span></div><div class="row space"><span class="muted">Mode</span><span>${esc(e.mode)}</span></div><div class="row space"><span class="muted">Fee</span><span>${e.fee>0?`₹${e.fee}`:"Free"}</span></div></div>
  <div class="row" style="margin-top:18px;flex-wrap:wrap;">${registered ? `<span class="badge ${pending?"warn":"ok"}">${pending?"Payment pending":"Registered"}</span><button class="btn btn-ghost small" data-cancel-reg="${esc(e.id)}">Cancel</button>` : (e.open?`<button class="btn btn-primary" data-register="${esc(e.id)}">Register</button>`:`<button class="btn" disabled>Closed</button>`)}<button class="btn" id="add-cal-btn" data-event-id="${esc(e.id)}">Add to calendar</button><button class="btn" id="share-btn" data-event-id="${esc(e.id)}">Share</button><a class="btn" href="#events">Back to events</a></div>
  <p class="muted" style="font-size:12px;margin-top:12px;">One tap registers you using your profile. If you're not signed in, you'll be asked to sign in and brought back.</p></section>`;
}
function renderNotices() { const sorted=[...notices].sort((a,b)=> (b.pinned===a.pinned?0:(b.pinned?1:-1))); return `<section class="card section hero"><p class="eyebrow muted">IEDC</p><h1 class="page-title">Notice Board</h1><p class="muted hero-copy">Official announcements and important updates from IEDC.</p></section><section class="list">${sorted.map(n => `<a class="list-item notice-link" href="#notice/${esc(n.id)}" style="display:block;"><div class="row space"><span class="pill">${esc(n.category)}</span>${n.pinned?'<span class="pill pin">Pinned</span>':''}</div><div class="item-title">${esc(n.title)}</div><p class="muted" style="margin:6px 0 0;font-size:14px;line-height:1.6;">${esc(n.body.length>140?n.body.slice(0,140)+"…":n.body)}</p><div class="muted item-meta">${esc(n.date)}</div></a>`).join("")}</section>`; }
function renderNoticeDetail(id){ const n = notices.find(x=>x.id===id); if(!n) return renderSimple("Notice not found","This notice may have been removed."); return `<section class="card section"><div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px;">${n.pinned?'<span class="pill pin">Pinned</span>':""}<span class="pill">${esc(n.category)}</span></div><h1 class="page-title" style="margin-top:0;">${esc(n.title)}</h1><p class="muted" style="font-size:13px;">${esc(n.date)}</p><div style="margin-top:14px;font-size:15px;line-height:1.8;white-space:pre-wrap;">${esc(n.body)}</div><div style="margin-top:16px;"><a class="btn" href="#notices">Back to notices</a></div></section>`; }

function renderMyEvents(){ if(!isSignedIn()) return `<section class="card section hero"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">My Registered Events</h1><p class="muted hero-copy">Sign in to see the events you registered for.</p><div class="row" style="margin-top:16px;"><a class="btn btn-primary" href="#login">Sign in</a><a class="btn" href="#events">Browse events</a></div></section>`;
  const mine = events.filter(e=>regState(e.id)); const tab = window.__myEventsTab || "upcoming"; const now = Date.now(); const filtered = mine.filter(e=>{ const past = new Date(e.dateIso).getTime() < now; return tab==="past"?past:!past; });
  return `<section class="card section hero"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">My Registered Events</h1><p class="muted hero-copy">Track your event registrations and status.</p><div class="row" style="margin-top:14px;"><button class="btn ${tab==="upcoming"?"btn-primary":""}" data-myevents-tab="upcoming">Upcoming</button><button class="btn ${tab==="past"?"btn-primary":""}" data-myevents-tab="past">Past</button></div></section>
  <section class="list">${filtered.length ? filtered.map(e=>{ const pending=regPending(e.id); return `<article class="list-item"><div class="row" style="gap:8px;flex-wrap:wrap;"><span class="badge ${pending?"warn":"ok"}">${pending?"Payment pending":"Confirmed"}</span></div><div class="item-title" style="margin-top:8px;"><a href="#event/${esc(e.id)}" style="color:inherit;text-decoration:none;">${esc(e.title)}</a></div><div class="muted item-meta">${esc(e.date)}</div><div class="muted item-meta">${esc(e.venue)}</div><div class="row" style="margin-top:10px;"><a class="btn small" href="#event/${esc(e.id)}">View event</a><button class="btn btn-ghost small" data-cancel-reg="${esc(e.id)}">Cancel</button></div></article>`; }).join("") : `<div class="card section" style="text-align:center;"><p style="margin:0;font-weight:600;">${tab==="upcoming"?"No upcoming registrations":"No past registrations"}</p><p class="muted" style="margin:6px 0 0;">${tab==="upcoming"?"When you register for an event, it will appear here.":"Past event registrations will appear here."}</p>${tab==="upcoming"?'<a class="btn btn-primary" href="#events" style="margin-top:14px;">Browse events</a>':""}</div>`}</section>`; }

function renderCertificates(){ if(!isSignedIn()) return `<section class="card section hero"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">Certificates</h1><p class="muted hero-copy">Sign in to view and download your certificates.</p><div class="row" style="margin-top:16px;"><a class="btn btn-primary" href="#login">Sign in</a></div></section>`; return `<section class="card section hero"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">Certificates</h1><p class="muted hero-copy">Certificates for events you attended. Download when available.</p></section><section class="list"><div class="card section" style="text-align:center;"><p style="margin:0;font-weight:600;">No certificates yet</p><p class="muted" style="margin:6px 0 0;line-height:1.7;">Certificates appear here after you attend an event and the IEDC team issues them.</p><a class="btn" href="#events" style="margin-top:14px;">Explore events</a></div></section>`; }

function renderLogin(){ return `<section class="card section hero" style="max-width:520px;margin:0 auto;"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">Sign in</h1><p class="muted hero-copy">Sign in to register for events and manage your IEDC TEC CONNECT account.</p><form id="login-form" style="display:grid;gap:12px;margin-top:18px;"><label class="field"><span>Email</span><input class="input" name="email" type="email" placeholder="you@college.edu" required /></label><label class="field"><span>Password</span><input class="input" name="password" type="password" placeholder="Your password" required minlength="6" /></label><button class="btn btn-primary" type="submit">Sign in</button></form><p class="muted" style="font-size:13px;margin-top:14px;">Don't have an account? <a class="accent" href="#signup">Create one</a></p><p class="muted" style="font-size:12px;margin-top:8px;">Preview auth (mock). Real auth will be wired by backend.</p></section>`; }
function renderSignup(){ return `<section class="card section hero" style="max-width:520px;margin:0 auto;"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">Create account</h1><p class="muted hero-copy">Join IEDC TEC CONNECT to register for events and track your activity.</p><form id="signup-form" style="display:grid;gap:12px;margin-top:18px;"><label class="field"><span>Full name</span><input class="input" name="name" required minlength="2" placeholder="Your name" /></label><label class="field"><span>Email</span><input class="input" name="email" type="email" required placeholder="you@college.edu" /></label><label class="field"><span>Phone number (optional)</span><input class="input" name="phone" inputmode="tel" placeholder="10-digit mobile number" /></label><label class="field"><span>Password</span><input class="input" name="password" type="password" required minlength="6" placeholder="At least 6 characters" /></label><button class="btn btn-primary" type="submit">Create account</button></form><p class="muted" style="font-size:13px;margin-top:14px;">Already have an account? <a class="accent" href="#login">Sign in</a></p><p class="muted" style="font-size:12px;margin-top:8px;">Preview auth (mock). Real signup will be wired by backend.</p></section>`; }
function wgDailyWord() {
  const words=["build","spark","ideas","smart","brain","logic","codes","craft","drive","learn","think","solve","pixel","robot","gears","power","light","wires","chips","motor","cable","input","relay","panel","phase","diode","laser","audio","radio","stack","cloud","debug","array","bytes","nodes","graph","query","token","cache","fetch","parse","model","train","agent","scope","scale","pilot","pitch","teams","funds","grant","maker","proof","brand","value","trend","trade","stock","plans","goals","focus","agile","sprint","dream","start","pivot","youth","skill","proud","brave","fresh","quick","solid","prize","award","event","forum","group","guide","study","class","notes","books","teach","exams","grade","score","metal","fluid","force","speed","angle","curve","shape","block","frame","board","tools","paint","print","press","plant","water","earth","green","solar","clean","reuse","field","river","stone","steel","brick","house","tower","roads","track","route","north","south","india","unity","peace","happy","smile","trust","share","ready","begin","today","daily","early","every","click","email","login","phone","media","video","photo","voice","sound","story","write","tests","valid","error","fixed","patch","merge","issue","label"];
  const dk = (window.__wgDateKey || getDateKeyIST());
  let h=2166136261; const s="word-guess:"+dk; for(let i=0;i<s.length;i++){h^=s.charCodeAt(i); h=Math.imul(h,16777619);} 
  return words[(h>>>0)%words.length];
}
function wgState() {
  const dk = window.__wgDateKey || getDateKeyIST();
  const key="wg_"+dk;
  try { const v=JSON.parse(localStorage.getItem(key)||"null"); if(v && Array.isArray(v.guesses)) return v; } catch {}
  return {guesses:[], status:"playing"};
}
function wgSave(st){ const dk=window.__wgDateKey||getDateKeyIST(); try{localStorage.setItem("wg_"+dk, JSON.stringify(st));}catch{} }
function wgEval(guess, ans){ const res=Array(5).fill("absent"); const a=ans.split(""); for(let i=0;i<5;i++){ if(guess[i]===a[i]){res[i]="correct"; a[i]="#";}} for(let i=0;i<5;i++){ if(res[i]==="correct") continue; const j=a.indexOf(guess[i]); if(j>-1){res[i]="present"; a[j]="#";}} return res; }
function renderWordGuess() {
  const dk = window.__wgDateKey || getDateKeyIST();
  const ans = wgDailyWord();
  const st = wgState();
  const cur = (window.__wgCur||"").toLowerCase();
  const rows = Array.from({length:6},(_,r)=>{
    const g = st.guesses[r];
    const isCur = !g && r===st.guesses.length && st.status==='playing';
    const letters = g ? g.split('') : (isCur ? (cur+"     ").slice(0,5).split('') : Array(5).fill(' '));
    const ev = g ? wgEval(g, ans) : Array(5).fill(isCur?'tbd':'empty');
    return `<div class="wg-row" role="row">${letters.map((ch,i)=>{ const s=ev[i]; const bg=s==='correct'?'var(--success)':s==='present'?'var(--warning)':s==='absent'?'var(--surface-muted)':'var(--surface)'; const fg=(s==='correct'||s==='present')?'#fff':s==='absent'?'var(--text-muted)':'var(--text)'; const bd=s==='tbd'&&ch.trim()?'var(--accent)':'var(--border)'; const mark=s==='correct'?'✓':s==='present'?'•':s==='absent'?'×':''; return `<div class="wg-tile" role="gridcell" style="border-color:${bd};background:${bg};color:${fg};">${esc(ch.trim())}${mark?`<span aria-hidden="true" style="position:absolute;right:4px;bottom:2px;font-size:10px;opacity:0.9;">${mark}</span>`:''}</div>`; }).join('')}</div>`;
  }).join('');
  const msg = st.status==='won' ? `You got it in ${st.guesses.length}/6.` : st.status==='lost' ? `The word was ${ans.toUpperCase()}. A new puzzle arrives tomorrow.` : `Guess the 5-letter word.`;
  const keys = ["qwertyuiop","asdfghjkl","zxcvbnm"];
  const used = {}; st.guesses.forEach(g=>wgEval(g,ans).forEach((s,i)=>{ const c=g[i]; const p=used[c]; if(p==='correct')return; if(p==='present'&&s==='absent')return; used[c]=s; }));
  const keyBtn=(k,label=k)=>{ const s=used[k]; const bg=s==='correct'?'var(--success)':s==='present'?'var(--warning)':s==='absent'?'var(--surface-muted)':'var(--bg-soft)'; const fg=(s==='correct'||s==='present')?'#fff':s==='absent'?'var(--text-muted)':'var(--text)'; return `<button type="button" class="btn" data-wg-key="${esc(k)}" style="min-height:44px;min-width:${label.length>1?56:34}px;padding:8px 6px;background:${bg};color:${fg};border:1px solid var(--border);font-weight:700;text-transform:uppercase;">${esc(label)}</button>`; };
  return `<section class="card section"><div class="row space" style="align-items:flex-start;gap:10px;"><div><a class="accent" href="#games">&larr; Games</a><h1 class="page-title" style="margin-top:8px;">Word Guess</h1><p class="muted" style="margin:6px 0 0;font-size:13px;">Daily puzzle · ${esc(dk)} (IST) · 5 letters, 6 tries</p></div><a class="btn small" href="#leaderboard/word-guess">Leaderboard</a></div></section>
  <section class="card section" style="display:grid;gap:14px;">
    <p style="margin:0;font-weight:600;">${esc(msg)}</p>
    <div class="wg-grid" role="grid" aria-label="Word guess board">${rows}</div>
    <p class="muted" style="margin:0;font-size:12px;text-align:center;">Markers: ✓ correct spot, • wrong spot, × not in word.</p>
    <div style="display:grid;gap:8px;">
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;">${keys[0].split('').map(k=>keyBtn(k)).join('')}</div>
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;">${keys[1].split('').map(k=>keyBtn(k)).join('')}</div>
      <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;">${keyBtn('enter','Enter')}${keys[2].split('').map(k=>keyBtn(k)).join('')}${keyBtn('back','⌫')}</div>
    </div>
    <div class="row" style="gap:8px;flex-wrap:wrap;"><button class="btn btn-ghost small" id="wg-reset" type="button">Clear board</button><span class="muted" style="font-size:12px;">(preview reset)</span></div>
  </section>`;
}

function renderGamePlay(slug) {
  if (!isGameEnabled(slug)) {
    const g = games.find(x=>x.route===slug);
    return `<section class="card section"><a class="accent" href="#games">&larr; Games</a><p class="eyebrow muted" style="margin-top:12px;">GAME UNAVAILABLE</p><h1 class="page-title">${esc(g ? g.title : slug)}</h1><p class="muted hero-copy">This game is temporarily disabled by an admin. Re-enable it in <a class="accent" href="#admin-games">Manage Games</a>.</p></section>`;
  }
  if (slug === 'word-guess') return renderWordGuess();
  const g = games.find(x=>x.route===slug);
  if (!g) return renderSimple('Game not found', 'This game is not available in the preview.');
  const icons = { 'mini-sudoku':'Sudoku grid', 'number-merge':'2048-style board', 'memory-match':'Card matching', 'logic-gates':'Circuit puzzle', 'tech-quiz':'Quiz round' };
  return `<section class="card section"><div class="row space" style="align-items:flex-start;gap:10px;"><div><a class="accent" href="#games">&larr; Games</a><p class="eyebrow muted" style="margin-top:12px;">PREVIEW</p><h1 class="page-title">${esc(g.title)}</h1><p class="muted hero-copy">${esc(g.description)}</p></div><a class="btn small" href="#leaderboard/${esc(slug)}">Leaderboard</a></div></section>
  <section class="card section"><div style="padding:18px;border:1px dashed var(--border-strong);border-radius:14px;background:var(--bg-soft);">
    <p style="margin:0;font-weight:700;">Playable in the web app</p>
    <p class="muted" style="margin:8px 0 0;line-height:1.7;">This static preview includes a playable <strong>Word Guess</strong> demo and interactive <strong>Leaderboards</strong>, <strong>Games privacy toggle</strong>, and <strong>Admin Manage Games</strong>. The full ${esc(g.title)} game (${esc(icons[slug]||'interactive')}) is implemented in the Next.js app under <code>/games/${esc(slug)}</code> (touch/keyboard, saved state, light/dark, offline retry queue).</p>
    <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap;"><a class="btn btn-primary small" href="#game/word-guess">Try Word Guess demo</a><a class="btn small" href="#leaderboard/${esc(slug)}">View leaderboard</a><a class="btn btn-ghost small" href="#games">Back to Game Center</a></div>
  </div></section>`;
}

function renderLeaderboard(gameId) {
  const g = games.find((x) => x.key === gameId && x.status === "available");
  if (!g) return renderSimple("Leaderboard not found", "Unknown game.");
  const period = window.__lbPeriod || "alltime";
  const { entries, me } = getPreviewLeaderboard(gameId, period);
  const signedIn = isSignedIn();
  const tabBtn = (id, label) => `<button type="button" role="tab" aria-selected="${period===id}" class="seg-btn ${period===id?"active":""}" data-lb-period="${id}">${label}</button>`;
  return `<section class="card section"><div class="row space" style="align-items:flex-start;gap:10px;"><div><a class="accent" href="#games">&larr; Games</a><p class="eyebrow muted" style="margin-top:10px;">LEADERBOARD (PREVIEW)</p><h1 class="page-title">${esc(g.title)}</h1></div><a class="btn btn-primary small" href="#game/${esc(g.route)}">Play</a></div>
    <div class="seg" role="tablist" aria-label="Leaderboard period" style="margin-top:12px;">${tabBtn("daily","Today")}${tabBtn("weekly","This week")}${tabBtn("alltime","All time")}</div>
  </section>
  <section class="card section" style="display:grid;gap:10px;">
    ${!signedIn ? `<p class="muted" style="margin:0;font-size:13px;">Signed out — you can still play. <a class="accent" href="#login">Sign in</a> to submit scores and appear on leaderboards.</p>` : ""}
    ${entries.length === 0 ? `<div class="empty"><div style="font-weight:600;">No scores yet</div><div class="muted" style="font-size:13px;margin-top:6px;">Be the first to finish a round this period.</div></div>` : entries.map((e) => `<div class="lb-row ${e.isMe?"me":""}"><span class="lb-rank ${e.rank<=3?"top":""}">#${e.rank}</span><div style="flex:1;min-width:0;"><div style="font-size:14px;font-weight:${e.isMe?700:500};">${esc(e.name)}${e.isMe?" (you)":""}</div>${e.semester?`<div class="muted" style="font-size:11px;">${esc(e.semester)}</div>`:""}</div><div style="font-weight:700;font-size:14px;">${esc(fmtLbValue(gameId, e))}</div></div>`).join("")}
    ${me ? `<div class="muted" style="font-size:12px;">Your rank: <strong>#${me.rank}</strong> (${esc(me.name)}${getShowOnLeaderboard()?"":" — hidden via Settings → Games"})</div>` : ""}
    <p class="muted" style="margin:4px 0 0;font-size:11px;line-height:1.6;">Names shown as first name + last initial. Hide yourself in <a class="accent" href="#settings">Settings → Games</a>. Scores are casual (plausibility-checked, not cheat-proof).</p>
  </section>`;
}

function renderAdminGames() {
  const ready = games.filter((g) => g.status === "available");
  const selected = window.__adminGameId || "word-guess";
  const period = window.__adminLbPeriod || "alltime";
  const { entries } = getPreviewLeaderboard(selected, period);
  return `<section class="card section hero"><p class="eyebrow muted">ADMIN (PREVIEW)</p><h1 class="page-title">Manage Games</h1><p class="muted hero-copy">Enable/disable games, inspect leaderboards, and reset leaderboards (with confirmation). Changes update the preview Game Center immediately.</p></section>
  <section class="card section"><h2 class="section-title">Game availability</h2><p class="muted section-desc">Disabled games are marked unavailable in Game Center.</p>
    <div style="display:grid;gap:4px;margin-top:10px;">${ready.map((g) => {
      const en = isGameEnabled(g.key);
      return `<div class="setting-row"><div><div class="setting-label">${esc(g.title)}</div><div class="muted" style="font-size:12px;">${esc(g.key)}${g.daily?" · daily":""}</div></div><div class="row" style="gap:8px;"><span class="badge ${en?"ok":"muted-badge"}">${en?"Enabled":"Disabled"}</span><button type="button" class="btn small" data-admin-toggle-game="${esc(g.key)}">${en?"Disable":"Enable"}</button></div></div>`;
    }).join("")}</div>
  </section>
  <section class="card section" style="display:grid;gap:12px;"><h2 class="section-title">Leaderboards &amp; reset</h2>
    <div class="row" style="gap:10px;align-items:end;flex-wrap:wrap;">
      <label class="field" style="min-width:200px;"><span>Game</span><select class="input" id="admin-game-select">${ready.map((g) => `<option value="${esc(g.key)}"${selected===g.key?" selected":""}>${esc(g.title)}</option>`).join("")}</select></label>
      <div class="seg" role="tablist" aria-label="Period">${(["daily","weekly","alltime"]).map((p)=>`<button type="button" role="tab" aria-selected="${period===p}" class="seg-btn ${period===p?"active":""}" data-admin-lb-period="${p}">${p==="daily"?"Today":p==="weekly"?"This week":"All time"}</button>`).join("")}</div>
    </div>
    ${entries.length === 0 ? `<p class="muted" style="margin:0;font-size:13px;">No entries for this period.</p>` : `<div style="display:grid;gap:6px;">${entries.map((e)=>`<div class="lb-row"><span class="lb-rank ${e.rank<=3?"top":""}">#${e.rank}</span><div style="flex:1;">${esc(e.name)}${e.semester?` <span class="muted">· ${esc(e.semester)}</span>`:""}</div><strong>${esc(fmtLbValue(selected,e))}</strong></div>`).join("")}</div>`}
    <div style="border-top:1px solid var(--border);padding-top:12px;">
      <p style="margin:0 0 8px;font-size:14px;font-weight:600;color:var(--danger);">Reset leaderboard</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;">
        <input class="input" id="admin-reset-input" placeholder="Type RESET" style="max-width:200px;" aria-label="Type RESET to confirm" />
        <button type="button" class="btn btn-danger small" id="admin-reset-btn">Reset leaderboard</button>
        <button type="button" class="btn btn-ghost small" id="admin-restore-btn">Restore sample</button>
      </div>
    </div>
  </section>
  <p class="muted" style="font-size:12px;margin:0;"><a class="accent" href="#games">&larr; Back to Game Center</a></p>`;
}

function renderPrivacy(){ return `<section class="card section hero"><p class="eyebrow muted">LEGAL</p><h1 class="page-title">Privacy Policy</h1><p class="muted hero-copy">How IEDC TEC CONNECT handles student information (placeholder draft — review with the college before launch).</p></section><section class="card section" style="line-height:1.8;"><p><strong>Note:</strong> Placeholder draft for development. Review and approve with Thejus Engineering College / IEDC before launch.</p><h2 class="section-title">Information we collect</h2><p class="muted">Name, college email, phone number, college/semester, profile photo (if uploaded), event registrations, and idea submissions you provide.</p><h2 class="section-title" style="margin-top:14px;">How we use it</h2><p class="muted">To manage your account, event registrations, certificates, and important IEDC updates. Phone and email are intended to be visible only to you and authorized IEDC admins (Student Lead / Faculty Coordinator), not other students.</p><h2 class="section-title" style="margin-top:14px;">Contact</h2><p class="muted"><a class="accent" href="mailto:iedc@thejusengg.ac.in">iedc@thejusengg.ac.in</a> (confirm before launch).</p><div style="margin-top:14px;"><a class="btn" href="#settings">Back to settings</a></div></section>`; }
function renderTerms(){ return `<section class="card section hero"><p class="eyebrow muted">LEGAL</p><h1 class="page-title">Terms of Use</h1><p class="muted hero-copy">Basic rules for using IEDC TEC CONNECT (placeholder draft — review with the college before launch).</p></section><section class="card section" style="line-height:1.8;"><p><strong>Note:</strong> Placeholder draft for development. Review and approve with Thejus Engineering College / IEDC before launch.</p><h2 class="section-title">Using the app</h2><p class="muted">For students/staff of Thejus Engineering College to view IEDC updates, register for events, and access related resources. Use accurate information and do not misuse the app.</p><h2 class="section-title" style="margin-top:14px;">Events & registrations</h2><p class="muted">Event details/fees/capacity may change. Registration status (pending payment/confirmed/cancelled) is shown in the app. Certificates are issued only when eligible.</p><h2 class="section-title" style="margin-top:14px;">Contact</h2><p class="muted"><a class="accent" href="mailto:iedc@thejusengg.ac.in">iedc@thejusengg.ac.in</a> (confirm before launch).</p><div style="margin-top:14px;"><a class="btn" href="#settings">Back to settings</a></div></section>`; }
function renderProfile() {
  const signedIn = isSignedIn();
  if (!signedIn) return `<section class="card section hero"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">Sign in</h1><p class="muted hero-copy">Sign in to IEDC TEC CONNECT to register for events, manage your profile, and track your ideas.</p><div class="row" style="margin-top:16px;"><a class="btn btn-primary" href="#login">Sign in</a><a class="btn" href="#signup">Create account</a><a class="btn btn-ghost" href="#home">Back to home</a></div><p class="muted" style="font-size:12px;margin-top:14px;">Preview sign-in (real app uses IEDC/college auth; TODO T2/T0).</p></section>`;
  const name = localStorage.getItem("iedc_name") || "Student Name"; const college = localStorage.getItem("iedc_college") || "Thejus Engineering College"; const semester = localStorage.getItem("iedc_semester") || "S6"; const phone = localStorage.getItem("iedc_phone") || ""; const email = localStorage.getItem("iedc_email") || "student@thejusengg.ac.in"; const photo = localStorage.getItem("iedc_photo") || "";
  return `<section class="card section hero"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">Profile</h1><p class="muted hero-copy">Manage your details. Your post is assigned by IEDC and shown as a badge.</p></section>
  <section class="card section"><div class="row" style="gap:16px; align-items:center;"><div class="avatar" aria-label="Profile photo">${photo ? `<img src="${photo}" alt="Profile photo" />` : `<span>${esc(name.trim().charAt(0).toUpperCase() || "U")}</span>`}</div><div style="flex:1;"><div class="row" style="gap:8px; align-items:center;"><div style="font-size:20px;font-weight:700;">${esc(name)}</div><span class="pill accent-pill">Student</span></div><div class="muted" style="font-size:14px;margin-top:4px;">${esc(email)}</div><div style="margin-top:10px;"><label class="btn small" style="cursor:pointer;">${photo ? "Change photo" : "Upload photo"}<input id="photo-input" type="file" accept="image/png,image/jpeg,image/webp" style="display:none;" /></label><span class="muted" style="font-size:12px;margin-left:8px;">JPG/PNG/WebP, max 2 MB.</span></div></div></div></section>
  <section class="card section"><h2 class="section-title">Personal details</h2><p class="muted section-desc">Photo, name, college, semester and phone are editable. Email and post are display-only.</p><p class="muted" style="font-size:12px;margin:6px 0 0;">Your phone number and email ID are visible only to you and IEDC admins (Student Lead / Faculty Coordinator), not to other students.</p>
  <form id="profile-form" style="display:grid;gap:12px;margin-top:14px;"><label class="field"><span>Full name</span><input class="input" name="name" value="${esc(name)}" /></label><label class="field"><span>College</span><input class="input" name="college" value="${esc(college)}" /></label><label class="field"><span>Semester</span><input class="input" name="semester" value="${esc(semester)}" /></label><label class="field"><span>Phone number</span><input class="input" name="phone" value="${esc(phone)}" placeholder="10-digit mobile number" inputmode="tel" /><span class="muted" style="font-size:12px;">Indian mobile number (10 digits, optional +91).</span></label><label class="field"><span>Email ID</span><input class="input" value="${esc(email)}" disabled /><span class="muted" style="font-size:12px;">From your sign-in account (read-only).</span></label><label class="field"><span>Post / role</span><input class="input" value="Student" disabled /><span class="muted" style="font-size:12px;">Assigned by IEDC. Contact an admin to change.</span></label><div class="row"><button class="btn btn-primary" type="submit">Save changes</button><a class="btn" href="#settings">Settings</a></div></form></section>`;
}

function renderSettings() {
  const p = prefs; const n = p.notifications;
  const chk = (label, hint, checked, action) => `<div class="setting-row"><div style="flex:1;min-width:180px;"><div class="setting-label">${label}</div>${hint?`<div class="muted" style="font-size:12px;margin-top:3px;">${hint}</div>`:""}</div><button class="switch ${checked?"on":""}" role="switch" aria-checked="${checked}" data-setting="${action}" aria-label="${label}"><span class="knob"></span></button></div>`;
  const seg = (label, hint, name, options, current) => `<div class="setting-row"><div style="flex:1;min-width:180px;"><div class="setting-label">${label}</div>${hint?`<div class="muted" style="font-size:12px;margin-top:3px;">${hint}</div>`:""}</div><div class="seg">${options.map(o=>`<button type="button" class="seg-btn ${current===o.value?"active":""}" data-pref="${name}" data-value="${o.value}">${o.label}</button>`).join("")}</div></div>`;
  return `<section class="card section hero"><p class="eyebrow muted">ACCOUNT</p><h1 class="page-title">Settings</h1><p class="muted hero-copy">Manage appearance, accessibility, notifications and your account. Saved on this device (TODO: sync to server when signed in).</p></section>
  <section class="card section"><h2 class="section-title">Appearance</h2><p class="muted section-desc">Choose how IEDC TEC CONNECT looks.</p>${seg("Theme","System follows your device setting.","theme",[["light","Light"],["dark","Dark"],["system","System"]].map(([value,label])=>({value,label})), p.theme)}${seg("Text size","Adjust text size across the app (S 14px, M 16px, L 18px).","textSize",[["s","S"],["m","M"],["l","L"]].map(([value,label])=>({value,label})), p.textSize)}${chk("High contrast","Increase contrast for text and surfaces.", p.highContrast, "highContrast")}</section>
  <section class="card section"><h2 class="section-title">Accessibility</h2><p class="muted section-desc">Make the app easier to read and use.</p>${chk("Bold text","Use heavier text weight across the app.", p.boldText, "boldText")}${chk("Reduce motion","Minimize animations and transitions.", p.reduceMotion, "reduceMotion")}${chk("Colour-blind-friendly status colours","Use blue/orange/purple status cues instead of green/red.", p.colorBlind, "colorBlind")}</section>
  <section class="card section"><h2 class="section-title">Notifications</h2><p class="muted section-desc">Push alerts and in-app banners (no notification inbox). You choose per type.</p>${chk("Master notifications","Turn all notifications on or off.", !!n.master, "notif:master")}<div class="muted" style="font-size:12px;margin:10px 0 6px;">Per-type (enable = push + in-app in this preview; full delivery/timing options in the real app):</div>${chk("New events","When a new event is published.", !!n.newEvents, "notif:newEvents")}${chk("Reminders for events I registered for","Timing in real app: 1 day / 1 hour / both.", !!n.eventReminders, "notif:eventReminders")}${chk("Changes to events I registered for","Time, venue, or cancellation changes.", !!n.eventChanges, "notif:eventChanges")}${chk("Notice board","All notices or pinned only (configurable in real app).", !!n.newNotices, "notif:newNotices")}${chk("Certificate ready","When a certificate is available.", !!n.certificateReady, "notif:certificateReady")}${chk("Idea status updates","When your Idea Bin submission status changes.", !!n.ideaStatusUpdates, "notif:ideaStatusUpdates")}${chk("Quiet hours","Silence sound and vibration (default 22:00-07:00, configurable in real app).", !!n.quietHours, "notif:quietHours")}<p class="muted" style="margin:10px 0 0; font-size:12px; line-height:1.6;">iPhone/iPad: install IEDC TEC CONNECT to the Home Screen to enable web push. Settings sync to your account when signed in (local fallback when signed out).</p></section>
  <section class="card section"><h2 class="section-title">Games</h2><p class="muted section-desc">Control how you appear in game leaderboards.</p>${chk("Show me on leaderboards",'When off, your name appears as "Anonymous" on leaderboards. You can still play and see your own rank.', getShowOnLeaderboard(), "showOnLeaderboard")}</section>
  <section class="card section"><h2 class="section-title">Account</h2><p class="muted section-desc">Manage your account.</p><div style="display:grid;gap:10px;margin-top:10px;"><a class="btn row space" href="#profile"><span>Edit profile</span><span class="muted">&rarr;</span></a><button class="btn row space" id="settings-signout" type="button"><span>Sign out</span><span class="muted">&rarr;</span></button></div><div style="border-top:1px solid var(--border);padding-top:12px;margin-top:14px;"><div style="font-size:14px;font-weight:600;color:var(--danger);margin-bottom:8px;">Danger zone</div><button class="btn btn-danger" id="delete-account-btn" type="button">Delete account</button><p class="muted" style="font-size:12px;margin-top:8px;">Confirmation required in real app. TODO: server-side deletion endpoint.</p></div></section>
  <section class="card section"><h2 class="section-title">About</h2><p class="muted section-desc">App info and support.</p><div class="setting-row"><div class="setting-label">App name</div><div class="muted">IEDC TEC CONNECT</div></div><div class="setting-row"><div class="setting-label">App version</div><div class="muted">0.1.0 (preview)</div></div><div class="setting-row"><div class="setting-label">IEDC contact</div><div><a class="accent" href="mailto:iedc@thejusengg.ac.in">iedc@thejusengg.ac.in</a></div></div><div class="setting-row"><div class="setting-label">Terms &amp; privacy</div><div><a class="accent" href="#privacy">Privacy</a> · <a class="accent" href="#terms">Terms</a></div></div><div class="row" style="margin-top:14px;"><a class="btn" href="mailto:iedc@thejusengg.ac.in?subject=IEDC%20TEC%20CONNECT%20feedback">Send feedback</a><button class="btn btn-ghost" id="reset-prefs" type="button">Reset preferences</button></div></section>`;
}

function renderGames() { 
  const store = loadGamesStore();
  const streak = (id) => store.games?.[id]?.stats?.currentStreak || 0;
  const overallStreak = games.filter((g) => g.status === "available").reduce((best, g) => Math.max(best, streak(g.key)), 0);
  return `<section class="card section hero"><p class="eyebrow muted">PLAY &amp; LEARN</p><h1 class="page-title">Game Center</h1><p class="muted hero-copy">Quick games and challenges for the IEDC community. Play a game, check leaderboards, or suggest one in the Idea Bin.</p>${overallStreak > 0 ? `<p class="muted" style="margin:10px 0 0;font-size:12px;font-weight:600;">Best active streak: <span class="accent">${overallStreak} ${overallStreak===1?"day":"days"}</span></p>` : ""}</section><section class="grid">${games.map(g => {
    const enabled = isGameEnabled(g.key);
    const available = g.status === 'available' && enabled;
    const st = streak(g.key);
    return `<article class="card section" style="display:flex;flex-direction:column;gap:10px;opacity:${available?1:0.9};">
      <div class="row space" style="align-items:flex-start;"><div class="game-icon" aria-hidden="true">${esc(g.icon)}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end;">${g.daily?'<span class="badge muted-badge">Daily</span>':''}<span class="badge ${available?'ok':'muted-badge'}">${available?'Play':(g.status==='available'?'Disabled':'Coming soon')}</span></div>
      </div>
      <div><h2 class="section-title" style="margin:0;">${esc(g.title)}</h2><p class="muted section-desc" style="margin:6px 0 0;">${esc(g.description)}</p></div>
      ${available && st>0 ? `<p style="margin:0;font-size:12px;color:var(--accent);font-weight:600;">${st}-day streak</p>` : ''}
      <div class="row" style="margin-top:auto;gap:8px;">${available ? `<a class="btn btn-primary small" href="#game/${esc(g.route)}">Play</a><a class="btn small" href="#leaderboard/${esc(g.key)}">Leaderboard</a>` : `<span class="muted" style="font-size:12px;">${g.status==='available'?'Temporarily disabled by admin.':'Coming in a future update.'}</span>`}</div>
    </article>`;
  }).join("")}</section><section class="card section"><div class="row space" style="flex-wrap:wrap;gap:10px;"><p class="muted" style="margin:0;font-size:13px;">Want to suggest a game? Drop it in the <a class="accent" href="#ideas">Idea Bin</a>.</p><a class="link accent" href="#admin-games">Admin: Manage Games &rarr;</a></div></section>`;
}
function loadIdeas() { try { return JSON.parse(localStorage.getItem("iedc_ideas") || "[]"); } catch { return []; } }
function saveIdeas(list) { try { localStorage.setItem("iedc_ideas", JSON.stringify(list)); } catch {} }
function renderIdeas() { const ideas = loadIdeas(); return `<section class="card section hero"><p class="eyebrow muted">IEDC IDEA BIN</p><h1 class="page-title">Idea Bin</h1><p class="muted hero-copy">Share an idea with the IEDC team. Submits to POST /api/ideas in the real app and lists your submissions from GET /api/ideas/mine.</p></section><section class="card section"><h2 class="section-title">Submit an idea</h2><form id="idea-form" style="display:grid;gap:12px;margin-top:14px;"><label class="field"><span>Title</span><input class="input" name="title" placeholder="e.g. Campus waste-to-compost system" required minlength="3" /></label><label class="field"><span>Description</span><textarea class="input textarea" name="description" placeholder="What problem does it solve? Who is it for?" required minlength="10"></textarea></label><div class="row"><button class="btn btn-primary" type="submit">Submit idea</button><span class="muted" style="font-size:12px;">Status starts as "New".</span></div></form></section><section class="card section"><div class="row space"><h2 class="section-title">Your submissions</h2><span class="muted" style="font-size:13px;">${ideas.length} item(s)</span></div><div class="list" style="margin-top:12px;">${ideas.length === 0 ? `<div class="empty"><div style="font-weight:600;">No ideas yet</div><div class="muted" style="font-size:14px;margin-top:6px;">Your submitted ideas will appear here with their status.</div></div>` : ideas.map(i => `<article class="list-item"><div class="row space"><div class="item-title">${esc(i.title)}</div><span class="badge ${i.status==="accepted"?"ok":i.status==="declined"?"danger":"muted-badge"}">${esc(i.status||"new")}</span></div><p class="muted" style="margin:6px 0 0;font-size:14px;line-height:1.6;">${esc(i.description)}</p><div class="muted item-meta" style="margin-top:8px;">Submitted ${esc(i.createdAt)}</div></article>`).join("")}</div></section>`; }
function renderSimple(title, body) { return `<section class="card section hero"><p class="eyebrow muted">IEDC</p><h1 class="page-title">${esc(title)}</h1><p class="muted hero-copy">${body}</p></section>`; }
function getRoute() { const hash = (location.hash || "#home").slice(1); return hash; }
function render() {
  const route = getRoute();
  let html = "";
  if (route.startsWith("notice/")) html = renderNoticeDetail(route.slice("notice/".length));
  else if (route.startsWith("event/")) html = renderEventDetail(route.slice("event/".length));
  else if (route === "home") html = renderHome();
  else if (route === "events") html = renderEvents();
  else if (route === "profile") html = renderProfile();
  else if (route === "settings") html = renderSettings();
  else if (route === "games") html = renderGames();
  else if (route.startsWith("game/")) html = renderGamePlay(route.slice("game/".length));
  else if (route.startsWith("leaderboard/")) html = renderLeaderboard(route.slice("leaderboard/".length));
  else if (route === "admin-games") html = renderAdminGames();
  else if (route === "ideas") html = renderIdeas();
  else if (route === "notices") html = renderNotices();
  else if (route === "my-events") html = renderMyEvents();
  else if (route === "certificates") html = renderCertificates();
  else if (route === "login") html = renderLogin();
  else if (route === "signup") html = renderSignup();
  else if (route === "privacy") html = renderPrivacy();
  else if (route === "terms") html = renderTerms();
  else if (route === "gallery") html = renderSimple("Gallery", "Photos from IEDC activities. (Preview placeholder.)");
  else if (route === "team") html = renderSimple("Team", "The people behind IEDC. (Preview placeholder.)");
  else if (route === "btech") html = renderSimple("B.Tech", "B.Tech resources and info. (Preview placeholder.)");
  else if (route === "contacts") html = renderSimple("Contact", "Contact the IEDC team. (Preview placeholder.)");
  else html = renderHome();
  content.innerHTML = html;
  tabs.forEach(t => { const active = t.dataset.route === (route.split("/")[0] || "home"); t.classList.toggle("active", active); if (active) t.setAttribute("aria-current","page"); else t.removeAttribute("aria-current"); });
  bindRouteHandlers();
  syncAuthUi();
}

function bindRouteHandlers() {
  // Word Guess demo handlers
  content.querySelectorAll('[data-wg-key]').forEach(btn => btn.addEventListener('click', () => {
    const k = btn.getAttribute('data-wg-key');
    const st = wgState(); const ans = wgDailyWord();
    if (st.status !== 'playing') return;
    let cur = (window.__wgCur||'').toLowerCase();
    if (k === 'enter') {
      if (cur.length !== 5) { toast('Enter a 5-letter word.'); return; }
      if (!/^[a-z]{5}$/.test(cur)) { toast('Letters only.'); return; }
      const next = st.guesses.concat([cur]);
      const won = cur === ans;
      const lost = !won && next.length >= 6;
      wgSave({guesses: next, status: won?'won':(lost?'lost':'playing')});
      window.__wgCur = '';
      if (won || lost) recordPreviewResult('word-guess', { won, score: next.length, daily: true });
      render();
      if (won) toast(`You got it in ${next.length}/6!`);
      if (lost) toast('Out of tries. Word: ' + ans.toUpperCase());
      return;
    } else if (k === 'back') {
      window.__wgCur = cur.slice(0,-1);
    } else if (/^[a-z]$/.test(k) && cur.length < 5) {
      window.__wgCur = cur + k;
    }
    render();
  }));
  const wgReset = document.getElementById('wg-reset'); if (wgReset) wgReset.addEventListener('click', () => { window.__wgCur=''; wgSave({guesses:[],status:'playing'}); render(); });

  // Leaderboard & Admin Games preview handlers
  content.querySelectorAll('[data-lb-period]').forEach(btn => btn.addEventListener('click', () => { window.__lbPeriod = btn.getAttribute('data-lb-period'); render(); }));
  content.querySelectorAll('[data-admin-toggle-game]').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-admin-toggle-game');
    const cfg = loadGameConfig();
    cfg[id] = cfg[id] === false ? true : false;
    saveGameConfig(cfg);
    toast(`${id} ${cfg[id] ? 'enabled' : 'disabled'}.`);
    render();
  }));
  const adminGameSel = document.getElementById('admin-game-select'); if (adminGameSel) adminGameSel.addEventListener('change', (e) => { window.__adminGameId = e.target.value; render(); });
  content.querySelectorAll('[data-admin-lb-period]').forEach(btn => btn.addEventListener('click', () => { window.__adminLbPeriod = btn.getAttribute('data-admin-lb-period'); render(); }));
  const adminResetBtn = document.getElementById('admin-reset-btn'); if (adminResetBtn) adminResetBtn.addEventListener('click', () => {
    const val = (document.getElementById('admin-reset-input')?.value || '').trim();
    if (val !== 'RESET') { toast('Type RESET to confirm.'); return; }
    const id = window.__adminGameId || 'word-guess';
    localStorage.setItem(getPreviewResetKey(id), '1');
    toast(`Leaderboard reset for ${id}.`);
    render();
  });
  const adminRestoreBtn = document.getElementById('admin-restore-btn'); if (adminRestoreBtn) adminRestoreBtn.addEventListener('click', () => {
    const id = window.__adminGameId || 'word-guess';
    localStorage.removeItem(getPreviewResetKey(id));
    toast(`Sample leaderboard restored for ${id}.`);
    render();
  });

    content.querySelectorAll("[data-register]").forEach(btn => { btn.addEventListener("click", () => { const id = btn.getAttribute("data-register"); if (!isSignedIn()) { window.__authNext = `#event/${id}`; toast("Please sign in to register."); location.hash = "#login"; return; } btn.disabled = true; btn.textContent = "Registering..."; setTimeout(() => { const ev = events.find(x => x.id === id); setRegState(id, true); setRegPending(id, !!(ev && ev.fee > 0)); toast(ev && ev.fee > 0 ? "Spot reserved. Payment pending (no online payment yet)." : "Registered successfully."); render(); }, 250); }); });
  content.querySelectorAll("[data-cancel-reg]").forEach(btn => { btn.addEventListener("click", () => { const id = btn.getAttribute("data-cancel-reg"); if(!confirm("Cancel this registration?")) return; setRegState(id, false); setRegPending(id, false); toast("Registration cancelled."); render(); }); });

  content.querySelectorAll("[data-events-filter]").forEach(btn => btn.addEventListener("click", () => { window.__eventsFilter = btn.getAttribute("data-events-filter"); render(); }));
  const search = document.getElementById("events-search"); if (search) { search.addEventListener("input", (e) => { window.__eventsQuery = e.target.value; const pos = e.target.selectionStart; render(); const s2 = document.getElementById("events-search"); if(s2){ s2.focus(); try{s2.setSelectionRange(pos,pos);}catch{} } }); }
  const typeSel = document.getElementById("events-type"); if (typeSel) typeSel.addEventListener("change", (e) => { window.__eventsType = e.target.value; render(); });
  const calBtn = document.getElementById("add-cal-btn"); if (calBtn) calBtn.addEventListener("click", () => { const ev = events.find(x=>x.id===calBtn.getAttribute("data-event-id")); if(ev) { downloadIcs(ev); toast("Calendar file downloaded."); } });
  const shareBtn = document.getElementById("share-btn"); if (shareBtn) shareBtn.addEventListener("click", () => { const ev = events.find(x=>x.id===shareBtn.getAttribute("data-event-id")); if(ev) shareEvent(ev); });
  content.querySelectorAll("[data-myevents-tab]").forEach(btn => btn.addEventListener("click", () => { window.__myEventsTab = btn.getAttribute("data-myevents-tab"); render(); }));

  const loginForm = document.getElementById("login-form"); if (loginForm) loginForm.addEventListener("submit", (e) => { e.preventDefault(); setSignedIn(true); const next = window.__authNext || "#profile"; window.__authNext = null; toast("Signed in (preview)."); location.hash = next; });
  const signupForm = document.getElementById("signup-form"); if (signupForm) signupForm.addEventListener("submit", (e) => { e.preventDefault(); const fd = new FormData(signupForm); localStorage.setItem("iedc_name", String(fd.get("name")||"Student Name")); localStorage.setItem("iedc_email", String(fd.get("email")||"student@thejusengg.ac.in")); localStorage.setItem("iedc_phone", String(fd.get("phone")||"")); setSignedIn(true); const next = window.__authNext || "#profile"; window.__authNext = null; toast("Account created (preview)."); location.hash = next; });

  const signOutBtn = document.getElementById("settings-signout"); if (signOutBtn) signOutBtn.addEventListener("click", () => { setSignedIn(false); toast("Signed out."); window.location.hash = "#profile"; });
  const delBtn = document.getElementById("delete-account-btn"); if (delBtn) delBtn.addEventListener("click", () => { if (confirm("Delete your account? This cannot be undone. (Preview: local state only)")) { setSignedIn(false); toast("Account deletion requested (TODO server)."); window.location.hash = "#home"; } });
  const resetBtn = document.getElementById("reset-prefs"); if (resetBtn) resetBtn.addEventListener("click", () => { prefs = { ...defaultPrefs, notifications:{...defaultPrefs.notifications} }; savePrefs(prefs); applyPrefs(prefs); toast("Preferences reset."); render(); });

  content.querySelectorAll("[data-pref]").forEach(btn => { btn.addEventListener("click", () => { const key = btn.getAttribute("data-pref"); const value = btn.getAttribute("data-value"); prefs = { ...prefs, [key]: value }; savePrefs(prefs); applyPrefs(prefs); render(); }); });
  content.querySelectorAll("[data-setting]").forEach(btn => { btn.addEventListener("click", () => { const key = btn.getAttribute("data-setting"); if (key === "showOnLeaderboard") { const next = !getShowOnLeaderboard(); setShowOnLeaderboard(next); toast(next ? "You will appear on leaderboards." : "You will appear as Anonymous on leaderboards."); render(); return; } if (key.startsWith("notif:")) { const n = key.split(":")[1]; prefs = { ...prefs, notifications: { ...prefs.notifications, [n]: !prefs.notifications[n] } }; } else { prefs = { ...prefs, [key]: !prefs[key] }; } savePrefs(prefs); applyPrefs(prefs); render(); }); });

  const profileForm = document.getElementById("profile-form"); if (profileForm) profileForm.addEventListener("submit", (e) => { e.preventDefault(); const fd = new FormData(profileForm); localStorage.setItem("iedc_name", String(fd.get("name")||"").trim() || "Student Name"); localStorage.setItem("iedc_college", String(fd.get("college")||"").trim()); localStorage.setItem("iedc_semester", String(fd.get("semester")||"").trim()); localStorage.setItem("iedc_phone", String(fd.get("phone")||"").trim()); toast("Profile updated."); render(); });
  const photoInput = document.getElementById("photo-input"); if (photoInput) photoInput.addEventListener("change", () => { const file = photoInput.files && photoInput.files[0]; if (!file) return; if (file.size > 2 * 1024 * 1024) { toast("Photo is too large (max 2 MB)."); return; } const reader = new FileReader(); reader.onload = () => { try { localStorage.setItem("iedc_photo", String(reader.result)); toast("Photo updated."); render(); } catch { toast("Could not save photo."); } }; reader.readAsDataURL(file); });

  const ideaForm = document.getElementById("idea-form"); if (ideaForm) ideaForm.addEventListener("submit", (e) => { e.preventDefault(); if (!isSignedIn()) { window.__authNext = "#ideas"; toast("Please sign in to submit an idea."); window.location.hash = "#login"; return; } const fd = new FormData(ideaForm); const title = String(fd.get("title")||"").trim(); const description = String(fd.get("description")||"").trim(); if (title.length < 3 || description.length < 10) { toast("Please fill in title and description."); return; } const list = loadIdeas(); list.unshift({ id: "idea_" + Date.now(), title, description, status: "new", createdAt: new Date().toLocaleString() }); saveIdeas(list); toast("Idea submitted. Thank you!"); render(); });
}

function openMenu() { menu.hidden = false; menuBtn.setAttribute("aria-expanded","true"); menuBtn.setAttribute("aria-label","Close menu"); menuIcon.innerHTML = '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>'; }
function closeMenu() { menu.hidden = true; menuBtn.setAttribute("aria-expanded","false"); menuBtn.setAttribute("aria-label","Open menu"); menuIcon.innerHTML = '<path d="M4 7h16"></path><path d="M4 12h16"></path><path d="M4 17h16"></path>'; }
menuBtn.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden ? openMenu() : closeMenu(); });
document.addEventListener("mousedown", (e) => { if (!menu.hidden && !menu.contains(e.target) && !menuBtn.contains(e.target)) closeMenu(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menu.hidden) { closeMenu(); menuBtn.focus(); return; }
  if (getRoute() !== "game/word-guess" || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  let k = null;
  if (e.key === "Enter") k = "enter";
  else if (e.key === "Backspace") k = "back";
  else if (/^[a-zA-Z]$/.test(e.key)) k = e.key.toLowerCase();
  if (!k) return;
  const btn = content.querySelector(`[data-wg-key="${k}"]`);
  if (btn) { e.preventDefault(); btn.click(); }
});
window.addEventListener("hashchange", () => { closeMenu(); render(); });
menu.addEventListener("click", (e) => { const item = e.target.closest("[data-menu-action]"); if (!item) return; const action = item.getAttribute("data-menu-action"); closeMenu(); if (action === "auth") { if (isSignedIn()) { setSignedIn(false); toast("Signed out."); window.location.hash = "#profile"; } else { window.location.hash = "#login"; } return; } const map = { games: "#games", ideas: "#ideas", settings: "#settings", "my-events": "#my-events", certificates: "#certificates" }; if (map[action]) window.location.hash = map[action]; });

syncAuthUi(); render();
