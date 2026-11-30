/* EduMax — frontend logic. Talks to the backend in ../server.py through /api. */
const $ = (id) => document.getElementById(id);
const STEP = 300, MIN_DURATION = 300, DEFAULT_DURATION = 1800;

const state = {
  token: localStorage.getItem('em_token') || '', user: null, authMode: 'register',
  grade: '', track: '', subjects: [], subject: null, files: {},
  duration: DEFAULT_DURATION, remaining: DEFAULT_DURATION, elapsed: 0,
  running: false, interval: null, sessionId: null,
};

/* ---------- helpers ---------- */
/* Offline version: no server. Everything is stored in this browser (localStorage).
   `api()` below mimics the server so the rest of the code stays the same. */
const DB = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('emo_' + k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem('emo_' + k, JSON.stringify(v)),
};
const DEFAULT_SUBJECTS = ['اللغة العربية', 'اللغة الإنجليزية', 'الرياضيات', 'العلوم', 'التاريخ'];
const localUser = () => ({ username: 'طالب', avatar: '', points: 0, sessions: 0, minutes: 0, ...DB.get('user', {}), rank: 1 });
const patchUser = (patch) => { DB.set('user', { ...DB.get('user', {}), ...patch }); return localUser(); };
function fileToAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الصورة غير صالحة'));
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
async function api(path, { method = 'GET', body, raw } = {}) {
  const [route, qs] = path.split('?'), q = new URLSearchParams(qs || ''), user = localUser();
  switch (method + ' ' + route) {
    case 'GET /me': return { user };
    case 'GET /leaderboard': return { top: [{ username: user.username, avatar: user.avatar, points: user.points }], me: user };
    case 'GET /subjects': {
      const grp = q.get('grp'), all = DB.get('subjects', {}), seeded = DB.get('seeded', {});
      if (!seeded[grp]) {
        let n = DB.get('sid', 0);
        all[grp] = DEFAULT_SUBJECTS.map((name) => ({ id: ++n, name })); seeded[grp] = true;
        DB.set('sid', n); DB.set('subjects', all); DB.set('seeded', seeded);
      }
      return { subjects: all[grp] || [] };
    }
    case 'POST /subjects': {
      const all = DB.get('subjects', {}), list = (all[body.grp] ||= []), name = (body.name || '').trim().slice(0, 35);
      if (!name) throw new Error('اكتب اسم المادة');
      if (list.some((s) => s.name === name)) throw new Error('المادة موجودة بالفعل');
      const id = DB.get('sid', 0) + 1; DB.set('sid', id); list.push({ id, name }); DB.set('subjects', all);
      return { ok: true };
    }
    case 'DELETE /subjects': {
      const all = DB.get('subjects', {}), id = +q.get('id');
      Object.keys(all).forEach((g) => (all[g] = all[g].filter((s) => s.id !== id))); DB.set('subjects', all);
      return { ok: true };
    }
    case 'POST /session/start': {
      const id = Date.now(), sess = DB.get('sess', {}); sess[id] = { started: Date.now(), finished: false, quiz: false };
      DB.set('sess', sess); return { id };
    }
    case 'POST /session/finish': {
      const sess = DB.get('sess', {}), s = sess[body.id];
      if (!s || s.finished) throw new Error('الجلسة غير موجودة');
      const seconds = Math.max(0, Math.min(body.seconds | 0, ((Date.now() - s.started) / 1000 | 0) + 3, 6 * 3600));
      s.finished = true; DB.set('sess', sess);
      const earned = Math.floor(seconds / 300);
      return { earned, user: patchUser({ points: user.points + earned, sessions: user.sessions + 1, minutes: user.minutes + Math.floor(seconds / 60) }) };
    }
    case 'POST /quiz': {
      const sess = DB.get('sess', {}), s = sess[body.id];
      if (!s || !s.finished || s.quiz) throw new Error('الكويز ده اتحسب قبل كده');
      s.quiz = true; DB.set('sess', sess);
      const bonus = body.score >= 5 ? 5 : 0;
      return { bonus, user: patchUser({ points: user.points + bonus }) };
    }
    case 'POST /avatar': return { user: patchUser({ avatar: await fileToAvatar(raw) }) };
    default: return {};
  }
}
function toast(msg) {
  $('toast').textContent = msg; $('toast').classList.add('show');
  setTimeout(() => $('toast').classList.remove('show'), 2600);
}
function showView(id) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  $(id).classList.add('active');
  document.querySelector('.top-actions .profile-chip').hidden = id === 'authView';
}
function setAvatar(el, user) {
  el.style.backgroundImage = user.avatar ? `url(${user.avatar})` : '';
  el.textContent = user.avatar ? '' : user.username.charAt(0).toUpperCase();
}
const groupKey = () => state.grade + '|' + (state.track || 'عام');

/* ---------- auth ---------- */
function setAuthMode(mode) {
  state.authMode = mode;
  document.querySelectorAll('[data-auth]').forEach((b) => b.classList.toggle('active', b.dataset.auth === mode));
  $('authSubmit').textContent = mode === 'register' ? 'إنشاء الحساب' : 'تسجيل الدخول';
  $('userHint').textContent = '';
}
let hintTimer;
$('authUser').oninput = () => {
  clearTimeout(hintTimer);
  if (state.authMode !== 'register') return;
  const name = $('authUser').value.trim();
  if (!name) { $('userHint').textContent = ''; return; }
  hintTimer = setTimeout(async () => {
    const r = await api('/username?u=' + encodeURIComponent(name)).catch(() => null);
    if (!r) return;
    $('userHint').textContent = !r.valid ? '3–20 حرف: حروف وأرقام و _ فقط' : r.available ? '✓ الاسم متاح' : '✗ الاسم مأخوذ';
    $('userHint').className = r.available ? 'ok' : 'bad';
  }, 350);
};
async function submitAuth() {
  const body = { username: $('authUser').value.trim(), password: $('authPass').value };
  try {
    const r = await api('/' + state.authMode, { method: 'POST', body });
    state.token = r.token; localStorage.setItem('em_token', r.token);
    setUser(r.user); $('authPass').value = ''; showView('homeView');
  } catch (e) { toast(e.message); }
}
async function signOut(callServer = true) {
  if (callServer) await api('/logout', { method: 'POST' }).catch(() => {});
  localStorage.removeItem('em_token'); state.token = ''; state.user = null; resetTimer();
  $('profileModal').classList.remove('show'); showView('authView');
}
function setUser(user) {
  state.user = user;
  ['headerAvatar', 'sideAvatar', 'rankAvatar', 'profileAvatar'].forEach((id) => setAvatar($(id), user));
  ['headerName', 'sideName', 'welcomeName', 'rankName'].forEach((id) => ($(id).textContent = user.username));
  $('pointsStat').textContent = $('rankPoints').textContent = user.points;
  $('sessionsStat').textContent = user.sessions; $('minutesStat').textContent = user.minutes;
  $('rankPosition').textContent = '#' + user.rank;
}

/* ---------- navigation ---------- */
function selectGrade(grade) {
  state.grade = grade; state.track = ''; state.subject = null;
  if (grade === 'تانية ثانوي') { $('systemGradeTitle').textContent = grade; showView('systemView'); }
  else enterDashboard();
}
function enterDashboard() {
  const label = state.grade + (state.track ? ' · ' + state.track : '');
  $('sideGrade').textContent = $('rankGrade').textContent = label;
  $('dashTrack').textContent = 'STUDY SPACE';
  showView('dashboardView'); setTab('overview'); loadSubjects();
}
function setTab(tab) {
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  $(tab + 'Tab').classList.add('active');
  if (tab === 'leaderboard') loadLeaderboard();
}

/* ---------- subjects (add / delete, saved on the server) ---------- */
async function loadSubjects() {
  try { state.subjects = (await api('/subjects?grp=' + encodeURIComponent(groupKey()))).subjects; }
  catch (e) { return toast(e.message); }
  if (!state.subjects.some((s) => s.id === state.subject?.id)) state.subject = state.subjects[0] || null;
  renderSubjects(); renderFiles();
}
function renderSubjects() {
  $('subjectList').innerHTML = '';
  state.subjects.forEach((s) => {
    const row = document.createElement('div'); row.className = 'subject-row';
    const pick = document.createElement('button');
    pick.className = 'subject-option' + (state.subject?.id === s.id ? ' active' : '');
    pick.textContent = '▤  ' + s.name;
    pick.onclick = () => { state.subject = s; renderSubjects(); renderFiles(); };
    const del = document.createElement('button');
    del.className = 'subject-delete'; del.title = 'حذف المادة'; del.textContent = '×';
    del.onclick = async () => {
      if (!confirm(`تحذف مادة «${s.name}»؟`)) return;
      try { await api('/subjects?id=' + s.id, { method: 'DELETE' }); await loadSubjects(); toast('تم حذف المادة'); }
      catch (e) { toast(e.message); }
    };
    row.append(pick, del); $('subjectList').appendChild(row);
  });
}
function renderFiles() {
  closeViewer(false);
  const s = state.subject;
  $('pdfEmpty').hidden = !!s; $('pdfContent').hidden = !s; if (!s) return;
  $('selectedSubjectTitle').textContent = s.name; $('pdfList').innerHTML = '';
  const key = s.id, items = state.files[key] || [];
  if (!items.length) {
    $('pdfList').innerHTML = '<div class="pdf-empty"><span>⌁</span><h3>لسه مفيش ملفات</h3><p>ارفع ملف PDF للمنهج أو المذكرة.</p></div>'; return;
  }
  items.forEach((f, i) => {
    const row = document.createElement('div'); row.className = 'pdf-item';
    row.innerHTML = '<span class="pdf-icon">▤</span><div class="pdf-meta"><strong></strong><small>PDF DOCUMENT</small></div><button class="open-file">فتح</button><button class="delete-file">حذف</button>';
    row.querySelector('strong').textContent = f.name;
    row.querySelector('.open-file').onclick = row.querySelector('.pdf-meta').onclick = () => openPdf(f);
    row.querySelector('.delete-file').onclick = () => { URL.revokeObjectURL(f.url); items.splice(i, 1); renderFiles(); };
    $('pdfList').appendChild(row);
  });
}

/* ---------- inline PDF viewer: opens inside the library panel, X goes back to the list ---------- */
const PDFJS_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
let pdfJsPromise = null, pdfToken = 0;
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return (pdfJsPromise ||= new Promise((resolve, reject) => {
    const sc = document.createElement('script'); sc.src = PDFJS_BASE + 'pdf.min.js';
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + 'pdf.worker.min.js'; resolve(window.pdfjsLib); };
    sc.onerror = () => { pdfJsPromise = null; reject(new Error('pdf.js not available')); };
    document.head.appendChild(sc);
  }));
}
function closeViewer(showList = true) {
  pdfToken++; const v = $('pdfViewer'); if (!v) return;
  v.hidden = true; v.replaceChildren();
  if (showList && state.subject) { $('pdfContent').hidden = false; }
}
async function openPdf(f) {
  const token = ++pdfToken, v = $('pdfViewer'); let scale = 1, doc = null, io = null;
  $('pdfContent').hidden = true; $('pdfEmpty').hidden = true; v.hidden = false;
  const mk = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const title = mk('strong', { textContent: f.name }), info = mk('small'), pages = mk('div', { className: 'pdf-pages' });
  const MAX_SCALE = 1, MIN_SCALE = 0.3;               // 100% = full width of the panel: can shrink, can never enlarge past it
  const zoom = (d) => { const n = Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(scale + d).toFixed(2))); if (n === scale) return; scale = n; syncZoomBtns(); if (doc) draw(); };
  const minus = mk('button', { textContent: '−', title: 'تصغير', onclick: () => zoom(-0.1) }), plus = mk('button', { textContent: '+', title: 'تكبير (حتى 100% فقط)', onclick: () => zoom(0.1) });
  const syncZoomBtns = () => { plus.disabled = scale >= MAX_SCALE; minus.disabled = scale <= MIN_SCALE; };
  const bar = mk('div', { className: 'pdf-bar' },
    mk('button', { className: 'pdf-x', textContent: '✕', title: 'إغلاق والرجوع للقائمة', onclick: () => closeViewer() }), title, info, minus, plus);
  syncZoomBtns();
  // ctrl+wheel / trackpad pinch: shrink only, never enlarge beyond 100% (and never zoom the whole page from inside the viewer)
  pages.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); if (e.deltaY > 0) zoom(-0.05); }, { passive: false });
  ['gesturestart', 'gesturechange'].forEach((t) => pages.addEventListener(t, (e) => e.preventDefault()));   // Safari/iPad pinch
  v.replaceChildren(bar, pages);
  pages.append(mk('div', { className: 'pdf-msg', textContent: 'جاري فتح الملف…' }));

  let drawId = 0;
  async function draw() {
    const my = ++drawId;
    if (io) io.disconnect(); pages.replaceChildren();
    const first = await doc.getPage(1), base = first.getViewport({ scale: 1 }); if (my !== drawId || token !== pdfToken) return;
    const width = Math.max(240, (pages.clientWidth - 24) * scale), css = width / base.width;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    info.textContent = doc.numPages + ' صفحة · ' + Math.round(scale * 100) + '%';
    const holders = [];
    io = new IntersectionObserver((entries) => entries.forEach(async (en) => {
      if (!en.isIntersecting || token !== pdfToken || my !== drawId) return;
      const h = en.target; io.unobserve(h); const pg = await doc.getPage(+h.dataset.n);
      if (token !== pdfToken || my !== drawId) return;
      const vp = pg.getViewport({ scale: css * dpr }), cv = mk('canvas');
      cv.width = vp.width; cv.height = vp.height; cv.style.width = vp.width / dpr + 'px'; cv.style.height = vp.height / dpr + 'px';
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      if (my === drawId && h.isConnected) h.replaceWith(cv);
    }), { root: pages, rootMargin: '700px 0px' });
    for (let n = 1; n <= doc.numPages; n++) {
      const h = mk('canvas'); h.dataset.n = n; h.width = 10; h.height = 10;
      h.style.width = width + 'px'; h.style.height = (width * base.height / base.width) + 'px'; holders.push(h); pages.append(h); io.observe(h);
    }
  }
  try {
    const lib = await loadPdfJs(); if (token !== pdfToken) return;
    doc = await lib.getDocument({ data: await f.file.arrayBuffer() }).promise; if (token !== pdfToken) return;
    await draw();
  } catch (err) {                                   // no internet for pdf.js -> use the browser's own PDF viewer
    if (token !== pdfToken) return;
    pages.replaceChildren(mk('iframe', { src: f.url, title: f.name })); info.textContent = '';
  }
}

/* ---------- leaderboard (real users only, nobody is fixed at the top) ---------- */
async function loadLeaderboard() {
  try {
    const r = await api('/leaderboard'); setUser(r.me); $('leaderboardList').innerHTML = '';
    r.top.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'leaderboard-row' + (i < 3 ? ' podium-' + (i + 1) : '');
      row.innerHTML = `<span class="place">${i < 3 ? ['♛', 'Ⅱ', 'Ⅲ'][i] : i + 1}</span><div class="avatar"></div><span class="student-name"></span><span class="student-points"></span>`;
      setAvatar(row.querySelector('.avatar'), s);
      const isMe = s.username === state.user.username;
      row.querySelector('.student-name').textContent = s.username + (isMe ? ' (أنت)' : '');
      row.querySelector('.student-points').textContent = s.points.toLocaleString('en-US') + ' نقطة';
      if (i === 0) row.querySelector('.place').classList.add('crown');
      $('leaderboardList').appendChild(row);
    });
  } catch (e) { toast(e.message); }
}

/* ---------- timer: ±5 minutes, minimum 5 ---------- */
function updateTimer() {
  const m = Math.floor(state.remaining / 60), s = state.remaining % 60;
  $('timerDisplay').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  $('timerTarget').textContent = 'جلسة ' + Math.round(state.duration / 60) + ' دقيقة';
  const progress = (state.duration - state.remaining) / state.duration;
  $('timerRing').style.background = `conic-gradient(var(--gold) ${progress * 360}deg,var(--line) 0deg)`;
}
function pauseTimer() {
  clearInterval(state.interval); state.interval = null; state.running = false;
  $('timerStart').textContent = 'استكمال الجلسة'; $('timerState').textContent = 'SESSION PAUSED';
}
async function startTimer() {
  if (state.running) return;
  if (!state.sessionId) {
    try { state.sessionId = (await api('/session/start', { method: 'POST' })).id; }
    catch (e) { return toast(e.message); }
  }
  state.running = true; $('timerStart').textContent = 'إيقاف مؤقت'; $('timerState').textContent = 'FOCUS IN PROGRESS';
  state.interval = setInterval(() => {
    state.remaining--; state.elapsed++; updateTimer();
    if (state.remaining <= 0) completeSession();
  }, 1000);
}
async function completeSession() {
  pauseTimer(); const seconds = state.elapsed, id = state.sessionId;
  try {
    const r = await api('/session/finish', { method: 'POST', body: { id, seconds } });
    setUser(r.user); toast('أحسنت! حصلت على ' + r.earned + ' نقطة');
  } catch (e) { toast(e.message); }
  resetTimer(); $('timerState').textContent = 'SESSION COMPLETE'; $('timerStart').textContent = 'ابدأ جلسة جديدة';
}
function resetTimer() {
  pauseTimer(); Object.assign(state, { duration: DEFAULT_DURATION, remaining: DEFAULT_DURATION, elapsed: 0, sessionId: null });
  $('timerStart').textContent = 'ابدأ الجلسة'; $('timerState').textContent = 'READY TO FOCUS'; updateTimer();
}
function adjustTimer(delta) {
  if (state.running || state.elapsed) return toast('اضبط الوقت قبل ما تبدأ الجلسة');
  const next = state.duration + delta;
  if (next < MIN_DURATION) return toast('أقل مدة للجلسة 5 دقائق');
  state.duration = state.remaining = next; updateTimer();
}

/* ---------- events ---------- */
document.querySelectorAll('[data-grade]').forEach((b) => (b.onclick = () => selectGrade(b.dataset.grade)));
document.querySelectorAll('[data-track]').forEach((b) => (b.onclick = () => { state.track = b.dataset.track; enterDashboard(); }));
document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
document.querySelectorAll('[data-jump]').forEach((b) => (b.onclick = () => setTab(b.dataset.jump)));
document.querySelectorAll('[data-back-home]').forEach((b) => (b.onclick = () => showView('homeView')));
document.querySelectorAll('[data-home]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); if (state.user) showView('homeView'); }));
document.querySelectorAll('[data-auth]').forEach((b) => (b.onclick = () => setAuthMode(b.dataset.auth)));
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('.modal-backdrop').classList.remove('show')));
$('authSubmit').onclick = submitAuth;
$('authPass').onkeydown = (e) => e.key === 'Enter' && submitAuth();
$('switchGrade').onclick = () => showView('homeView');
$('profileOpen').onclick = () => $('profileModal').classList.add('show');
$('logoutBtn').onclick = () => signOut();
$('avatarUpload').onchange = async (e) => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { setUser((await api('/avatar', { method: 'POST', raw: file })).user); toast('تم تغيير صورتك'); }
  catch (err) { toast(err.message); }
};
$('addSubjectBtn').onclick = () => $('subjectModal').classList.add('show');
$('saveSubject').onclick = async () => {
  const name = $('newSubjectName').value.trim(); if (!name) return toast('اكتب اسم المادة');
  try {
    await api('/subjects', { method: 'POST', body: { grp: groupKey(), name } });
    $('newSubjectName').value = ''; $('subjectModal').classList.remove('show');
    await loadSubjects(); state.subject = state.subjects.find((s) => s.name === name) || state.subject;
    renderSubjects(); renderFiles(); toast('تمت إضافة المادة');
  } catch (e) { toast(e.message); }
};
$('pdfUpload').onchange = (e) => {
  const file = e.target.files[0]; e.target.value = ''; if (!file || !state.subject) return;
  if (file.size > 25 * 1024 * 1024) return toast('حجم الملف أكبر من 25 ميجابايت');
  const item = { name: file.name, url: URL.createObjectURL(file), file };
  (state.files[state.subject.id] ||= []).push(item);
  renderFiles(); openPdf(item); toast('تمت إضافة الملف');
};
$('timerStart').onclick = () => (state.running ? pauseTimer() : startTimer());
$('plusFive').onclick = () => adjustTimer(STEP);
$('minusFive').onclick = () => adjustTimer(-STEP);
$('resetTimer').onclick = resetTimer;
$('themeToggle').onclick = () => {
  const light = document.body.classList.toggle('light');
  localStorage.setItem('em_theme', light ? 'light' : 'dark'); $('themeIcon').textContent = light ? '☾' : '☼';
};
if (localStorage.getItem('em_theme') === 'light') { document.body.classList.add('light'); $('themeIcon').textContent = '☾'; }

/* ---------- boot ---------- */
(async function boot() {
  updateTimer();
  setUser((await api('/me')).user); showView('homeView');
})();
