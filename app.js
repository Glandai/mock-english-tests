const app = document.getElementById('app'), $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), paras = a => a.map(p => `<p>${md(p)}</p>`).join('');
const cap = s => s[0].toUpperCase() + s.slice(1), mmss = s => `${s < 0 ? '+' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.floor(Math.abs(s) % 60)).padStart(2, '0')}`;
const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'];

const RULES = {
  strict: ['Exam day', 'Recordings play once. Time runs out for real.'],
  pause: ['With pauses', 'Same rules, but you can stop the clock.'],
  free: ['Relaxed', 'Replay recordings and go over time.'],
};
const INTRO = {
  ielts: { listening: 'You will hear each recording once. You have 30 seconds to read the questions before it starts.', reading: 'Answer the questions about each text. You can move between texts until the time is up.', writing: 'Type your answers. You can move between tasks until the time is up.', speaking: 'Listen to each question, then answer out loud. In Part 2 you have one minute to prepare: keep a pen and paper ready.' },
  toefl: { reading: 'Complete words, then read short texts and answer the questions. You can go back until the time is up.', listening: 'You will hear each recording once. Choose the best answer. You cannot go back.', writing: 'You can change your answers until the time is up.', speaking: 'Repeat sentences, then answer questions out loud. You start speaking as soon as the recording stops.' },
};
// Short descriptors in our own words, after the public IELTS and TOEFL scoring guides. Index = score.
const LEVELS = {
  'Task achievement': { 9: 'Covers everything fully and precisely.', 8: 'All key features, clearly highlighted.', 7: 'Clear overview; main features covered, some could go further.', 6: 'Has an overview; some details missing or irrelevant.', 5: 'Lists details without a clear overview.', 4: 'Few key features; may be confused or inaccurate.', 3: 'Hardly answers the task.' },
  'Task response': { 9: 'A full, deep answer with well-supported ideas.', 8: 'A well-developed answer; rare gaps.', 7: 'Clear position throughout; some ideas too general.', 6: 'Position is relevant; some ideas underdeveloped.', 5: 'Position not always clear; ideas limited.', 4: 'Position hard to find; ideas repeated.', 3: 'Hardly answers the question.' },
  'Coherence and cohesion': { 9: 'Reads effortlessly; paragraphs just work.', 8: 'Logical order; linking well managed.', 7: 'Clear progression; linking slightly over- or underused.', 6: 'Generally ordered; linking sometimes mechanical.', 5: 'Some order; paragraphs weak or missing.', 4: 'Ideas not arranged clearly.', 3: 'Little logical organisation.' },
  'W Vocabulary': { 9: 'Wide, natural and exact.', 8: 'Wide range; rare slips.', 7: 'Some less common words, a few awkward choices.', 6: 'Enough for the task; errors don’t block meaning.', 5: 'Limited; noticeable errors.', 4: 'Basic and repetitive.', 3: 'Very limited; errors block meaning.' },
  'W Grammar': { 9: 'Full range, almost no errors.', 8: 'Wide range; most sentences error-free.', 7: 'Varied structures; frequent error-free sentences.', 6: 'Mix of simple and complex; some errors.', 5: 'Mostly simple; complex ones often wrong.', 4: 'Few structures; errors are common.', 3: 'Errors in almost every sentence.' },
  'Fluency and coherence': { 9: 'Effortless; pauses only to think of ideas.', 8: 'Fluent, rarely repeats or corrects.', 7: 'Speaks at length; some hesitation over words.', 6: 'Willing to talk at length; sometimes loses the thread.', 5: 'Keeps going, but with repetition and slow speech.', 4: 'Noticeable pauses; short linked sentences.', 3: 'Long pauses; simple answers only.' },
  Vocabulary: { 9: 'Exact and idiomatic on any topic.', 8: 'Wide and flexible; good paraphrasing.', 7: 'Handles many topics; some idiomatic words.', 6: 'Enough to discuss topics at length.', 5: 'Enough for familiar topics, limited flexibility.', 4: 'Basic meaning on familiar topics.', 3: 'Simple words for personal facts.' },
  Grammar: { 9: 'Natural and accurate throughout.', 8: 'Wide range; mostly error-free.', 7: 'Many error-free sentences; a few mistakes stay.', 6: 'Simple and complex forms; mistakes don’t block meaning.', 5: 'Simple forms accurate; complex ones often wrong.', 4: 'Basic sentences; frequent mistakes.', 3: 'Attempts at basic sentences.' },
  Pronunciation: { 9: 'Effortless to follow.', 8: 'Easy to follow; accent has little effect.', 7: 'Clear, with good but uneven rhythm.', 6: 'Generally clear; some sounds unclear.', 5: 'Clear most of the time; effort needed at times.', 4: 'Frequent slips; some effort to follow.', 3: 'Often hard to follow.' },
  email: { 5: 'Covers all three points; natural, polite, almost no errors.', 4: 'Covers the points well; minor errors.', 3: 'Mostly covers them; some errors or gaps.', 2: 'Partly covers them; limited language.', 1: 'Very little is clear.', 0: 'Off topic or copied.' },
  discussion: { 5: 'Relevant, well explained, varied language, almost no errors.', 4: 'Relevant and easy to follow; few errors.', 3: 'Mostly relevant; parts are vague; some errors.', 2: 'Tries to contribute; ideas or language limited.', 1: 'Few connected ideas; many errors.', 0: 'Off topic or copied.' },
  repeat: { 5: 'Exact and easy to understand.', 4: 'Meaning kept; one or two small changes.', 3: 'Mostly complete, some words missing.', 2: 'A large part missing or wrong.', 1: 'Only a few words.', 0: 'Nothing said.' },
  interview: { 5: 'Fully answers, fluent and clear, good detail.', 4: 'Answers clearly; small pauses or errors.', 3: 'Answers, but with limited detail or unclear parts.', 2: 'Partly on topic; hard to follow at times.', 1: 'A few words on the topic.', 0: 'Nothing said, or off topic.' },
};

/* State: kept on this device, so a reload does not lose a two-hour test. */
let st = null, rec = {}, stream = null, run = 0, busy = false, paused = false, deadline = 0, dir = 0, roll = 0;
const KEY = 'mock-test';
/* Motion helpers. Reduced motion turns them all off. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const bump = el => { if (!el || calm.matches) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
// Count a score up from 0 in about 650 ms.
function rollUp(el) {
  const end = parseFloat(el.textContent); if (calm.matches || isNaN(end)) return;
  const tok = ++roll, t0 = performance.now(); el.textContent = (0).toFixed(1);
  const tick = now => { if (tok !== roll) return; const p = Math.min(1, (now - t0) / 650); el.textContent = (end * (1 - (1 - p) ** 3)).toFixed(1); if (p < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
// Open or close a <details> with a short height animation. A second tap during it turns around from where it is.
const isOpen = d => d.dataset.to ? d.dataset.to === 'open' : d.open;
function fold(d, open) {
  const sum = d.firstElementChild, from = d.offsetHeight; d.anim?.cancel(); d.dataset.to = open ? 'open' : 'closed';
  if (calm.matches || !d.animate) { d.open = open; delete d.dataset.to; return; }
  d.style.overflow = 'hidden'; if (open) d.open = true;
  const to = open ? d.offsetHeight : sum.offsetHeight + d.offsetHeight - d.clientHeight;
  const a = d.anim = d.animate({ height: [from + 'px', to + 'px'] }, { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  a.onfinish = () => { if (d.anim !== a) return; d.anim = null; d.style.overflow = ''; delete d.dataset.to; if (!open) d.open = false; };
}
app.addEventListener('click', e => {
  const s = e.target.closest('summary'), d = s?.parentElement; if (!d || d.tagName !== 'DETAILS') return;
  e.preventDefault(); const open = !isOpen(d);
  if (open && d.dataset.x) for (const o of app.querySelectorAll(`details[data-x="${d.dataset.x}"]`)) if (o !== d && isOpen(o)) fold(o, false);
  fold(d, open);
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('input[type=radio], input[type=checkbox]')) bump(t.closest('label'));
  bump(t.closest('.gw')?.querySelector('.n') || t.closest('.q')?.querySelector('.n'));
});
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && FORMS[s.test]?.forms[s.len] && planOf(s)[s.si] && s; } catch { return null; } };
const cur = () => planOf(st)[st.si], scr = () => cur().screens[st.qi];

/* Recordings. Each file holds many clips one after another; clips.js gives the start and end of each, in seconds. */
const ear = new Audio(), SILENCE = "data:audio/wav;base64,UklGRpgiAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YXQiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
let primed = false, playing = null; // playing: stops the clip that is on, if any
// Phones only play sound that a tap started. One silent play during a tap unlocks this player for the rest of the test.
const unlock = () => { if (primed) return; primed = true; delete ear.dataset.file; ear.src = SILENCE; ear.play().catch(() => { primed = false; }); };
function clip(id, me) {
  const c = window.CLIPS?.[id], bad = () => Error('silent');
  if (!c) return Promise.reject(bad());
  playing?.();
  const [file, from, to] = c;
  return new Promise((ok, no) => {
    let timer, wait;
    const stop = (fn, v) => { clearInterval(timer); clearTimeout(wait); if (playing === cancel) playing = null; ear.onerror = ear.onended = ear.onloadedmetadata = null; ear.pause(); fn(v); }, cancel = () => stop(no, Error('left'));
    playing = cancel;
    ear.onerror = () => stop(no, bad());
    ear.onended = () => stop(ok);
    const start = () => {
      ear.onloadedmetadata = null; clearTimeout(wait); ear.currentTime = from;
      ear.play().then(() => { timer = setInterval(() => { if (me !== run) stop(no, Error('left')); else if (ear.currentTime >= to) stop(ok); }, 40); }, () => stop(no, bad()));
    };
    wait = setTimeout(() => stop(no, bad()), 15000);
    if (ear.dataset.file === file && ear.readyState > 0) start(); else { ear.dataset.file = file; ear.onloadedmetadata = start; ear.src = file; ear.load(); }
  });
}
const alive = me => { if (me !== run) throw Error('left'); };
const stopAll = () => { run++; busy = false; playing?.(); ear.pause(); };
async function count(sec, me, show, skip) {
  let go = false; if (skip) skip.onclick = () => { go = true; };
  for (let end = Date.now() + sec * 1000; !go;) {
    const left = Math.ceil((end - Date.now()) / 1000); if (left <= 0) break;
    show(left); await new Promise(r => setTimeout(r, 200)); alive(me); if (paused) end += 200;
  }
}

/* Landing */
function home() {
  stopAll(); dropMic(); const old = load(); document.body.style.removeProperty('--p');
  app.innerHTML = `<div class="card"><h1 tabindex="-1">Which test are you taking?</h1>
  ${old ? `<div class="acts mid" style="margin:-14px 0 26px"><button class="btn" data-do="resume">${old.end ? 'See your last result' : 'Resume your unfinished test'}</button></div>` : ''}
  ${Object.entries(FORMS).map(([id, t], i) => `<details class="row" data-x="test" ${i ? '' : 'open'}><summary><span class="n">${t.scale}</span><span class="grow">${t.name}</span></summary>
    <form class="in" data-test="${id}"><p class="lbl" id="l${id}">Length</p><div class="pick four" role="radiogroup" aria-labelledby="l${id}">${Object.entries(t.forms).map(([k, f]) => `<label><input type="radio" name="len" value="${k}" ${k === 'express' ? 'checked' : ''}><b>${cap(k)}</b><span class="t">${f.time}</span>${f.what}</label>`).join('')}</div>
    <p class="lbl" id="r${id}">Conditions</p><div class="pick three" role="radiogroup" aria-labelledby="r${id}">${Object.entries(RULES).map(([k, [a, b]]) => `<label><input type="radio" name="mode" value="${k}" ${k === 'strict' ? 'checked' : ''}><b>${a}</b>${b}</label>`).join('')}</div>
    <div class="acts"><button class="btn">Start the test</button>${old && !old.end ? '<span>This replaces your unfinished test.</span>' : ''}</div></form></details>`).join('')}
  <p class="foot">Practice questions written for this site in the current test formats. Not affiliated with or approved by IELTS or ETS.</p></div>`;
}
app.addEventListener('submit', e => {
  e.preventDefault(); const f = new FormData(e.target);
  st = { test: e.target.dataset.test, len: f.get('len'), mode: f.get('mode'), si: 0, qi: 0, on: false, left: 0, ans: {}, heard: {}, rate: {}, said: {}, end: false };
  rec = {}; save(); intro();
});

/* Section flow */
function page(html, cls = '') { app.innerHTML = `<div class="card ${cls}"${dir ? ` data-dir="${dir > 0 ? 'fwd' : 'back'}"` : ''}>${html}</div>`; dir = 0; scrollTo({ top: 0, behavior: 'instant' }); $('h1', app)?.focus({ preventScroll: true }); }
const count1 = s => { const n = s.screens.reduce((a, x) => a + (x.qs || []).reduce((b, q) => b + marks(q), 0), 0), t = s.screens.filter(x => x.kind === 'write').length, k = s.screens.filter(x => x.kind === 'speak').length; return n ? n + ' questions' : t ? `${t} task${t > 1 ? 's' : ''}` : k + ' answers'; };
function intro() {
  stopAll(); const s = cur(), all = planOf(st); if (s.skill !== 'speaking') dropMic();
  page(`<h1 tabindex="-1">${esc(cap(s.title))}</h1><p class="lead">${INTRO[st.test][s.skill]}</p>
    <div class="score"><div class="big">${s.min ? s.min + ' min' : count1(s)}</div><p>${s.min ? count1(s) + '. ' : ''}Section ${st.si + 1} of ${all.length}.</p></div>
    ${s.skill === 'speaking' ? '<p class="lead">Your browser will ask for the microphone. Recordings stay in this page and are lost if you close it. To write down what you say, the browser may send your voice to its maker, for example Google or Apple.</p>' : ''}
    <div class="acts mid"><button class="btn" data-do="begin">Start this section</button><button class="btn alt" data-do="home">Leave</button></div>`);
}
function begin() { st.on = true; st.left = cur().min * 60; st.qi = 0; paused = false; arm(); save(); draw(); unlock(); }
const arm = () => { deadline = Date.now() + st.left * 1000; };
function finish() {
  stopAll(); if (cur().skill === 'speaking') dropMic();
  st.on = false; if (st.si + 1 < planOf(st).length) { st.si++; st.qi = 0; save(); intro(); } else { st.end = true; save(); results(); }
}
setInterval(() => {
  if (!st?.on || !cur().min || paused || !$('.clock')) return;
  const was = Math.ceil(st.left); st.left = (deadline - Date.now()) / 1000;
  if (st.left <= 0 && st.mode !== 'free') return finish();
  const now = Math.ceil(st.left); if (now === was) return;
  $('.clock').textContent = mmss(now); $('.clock').classList.toggle('low', now <= 60);
  document.body.style.setProperty('--p', Math.min(1, 1 - st.left / (cur().min * 60)));
  if (now % 5 === 0) save();
}, 250);

const oneWay = () => cur().skill === 'speaking' || (st.test === 'toefl' && cur().skill === 'listening' && st.mode !== 'free');
function draw() {
  stopAll(); const s = cur(), x = scr(), last = st.qi === s.screens.length - 1, listen = x.kind === 'listen', first = s.screens.slice(0, st.qi).flatMap(y => y.qs || []).reduce((n, q) => n + marks(q), 1);
  let n = first; const qs = (x.qs || []).map((q, i) => { const h = block(q, x.id + '/' + i, n); n += marks(q); return h; }).join('');
  const body = {
    read: () => `<div class="two"><article class="paper" tabindex="0" aria-label="Text"><h1 tabindex="-1">${esc(x.title)}</h1>${paras(x.text)}</article><div class="qs">${qs}</div></div>`,
    listen: () => `<h1 tabindex="-1">${esc(x.title)}</h1>${x.sub ? `<p class="sub">${esc(x.sub)}</p>` : ''}<div class="play"><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><p id="say" role="status"></p><button class="btn alt" id="go"></button></div><div class="qs">${qs}</div>`,
    quiz: () => `<h1 tabindex="-1">${esc(x.title)}</h1><div class="qs">${qs}</div>`,
    write: () => `<div class="two"><div class="paper"><h1 tabindex="-1">${esc(x.title)}</h1>${paras(x.prompt)}${x.chart ? chart(x.chart) : ''}</div><div><textarea id="essay" aria-label="Your answer" spellcheck="false" autocomplete="off" autocapitalize="off">${esc(st.ans[x.id])}</textarea><p class="help" id="wc"></p></div></div>`,
    speak: () => `<div class="speak"><h1 tabindex="-1">${esc(x.title)}</h1>${x.sub ? `<p class="sub">${esc(x.sub)}</p>` : ''}${x.card ? `<div class="paper">${paras(x.card)}</div>` : x.rep || x.hide ? '' : `<p class="ask">${esc(x.say[0][1])}</p>`}<div class="big" id="num">&nbsp;</div><p class="help" id="say" role="status"></p><div class="acts mid"><button class="btn" id="go"></button></div></div>`,
  }[x.kind]();
  page(`<header class="bar"><strong>${esc(s.title)}<small>${st.qi + 1} of ${s.screens.length}</small></strong>${s.min ? `<span class="clock" role="timer">${mmss(Math.ceil(st.left))}</span>${st.mode === 'pause' ? '<button class="btn alt" data-do="pause">Pause</button>' : ''}` : ''}<button class="btn alt" data-do="leave">Save and leave</button></header>
    <div class="body">${body}<div class="acts">${st.qi && !oneWay() ? '<button class="btn alt" data-do="back">Back</button>' : ''}<button class="btn" data-do="${last ? 'finish' : 'next'}" id="next">${last ? 'Finish section' : 'Next'}</button></div></div>`, 'test' + (x.kind === 'read' || x.kind === 'write' ? '' : ' narrow'));
  if (x.kind === 'write') words(); if (listen) listenTo(x); if (x.kind === 'speak') speak(x);
}
const lock = on => { busy = on; for (const b of [$('#next'), $('[data-do=pause]')]) if (b) b.disabled = on; };

async function listenTo(x) {
  const me = run, free = st.mode === 'free', go = $('#go'), msg = $('#say');
  const play = async () => {
    go.hidden = true; if (!free) lock(true); $('.play').classList.add('live'); msg.textContent = 'Playing. Listen carefully.';
    try { await clip(x.id, me); st.heard[x.id] = 1; save(); msg.textContent = free ? 'Recording finished.' : 'Recording finished. It plays only once.'; }
    catch (e) { if (me !== run) return; msg.innerHTML = `The recording did not play, so here is the text. ${x.say.map(l => esc(l[1])).join(' ')}`; }
    lock(false); $('.play').classList.remove('live'); if (free) { go.hidden = false; go.textContent = 'Play again'; go.onclick = play; }
  };
  if (st.heard[x.id] && !free) { go.hidden = true; msg.textContent = 'You have already heard this recording.'; return; }
  go.textContent = 'Play now';
  if (free) { msg.textContent = 'Read the questions, then play the recording.'; go.onclick = play; return; }
  try { await count(x.preview || 2, me, n => { msg.textContent = `Read the ${x.preview ? 'questions' : 'answers'}. The recording starts in ${n} s.`; }, go); } catch { return; }
  play();
}

/* Speaking */
async function mic() { if (!stream?.active) try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { stream = null; } }
function dropMic() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
function record(id) {
  let m, r, text = ''; const parts = [];
  if (stream) try { m = new MediaRecorder(stream); m.ondataavailable = e => parts.push(e.data); m.onstop = () => { rec[id] = URL.createObjectURL(new Blob(parts, { type: m.mimeType })); }; m.start(); } catch { m = null; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (stream && SR) try { r = new SR(); r.lang = 'en-' + FORMS[st.test].region; r.continuous = true; r.interimResults = true; r.onresult = e => { text = [...e.results].map(x => x[0].transcript).join(' '); }; r.start(); } catch { r = null; }
  return async () => {
    if (m?.state === 'recording') m.stop();
    if (r) { await new Promise(ok => { r.onend = ok; setTimeout(ok, 1500); try { r.stop(); } catch { ok(); } }); }
    return text.trim();
  };
}
async function speak(x) {
  const me = run, go = $('#go'), msg = $('#say'), num = $('#num'), show = n => { if (num.textContent == n) return; num.textContent = n; bump(num); };
  const turn = async () => {
    let stop; lock(true); go.hidden = true;
    try {
      msg.textContent = 'Getting the microphone ready.'; await mic(); alive(me);
      msg.textContent = 'Listen.';
      try { await clip(x.id, me); } catch (e) { alive(me); msg.textContent = x.say[0][1]; await count(4, me, show); }
      if (x.prep) { msg.textContent = 'Prepare your answer.'; go.hidden = false; go.textContent = 'I’m ready'; await count(x.prep, me, show, go); }
      stop = record(x.id); msg.textContent = stream ? 'Speak now.' : 'Speak now. No microphone found, so nothing is recorded.'; go.hidden = false; go.textContent = 'I’ve finished';
      await count(x.sec, me, show, go);
      go.hidden = true; msg.textContent = 'Saving your answer.'; const text = await stop(); alive(me);
      st.said[x.id] = text; if (x.rep) { if (text) st.rate[x.id] = repeatScore(x.rep, text); else delete st.rate[x.id]; } save();
      num.textContent = '✓'; bump(num); msg.textContent = 'Answer saved.'; lock(false);
      if (st.mode === 'strict') return st.qi + 1 < cur().screens.length ? move(1) : finish();
      if (st.mode === 'free') { go.hidden = false; go.textContent = 'Try again'; go.onclick = turn; }
    } catch { stop?.(); }
  };
  if (st.mode === 'strict') return turn();
  msg.textContent = `You will have ${x.sec} seconds to speak.`; go.textContent = 'Hear the question'; go.onclick = turn;
}

/* Questions */
function block(q, key, n) {
  const v = st.ans[key], chip = i => `<span class="n">${i}</span>`, help = h => h ? `<p class="help">${esc(h)}</p>` : '';
  const radio = (o, val, i, name = key) => `<label><input type="radio" name="${name}" data-k="${key}" ${i == null ? '' : `data-i="${i}"`} value="${val}" ${(i == null ? v : v?.[i]) === val ? 'checked' : ''}><span>${esc(o)}</span></label>`;
  if (q.t === 'mc') return `<fieldset class="q ${v != null ? 'done' : ''}"><legend>${chip(n)}<span>${esc(q.q)}</span></legend><div class="opts">${q.o.map((o, j) => radio(o, j)).join('')}</div></fieldset>`;
  if (q.t === 'two') return `<fieldset class="q ${v?.length === 2 ? 'done' : ''}"><legend>${chip(`${n}–${n + 1}`)}<span>${esc(q.q)}</span></legend><div class="opts">${q.o.map((o, j) => `<label><input type="checkbox" data-k="${key}" value="${j}" ${v?.includes(j) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div></fieldset>`;
  if (q.t === 'tf') return help(q.h) + q.items.map(([t], i) => `<fieldset class="q ${v?.[i] != null ? 'done' : ''}"><legend>${chip(n + i)}<span>${esc(t)}</span></legend><div class="opts flat">${q.o.map((o, j) => radio(o, j, i, key + i)).join('')}</div></fieldset>`).join('');
  if (q.t === 'match') { const L = j => q.num ? roman[j] : 'ABCDEFGH'[j]; return `${help(q.h)}<ul class="list">${q.o.map((o, j) => `<li><b>${L(j)}</b>${esc(o)}</li>`).join('')}</ul>` + q.items.map(([t], i) => `<div class="q line ${v?.[i] != null ? 'done' : ''}">${chip(n + i)}<label for="${key}${i}">${esc(t)}</label><select id="${key}${i}" data-k="${key}" data-i="${i}"><option value="">Choose</option>${q.o.map((o, j) => `<option value="${j}" ${v?.[i] === j ? 'selected' : ''}>${L(j)}. ${esc(o)}</option>`).join('')}</select></div>`).join(''); }
  if (q.t === 'order') return `<div class="q ${v?.length === q.a.length ? 'done' : ''}" data-order="${key}">${order(q, key, n)}</div>`;
  let i = -1; const G = gaps(q);
  // A gap and the letters around it (the start of the word, a pound sign, a comma) are wrapped in one .gw, so a line never breaks inside a word or between a number and its field.
  return `${help(q.h)}<div class="notes ${q.ct ? 'ct' : ''}">${q.g.map(l => `<p>${md(l).replace(/([^\s{}]*)\{.+?\}([^\s{}]*)/g, (m, pre, post) => { i++; const a = `data-k="${key}" data-i="${i}" data-g aria-label="${q.ct ? `Missing letters after ${pre.replace(/&#\d+;/g, '’') || 'the gap'}` : `Question ${n + i}`}"`, val = esc(v?.[i]);
    return `<span class="gw">${q.ct ? '' : `<span class="n ${val ? 'on' : ''}">${n + i}</span>`}${pre}${q.bank ? `<select ${a}><option value="">Choose</option>${q.bank.map(b => `<option ${v?.[i] === b ? 'selected' : ''}>${b}</option>`).join('')}</select>` : `<input ${a} value="${val}" autocomplete="off" autocapitalize="off" spellcheck="false" ${q.ct ? `maxlength="${G[i][0].length}" placeholder="${'_'.repeat(G[i][0].length)}" style="--w:${G[i][0].length}"` : ''}>`}${post}</span>`; })}</p>`).join('')}</div>`;
}
function order(q, key, n) {
  const v = st.ans[key] || [];
  return `<p class="help" style="margin-top:0"><span class="n">${n}</span> ${esc(q.ctx)}</p><div class="tiles ans" aria-label="Your sentence">${v.map((w, i) => `<button type="button" data-del="${i}">${esc(w)}</button>`).join('')}${v.length === q.a.length ? q.end : ''}</div>
    <div class="tiles" aria-label="Words to place">${[...q.a].sort().filter(w => !v.includes(w)).map(w => `<button type="button" data-add="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
}
const chart = c => { const col = ['#a3a3a8', '#5b7cff', '#121214']; return `<figure><figcaption>${esc(c.cap)}</figcaption><div class="key">${c.cols.map((x, i) => `<span style="--c:${col[i]}">${x}</span>`).join('')}</div><div class="bars">${c.rows.map(([name, ...v]) => `<span>${name}</span>${v.map((x, i) => `<i class="${i === 2 ? 'last' : ''}" style="--v:${x};--c:${col[i]}">${x}</i>`).join('')}`).join('')}</div></figure>`; };
function words() { const x = scr(), n = wordCount(st.ans[x.id]); $('#wc').textContent = `${n} word${n === 1 ? '' : 's'}${x.words ? ` of at least ${x.words}` : ''}`; }

app.addEventListener('input', e => {
  const t = e.target, k = t.dataset.k, i = t.dataset.i;
  if (t.id === 'essay') { st.ans[scr().id] = t.value; words(); return save(); }
  if (t.dataset.rate) { if (t.value === '') delete st.rate[t.dataset.rate]; else st.rate[t.dataset.rate] = +t.value; save(); return tally(); }
  if (!k) return;
  if (t.type === 'checkbox') { const v = (st.ans[k] || []).filter(x => x !== +t.value); if (t.checked) v.push(+t.value); if (v.length > 2) { t.checked = false; return; } st.ans[k] = v; t.closest('.q').classList.toggle('done', v.length === 2); }
  else if (i == null) { st.ans[k] = +t.value; t.closest('.q').classList.add('done'); }
  else { (st.ans[k] ||= [])[i] = 'g' in t.dataset ? t.value : t.value === '' ? null : +t.value; 'g' in t.dataset ? t.previousElementSibling?.classList.contains('n') && t.previousElementSibling.classList.toggle('on', !!t.value) : t.closest('.q').classList.toggle('done', t.value !== ''); }
  save();
});
const move = d => { st.qi += d; dir = d; save(); draw(); };
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const box = b.closest('[data-order]');
  if (box) {
    const k = box.dataset.order, [id, i] = k.split('/'), v = st.ans[k] ||= [], q = scr().qs[i]; if (b.dataset.add != null) v.push(b.dataset.add); else v.splice(b.dataset.del, 1);
    box.innerHTML = order(q, k, $('.n', box).textContent); box.classList.toggle('done', v.length === q.a.length); if (b.dataset.add != null) [...box.querySelectorAll('.tiles.ans button')].pop()?.classList.add('pop'); (box.querySelector('[data-add]') || box.querySelector('[data-del]')).focus(); return save();
  }
  ({
    home, begin, finish, next: () => move(1), back: () => move(-1),
    resume() { st = load(); rec = {}; if (st.end) return results(); if (!st.on) return intro(); paused = false; arm(); draw(); unlock(); },
    leave() { save(); home(); },
    pause() { paused = !paused; app.firstElementChild.classList.toggle('paused', paused); b.textContent = paused ? 'Resume' : 'Pause'; if (!paused) arm(); },
    async copy() { try { await navigator.clipboard.writeText(forClaude(b.dataset.skill)); b.textContent = 'Copied. Paste it into Claude'; } catch { b.textContent = 'Copying was blocked'; } },
  })[b.dataset.do]?.();
});

/* Results */
function forClaude(skill) {
  const t = FORMS[st.test], name = t.name + ' ' + skill;
  const work = screensOf(st, skill).filter(s => s.kind === 'write' || s.kind === 'speak').map(s => `--- ${s.title} ---\nTask: ${(s.prompt || s.card || [s.rep || s.say[0][1]]).join('\n').replaceAll('**', '')}${s.chart ? '\nChart data (' + s.chart.cols.join(', ') + '): ' + s.chart.rows.map(r => r.join(' ')).join('; ') : ''}\n${s.kind === 'speak' ? 'My answer (automatic transcript)' : 'My answer'}: ${st.ans[s.id] || st.said[s.id] || '(nothing)'}`).join('\n\n');
  return `Act as a strict ${name} examiner. Grade my practice answers with the official public criteria. Give one score for each of these, on the ${st.test === 'ielts' ? '0 to 9 band' : '0 to 5'} scale, with a one-line reason and my most useful correction:\n${toRate(st, skill).map(([k, l]) => `- ${k.startsWith('iw1/') ? 'Task 1, ' : k.startsWith('iw2/') ? 'Task 2, ' : ''}${l}`).join('\n')}\n${skill === 'speaking' ? 'You only have a transcript, so say that pronunciation cannot be judged.\n' : ''}\n${work}`;
}
const ratings = (list, max) => list.map(([k, label, set]) => `<div class="rate"><b>${esc(label)}</b><p data-tip="${esc(k)}" data-set="${esc(set)}"></p><select data-rate="${esc(k)}" aria-label="Score for ${esc(label)}"><option value="">–</option>${Array.from({ length: max + 1 }, (_, i) => max - i).map(i => `<option ${st.rate[k] === i ? 'selected' : ''}>${i}</option>`).join('')}</select>${rec[k] ? `<audio controls src="${rec[k]}"></audio>` : ''}</div>`).join('');
function detail(skill) {
  const screens = screensOf(st, skill), rate = toRate(st, skill), max = st.test === 'ielts' ? 9 : 5, rows = autoMarks(st, skill), byHand = screens.filter(s => s.kind === 'write' || s.kind === 'speak');
  let h = rows.length ? `<table><thead><tr><th>No.</th><th>Your answer</th><th>Correct answer</th></tr></thead><tbody>${rows.map((m, i) => `<tr><td>${i + 1}</td><td class="${m.ok ? '' : 'no'}">${/^(Gap|Missing letters)$/.test(m.ask) ? '' : `<small>${esc(m.ask)}</small>`}${m.ok ? '' : '✗ '}${esc(m.you)}</td><td>${esc(m.right)}</td></tr>`).join('')}</tbody></table>` : '';
  if (byHand.length) h += `<h3>Score your ${skill}</h3><p>A computer cannot grade this part reliably here. Read the descriptions and score yourself, or copy your answers into Claude and enter the scores it gives you.</p><div class="acts" style="margin:14px 0"><button class="btn" data-do="copy" data-skill="${skill}">Copy for Claude</button></div>`;
  for (const s of screens.filter(s => s.kind === 'write')) h += `<h3>${esc(s.title)}, ${wordCount(st.ans[s.id])} words</h3>${st.ans[s.id] ? `<div class="own">${esc(st.ans[s.id])}</div>` : '<p>No answer, so this task scores 0.</p>'}${ratings(rate.filter(([k]) => k.split('/')[0] === s.id), max)}`;
  if (skill === 'speaking') {
    if (st.test === 'ielts') h += screens.map(s => `<div class="rate"><b>${esc(s.card ? s.card[0].replaceAll('**', '') : s.say[0][1])}</b><p>${esc(st.said[s.id] || 'No transcript.')}</p>${rec[s.id] ? `<audio controls src="${rec[s.id]}"></audio>` : ''}</div>`).join('');
    else if (screens.some(s => s.rep && st.said[s.id])) h += '<p>Repeated sentences are scored from the transcript. Change a score if your browser misheard you.</p>';
    h += ratings(rate, max);
  }
  const heard = screens.filter(s => s.kind === 'listen'); if (heard.length) h += `<details class="more"><summary>Read the recordings</summary>${heard.map(s => paras(s.say.map(l => l[1]))).join('')}</details>`;
  return h;
}
function results() {
  stopAll(); document.body.style.setProperty('--p', 1);
  page(`<h1 tabindex="-1">Your result</h1><div class="score" role="status"><div class="big" id="total"></div><p id="note"></p></div>
    ${skillsOf(st).map(s => `<details class="row"><summary><span class="n on" data-band="${s}"></span><span class="grow">${cap(s)}</span></summary><div class="in">${detail(s)}</div></details>`).join('')}
    <p class="foot">An estimate, not an official score. ${st.len === 'full' ? '' : 'A shorter test is less precise. '}${st.test === 'ielts' ? 'The marks needed for each band change slightly from one real test to the next.' : 'ETS does not publish how marks become scores, and the real test adapts its second part to your level.'}</p>
    <div class="acts mid"><button class="btn" data-do="home">Take another test</button></div>`);
  tally(); rollUp($('#total'));
}
function tally() {
  const o = overall(st), f = FORMS[st.test], fix = x => x == null ? '–' : x.toFixed(1);
  roll++; const tot = $('#total'), nt = fix(o.band); if (tot.textContent !== nt) { const had = tot.textContent !== ''; tot.textContent = nt; if (had) bump(tot); }
  $('#note').textContent = o.done < o.of ? `${f.name}, from ${o.done} of ${o.of} sections. Open the sections marked – and score them to complete your result.` : `${f.name}, out of ${f.max}.${st.test === 'toefl' ? ` About ${TOEFL_120[o.band]} on the old 0–120 scale.` : ''}${o.of < 4 ? ` From ${o.of} sections only.` : ''}`;
  document.querySelectorAll('[data-band]').forEach(x => { const v = fix(band(st, x.dataset.band)); if (x.textContent !== v) { const had = x.textContent !== ''; x.textContent = v; if (had) bump(x); } });
  document.querySelectorAll('[data-tip]').forEach(p => { const v = st.rate[p.dataset.tip], set = LEVELS[p.dataset.set]; p.textContent = v == null ? 'Not scored yet.' : set[v] || 'Below the lowest description here.'; });
}
home();
