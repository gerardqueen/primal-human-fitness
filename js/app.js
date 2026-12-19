// Members area: sign-in, the athlete's training view, maxes and account. Coaches also get the
// programme builder, library, athletes and enquiries tabs from coach.js (website only).
import * as D from './data.js';
import { DEMO, APP } from './config.js';
import { esc, fmt, MAXES, ymd, parseYmd, addDays, mondayOf, weekDay, DAYS, DAYS_LONG } from './calc.js';
import { renderBlocks, blockDone } from './session.js';
import * as Coach from './coach.js';

const $ = (id) => document.getElementById(id);
const pane = $('pane');
const S = { me: null, tab: 'training', movs: {}, enrol: null, prog: null, sessions: [], maxes: {}, logs: {}, date: new Date(), open: new Set(), mcSel: {} };
let prefs = { round: 1, bar: 20 };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem('phf-prefs')) }; } catch {}
const savePrefs = () => { try { localStorage.setItem('phf-prefs', JSON.stringify(prefs)); } catch {} };
export const getPrefs = () => prefs;

if (APP) document.body.classList.add('app-mode');
if (DEMO) { const b = $('demo-banner'); b.hidden = false; b.innerHTML = 'Demo mode: sample athlete and programme. Everything you change is kept in this browser only. <button class="linkish" style="color:inherit;min-height:0" id="demo-reset">Reset demo</button>'; }
document.addEventListener('click', (e) => { if (e.target.id === 'demo-reset') { D.resetDemo(); D.signOut().then(() => location.reload()); } });

// ---------- Sign-in ----------
function showLogin(mode = 'in', msg = '') {
  document.body.classList.add('signed-out');
  $('tabs').innerHTML = ''; $('who').textContent = ''; $('signout').hidden = true;
  if (DEMO) {
    pane.innerHTML = `<div class="login"><h2>Member login</h2><p class="hint">Demo mode: pick who to look round as. No password needed.</p>
      <button class="btn" data-demo="athlete">Open as the sample athlete</button><button class="btn ghost" data-demo="coach">Open as the coach</button>
      <a class="linkish" href="./">Back to the website</a></div>`;
    return;
  }
  const up = mode === 'up', fg = mode === 'forgot';
  pane.innerHTML = `<form class="login" id="lf" novalidate><h2>${up ? 'Create your account' : fg ? 'Reset your password' : 'Member login'}</h2>
    <p class="hint">${fg ? 'We’ll email you a link to choose a new password.' : 'For Primal Human Fitness PT athletes and coaches.'}</p>
    ${up ? '<label>Your name<input id="l-name" autocomplete="name" maxlength="80" required></label>' : ''}
    <label>Email<input id="l-email" type="email" autocomplete="username" required></label>
    ${fg ? '' : `<label>Password<input id="l-pass" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="8" required></label>`}
    ${up ? '<p class="hint">At least 8 characters. You’ll get an email to confirm your address.</p>' : ''}
    <button class="btn" type="submit">${up ? 'Create account' : fg ? 'Send reset link' : 'Log in'}</button>
    ${mode === 'in' ? '<button type="button" class="linkish" data-mode="forgot">Forgot password?</button><button type="button" class="linkish" data-mode="up">New here? Create an account</button>' : '<button type="button" class="linkish" data-mode="in">Back to log in</button>'}
    <p id="l-msg" role="status" class="${msg ? 'success' : ''}">${esc(msg)}</p></form>`;
  $('lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = $('l-msg'), email = $('l-email').value.trim(), pass = $('l-pass')?.value || '';
    out.className = 'hint'; out.textContent = 'One moment…';
    try {
      if (fg) { await D.resetPassword(email); return showLogin('in', 'Check your email for the reset link.'); }
      if (up) {
        if (pass.length < 8) throw new Error('Use at least 8 characters for the password.');
        const r = await D.signUp(email, pass, $('l-name').value.trim());
        if (r.needsConfirm) return showLogin('in', 'Nearly there: confirm your email with the link we sent, then log in.');
      } else await D.signIn(email, pass);
      start();
    } catch (err) { out.className = 'error'; out.textContent = err.message || 'That didn’t work.'; }
  });
}
function showReset() {
  pane.innerHTML = `<form class="login" id="rf"><h2>Choose a new password</h2><label>New password<input id="r1" type="password" minlength="8" autocomplete="new-password" required></label>
    <label>Again<input id="r2" type="password" minlength="8" autocomplete="new-password" required></label><button class="btn">Save password</button><p id="r-msg" class="error"></p></form>`;
  $('rf').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('r1').value.length < 8 || $('r1').value !== $('r2').value) { $('r-msg').textContent = 'The two passwords need to match and be at least 8 characters.'; return; }
    try { await D.updatePassword($('r1').value); start(); } catch (err) { $('r-msg').textContent = err.message; }
  });
}
pane.addEventListener('click', (e) => {
  const d = e.target.closest('[data-demo]'); if (d) { D.demoSignIn(d.dataset.demo); start(); return; }
  const m = e.target.closest('[data-mode]'); if (m) showLogin(m.dataset.mode);
});
$('signout').addEventListener('click', async () => { await D.signOut(); S.me = null; showLogin(); });

// ---------- Start ----------
async function start() {
  try {
    S.me = await D.me();
    if (!S.me) return showLogin();
    document.body.classList.remove('signed-out');
    $('who').textContent = S.me.name || S.me.email; $('signout').hidden = false;
    if (S.me.active === false) { pane.innerHTML = '<div class="empty">Your account is switched off. Speak to your coach.</div>'; return; }
    await loadAthlete();
    drawTabs(); show(S.tab);
  } catch (err) {
    pane.innerHTML = `<div class="empty">Couldn’t load: ${esc(err.message)}</div>`;
  }
}
D.onRecovery(showReset);

export const isCoach = () => S.me && (S.me.role === 'coach' || S.me.role === 'admin');
function drawTabs() {
  const t = [['training', 'Training'], ['maxes', 'Maxes']];
  if (isCoach() && !APP) t.push(['programmes', 'Programmes'], ['library', 'Library'], ['athletes', 'Athletes'], ['enquiries', 'Enquiries']);
  else t.push(['account', 'Account']);
  if (!t.some(([k]) => k === S.tab)) S.tab = 'training';
  document.body.classList.toggle('coach', isCoach() && !APP);
  $('tabs').innerHTML = t.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${k === S.tab}">${n}</button>`).join('');
}
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
async function show(tab) {
  S.tab = tab;
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === tab);
  if (tab === 'training') { if (S.dirty) { await loadAthlete(); S.dirty = false; } return drawTraining(); }
  if (tab === 'maxes') return drawMaxes();
  if (tab === 'account') return drawAccount();
  pane.innerHTML = '<p class="hint">Loading…</p>';
  S.dirty = true; // coach changes may touch the training view
  await Coach.show(tab, pane, { me: S.me });
}

// ---------- Athlete data ----------
async function loadAthlete() {
  const [movs, enrol, maxes, logs] = await Promise.all([D.movements(), D.enrolment(S.me.id), D.maxes(S.me.id), D.logs(S.me.id)]);
  S.movs = Object.fromEntries(movs.map((m) => [m.id, m]));
  S.enrol = enrol; S.maxes = maxes; S.logs = logs; S.prog = null; S.sessions = [];
  if (enrol) {
    const [progs, sess] = await Promise.all([D.programmes(), D.sessions(enrol.programme_id)]);
    S.prog = progs.find((p) => p.id === enrol.programme_id) || null; S.sessions = sess;
  }
}
const sessionFor = (date) => {
  if (!S.enrol) return { wd: null, s: null };
  const wd = weekDay(S.enrol.start_date, date);
  return { wd, s: S.sessions.find((x) => x.week === wd.week && x.day === wd.day) || null };
};
const sessionDone = (s) => s?.blocks?.length && s.blocks.every((b) => blockDone(b, S.logs[s.id]?.[b.id]));

/** "Last time" line for each movement, from sessions before the one on screen. */
function lastTimes(cur) {
  const out = {};
  const before = S.sessions.filter((s) => s.week < cur.week || (s.week === cur.week && s.day < cur.day)).sort((a, b) => a.week - b.week || a.day - b.day);
  for (const s of before) for (const b of s.blocks || []) {
    const L = S.logs[s.id]?.[b.id]; if (b.type !== 'lift' || !L?.sets) continue;
    const done = L.sets.filter((x) => x?.d && +x.kg > 0); if (!done.length) continue;
    out[b.mv] = `${done.length} set${done.length > 1 ? 's' : ''}, top ${fmt(Math.max(...done.map((x) => +x.kg)))} kg (week ${s.week})`;
  }
  return out;
}

// ---------- Training ----------
function drawTraining() {
  if (!S.enrol || !S.prog) {
    pane.innerHTML = `<div class="empty"><h3 style="font-size:28px;margin-bottom:6px">No programme yet</h3>Your coach hasn’t put you on a programme yet. Add your maxes on the Maxes tab in the meantime.</div>`;
    return;
  }
  const { wd, s } = sessionFor(S.date);
  const mon = mondayOf(S.date), today = ymd(new Date());
  const strip = DAYS.map((n, i) => {
    const d = addDays(mon, i), x = sessionFor(d).s;
    return `<button data-act="day" data-d="${ymd(d)}" class="${x ? 'has' : ''} ${x && sessionDone(x) ? 'done' : ''}" aria-pressed="${ymd(d) === ymd(S.date)}" ${ymd(d) === today ? 'aria-current="date"' : ''}>${n}<b>${d.getDate()}</b></button>`;
  }).join('');
  const N = S.prog.weeks || 12;
  let sub = `${esc(S.prog.name)} · Week ${wd.week} of ${N}`;
  if (wd.week < 1) sub = `${esc(S.prog.name)} starts ${parseYmd(S.enrol.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
  else if (wd.week > N) sub = `${esc(S.prog.name)} · finished`;
  const ctx = { movs: S.movs, maxes: S.maxes, log: S.logs[s?.id] || {}, open: S.open, mcSel: S.mcSel, round: prefs.round, bar: prefs.bar, last: s ? lastTimes(s) : {} };
  pane.innerHTML = `<div class="day-head"><p>${sub}</p><h2>${DAYS_LONG[(S.date.getDay() + 6) % 7]} ${S.date.getDate()} ${S.date.toLocaleDateString('en-GB', { month: 'short' })}${s?.title ? ' · ' + esc(s.title) : ''}</h2></div>
    <div class="wstrip"><button class="nav" data-act="wk" data-n="-7" aria-label="Previous week">‹</button>${strip}<button class="nav" data-act="wk" data-n="7" aria-label="Next week">›</button></div>
    ${s ? renderBlocks(s, ctx) : `<div class="empty">${wd.week >= 1 && wd.week <= N ? 'Rest day.' : 'No session on this day.'}</div>`}
    ${Object.keys(S.maxes).length ? '' : '<p class="hint" style="margin-top:12px">Add your maxes on the Maxes tab and every load is worked out for you.</p>'}`;
}
const cur = () => sessionFor(S.date).s;
function logFor(bid) { const s = cur(); const L = ((S.logs[s.id] ||= {})[bid] ||= {}); return L; }
const timers = {};
function persist(bid) {
  const s = cur(); if (!s) return;
  const data = { ...S.logs[s.id][bid] }; delete data.at;
  clearTimeout(timers[bid]);
  timers[bid] = setTimeout(() => D.saveLog(S.me.id, s.id, bid, data).catch((e) => flash('Not saved: ' + e.message)), 400);
}
function flash(t) { const p = document.createElement('p'); p.className = 'error'; p.textContent = t; pane.prepend(p); setTimeout(() => p.remove(), 5000); }

pane.addEventListener('click', (e) => {
  if (S.tab !== 'training') return;
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act, bid = t.dataset.b;
  if (a === 'day') { S.date = parseYmd(t.dataset.d); S.open = new Set(); }
  else if (a === 'wk') { S.date = addDays(S.date, +t.dataset.n); S.open = new Set(); }
  else if (a === 'toggle') { S.open.has(bid) ? S.open.delete(bid) : S.open.add(bid); }
  else if (a === 'mcsel') { S.mcSel[bid] = t.dataset.mv; }
  else if (a === 'tick') {
    const b = cur().blocks.find((x) => x.id === bid), i = +t.dataset.i, L = logFor(bid);
    L.sets ||= []; const st = (L.sets[i] ||= {});
    if (st.kg == null) { const inp = pane.querySelector(`input[data-f="kg"][data-b="${bid}"][data-i="${i}"]`); st.kg = inp?.value ?? ''; }
    if (st.r == null) st.r = b.sets[i][0];
    st.d = !st.d; persist(bid);
  } else if (a === 'div') { logFor(bid).div = t.dataset.v; logFor(bid).saved = false; persist(bid); }
  else if (a === 'mcsave') { logFor(bid).saved = true; persist(bid); }
  else return;
  drawTraining();
});
pane.addEventListener('change', (e) => {
  if (S.tab !== 'training') return;
  const t = e.target;
  if (t.dataset.f) { const L = logFor(t.dataset.b); L.sets ||= []; (L.sets[+t.dataset.i] ||= {})[t.dataset.f] = t.value; persist(t.dataset.b); drawTraining(); }
  else if (t.dataset.mf) { const L = logFor(t.dataset.b); L[t.dataset.mf] = t.value; L.saved = false; persist(t.dataset.b); drawTraining(); }
});
pane.addEventListener('input', (e) => {
  if (S.tab !== 'training' || !e.target.dataset.note) return;
  logFor(e.target.dataset.note).note = e.target.value; persist(e.target.dataset.note);
});

// ---------- Maxes ----------
function drawMaxes() {
  pane.innerHTML = `<h2 style="font-size:36px">Your maxes</h2><p class="hint">Change a max and every load in your programme is worked out again. Update them after a test week.</p>
    ${MAXES.map(([k, n]) => `<label class="mx">${n} 1RM<input inputmode="decimal" data-max="${k}" value="${S.maxes[k] ? fmt(S.maxes[k]) : ''}" placeholder="kg"></label>`).join('')}
    <div class="opt">Round loads to <span class="seg">${[0.5, 1, 2.5].map((r) => `<button data-round="${r}" aria-pressed="${prefs.round === r}">${r} kg</button>`).join('')}</span></div>
    <div class="opt">Bar <span class="seg">${[20, 15].map((r) => `<button data-bar="${r}" aria-pressed="${prefs.bar === r}">${r} kg</button>`).join('')}</span></div>
    <p class="saved" id="mx-ok" role="status"></p>`;
}
pane.addEventListener('change', async (e) => {
  const k = e.target.dataset.max; if (!k || S.tab !== 'maxes') return;
  const v = parseFloat(e.target.value);
  try { await D.saveMax(S.me.id, k, v > 0 ? v : null); if (v > 0) S.maxes[k] = v; else delete S.maxes[k]; $('mx-ok').textContent = 'Saved'; }
  catch (err) { $('mx-ok').textContent = 'Not saved: ' + err.message; }
});
pane.addEventListener('click', (e) => {
  if (S.tab !== 'maxes') return;
  const r = e.target.closest('[data-round]'), b = e.target.closest('[data-bar]');
  if (r) prefs.round = +r.dataset.round; else if (b) prefs.bar = +b.dataset.bar; else return;
  savePrefs(); drawMaxes();
});

// ---------- Account ----------
function drawAccount() {
  pane.innerHTML = `<div class="panel"><h3>${esc(S.me.name || 'Your account')}</h3><p>${esc(S.me.email || '')}</p>
    ${S.enrol && S.prog ? `<p>Programme: <b>${esc(S.prog.name)}</b>, started ${parseYmd(S.enrol.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>` : ''}
    ${DEMO ? '' : '<button class="btn quiet" id="pw">Change password</button>'} <button class="btn ghost" id="so2">Sign out</button></div>
    <p class="hint"><a href="privacy.html">Privacy</a></p>`;
  $('so2').onclick = () => $('signout').click();
  if ($('pw')) $('pw').onclick = showReset;
}

start();
