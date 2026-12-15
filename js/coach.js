// Coach tools (website only): programme builder with a live athlete preview, the movement and video
// library, athletes (programme and start date, their maxes and logs) and enquiries.
import * as D from './data.js';
import { DEMO } from './config.js';
import { esc, fmt, uid, MAXES, LIFT, DAYS, DAYS_LONG, ytId, ymd, mondayOf, parseYmd } from './calc.js';
import { renderBlocks, prescription } from './session.js';

const C = { tab: null, pane: null, me: null, movs: [], mmap: {}, progs: [], pid: null, week: 1, day: 1, sessions: [], open: new Set(), mcSel: {}, editMv: null, people: [], seen: {} };
const SAMPLE = { sn: 90, cj: 112, cl: 115, jk: 115, bs: 150, fs: 128, dl: 180 };
let saveTimer, bound = false;

export async function show(tab, pane, ctx) {
  C.tab = tab; C.pane = pane; C.me = ctx.me;
  if (!bound) { bind(pane); bound = true; }
  C.movs = await D.movements(); C.mmap = Object.fromEntries(C.movs.map((m) => [m.id, m]));
  if (tab === 'programmes') {
    C.progs = await D.programmes();
    if (!C.progs.find((p) => p.id === C.pid)) {
      // Start on the programme with the most written, so the builder opens on real work.
      const counts = await Promise.all(C.progs.map((p) => D.sessions(p.id).then((s) => s.length, () => 0)));
      C.pid = C.progs[counts.indexOf(Math.max(...counts))]?.id || null;
    }
    await loadSessions(); return drawProgrammes();
  }
  if (tab === 'library') return drawLibrary();
  if (tab === 'athletes') { C.progs = await D.programmes(); C.people = await D.people(); return drawAthletes(); }
  if (tab === 'enquiries') return drawEnquiries(await D.enquiries());
}
const active = () => ['programmes', 'library', 'athletes', 'enquiries'].includes(C.tab);
const $ = (id) => document.getElementById(id);
const moveOptions = (sel, kind) => {
  const groups = kind === 'lift' ? [['lift', 'Lifts']] : [['metcon', 'Conditioning'], ['lift', 'Lifts']];
  return groups.map(([k, n]) => `<optgroup label="${n}">${C.movs.filter((m) => m.kind === k).map((m) => `<option value="${esc(m.id)}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</optgroup>`).join('');
};

// ---------- Programmes ----------
async function loadSessions() { C.sessions = C.pid ? await D.sessions(C.pid) : []; }
const prog = () => C.progs.find((p) => p.id === C.pid);
const sess = () => C.sessions.find((s) => s.week === C.week && s.day === C.day);

function drawProgrammes() {
  if (!DEMO && !C.movs.length) {
    C.pane.innerHTML = `<div class="panel"><h3>New database</h3><p>Load the starter movement library and the three programmes, including a fully written 12-week Strength cycle you can edit.</p><button class="btn" data-c="starter">Load starter content</button></div>`;
    return;
  }
  const p = prog();
  const has = (w, d) => C.sessions.some((s) => s.week === w && (d == null || s.day === d));
  C.pane.innerHTML = `
  <div class="panel"><div class="toolbar" style="margin:0">
    <label style="flex:1 1 220px">Programme<select data-c="pick">${C.progs.map((x) => `<option value="${x.id}" ${x.id === C.pid ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <button class="btn quiet sm" data-c="newprog" style="align-self:end">+ New programme</button></div>
    ${p ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600;min-height:40px">Programme details and website card</summary>
      <div class="grid2" style="margin-top:10px">
        <label>Name<input data-p="name" value="${esc(p.name)}"></label>
        <label>Weeks<input data-p="weeks" inputmode="numeric" value="${esc(p.weeks)}"></label>
        <label>Who it’s for<input data-p="who" value="${esc(p.who || '')}"></label>
        <label>Sessions a week<input data-p="days" value="${esc(p.days || '')}"></label>
        <label>Card points, one a line<textarea data-p="points">${esc((p.points || []).join('\n'))}</textarea></label>
        <label>Tags, comma separated<input data-p="tags" value="${esc((p.tags || []).join(', '))}"></label>
        <label>Order on the website<input data-p="sort" inputmode="numeric" value="${esc(p.sort ?? '')}"></label>
        <label style="grid-template-columns:auto 1fr;align-items:center;gap:10px"><input type="checkbox" data-p="published" ${p.published ? 'checked' : ''} style="width:22px;min-height:22px"> Show on the website</label>
      </div>
      <div class="toolbar"><button class="btn ghost sm" data-c="delprog">Delete programme</button><span class="hint">Deleting removes all its sessions.</span></div></details>` : ''}
  </div>
  ${p ? `<div class="panel">
    <h3>Week</h3><div class="chips">${Array.from({ length: p.weeks || 12 }, (_, i) => i + 1).map((w) => `<button data-c="week" data-v="${w}" class="${has(w) ? 'has' : ''}" aria-pressed="${w === C.week}">${w}</button>`).join('')}</div>
    <h3 style="margin-top:8px">Day</h3><div class="chips">${DAYS.map((n, i) => `<button data-c="day" data-v="${i + 1}" class="${has(C.week, i + 1) ? 'has' : ''}" aria-pressed="${i + 1 === C.day}">${n}</button>`).join('')}</div>
    <div class="toolbar">
      <span>Copy week ${C.week} to week</span><select id="cpw" style="width:auto">${Array.from({ length: p.weeks || 12 }, (_, i) => i + 1).filter((w) => w !== C.week).map((w) => `<option ${w === C.week + 1 ? 'selected' : ''}>${w}</option>`).join('')}</select><button class="btn quiet sm" data-c="copyweek">Copy week</button>
      <span>Copy ${DAYS[C.day - 1]} to</span><select id="cpd" style="width:auto">${DAYS.map((n, i) => (i + 1 === C.day ? '' : `<option value="${i + 1}">${n}</option>`)).join('')}</select><button class="btn quiet sm" data-c="copyday">Copy day</button>
    </div><p class="hint" id="cp-msg">Copying replaces what’s already in the week or day you copy to.</p>
  </div>
  <div class="builder"><div id="editor">${editorHTML()}</div><aside class="preview" aria-label="Athlete preview"><h4>What the athlete sees (sample maxes)</h4><div id="pv">${previewHTML()}</div></aside></div>` : '<div class="empty">No programmes yet.</div>'}`;
}

function editorHTML() {
  const s = sess();
  if (!s) return `<div class="empty">Week ${C.week}, ${DAYS_LONG[C.day - 1]}: rest day.<br><button class="btn" data-c="addsession" style="margin-top:12px">+ Add a session</button></div>`;
  return `<div class="panel" style="margin-bottom:10px"><div class="toolbar" style="margin:0"><label style="flex:1">Session title<input data-s="title" value="${esc(s.title || '')}" placeholder="e.g. Snatch"></label>
    <button class="btn ghost sm" data-c="delsession" style="align-self:end">Make rest day</button></div><p class="saved" id="sv" role="status"></p></div>
    ${s.blocks.map((b, i) => (b.type === 'metcon' ? metconEditor(b, i) : liftEditor(b, i))).join('')}
    <div class="toolbar"><button class="btn sm" data-c="addlift">+ Lift</button><button class="btn sm" data-c="addmetcon">+ Metcon</button></div>`;
}
const head = (b, i, label) => `<div class="eh"><b>${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i]} · ${label}</b><button class="icon" data-c="up" data-i="${i}" aria-label="Move up">↑</button><button class="icon" data-c="down" data-i="${i}" aria-label="Move down">↓</button><button class="btn ghost sm" data-c="delblock" data-i="${i}">Remove</button></div>`;
function liftEditor(b, i) {
  return `<div class="eb">${head(b, i, esc(C.mmap[b.mv]?.name || 'Lift'))}
    <div class="grid2"><label>Movement<select data-bf="mv" data-i="${i}">${moveOptions(b.mv, 'lift')}</select></label>
      <label>Written as<select data-bf="m" data-i="${i}"><option value="pct" ${b.m !== 'rpe' ? 'selected' : ''}>% of max</option><option value="rpe" ${b.m === 'rpe' ? 'selected' : ''}>RPE</option></select></label></div>
    <div class="srow hint" style="margin:10px 0 4px"><span>Set</span><span>Reps</span><span>${b.m === 'rpe' ? 'RPE' : '% of ' + esc(LIFT[C.mmap[b.mv]?.base] || 'max')}</span><span></span></div>
    ${b.sets.map((s, j) => `<div class="srow"><span class="hint">${j + 1}</span><input inputmode="numeric" data-set="0" data-i="${i}" data-j="${j}" value="${esc(s[0])}" aria-label="Reps"><input inputmode="decimal" data-set="1" data-i="${i}" data-j="${j}" value="${esc(s[1])}" aria-label="${b.m === 'rpe' ? 'RPE' : 'Percent'}"><button class="icon" data-c="delset" data-i="${i}" data-j="${j}" aria-label="Remove set">×</button></div>`).join('')}
    <div class="toolbar"><button class="btn quiet sm" data-c="addset" data-i="${i}">+ Set</button><span class="hint">${prescription(b)}</span></div>
    <label>Coaching cue<input data-bf="cue" data-i="${i}" value="${esc(b.cue || '')}" placeholder="What to focus on"></label></div>`;
}
function metconEditor(b, i) {
  return `<div class="eb">${head(b, i, 'Metcon')}
    <div class="grid2"><label>Format<select data-bf="format" data-i="${i}">${['AMRAP', 'For time', 'EMOM', 'Intervals'].map((f) => `<option ${b.format === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
      <label>Minutes${b.format === 'For time' ? ' (cap)' : ''}<input inputmode="numeric" data-bf="mins" data-i="${i}" value="${esc(b.mins ?? '')}"></label>
      <label>Rounds<input inputmode="numeric" data-bf="rounds" data-i="${i}" value="${esc(b.rounds ?? '')}" placeholder="optional"></label></div>
    <div class="lrow hint" style="margin:10px 0 4px"><span>Movement</span><span>Reps</span><span class="pc">% max</span><span class="nt">Note</span><span></span></div>
    ${(b.lines || []).map((l, j) => `<div class="lrow"><select data-line="mv" data-i="${i}" data-j="${j}" aria-label="Movement">${moveOptions(l.mv, 'metcon')}</select><input data-line="reps" data-i="${i}" data-j="${j}" value="${esc(l.reps)}" aria-label="Reps"><input class="pc" inputmode="decimal" data-line="pct" data-i="${i}" data-j="${j}" value="${esc(l.pct ?? '')}" aria-label="Percent of max" ${C.mmap[l.mv]?.base ? '' : 'disabled placeholder="–"'}><input class="nt" data-line="note" data-i="${i}" data-j="${j}" value="${esc(l.note || '')}" aria-label="Note" placeholder="e.g. 24/16 kg"><button class="icon" data-c="delline" data-i="${i}" data-j="${j}" aria-label="Remove line">×</button></div>`).join('')}
    <div class="toolbar"><button class="btn quiet sm" data-c="addline" data-i="${i}">+ Movement</button></div>
    <label>Coaching cue<input data-bf="cue" data-i="${i}" value="${esc(b.cue || '')}" placeholder="Stimulus, scaling, pacing"></label></div>`;
}
function previewHTML() {
  const s = sess();
  if (!s) return '<div class="empty">Rest day</div>';
  return `<p style="margin:0 0 8px;font:700 24px 'Barlow Condensed',sans-serif">${DAYS_LONG[C.day - 1]}${s.title ? ' · ' + esc(s.title) : ''}</p>` +
    renderBlocks(s, { movs: C.mmap, maxes: SAMPLE, log: {}, open: C.open, mcSel: C.mcSel, round: 1, bar: 20, readonly: true, coach: true });
}
function refreshPreview() { const pv = $('pv'); if (pv) pv.innerHTML = previewHTML(); }
function refreshEditor() { const ed = $('editor'); if (ed) ed.innerHTML = editorHTML(); refreshPreview(); }
function queueSave(full) {
  const s = sess(); if (!s) return;
  clearTimeout(saveTimer);
  const sv = $('sv'); if (sv) sv.textContent = 'Saving…';
  saveTimer = setTimeout(async () => {
    try { await D.saveSession(s); const el = $('sv'); if (el) el.textContent = 'Saved'; }
    catch (e) { const el = $('sv'); if (el) { el.className = 'error'; el.textContent = 'Not saved: ' + e.message; } }
  }, 500);
  full ? refreshEditor() : refreshPreview();
}
const cloneBlocks = (blocks) => JSON.parse(JSON.stringify(blocks)).map((b) => ({ ...b, id: uid() }));
const newLift = () => ({ id: uid(), type: 'lift', mv: 'sn', m: 'pct', sets: [[2, 70], [2, 75], [2, 80]], cue: '' });
const newMetcon = () => ({ id: uid(), type: 'metcon', format: 'AMRAP', mins: 10, rounds: '', lines: [{ mv: 'bur', reps: '10', pct: '', note: '' }], cue: '' });

async function saveProg(p) { try { await D.saveProgramme(p); } catch (e) { alertIn(e.message); } }
function alertIn(t) { const m = $('cp-msg') || C.pane.firstElementChild; const p = document.createElement('p'); p.className = 'error'; p.textContent = t; m?.after(p); setTimeout(() => p.remove(), 6000); }

// ---------- Library ----------
function drawLibrary() {
  const m = C.editMv;
  const vid = m && ytId(m.video);
  C.pane.innerHTML = `
  ${m ? `<div class="panel"><h3>${C.movs.some((x) => x.id === m.id) ? 'Edit movement' : 'New movement'}</h3>
    <div class="grid2"><label>Name<input id="mv-name" value="${esc(m.name)}"></label>
      <label>Percentages come from<select id="mv-base"><option value="">No max (conditioning)</option>${MAXES.map(([k, n]) => `<option value="${k}" ${m.base === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label style="grid-column:1/-1">YouTube video (paste the link)<input id="mv-video" value="${esc(m.video || '')}" placeholder="https://www.youtube.com/watch?v=…"></label></div>
    <div id="mv-prev">${vid ? `<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${vid}?rel=0" title="Preview" allowfullscreen></iframe></div>` : '<p class="hint">Paste a YouTube link to see it here. Keeping every lift from the same channel (for example Catalyst Athletics) gives athletes the same style of demo throughout.</p>'}</div>
    <div class="toolbar"><button class="btn" data-c="mvsave">Save</button><button class="btn quiet" data-c="mvcancel">Cancel</button>${C.movs.some((x) => x.id === m.id) ? '<button class="btn ghost sm" data-c="mvdel">Delete</button>' : ''}<span class="hint" id="mv-msg"></span></div></div>` : ''}
  <div class="toolbar"><h2 style="font-size:32px;margin-right:auto">Movement library</h2><button class="btn sm" data-c="mvnew">+ Add movement</button></div>
  <p class="hint">Set each movement up once: where its percentages come from and its demo video. Every session that uses it shows the same video.</p>
  <div class="list">${C.movs.map((x) => `<div class="li"><span><b>${esc(x.name)}</b><br><span>${x.base ? '% of ' + LIFT[x.base] : 'Conditioning'}</span></span><span>${ytId(x.video) ? '<span class="tag ok">Video set</span>' : '<span class="tag">No video</span>'}</span><button class="btn quiet sm" data-c="mvedit" data-id="${esc(x.id)}">Edit</button></div>`).join('')}</div>`;
}

// ---------- Athletes ----------
function drawAthletes() {
  const mon = ymd(mondayOf(new Date()));
  C.pane.innerHTML = `<h2 style="font-size:32px">Athletes</h2>
  <p class="hint">${DEMO ? 'Demo mode has one sample athlete. With the database on, everyone who creates an account appears here.' : 'Everyone who has created an account. Put each athlete on a programme with a start date (it snaps to that week’s Monday).'}</p>
  <div class="list">${C.people.map((p) => `<div class="panel" style="margin:10px 0 0">
    <div class="toolbar" style="margin:0"><b style="font-size:19px;margin-right:auto">${esc(p.name || p.email)}</b><span class="hint">${esc(p.email || '')}</span>
      <select data-role="${p.id}" style="width:auto" ${p.id === C.me.id ? 'disabled' : ''}>${['athlete', 'coach'].map((r) => `<option ${p.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
    <div class="grid2" style="margin-top:10px"><label>Programme<select data-enp="${p.id}"><option value="">None</option>${C.progs.map((x) => `<option value="${x.id}" ${p.enrol?.programme_id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label>Start date<input type="date" data-end="${p.id}" value="${esc(p.enrol?.start_date || mon)}"></label></div>
    <div class="toolbar"><button class="btn quiet sm" data-c="seen" data-id="${p.id}">${C.seen[p.id] ? 'Hide' : 'Show'} maxes and log</button><span class="saved" id="ok-${p.id}"></span></div>
    <div id="log-${p.id}">${C.seen[p.id] || ''}</div></div>`).join('')}</div>`;
}
async function athleteLog(p) {
  const [mx, lg] = await Promise.all([D.maxes(p.id), D.logs(p.id)]);
  const ss = p.enrol ? await D.sessions(p.enrol.programme_id) : [];
  const rows = [];
  for (const s of ss.sort((a, b) => b.week - a.week || b.day - a.day)) for (const b of s.blocks || []) {
    const L = lg[s.id]?.[b.id]; if (!L) continue;
    const name = b.type === 'metcon' ? 'Metcon ' + b.format : C.mmap[b.mv]?.name || 'Lift';
    const what = b.type === 'metcon' ? (L.saved ? `${b.format === 'AMRAP' ? `${L.rd || 0}+${L.rp || 0}` : esc(L.time || '')} ${esc(L.div || 'Rx')}` : 'not saved')
      : (L.sets || []).filter((x) => x?.d).map((x) => `${esc(x.kg)}×${esc(x.r)}${x.e ? ' @' + esc(x.e) : ''}`).join(', ') || 'started';
    rows.push(`<div class="logline"><small>Week ${s.week} ${DAYS[s.day - 1]}</small> · <b>${esc(name)}</b>: ${what}${L.note ? `<br><small>Note:</small> ${esc(L.note)}` : ''}</div>`);
  }
  return `<p><b>Maxes:</b> ${MAXES.filter(([k]) => mx[k]).map(([k, n]) => `${n} ${fmt(mx[k])}`).join(' · ') || 'none entered'}</p>${rows.join('') || '<p class="hint">Nothing logged yet.</p>'}`;
}

// ---------- Enquiries ----------
function drawEnquiries(list) {
  C.pane.innerHTML = `<h2 style="font-size:32px">Enquiries</h2><p class="hint">From the form on the website${DEMO ? ' (demo mode: only ones sent from this browser)' : ''}.</p>
  ${list.length ? list.map((q) => `<div class="panel"><b>${esc(q.name)}</b> · <a href="mailto:${esc(q.email)}">${esc(q.email)}</a> <span class="hint">${esc(new Date(q.created_at).toLocaleString('en-GB'))}</span>
    <p style="margin:6px 0 0">${esc(q.programme || '')}${q.numbers ? ' · ' + esc(q.numbers) : ''}</p>${q.message ? `<p style="margin:6px 0 0">${esc(q.message)}</p>` : ''}</div>`).join('') : '<div class="empty">No enquiries yet.</div>'}`;
}

// ---------- Events ----------
function bind(pane) {
  pane.addEventListener('click', async (e) => {
    if (!active()) return;
    const t = e.target.closest('[data-c],[data-act]'); if (!t) return;
    // Preview interactions
    if (t.dataset.act === 'toggle') { C.open.has(t.dataset.b) ? C.open.delete(t.dataset.b) : C.open.add(t.dataset.b); return refreshPreview(); }
    if (t.dataset.act === 'mcsel') { C.mcSel[t.dataset.b] = t.dataset.mv; return refreshPreview(); }
    const c = t.dataset.c, i = +t.dataset.i, j = +t.dataset.j, s = sess(), p = prog();
    switch (c) {
      case 'starter': t.disabled = true; t.textContent = 'Loading…'; try { await D.loadStarter(); } catch (err) { t.textContent = err.message; return; } return show('programmes', C.pane, { me: C.me });
      case 'week': C.week = +t.dataset.v; C.open = new Set(); return drawProgrammes();
      case 'day': C.day = +t.dataset.v; C.open = new Set(); return drawProgrammes();
      case 'newprog': { const np = { id: uid(), name: 'New programme', weeks: 12, published: false, sort: C.progs.length + 1, who: '', days: '', points: [], tags: [] }; await saveProg(np); C.progs.push(np); C.pid = np.id; C.week = 1; C.day = 1; await loadSessions(); return drawProgrammes(); }
      case 'delprog': if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Tap again to delete for good'; return; } await D.deleteProgramme(C.pid); C.progs = C.progs.filter((x) => x.id !== C.pid); C.pid = C.progs[0]?.id || null; await loadSessions(); return drawProgrammes();
      case 'addsession': { const ns = { id: uid(), programme_id: C.pid, week: C.week, day: C.day, title: '', blocks: [newLift()] }; C.sessions.push(ns); await D.saveSession(ns); return drawProgrammes(); }
      case 'delsession': if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Tap again to clear this day'; return; } await D.deleteSession(s.id); C.sessions = C.sessions.filter((x) => x.id !== s.id); return drawProgrammes();
      case 'addlift': s.blocks.push(newLift()); return queueSave(true);
      case 'addmetcon': s.blocks.push(newMetcon()); return queueSave(true);
      case 'delblock': s.blocks.splice(i, 1); return queueSave(true);
      case 'up': if (i > 0) [s.blocks[i - 1], s.blocks[i]] = [s.blocks[i], s.blocks[i - 1]]; return queueSave(true);
      case 'down': if (i < s.blocks.length - 1) [s.blocks[i + 1], s.blocks[i]] = [s.blocks[i], s.blocks[i + 1]]; return queueSave(true);
      case 'addset': { const b = s.blocks[i]; b.sets.push(b.sets.length ? [...b.sets[b.sets.length - 1]] : [2, b.m === 'rpe' ? 8 : 75]); return queueSave(true); }
      case 'delset': s.blocks[i].sets.splice(j, 1); return queueSave(true);
      case 'addline': s.blocks[i].lines.push({ mv: 'bur', reps: '10', pct: '', note: '' }); return queueSave(true);
      case 'delline': s.blocks[i].lines.splice(j, 1); return queueSave(true);
      case 'copyweek': {
        const to = +$('cpw').value, from = C.sessions.filter((x) => x.week === C.week);
        for (const old of C.sessions.filter((x) => x.week === to)) await D.deleteSession(old.id);
        C.sessions = C.sessions.filter((x) => x.week !== to);
        for (const f of from) { const n = { ...f, id: uid(), week: to, blocks: cloneBlocks(f.blocks) }; C.sessions.push(n); await D.saveSession(n); }
        C.week = to; drawProgrammes(); $('cp-msg').textContent = `Copied. You’re now on week ${to}: change the percentages here.`; return;
      }
      case 'copyday': {
        const to = +$('cpd').value; if (!s) return;
        const old = C.sessions.find((x) => x.week === C.week && x.day === to);
        if (old) { await D.deleteSession(old.id); C.sessions = C.sessions.filter((x) => x !== old); }
        const n = { ...s, id: uid(), day: to, blocks: cloneBlocks(s.blocks) }; C.sessions.push(n); await D.saveSession(n);
        C.day = to; drawProgrammes(); $('cp-msg').textContent = `Copied to ${DAYS_LONG[to - 1]}.`; return;
      }
      // Library
      case 'mvnew': C.editMv = { id: '', name: '', base: '', kind: 'lift', video: '', sort: C.movs.length + 1 }; return drawLibrary();
      case 'mvedit': C.editMv = { ...C.mmap[t.dataset.id] }; drawLibrary(); return window.scrollTo(0, 0);
      case 'mvcancel': C.editMv = null; return drawLibrary();
      case 'mvsave': {
        const m = C.editMv; m.name = $('mv-name').value.trim(); m.base = $('mv-base').value || null; m.kind = m.base ? 'lift' : 'metcon'; m.video = $('mv-video').value.trim();
        if (!m.name) { $('mv-msg').textContent = 'Give it a name.'; return; }
        if (!m.id) m.id = m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Math.random().toString(36).slice(2, 6);
        try { await D.saveMovement(m); } catch (err) { $('mv-msg').textContent = err.message; return; }
        C.editMv = null; C.movs = await D.movements(); C.mmap = Object.fromEntries(C.movs.map((x) => [x.id, x])); return drawLibrary();
      }
      case 'mvdel': if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Tap again to delete'; return; } await D.deleteMovement(C.editMv.id); C.editMv = null; C.movs = await D.movements(); C.mmap = Object.fromEntries(C.movs.map((x) => [x.id, x])); return drawLibrary();
      // Athletes
      case 'seen': { const id = t.dataset.id; if (C.seen[id]) { delete C.seen[id]; } else { C.seen[id] = await athleteLog(C.people.find((x) => x.id === id)); } return drawAthletes(); }
    }
  });
  pane.addEventListener('input', (e) => {
    if (C.tab !== 'programmes') return;
    const t = e.target, s = sess();
    if (t.dataset.s && s) { s[t.dataset.s] = t.value; return queueSave(false); }
    if (t.dataset.bf && s && t.tagName === 'INPUT') { s.blocks[+t.dataset.i][t.dataset.bf] = t.value; return queueSave(false); }
    if (t.dataset.set && s) { const v = parseFloat(t.value); s.blocks[+t.dataset.i].sets[+t.dataset.j][+t.dataset.set] = isNaN(v) ? '' : v; return queueSave(false); }
    if (t.dataset.line && s && t.tagName === 'INPUT') { const v = t.dataset.line === 'pct' ? (parseFloat(t.value) || '') : t.value; s.blocks[+t.dataset.i].lines[+t.dataset.j][t.dataset.line] = v; return queueSave(false); }
  });
  pane.addEventListener('change', async (e) => {
    if (!active()) return;
    const t = e.target, s = sess();
    if (t.dataset.c === 'pick') { C.pid = t.value; C.week = 1; C.day = 1; await loadSessions(); return drawProgrammes(); }
    if (t.dataset.bf && s && t.tagName === 'SELECT') {
      const b = s.blocks[+t.dataset.i]; b[t.dataset.bf] = t.value;
      if (t.dataset.bf === 'm') b.sets = b.sets.map(([r]) => [r, t.value === 'rpe' ? 8 : 75]);
      return queueSave(true);
    }
    if (t.dataset.line === 'mv' && s) { const l = s.blocks[+t.dataset.i].lines[+t.dataset.j]; l.mv = t.value; if (!C.mmap[t.value]?.base) l.pct = ''; return queueSave(true); }
    if (t.dataset.p) {
      const p = prog(), k = t.dataset.p;
      p[k] = k === 'published' ? t.checked : k === 'weeks' || k === 'sort' ? Math.max(1, parseInt(t.value) || 1) : k === 'points' ? t.value.split('\n').map((x) => x.trim()).filter(Boolean) : k === 'tags' ? t.value.split(',').map((x) => x.trim()).filter(Boolean) : t.value;
      await saveProg(p); if (k === 'name' || k === 'weeks') drawProgrammes(); return;
    }
    if (t.id === 'mv-video') { const id = ytId(t.value); $('mv-prev').innerHTML = id ? `<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0" title="Preview" allowfullscreen></iframe></div>` : '<p class="error">That doesn’t look like a YouTube link.</p>'; return; }
    const enp = t.dataset.enp || t.dataset.end;
    if (enp) {
      const pid = $(`log-${enp}`).parentElement.querySelector(`[data-enp="${enp}"]`).value;
      const start = ymd(mondayOf(parseYmd(C.pane.querySelector(`[data-end="${enp}"]`).value || ymd(new Date()))));
      try { await D.setEnrolment(enp, pid || null, start); const pp = C.people.find((x) => x.id === enp); pp.enrol = pid ? { programme_id: pid, start_date: start } : null; $(`ok-${enp}`).textContent = 'Saved'; } catch (err) { $(`ok-${enp}`).textContent = err.message; }
      return;
    }
    if (t.dataset.role) { try { await D.saveProfile({ id: t.dataset.role, role: t.value }); $(`ok-${t.dataset.role}`).textContent = 'Saved'; } catch (err) { $(`ok-${t.dataset.role}`).textContent = err.message; } }
  });
}
