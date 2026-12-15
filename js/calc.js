// Shared helpers: maxes, RPE, plate loading, dates, YouTube links, escaping.

/** The maxes an athlete keeps. Each movement's percentages come from one of these. */
export const MAXES = [
  ['sn', 'Snatch'], ['cj', 'Clean & jerk'], ['cl', 'Clean'], ['jk', 'Jerk'],
  ['bs', 'Back squat'], ['fs', 'Front squat'], ['dl', 'Deadlift'],
];
export const LIFT = Object.fromEntries(MAXES);

// RPE to % of 1RM (the usual RTS-style chart). Each half point of RPE is one step, and so is each
// extra rep, so the % for (reps, rpe) is one lookup. Built for squats and pulls; only a guide for the
// snatch and the clean & jerk.
const STEP = [100, 97.8, 95.5, 93.9, 92.2, 90.7, 89.2, 87.8, 86.3, 85, 83.7, 82.4, 81.1, 79.9, 78.6,
  77.4, 76.2, 75.1, 73.9, 72.3, 70.7, 69.4, 68, 66.7, 65.3, 64, 62.6, 61.3, 59.9];
export const rpePct = (reps, rpe) => STEP[Math.min(STEP.length - 1, Math.max(0, (Math.max(1, reps) - 1) * 2 + Math.round((10 - rpe) * 2)))];
export const RPES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export const roundTo = (x, step) => Math.round(x / step) * step;
export const fmt = (x) => String(+(+x).toFixed(1));

/** Load for one set: % of the movement's max, or the RPE estimate. Null when the max is missing. */
export function setLoad(block, set, maxes, step = 1, movements = {}) {
  const base = movements[block.mv]?.base;
  const max = +(maxes || {})[base];
  if (!base || !max) return null;
  const pct = block.m === 'rpe' ? rpePct(+set[0], +set[1]) : +set[1];
  return roundTo(max * pct / 100, step);
}
export const setPct = (block, set) => (block.m === 'rpe' ? rpePct(+set[0], +set[1]) : +set[1]);

/** Estimated 1RM from a set done at an RPE. */
export const e1rm = (kg, reps, rpe) => kg / rpePct(reps, rpe) * 100;

// Competition plate colours (kg).
const PLATES = [[25, '#d6262b'], [20, '#1f4fd1'], [15, '#f2c230'], [10, '#1e9e57'], [5, '#f4f4f4'],
  [2.5, '#3b3f46'], [2, '#3b3f46'], [1.5, '#3b3f46'], [1, '#3b3f46'], [0.5, '#3b3f46']];
export function plates(kg, bar = 20) {
  let side = (kg - bar) / 2;
  if (!(side > 0)) return '<span class="hint">Empty bar</span>';
  const out = [];
  for (const [p, c] of PLATES) while (side >= p - 1e-9) {
    out.push(`<i class="pl ${p >= 10 ? '' : p >= 5 ? 'm' : 's'}${p === 15 || p === 5 ? ' dk' : ''}" style="--c:${c}">${fmt(p)}</i>`);
    side -= p;
  }
  return out.join('');
}

/** YouTube video id from a link or a bare id; '' if there isn't one. */
export function ytId(v) {
  const s = String(v || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
  return m ? m[1] : '';
}
export const ytSearch = (name, lift) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent((lift ? 'Catalyst Athletics ' : '') + name + (lift ? '' : ' demo'));

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(16) + Math.random().toString(16).slice(2));

// Dates: always local days, written YYYY-MM-DD.
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Week (1-based) and weekday (1 = Monday) of a date in a programme that started on `start`. */
export function weekDay(start, date) {
  const s = mondayOf(parseYmd(start));
  const days = Math.round((date - s) / 864e5);
  return { week: Math.floor(days / 7) + 1, day: ((days % 7) + 7) % 7 + 1 };
}
