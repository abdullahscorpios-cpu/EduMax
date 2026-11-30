/* EduMax extras — themes, timer scenes, music & Quran, pomodoro, rating, quiz, planner, notes.
   Loaded after app.js and reuses its globals: state, api, toast, setUser, setTab, pauseTimer, ... */
(() => {
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const store = (k) => `em_${state.user ? state.user.username : '_'}_${k}`;
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(store(k))) ?? d; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(store(k), JSON.stringify(v));
  const today = () => new Date().toISOString().slice(0, 10);
  const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);
  const closeModal = () => document.getElementById('xModal')?.remove();
  function openModal(...nodes) {
    closeModal();
    const box = el('div', { className: 'modal' }, el('button', { className: 'modal-close', textContent: '×', onclick: closeModal }), ...nodes);
    document.body.appendChild(el('div', { className: 'modal-backdrop show', id: 'xModal' }, box));
    return box;
  }
  const btn = (text, onclick, cls = 'outline-btn') => el('button', { className: cls, textContent: text, onclick });

  /* ===== 1) themes: dark / light / night (video bg) / bloom (video bg) ===== */
  const fxBox = el('div', { id: 'fx' }); document.body.prepend(fxBox);
  const BG = { night: 'media/bg-night.mp4', bloom: 'media/bg-bloom.mp4' };
  const bgVid = el('video', { className: 'bg-video', muted: true, loop: true, autoplay: true, playsInline: true });
  bgVid.setAttribute('muted', ''); bgVid.setAttribute('playsinline', '');
  bgVid.onplaying = () => bgVid.classList.add('ready');
  fxBox.append(bgVid, el('div', { className: 'bg-shade' }));
  function applyTheme(t) {
    document.body.classList.remove('light', 'night', 'bloom');
    if (t === 'light') document.body.classList.add('light');
    if (t === 'night') document.body.classList.add('night');
    if (t === 'bloom') document.body.classList.add('light', 'bloom');
    localStorage.setItem('em_theme', t);
    $('themeIcon').textContent = { dark: '☼', light: '☾', night: '🌙', bloom: '🌸' }[t];
    fxBox.dataset.theme = t;
    if (BG[t]) {
      if (!bgVid.src.endsWith(BG[t])) { bgVid.classList.remove('ready'); bgVid.src = BG[t]; }
      fxBox.classList.add('on'); bgVid.play().catch(() => {});
    } else { fxBox.classList.remove('on'); bgVid.pause(); }
  }
  const THEMES = ['dark', 'light', 'night', 'bloom'];
  $('themeToggle').onclick = () => applyTheme(THEMES[(THEMES.indexOf(localStorage.getItem('em_theme') || 'dark') + 1) % 4]);
  $('themeToggle').title = 'تغيير المظهر: داكن / فاتح / ليلي / وردي';
  applyTheme(localStorage.getItem('em_theme') || 'dark');

  /* ===== 2) timer: video scenes, music & Quran (with a real player), pomodoro, stop ===== */
  const wrap = document.querySelector('.timer-wrap');
  wrap.dataset.scene = 'none';
  const sceneVid = el('video', { className: 'scene-video', muted: true, loop: true, autoplay: true, playsInline: true });
  sceneVid.setAttribute('muted', ''); sceneVid.setAttribute('playsinline', '');
  sceneVid.onplaying = () => sceneVid.classList.add('ready');
  wrap.append(sceneVid, el('div', { className: 'scene-shade' }));
  function setScene(id) {
    wrap.dataset.scene = id; localStorage.setItem('em_scene', id);
    sceneVid.classList.remove('ready');
    if (id === 'none') { sceneVid.pause(); sceneVid.removeAttribute('src'); sceneVid.load(); return; }
    sceneVid.src = `media/scene-${id}.mp4`; sceneVid.play().catch(() => {});
  }
  setScene(localStorage.getItem('em_scene') || 'none');
  // the video only runs while the timer tab is open (saves battery)
  const _setTab = setTab;
  setTab = function (tab) {
    _setTab(tab);
    if (tab === 'timer' && wrap.dataset.scene !== 'none') sceneVid.play().catch(() => {}); else sceneVid.pause();
  };

  const panel = el('div', { className: 'fab-panel', hidden: true });
  const scBtn = el('button', { className: 'fab', title: 'المشاهد', textContent: '🎬' });
  const muBtn = el('button', { className: 'fab', title: 'الموسيقى والقرآن', textContent: '🎵' });
  wrap.prepend(el('div', { className: 'fab-col' }, scBtn, muBtn), panel);
  let panelFor = '';
  const togglePanel = (which, build) => { panel.hidden = panelFor === which && !panel.hidden; panelFor = which; if (!panel.hidden) build(); };

  const SCENES = [['none', 'بدون مشهد'], ['coffee', '☕ كوب قهوة بيخلص'], ['rain', '🌧 نافذة ممطرة'], ['aurora', '🌌 الشفق القطبي'], ['waterfall', '💧 شلال']];
  function buildScenes() {
    panel.replaceChildren(el('h4', { textContent: 'المشاهد' }));
    SCENES.forEach(([id, name]) => panel.append(el('button', {
      className: 'opt' + (wrap.dataset.scene === id ? ' on' : ''), textContent: name,
      onclick: () => { setScene(id); buildScenes(); },
    })));
  }
  scBtn.onclick = () => togglePanel('scenes', buildScenes);

  const SURAHS = 'الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس'.split('|');
  const QURAN_URL = (n) => `https://server11.mp3quran.net/yasser/${String(n).padStart(3, '0')}.mp3`;
  const norm = (t) => t.replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  const myTracks = []; // music files added from the device during this visit

  // one global player: always visible while something is loaded, so you can always pause / stop
  const audio = el('audio', { preload: 'none' });
  const fmt = (t) => (isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '0:00');
  const pTitle = el('b'), pTime = el('small', { textContent: '0:00' });
  const pPlay = el('button', { className: 'p-btn main', textContent: '⏸', title: 'تشغيل / إيقاف مؤقت', onclick: () => (audio.paused ? audio.play().catch(() => {}) : audio.pause()) });
  const pStop = el('button', { className: 'p-btn', textContent: '■', title: 'إيقاف وإغلاق', onclick: () => stopAudio() });
  const pLoop = el('button', { className: 'p-btn', textContent: '🔁', title: 'تكرار', onclick: () => { audio.loop = !audio.loop; pLoop.classList.toggle('on', audio.loop); } });
  const pSeek = el('input', { type: 'range', min: 0, max: 1000, value: 0, oninput: () => { if (audio.duration) audio.currentTime = (audio.duration * pSeek.value) / 1000; } });
  const player = el('div', { className: 'player', hidden: true }, pPlay, pStop, el('div', { className: 'p-mid' }, pTitle, pSeek), pTime, pLoop);
  document.body.append(audio, player);
  let current = '', redrawMusic = () => {};
  audio.onplay = () => { pPlay.textContent = '⏸'; redrawMusic(); };
  audio.onpause = () => { pPlay.textContent = '▶'; redrawMusic(); };
  audio.onended = () => { if (!audio.loop) pPlay.textContent = '▶'; redrawMusic(); };
  audio.onerror = () => { if (current) toast('مش قادر أشغل الملف، اتأكد من النت أو الرابط'); };
  audio.ontimeupdate = () => { if (audio.duration) pSeek.value = (audio.currentTime / audio.duration) * 1000; pTime.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration); };
  function stopAudio() { audio.pause(); current = ''; audio.removeAttribute('src'); audio.load(); player.hidden = true; pSeek.value = 0; redrawMusic(); }
  function play(src, title) {
    if (current === src) return audio.paused ? audio.play().catch(() => {}) : audio.pause(); // same track = pause / resume
    current = src; audio.src = src; pTitle.textContent = title; pTime.textContent = '0:00'; player.hidden = false;
    audio.play().catch((e) => { if (e.name !== 'AbortError') toast('مش قادر أشغل الملف، اتأكد من النت أو الرابط'); });
  }
  const mark = (src) => (current === src ? (audio.paused ? '⏸ ' : '🔊 ') : '');

  muBtn.onclick = () => togglePanel('music', () => {
    const quran = el('div'), mine = el('div'), search = el('input', { type: 'search', placeholder: 'ابحث عن سورة…' });
    const draw = () => {
      quran.replaceChildren(el('h4', { textContent: '📖 القرآن الكريم — ياسر الدوسري' }));
      SURAHS.forEach((name, i) => norm(name).includes(norm(search.value)) &&
        quran.append(el('button', { className: 'opt' + (current === QURAN_URL(i + 1) ? ' on' : ''), textContent: `${mark(QURAN_URL(i + 1))}${i + 1}. سورة ${name}`, onclick: () => play(QURAN_URL(i + 1), 'سورة ' + name) })));
      mine.replaceChildren(...myTracks.map((t) => el('button', { className: 'opt' + (current === t.url ? ' on' : ''), textContent: `${mark(t.url)}♪ ${t.name}`, onclick: () => play(t.url, t.name) })));
    };
    redrawMusic = draw; search.oninput = draw;
    const file = el('input', { type: 'file', accept: 'audio/*', multiple: true, hidden: true, onchange: (e) => { [...e.target.files].forEach((f) => myTracks.push({ name: f.name, url: URL.createObjectURL(f) })); draw(); } });
    const link = el('input', { type: 'text', placeholder: 'الصق رابط موسيقى هادية (mp3) واضغط Enter', onkeydown: (e) => e.key === 'Enter' && link.value.trim() && play(link.value.trim(), 'موسيقى') });
    panel.replaceChildren(el('h4', { textContent: '🎵 موسيقى هادية' }), link, el('label', { className: 'opt', textContent: '+ أضف موسيقى من جهازك' }, file), mine, search, quran);
    draw();
  });

  // pomodoro (25 study / 5 break) + red stop button
  state.pomo = false; state.breakMode = false;
  const pomo = el('button', { className: 'pomo', textContent: '🍅 دورة الطماطم', onclick: () => {
    if (state.running || state.elapsed) return toast('اضبطها قبل ما تبدأ الجلسة');
    state.pomo = !state.pomo; pomo.classList.toggle('on', state.pomo); resetTimer();
    toast(state.pomo ? '25 دقيقة مذاكرة + 5 راحة' : 'تم إيقاف دورة الطماطم'); } });
  $('timerRing').before(pomo);
  const stopBtn = el('button', { className: 'stop-btn', title: 'إنهاء الجلسة', textContent: '■', onclick: () => stopSession() });
  $('timerStart').after(stopBtn);

  const _reset = resetTimer, _start = startTimer, _complete = completeSession;
  resetTimer = function () { _reset(); state.breakMode = false; if (state.pomo) state.duration = state.remaining = 1500; updateTimer(); };
  $('resetTimer').onclick = () => resetTimer();
  startTimer = async function () {
    closeModal(); // starting to work cancels any open quiz
    if (!state.breakMode) return _start();
    if (state.running) return;
    state.running = true; $('timerStart').textContent = 'إيقاف مؤقت'; $('timerState').textContent = 'BREAK TIME ☕';
    state.interval = setInterval(() => { state.remaining--; updateTimer(); if (state.remaining <= 0) completeSession(); }, 1000);
  };
  completeSession = async function () {
    if (state.breakMode) { pauseTimer(); toast('خلصت الراحة، يلا نذاكر 💪'); return resetTimer(); }
    const sid = state.sessionId; await _complete(); afterSession(sid);
    if (state.pomo) { state.breakMode = true; state.duration = state.remaining = 300; updateTimer(); $('timerState').textContent = 'BREAK TIME ☕'; $('timerStart').textContent = 'ابدأ الراحة (5 دقايق)'; }
  };
  async function stopSession() {
    if (state.breakMode) return resetTimer();
    pauseTimer(); const sid = state.sessionId, secs = state.elapsed;
    if (!sid || secs < 60) { resetTimer(); return toast('الجلسة أقل من دقيقة، اتلغت'); }
    try {
      const r = await api('/session/finish', { method: 'POST', body: { id: sid, seconds: secs } });
      setUser(r.user); toast(`خلصت الجلسة وكسبت ${r.earned} نقطة`);
    } catch (e) { toast(e.message); }
    resetTimer(); afterSession(sid);
  }

  /* ===== 3) after a session: satisfaction + stars -> "what did you study?" -> quiz ===== */
  const SAT = ['مقبول', 'جيد', 'جيد جداً', 'ممتاز'];
  const starsText = (v) => '★'.repeat(Math.floor(v)) + (v % 1 ? '⯨' : '') + '☆'.repeat(5 - Math.ceil(v));
  function askRating(title, next) {
    let sat = '', stars = 3;
    const label = el('div', { className: 'stars', textContent: starsText(stars) });
    const range = el('input', { type: 'range', min: 0.5, max: 5, step: 0.5, value: stars, oninput: () => { stars = +range.value; label.textContent = starsText(stars) + ' ' + stars; } });
    const row = el('div', { className: 'row' });
    SAT.forEach((s) => row.append(el('button', { className: 'outline-btn', textContent: s, onclick: (e) => { sat = s; [...row.children].forEach((b) => (b.style.borderColor = '')); e.target.style.borderColor = 'var(--gold)'; } })));
    openModal(el('h2', { textContent: title }), row, label, range,
      btn('التالي', () => { const log = load('ratings', []); log.push({ date: today(), sat, stars }); save('ratings', log); next({ sat, stars }); }, 'gold-btn full'));
  }
  function afterSession(sid) {
    askRating('رضاك عن مذاكرة النهارده؟', () => askStudied(sid));
  }
  function askStudied(sid) {
    const sel = el('select');
    [...state.subjects.map((s) => s.name), 'لم أدرس', 'none'].forEach((n) => sel.append(el('option', { value: n, textContent: n })));
    const lesson = el('input', { placeholder: 'اسم الدرس' });
    openModal(el('h2', { textContent: 'ها ذاكرت إيه يا قمور؟' }), el('label', { textContent: 'المادة' }, sel), el('label', { textContent: 'الدرس' }, lesson),
      btn('كمّل', () => {
        if (['لم أدرس', 'none'].includes(sel.value) || !sid) return closeModal();
        chooseQuiz(sid, sel.value);
      }, 'gold-btn full'));
  }

  /* ===== 4) quiz: starter bank by subject (edit BANK to add your curriculum) or my own questions ===== */
  // format: [question, correct, wrong1, wrong2, wrong3]
  const BANK = {
    ar: [['الفاعل في الجملة الفعلية يكون:', 'مرفوعاً', 'منصوباً', 'مجروراً', 'مجزوماً'], ['جمع كلمة «كتاب»:', 'كتب', 'كتابات', 'كاتبون', 'مكاتب'], ['ضد كلمة «كرم»:', 'بخل', 'شجاعة', 'حلم', 'صدق'], ['«إنّ» وأخواتها تنصب:', 'المبتدأ', 'الخبر', 'الفاعل', 'المفعول'], ['علامة نصب جمع المذكر السالم:', 'الياء', 'الواو', 'الألف', 'الفتحة']],
    en: [["Past of 'go':", 'went', 'goed', 'gone', 'going'], ['She ___ a student.', 'is', 'are', 'am', 'be'], ["Plural of 'child':", 'children', 'childs', 'childes', 'childrens'], ["Opposite of 'big':", 'small', 'large', 'huge', 'tall'], ['I ___ breakfast every day.', 'have', 'has', 'having', 'am have']],
    math: [['12 × 8 =', '96', '88', '98', '108'], ['مساحة مستطيل طوله 6 وعرضه 4:', '24', '20', '10', '48'], ['الجذر التربيعي لـ 81:', '9', '8', '7', '11'], ['3² + 4² =', '25', '49', '7', '12'], ['مجموع زوايا المثلث:', '180°', '90°', '360°', '270°']],
    sci: [['الغاز اللازم للتنفس:', 'الأكسجين', 'النيتروجين', 'الهيليوم', 'الهيدروجين'], ['الرمز الكيميائي للماء:', 'H2O', 'CO2', 'O2', 'NaCl'], ['أقرب كوكب للشمس:', 'عطارد', 'الزهرة', 'المريخ', 'الأرض'], ['العملية التي تصنع بها النباتات غذاءها:', 'البناء الضوئي', 'التنفس', 'الهضم', 'الإخراج'], ['وحدة قياس القوة:', 'نيوتن', 'جول', 'واط', 'باسكال']],
    his: [['من بنى الأهرامات؟', 'المصريون القدماء', 'الرومان', 'الفرس', 'اليونان'], ['عاصمة مصر في الدولة القديمة:', 'منف', 'طيبة', 'الإسكندرية', 'أسوان'], ['من وحّد القطرين؟', 'مينا (نعرمر)', 'رمسيس الثاني', 'أحمس', 'خوفو'], ['مؤسس مدينة الإسكندرية:', 'الإسكندر الأكبر', 'قمبيز', 'بطليموس', 'قسطنطين'], ['عام انتصار أكتوبر:', '1973', '1967', '1956', '1952']],
  };
  const topicOf = (name) => (/عرب/.test(name) ? 'ar' : /إنجل|انجل|english/i.test(name) ? 'en' : /رياض|math/i.test(name) ? 'math' : /علوم|فيزياء|كيمياء|أحياء|science/i.test(name) ? 'sci' : /تاريخ|دراسات|history/i.test(name) ? 'his' : '');
  // a proper form instead of 5 popups; resolves with the saved question or null
  function makeQuestion(subject) {
    return new Promise((resolve) => {
      const q = el('textarea', { placeholder: 'اكتب السؤال', rows: 3 }), ok = el('input', { placeholder: 'الإجابة الصحيحة ✔' });
      const wrong = [1, 2, 3].map((i) => el('input', { placeholder: `إجابة خاطئة ${i}` }));
      const box = openModal(el('span', { className: 'eyebrow', textContent: 'NEW QUESTION' }), el('h2', { textContent: 'صنع سؤال' }),
        el('label', { textContent: 'السؤال' }, q), el('label', { textContent: 'الإجابة الصحيحة' }, ok), el('label', { textContent: 'ثلاث إجابات خاطئة' }, ...wrong),
        btn('حفظ السؤال', () => {
          if (!q.value.trim() || !ok.value.trim()) return toast('اكتب السؤال والإجابة الصحيحة');
          const item = [q.value.trim(), ok.value.trim(), ...wrong.map((w, i) => w.value.trim() || `—${i + 1}`), subject || ''];
          const all = load('myq', []); all.push(item); save('myq', all); closeModal(); resolve(item);
        }, 'gold-btn full'));
      box.querySelector('.modal-close').onclick = () => { closeModal(); resolve(null); };
      q.focus();
    });
  }
  function chooseQuiz(sid, subject) {
    openModal(el('h2', { textContent: 'كويز من 5 أسئلة' }), el('p', { className: 'hint', textContent: 'مادة: ' + subject }),
      btn('🎲 أسئلة عشوائية على المادة', () => {
        const pool = BANK[topicOf(subject)] || shuffle(Object.values(BANK).flat());
        runQuiz(sid, shuffle(pool).slice(0, 5));
      }, 'gold-btn full'),
      btn('✍ هصنع الأسئلة بنفسي', async () => {
        const mine = load('myq', []).filter((q) => !q[5] || q[5] === subject);
        while (mine.length < 5 && confirm(`معاك ${mine.length} من 5 أسئلة. تضيف سؤال؟`)) { const q = await makeQuestion(subject); if (!q) break; mine.push(q); }
        mine.length ? runQuiz(sid, shuffle(mine).slice(0, 5)) : closeModal();
      }, 'outline-btn full-w'));
  }
  const VERDICT = ['5555 إيه الدرجة الزبالة دي؟', 'درجة زبالة، ذاكر عدل', 'شد حيلك يا ضناي', 'ركز في المذاكرة يا زفت', 'هانت قربت يا بطل', 'برافو إيه الشطارة والجمدان ده يابني'];
  function runQuiz(sid, qs) {
    let i = 0, score = 0;
    const ask = () => {
      if (i >= qs.length) return finish();
      const [q, ok, ...rest] = qs[i], box = el('div');
      shuffle([ok, ...rest.slice(0, 3)]).forEach((o) => box.append(el('button', { className: 'q-opt', textContent: o, onclick: (e) => {
        const right = o === ok; score += right; e.target.classList.add(right ? 'ok' : 'no');
        [...box.children].forEach((b) => { b.onclick = null; if (b.textContent === ok) b.classList.add('ok'); });
        setTimeout(() => { i++; ask(); }, 900);
      } })));
      openModal(el('span', { className: 'eyebrow', textContent: `سؤال ${i + 1} / ${qs.length}` }), el('h2', { textContent: q }), box);
    };
    const finish = async () => {
      let bonus = '';
      try { const r = await api('/quiz', { method: 'POST', body: { id: sid, score } }); setUser(r.user); if (r.bonus) bonus = ` (+${r.bonus} نقاط 🎁)`; } catch { /* already counted */ }
      openModal(el('div', { className: 'verdict', textContent: `${score}/${qs.length} — ${VERDICT[score] ?? VERDICT[5]}${bonus}` }), btn('تمام', closeModal, 'gold-btn full'));
      if (score === 5) for (let k = 0; k < 18; k++) setTimeout(() => { const s = el('span', { className: 'rise', textContent: k % 2 ? '👏' : '🎉' }); s.style.left = Math.random() * 92 + 'vw'; document.body.append(s); setTimeout(() => s.remove(), 3400); }, k * 140);
    };
    ask();
  }

  /* ===== 5) planner: daily plan, reminders, end-of-day check-in ===== */
  const nav = document.querySelector('.sidebar nav');
  const planNav = el('button', { className: 'nav-item', innerHTML: '<span>✓</span> خطتي', onclick: () => setTab('plan') }); planNav.dataset.tab = 'plan';
  nav.append(planNav);
  const planTab = el('div', { className: 'tab-panel', id: 'planTab' });
  document.querySelector('.dashboard-content').append(planTab);
  const planText = el('input', { type: 'text', placeholder: 'هتعمل إيه؟ (مثلاً: حل تمارين رياضيات)' });
  const planTime = el('input', { type: 'time', value: '17:00' }), planDate = el('input', { type: 'date', value: today() });
  const planDaily = el('input', { type: 'checkbox' });
  const planList = el('div');
  planTab.append(el('div', { className: 'section-head' }, el('div', {}, el('span', { className: 'eyebrow', textContent: 'DAILY PLAN' }), el('h2', { textContent: 'جدول وخطط المذاكرة' }))),
    el('div', { className: 'plan-form' }, planText, planDate, planTime, el('label', { className: 'hint' }, planDaily, ' كل يوم'),
      btn('+ إضافة', () => {
        if (!planText.value.trim()) return toast('اكتب الخطة الأول');
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
        const plans = load('plans', []); plans.push({ id: Date.now(), text: planText.value.trim(), time: planTime.value, date: planDate.value, daily: planDaily.checked });
        save('plans', plans); planText.value = ''; drawPlans();
      }, 'gold-btn small')), planList);
  const dueToday = (p) => p.daily || p.date === today();
  function drawPlans() {
    const plans = load('plans', []), done = load('done', {}); planList.replaceChildren();
    plans.sort((a, b) => (a.daily ? today() : a.date).localeCompare(b.daily ? today() : b.date) || a.time.localeCompare(b.time)).forEach((p) => {
      const key = today() + p.id, row = el('div', { className: 'plan-row' + (done[key] ? ' done' : '') });
      row.append(el('input', { type: 'checkbox', checked: !!done[key], disabled: !dueToday(p), onchange: (e) => { done[key] = e.target.checked; save('done', done); drawPlans(); } }),
        el('span', { textContent: p.text }), el('small', { textContent: `${p.daily ? 'كل يوم' : p.date} · ${p.time}` }),
        el('button', { className: 'subject-delete', textContent: '×', onclick: () => { save('plans', load('plans', []).filter((x) => x.id !== p.id)); drawPlans(); } }));
      planList.append(row);
    });
    if (!plans.length) planList.append(el('p', { className: 'hint', textContent: 'لسه مفيش خطط. ضيف أول خطة ليك.' }));
  }
  const notified = new Set();
  function tick() {
    if (!state.user) return;
    const now = new Date(), hm = now.toTimeString().slice(0, 5);
    load('plans', []).filter(dueToday).forEach((p) => {
      const key = today() + p.id;
      if (p.time === hm && !notified.has(key)) {
        notified.add(key); toast('⏰ ' + p.text);
        if ('Notification' in window && Notification.permission === 'granted') new Notification('EduMax', { body: p.text });
      }
    });
    if (now.getHours() >= 21 && load('eod', '') !== today() && !document.getElementById('xModal') && !state.running) endOfDay();
  }
  function endOfDay() {
    save('eod', today());
    const plans = load('plans', []).filter(dueToday), done = load('done', {}), n = plans.filter((p) => done[today() + p.id]).length;
    openModal(el('h2', { textContent: 'إيه رأيك في النهارده؟' }),
      el('p', { className: 'hint', textContent: plans.length ? `حققت ${n} من ${plans.length} من خطتك. حققت كل حاجة ولا لا؟` : 'حققت اللي كنت عايزه النهارده ولا لا؟' }),
      btn('قيّم يومك', () => askRating('قيّم مذاكرة النهارده', closeModal), 'gold-btn full'));
  }
  setInterval(tick, 30000); setTimeout(tick, 4000); drawPlans();
  const _loadUser = setUser; setUser = function (u) { _loadUser(u); drawPlans(); };

  /* ===== 6) notes: a tablet-style notebook (typing + handwriting + highlighter + eraser + undo/redo) ===== */
  const PW = 900, PH = 800;                       // logical paper size; scaled to fit the screen
  const noteFab = el('button', { className: 'note-fab', title: 'مذكراتي', textContent: '✎', hidden: true });
  const drawer = el('div', { className: 'note-drawer' });
  document.body.append(noteFab, drawer);
  const openDrawer = () => { drawer.classList.add('open'); openNotes(); };
  const closeDrawer = () => { drawer.classList.remove('open'); persistNow(); };
  noteFab.onclick = () => (drawer.classList.contains('open') ? closeDrawer() : openDrawer());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open') && !document.getElementById('xModal')) closeDrawer(); });
  setInterval(() => { noteFab.hidden = !state.user || drawer.classList.contains('open'); if (!state.user) drawer.classList.remove('open'); }, 600);

  let pages = [], cur = 0, mode = 'type', ruler = false, saveT;
  const TOOLS = { pen: { w: 3, a: 1, c: '#111111' }, pencil: { w: 2, a: 0.8, c: '#555a66' }, marker: { w: 8, a: 1, c: '#ff3b4f' }, hl: { w: 22, a: 0.4, c: '#ffd60a' } };
  const ui = { size: 1, font: 'Cairo', fsize: 18, tcolor: '#1f2430', paper: 'lines', ...load('notesui', {}) };
  const COLORS = ['#34c759', '#0a84ff', '#111111', null, '#ff3b4f', '#ffd60a'];   // null = custom picker
  const persistNow = () => { clearTimeout(saveT); if (pages.length) save('notes', pages); };
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(persistNow, 400); };
  const newPage = () => ({ text: '', strokes: [] });

  function toolIcon(kind, color) {
    const svg = (inner) => `<svg viewBox="0 0 28 72" width="28" height="72">${inner}</svg>`;
    const st = 'stroke="#c9ccd3" stroke-width="1"';
    return {
      pen: svg(`<rect x="8" y="24" width="12" height="46" rx="3" fill="#fbfbfc" ${st}/><polygon points="8,24 20,24 14,5" fill="${color}"/><rect x="8" y="36" width="12" height="3" fill="${color}"/>`),
      pencil: svg(`<rect x="8" y="26" width="12" height="44" rx="2" fill="#e3e4e8" ${st}/><polygon points="8,26 20,26 14,6" fill="#e8c9a0"/><polygon points="11.5,14 16.5,14 14,6" fill="${color}"/>`),
      marker: svg(`<rect x="6" y="28" width="16" height="42" rx="3" fill="#fbfbfc" ${st}/><rect x="6" y="40" width="16" height="14" fill="${color}"/><polygon points="6,28 22,28 18,8 10,8" fill="${color}"/>`),
      hl: svg(`<rect x="6" y="30" width="16" height="40" rx="3" fill="#fbfbfc" ${st}/><rect x="6" y="46" width="16" height="9" fill="${color}"/><polygon points="6,30 22,30 19,10 9,10" fill="${color}" opacity=".85"/>`),
      eraser: svg(`<rect x="6" y="22" width="16" height="48" rx="5" fill="#f6b3ba" ${st}/><rect x="6" y="22" width="16" height="12" rx="5" fill="#fbd5d9"/>`),
      ruler: svg(`<rect x="4" y="4" width="20" height="66" rx="2" fill="#f3f4f6" ${st}/>${[...Array(10)].map((_, i) => `<line x1="4" x2="${i % 2 ? 11 : 15}" y1="${12 + i * 6}" y2="${12 + i * 6}" stroke="#8b909a"/>`).join('')}`),
    }[kind];
  }

  function openNotes() {
    try { Object.entries(load('notescolors', {})).forEach(([k, c]) => { if (TOOLS[k] && /^#[0-9a-f]{6}$/i.test(c)) TOOLS[k].c = c; }); } catch {}
    pages = load('notes', [newPage()]).map((p) => ({ text: p.text || '', strokes: p.strokes || [], img: p.img || '' }));
    if (!pages.length) pages.push(newPage());
    cur = Math.min(cur, pages.length - 1);
    const hist = new Map();                                      // page -> {undo, redo}  (memory only)
    const H = () => { if (!hist.has(pages[cur])) hist.set(pages[cur], { undo: [], redo: [] }); return hist.get(pages[cur]); };

    /* --- paper: highlighter layer (under text) -> text -> ink layer --- */
    const sheet = el('div', { className: 'sheet' });
    const cvHL = el('canvas', { width: PW, height: PH, className: 'cv-hl' }), cvInk = el('canvas', { width: PW, height: PH, className: 'cv-ink' });
    const ta = el('textarea', { placeholder: 'اكتب مذكراتك هنا… أو اختار قلم وارسم', spellcheck: false, oninput: () => { pages[cur].text = ta.value; persist(); } });
    sheet.append(cvHL, ta, cvInk);
    const box = el('div', { className: 'sheet-box' }, sheet), scroll = el('div', { className: 'note-scroll' }, box);
    const g = (cv) => cv.getContext('2d'); const imgCache = new Map();

    function paint() {
      const hl = g(cvHL), ink = g(cvInk); hl.clearRect(0, 0, PW, PH); ink.clearRect(0, 0, PW, PH);
      const src = pages[cur].img;
      if (src) {
        let im = imgCache.get(src);
        if (!im) { im = new Image(); im.onload = () => paint(); im.src = src; imgCache.set(src, im); }
        if (im.complete && im.naturalWidth) ink.drawImage(im, 0, 0, PW, PH);
      }
      [...pages[cur].strokes, ...(live ? [live] : [])].forEach(drawStroke);
    }
    function drawStroke(s) {
      const ctx = g(s.t === 'hl' ? cvHL : cvInk), p = s.p;
      ctx.save(); ctx.globalAlpha = s.a; ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = s.w;
      ctx.lineCap = s.t === 'hl' ? 'butt' : 'round'; ctx.lineJoin = 'round';
      if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], s.w / 2, 0, 7); ctx.fill(); }
      else {
        ctx.beginPath(); ctx.moveTo(...p[0]);
        for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        ctx.lineTo(...p[p.length - 1]); ctx.stroke();    // ONE path per stroke -> no darker spots where it overlaps itself
      }
      ctx.restore();
    }
    const snapshot = () => { const h = H(); h.undo.push(pages[cur].strokes.slice()); if (h.undo.length > 80) h.undo.shift(); h.redo = []; syncUndo(); };
    const undo = () => { const h = H(); if (!h.undo.length) return; h.redo.push(pages[cur].strokes); pages[cur].strokes = h.undo.pop(); paint(); persist(); syncUndo(); };
    const redo = () => { const h = H(); if (!h.redo.length) return; h.undo.push(pages[cur].strokes); pages[cur].strokes = h.redo.pop(); paint(); persist(); syncUndo(); };

    /* --- pointer handling (finger, mouse or Apple Pencil) --- */
    let live = null, erasing = false, lastPen = 0, start = null;
    const pos = (e) => { const r = cvInk.getBoundingClientRect(); return [+(((e.clientX - r.left) * PW) / r.width).toFixed(1), +(((e.clientY - r.top) * PH) / r.height).toFixed(1)]; };
    const eraseAt = ([x, y]) => {
      const segD = ([ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(x - (ax + t * dx), y - (ay + t * dy)); };
      const hit = (s) => (s.p.length === 1 ? Math.hypot(s.p[0][0] - x, s.p[0][1] - y) : Math.min(...s.p.slice(1).map((q, i) => segD(s.p[i], q)))) < 14 + s.w / 2;
      const keep = pages[cur].strokes.filter((s) => !hit(s));
      if (keep.length !== pages[cur].strokes.length) { if (!erasing.snap) { snapshot(); erasing.snap = true; } pages[cur].strokes = keep; paint(); persist(); }
    };
    cvInk.onpointerdown = (e) => {
      if (mode === 'type') return;
      if (e.pointerType === 'pen') lastPen = Date.now(); else if (e.pointerType === 'touch' && Date.now() - lastPen < 1500) return; // palm rejection
      e.preventDefault(); cvInk.setPointerCapture(e.pointerId);
      const pt = pos(e);
      if (mode === 'eraser') { erasing = { snap: false }; return eraseAt(pt); }
      const T = TOOLS[mode]; start = pt;
      live = { t: mode, c: T.c, w: Math.max(1, T.w * ui.size), a: T.a, p: [pt] }; paint();
    };
    cvInk.onpointermove = (e) => {
      if (e.pointerType === 'pen') lastPen = Date.now();
      if (erasing) return eraseAt(pos(e));
      if (!live) return;
      const pt = pos(e);
      if (ruler) {                                   // ruler = perfect straight line (snaps to 0/45/90 degrees)
        let [x, y] = pt; const dx = x - start[0], dy = y - start[1], ang = Math.atan2(dy, dx), len = Math.hypot(dx, dy), step = Math.PI / 4;
        const near = Math.round(ang / step) * step;
        if (Math.abs(ang - near) < 0.07) { x = start[0] + Math.cos(near) * len; y = start[1] + Math.sin(near) * len; }
        live.p = [start, [x, y]];
      } else {
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        (evs.length ? evs : [e]).forEach((ev) => { const q = pos(ev), l = live.p[live.p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= 0.8) live.p.push(q); });
      }
      cancelAnimationFrame(live.raf); live.raf = requestAnimationFrame(paint);
    };
    const end = () => {
      if (erasing) { erasing = false; return; }
      if (!live) return; const s = live; live = null; cancelAnimationFrame(s.raf); delete s.raf;
      snapshot(); pages[cur].strokes.push(s); paint(); persist();
    };
    cvInk.onpointerup = end; cvInk.onpointercancel = end;

    /* --- paper style, fonts, fit-to-screen --- */
    const applyPaper = () => {
      sheet.dataset.paper = ui.paper; ta.style.fontFamily = ui.font; ta.style.fontSize = ui.fsize + 'px'; ta.style.color = ui.tcolor;
      ta.style.lineHeight = ui.paper === 'lines' ? '36px' : '1.9';
    };
    const fit = () => {
      const w = scroll.clientWidth - 20, h = scroll.clientHeight - 110, s = Math.max(0.3, Math.min(1.15, w / PW, h / PH));
      sheet.style.transform = `scale(${s})`; box.style.width = PW * s + 'px'; box.style.height = PH * s + 'px';
    };
    const ro = new ResizeObserver(fit);

    /* --- top bar --- */
    const counter = el('b', { className: 'counter' });
    const show = () => {
      ta.value = pages[cur].text; counter.textContent = `${cur + 1} / ${pages.length}`; applyPaper(); paint(); syncUndo();
      if (mode === 'type') setTimeout(() => ta.focus({ preventScroll: true }), 0);
    };
    const go = (d) => { persistNow(); cur = (cur + d + pages.length) % pages.length; show(); };
    const addPage = () => { pages.push(newPage()); cur = pages.length - 1; persistNow(); show(); };
    const top = el('div', { className: 'note-top' },
      btn('✕', closeDrawer, 'n-btn close'),
      el('div', { className: 'pager' }, btn('›', () => go(1), 'n-btn'), counter, btn('‹', () => go(-1), 'n-btn')),
      btn('＋ صفحة', addPage, 'n-btn'),
      btn('❓ صنع سؤال', async () => {
        const item = await makeQuestion(state.subject ? state.subject.name : '');
        if (!item) return;
        const block = `❓ ${item[0]}\n✔ ${item[1]}`;                        // goes into the notes AND the quiz bank
        pages[cur].text = (pages[cur].text.trim() ? pages[cur].text.replace(/\s*$/, '\n\n') : '') + block + '\n'; ta.value = pages[cur].text; persistNow();
        toast('اتكتب السؤال في المذكرة واتحفظ في الكويز ✓');
      }, 'n-btn q'),
      btn('🗑', () => { if (!confirm('تمسح الصفحة دي؟')) return; pages.splice(cur, 1); if (!pages.length) pages.push(newPage()); cur = Math.min(cur, pages.length - 1); persistNow(); show(); }, 'n-btn'));

    /* --- bottom floating toolbar (like the iPad markup bar) --- */
    const tb = el('div', { className: 'note-tools' });
    const menu = el('div', { className: 'note-menu', hidden: true });
    const swatches = el('div', { className: 'swatches' });
    const toolsRow = el('div', { className: 'tools' });
    const undoB = btn('↶', undo, 'round'), redoB = btn('↷', redo, 'round');
    const syncUndo = () => { const h = hist.get(pages[cur]); undoB.disabled = !h || !h.undo.length; redoB.disabled = !h || !h.redo.length; };
    const pick = (c, drag = false) => {
      if (!TOOLS[mode]) return; TOOLS[mode].c = c; save('notescolors', Object.fromEntries(Object.entries(TOOLS).map(([k, v]) => [k, v.c])));
      if (drag) { drawTools(); markSwatches(); } else drawBar();       // while dragging in the picker keep the <input> alive
    };
    const markSwatches = () => {
      const cur = (TOOLS[mode]?.c || '').toLowerCase();
      [...swatches.children].forEach((n) => { const isCustom = n.classList.contains('rainbow'); n.classList.toggle('on', isCustom ? !COLORS.includes(cur) : n.dataset.c === cur); if (isCustom && !COLORS.includes(cur)) n.style.background = cur; else if (isCustom) n.style.background = ''; });
    };
    const setMode = (m) => { mode = m; cvInk.style.pointerEvents = m === 'type' ? 'none' : 'auto'; sheet.classList.toggle('drawing', m !== 'type'); drawBar(); if (m === 'type') ta.focus({ preventScroll: true }); };
    function drawTools() {
      const list = [['type', null, 'كتابة بالكيبورد'], ['pen', 'pen', 'قلم'], ['pencil', 'pencil', 'قلم رصاص'], ['marker', 'marker', 'ماركر'], ['hl', 'hl', 'هايلايت (شفاف ومش بيغطي الكلام)'], ['eraser', 'eraser', 'ممحاة (بتمسح الخط كله)']];
      toolsRow.replaceChildren(...list.map(([m, kind, title]) => {
        const b = el('button', { className: 'tool' + (mode === m ? ' on' : ''), title, onclick: () => setMode(m) });
        if (m === 'type') { b.classList.add('type'); b.textContent = 'Aa'; } else b.innerHTML = toolIcon(kind, TOOLS[m]?.c || '#999');
        return b;
      }), (() => { const r = el('button', { className: 'tool' + (ruler ? ' on' : ''), title: 'مسطرة: خط مستقيم', onclick: () => { ruler = !ruler; drawBar(); toast(ruler ? 'المسطرة شغالة: كل خط هيطلع مستقيم' : 'المسطرة اتقفلت'); } }); r.innerHTML = toolIcon('ruler'); return r; })());
    }
    function drawBar() {
      swatches.replaceChildren(...COLORS.map((c) => {
        if (!c) { const inp = el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(TOOLS[mode]?.c || '') ? TOOLS[mode].c : '#000000', title: 'لون مخصص', oninput: (e) => pick(e.target.value, true), onchange: (e) => pick(e.target.value) }); return el('label', { className: 'sw rainbow' }, inp); }
        const b = el('button', { className: 'sw', style: `background:${c}`, title: c, onclick: () => pick(c) }); b.dataset.c = c; return b;
      }));
      drawTools(); markSwatches();
      swatches.style.opacity = TOOLS[mode] ? 1 : 0.35; swatches.style.pointerEvents = TOOLS[mode] ? 'auto' : 'none';
    }
    // "..." menu: font, text size/colour, paper style, thickness, clear
    const sel = (opts, val, fn) => { const s = el('select', { onchange: () => fn(s.value) }); opts.forEach(([v, t]) => s.append(el('option', { value: v, textContent: t, selected: String(v) === String(val) }))); return s; };
    const row = (label, ctl) => el('label', { className: 'mrow' }, el('span', { textContent: label }), ctl);
    const saveUI = () => { save('notesui', ui); applyPaper(); };
    menu.append(
      row('سمك القلم', sel([[0.6, 'رفيع'], [1, 'وسط'], [1.8, 'عريض'], [2.8, 'عريض جداً']], ui.size, (v) => { ui.size = +v; saveUI(); })),
      row('خط الكتابة', sel([['Cairo', 'Cairo'], ['Georgia', 'Georgia'], ['"Comic Sans MS",cursive', 'Comic'], ['monospace', 'Mono']], ui.font, (v) => { ui.font = v; saveUI(); })),
      row('حجم الكتابة', sel([[15, 'صغير'], [18, 'وسط'], [22, 'كبير'], [28, 'كبير جداً']], ui.fsize, (v) => { ui.fsize = +v; saveUI(); })),
      row('لون الكتابة', el('input', { type: 'color', value: ui.tcolor, oninput: (e) => { ui.tcolor = e.target.value; saveUI(); } })),
      row('شكل الورقة', sel([['lines', 'سطور'], ['grid', 'مربعات'], ['blank', 'فاضية']], ui.paper, (v) => { ui.paper = v; saveUI(); })),
      btn('مسح الرسم من الصفحة', () => { if (!pages[cur].strokes.length && !pages[cur].img) return; snapshot(); pages[cur].strokes = []; pages[cur].img = ''; paint(); persist(); menu.hidden = true; }, 'outline-btn full-w'));
    tb.append(
      btn('⋯', () => { menu.hidden = !menu.hidden; }, 'round'), btn('+', addPage, 'round'),
      swatches, toolsRow, el('span', { className: 'sep' }), undoB, redoB);

    drawer.replaceChildren(el('div', { className: 'note-stage' }, top, scroll, menu, tb));
    ro.observe(scroll);
    drawBar(); setMode('type'); show(); fit();
  }
})();
