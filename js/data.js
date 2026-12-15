// Data layer. Every page talks to this file only. In demo mode everything lives in this browser's
// localStorage; with a Supabase project set in config.js it reads and writes the phf_ tables
// (supabase/001_schema.sql) through supabase-js, loaded on demand.
import { SUPABASE_URL, SUPABASE_KEY, DEMO, APP_URL } from './config.js';
import { demoStore, MOVEMENTS, programmes as seedProgrammes, strengthCycle } from './seed.js';
import { uid } from './calc.js';

export { DEMO };

// ---------- Demo store ----------
const DKEY = 'phf-demo-v2';
let mem;
function db() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(DKEY)); } catch { mem = null; }
  if (!mem || mem.v !== 1) { mem = demoStore(); put(); }
  return mem;
}
function put() { try { localStorage.setItem(DKEY, JSON.stringify(mem)); } catch { /* private mode: keep in memory */ } }
const copy = (x) => JSON.parse(JSON.stringify(x));
export function resetDemo() { try { localStorage.removeItem(DKEY); } catch {} mem = null; }

// ---------- Supabase ----------
let _c;
async function c() {
  if (!_c) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    _c = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'phf-auth-v1' } });
  }
  return _c;
}
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const backTo = () => (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : APP_URL);

// ---------- Public site ----------
/** Published programmes for the landing page. Falls back to the starter list if the database can't be reached. */
export async function publicProgrammes() {
  if (DEMO) return db().programmes.filter((p) => p.published).sort((a, b) => a.sort - b.sort);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/phf_programmes?select=*&published=is.true&order=sort`,
      { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    if (!r.ok) throw new Error();
    const rows = await r.json();
    return rows.length ? rows : seedProgrammes();
  } catch { return seedProgrammes(); }
}
export async function sendEnquiry(row) {
  if (DEMO) { db().enquiries.unshift({ id: uid(), ...row, created_at: new Date().toISOString() }); put(); return; }
  const r = await fetch(`${SUPABASE_URL}/rest/v1/phf_enquiries`, {
    method: 'POST', body: JSON.stringify(row),
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
  });
  if (!r.ok) throw new Error('Could not send (' + r.status + ')');
}

// ---------- Sign-in ----------
/** The signed-in person ({id, email, name, role, active}) or null. */
export async function me() {
  if (DEMO) {
    let id = null; try { id = sessionStorage.getItem('phf-demo-user'); } catch {}
    return id ? copy(db().people.find((p) => p.id === id) || null) : null;
  }
  const cl = await c();
  const { data: { session } } = await cl.auth.getSession();
  if (!session) return null;
  const rows = must(await cl.from('phf_profiles').select('*').eq('id', session.user.id));
  return rows[0] || { id: session.user.id, email: session.user.email, role: 'athlete', active: false };
}
export function demoSignIn(role) { try { sessionStorage.setItem('phf-demo-user', role === 'coach' ? 'demo-coach' : 'demo-athlete'); } catch {} }
export async function signIn(email, password) { must(await (await c()).auth.signInWithPassword({ email, password })); }
export async function signUp(email, password, name) {
  const d = must(await (await c()).auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: backTo() } }));
  return { needsConfirm: !d.session };
}
export async function signOut() {
  if (DEMO) { try { sessionStorage.removeItem('phf-demo-user'); } catch {} return; }
  await (await c()).auth.signOut();
}
export async function resetPassword(email) { must(await (await c()).auth.resetPasswordForEmail(email, { redirectTo: backTo() })); }
export async function updatePassword(password) { must(await (await c()).auth.updateUser({ password })); }
export async function onRecovery(cb) {
  if (DEMO) return;
  (await c()).auth.onAuthStateChange((e) => { if (e === 'PASSWORD_RECOVERY') cb(); });
}

// ---------- Library ----------
export async function movements() {
  if (DEMO) return copy(db().movements).sort((a, b) => a.sort - b.sort);
  return must(await (await c()).from('phf_movements').select('*').order('sort'));
}
export async function saveMovement(m) {
  if (DEMO) { const s = db(); const i = s.movements.findIndex((x) => x.id === m.id); i >= 0 ? (s.movements[i] = m) : s.movements.push(m); return put(); }
  must(await (await c()).from('phf_movements').upsert(m));
}
export async function deleteMovement(id) {
  if (DEMO) { const s = db(); s.movements = s.movements.filter((m) => m.id !== id); return put(); }
  must(await (await c()).from('phf_movements').delete().eq('id', id));
}

// ---------- Programmes and sessions ----------
export async function programmes() {
  if (DEMO) return copy(db().programmes).sort((a, b) => a.sort - b.sort);
  return must(await (await c()).from('phf_programmes').select('*').order('sort'));
}
export async function saveProgramme(p) {
  if (DEMO) { const s = db(); const i = s.programmes.findIndex((x) => x.id === p.id); i >= 0 ? (s.programmes[i] = p) : s.programmes.push(p); return put(); }
  must(await (await c()).from('phf_programmes').upsert(p));
}
export async function deleteProgramme(id) {
  if (DEMO) { const s = db(); s.programmes = s.programmes.filter((p) => p.id !== id); s.sessions = s.sessions.filter((x) => x.programme_id !== id); return put(); }
  must(await (await c()).from('phf_programmes').delete().eq('id', id));
}
export async function sessions(programme_id) {
  if (DEMO) return copy(db().sessions.filter((s) => s.programme_id === programme_id));
  return must(await (await c()).from('phf_sessions').select('*').eq('programme_id', programme_id));
}
export async function saveSession(x) {
  if (DEMO) { const s = db(); const i = s.sessions.findIndex((y) => y.id === x.id); i >= 0 ? (s.sessions[i] = x) : s.sessions.push(x); return put(); }
  must(await (await c()).from('phf_sessions').upsert(x));
}
export async function deleteSession(id) {
  if (DEMO) { const s = db(); s.sessions = s.sessions.filter((x) => x.id !== id); return put(); }
  must(await (await c()).from('phf_sessions').delete().eq('id', id));
}

// ---------- People ----------
/** Everyone with an account, with their programme. Coaches only (the database enforces it). */
export async function people() {
  if (DEMO) { const s = db(); return s.people.map((p) => ({ ...copy(p), enrol: s.enrol[p.id] || null })); }
  const cl = await c();
  const [ps, es] = await Promise.all([cl.from('phf_profiles').select('*').order('name'), cl.from('phf_enrolments').select('*')]);
  const en = Object.fromEntries(must(es).map((e) => [e.user_id, e]));
  return must(ps).map((p) => ({ ...p, enrol: en[p.id] || null }));
}
export async function saveProfile(p) {
  if (DEMO) { const s = db(); Object.assign(s.people.find((x) => x.id === p.id) || {}, p); return put(); }
  const { enrol, ...row } = p;
  must(await (await c()).from('phf_profiles').update(row).eq('id', p.id));
}
export async function enrolment(user_id) {
  if (DEMO) return copy(db().enrol[user_id] || null);
  return must(await (await c()).from('phf_enrolments').select('*').eq('user_id', user_id))[0] || null;
}
export async function setEnrolment(user_id, programme_id, start_date) {
  if (DEMO) { const s = db(); if (programme_id) s.enrol[user_id] = { programme_id, start_date }; else delete s.enrol[user_id]; return put(); }
  const cl = await c();
  if (!programme_id) return must(await cl.from('phf_enrolments').delete().eq('user_id', user_id));
  must(await cl.from('phf_enrolments').upsert({ user_id, programme_id, start_date }));
}

// ---------- Maxes and logs ----------
export async function maxes(user_id) {
  if (DEMO) return copy(db().maxes[user_id] || {});
  const rows = must(await (await c()).from('phf_maxes').select('lift,kg').eq('user_id', user_id));
  return Object.fromEntries(rows.map((r) => [r.lift, +r.kg]));
}
export async function saveMax(user_id, lift, kg) {
  if (DEMO) { const s = db(); (s.maxes[user_id] ||= {})[lift] = kg; return put(); }
  const cl = await c();
  if (!(kg > 0)) return must(await cl.from('phf_maxes').delete().eq('user_id', user_id).eq('lift', lift));
  must(await cl.from('phf_maxes').upsert({ user_id, lift, kg, updated_at: new Date().toISOString() }));
}
/** {session_id: {block_id: data}} for one person. */
export async function logs(user_id) {
  if (DEMO) return copy(db().logs[user_id] || {});
  const rows = must(await (await c()).from('phf_logs').select('session_id,block_id,data,updated_at').eq('user_id', user_id));
  const out = {};
  for (const r of rows) (out[r.session_id] ||= {})[r.block_id] = { ...r.data, at: r.updated_at };
  return out;
}
export async function saveLog(user_id, session_id, block_id, data) {
  const at = new Date().toISOString();
  if (DEMO) { const s = db(); ((s.logs[user_id] ||= {})[session_id] ||= {})[block_id] = { ...data, at }; return put(); }
  must(await (await c()).from('phf_logs').upsert({ user_id, session_id, block_id, data, updated_at: at }));
}

// ---------- Enquiries ----------
export async function enquiries() {
  if (DEMO) return copy(db().enquiries);
  return must(await (await c()).from('phf_enquiries').select('*').order('created_at', { ascending: false }));
}

// ---------- Starter content for a new database ----------
export async function loadStarter() {
  const cl = await c();
  must(await cl.from('phf_movements').upsert(MOVEMENTS));
  const progs = seedProgrammes();
  must(await cl.from('phf_programmes').insert(progs));
  must(await cl.from('phf_sessions').insert(strengthCycle(progs[1].id)));
}
