// Starting content: the movement library, the three programmes, and a fully written
// 12-week Strength cycle. Used by demo mode, and by the coach's "Load starter content" button
// on a new database.
import { uid, ymd, mondayOf, addDays } from './calc.js';

// kind: 'lift' (loaded from a max) or 'metcon'. base: which max its percentages come from.
// video: a YouTube link or id. Coaches change these on the Library tab.
// Lift demos are Catalyst Athletics' own exercise-library videos (each id is the one embedded on that
// movement's page at catalystathletics.com/exercise/…), so every lift has the same style of demo.
const VIDEOS = { sn: '1Lv1IyigIUY', psn: 'ydHHsju1-Nc', hsn: 'Php-RclQ1yU', snb: '8KKQTdnxWso', ohs: 'm_fvfJi94D8', snp: 'G1QygZ3Kd3w', sndl: 'mp9gtX-JqB0', cj: 'bNCXgyosXlc', cl: 'oQIaWLrB318', pcl: 'YG8M_-11C2A', hcl: 'uUeV3LwisDI', clp: 'xx8WkFrST2Y', spj: '2GPA-cjUFnA', pj: 'Om7vLD6x8W0', pp: 'yklSQG1_Ovc', bs: 'Akd5xmZlsvg', fs: 'Q1R0_CbgHpc', dl: 'E9hLcC8ZrmA', rdl: '_U9KjljQyd0' };
export const MOVEMENTS = [
  ['sn', 'Snatch', 'sn'], ['psn', 'Power snatch', 'sn'], ['hsn', 'Hang snatch', 'sn'],
  ['snb', 'Snatch balance', 'sn'], ['ohs', 'Overhead squat', 'sn'], ['snp', 'Snatch pull', 'sn'],
  ['sndl', 'Snatch deadlift', 'sn'],
  ['cj', 'Clean & jerk', 'cj'], ['cl', 'Clean', 'cl'], ['pcl', 'Power clean', 'cl'], ['hcl', 'Hang clean', 'cl'],
  ['clp', 'Clean pull', 'cl'], ['spj', 'Split jerk', 'jk'], ['pj', 'Push jerk', 'jk'], ['pp', 'Push press', 'jk'],
  ['bs', 'Back squat', 'bs'], ['fs', 'Front squat', 'fs'], ['dl', 'Deadlift', 'dl'], ['rdl', 'Romanian deadlift', 'dl'],
  ['bur', 'Burpee', null], ['bob', 'Bar-facing burpee', null], ['row', 'Row', null], ['bike', 'Assault bike', null],
  ['du', 'Double under', null], ['pu', 'Pull-up', null], ['t2b', 'Toes-to-bar', null], ['bj', 'Box jump', null],
  ['wb', 'Wall ball', null], ['kbs', 'Kettlebell swing', null],
].map(([id, name, base], i) => ({ id, name, base, kind: base ? 'lift' : 'metcon', video: VIDEOS[id] || '', sort: i + 1 }));

export function programmes() {
  return [
    { id: uid(), name: 'Learn the lifts', weeks: 12, published: true, sort: 1, who: 'New to the barbell lifts', days: '3 sessions a week',
      points: ['Snatch and clean & jerk taught step by step', 'Positions and drills before load', 'Squat and pull strength built alongside'],
      tags: ['3 days', 'Technique', 'Metcon optional'] },
    { id: uid(), name: 'Strength cycle', weeks: 12, published: true, sort: 2, who: 'You can snatch and clean & jerk', days: '4 sessions a week',
      points: ['Volume, strength, then peak blocks', 'Loads from % of your maxes and RPE', 'Test your maxes in week 12'],
      tags: ['4 days', 'Total', 'Metcons included'] },
    { id: uid(), name: 'Competition prep', weeks: 12, published: true, sort: 3, who: 'You have a meet in 12 weeks', days: '4–5 sessions a week',
      points: ['Built back from your meet date', 'Opener and attempt planning', 'Taper into competition week'],
      tags: ['4–5 days', 'Meet day', 'Attempts planned'] },
  ];
}

// Average intensity per week for the Strength cycle: volume, strength, peak; weeks 4 and 8 lighter.
export const CURVE = [70, 72, 75, 65, 75, 78, 82, 68, 82, 86, 90, 95];

const cap = (v) => Math.min(100, Math.round(v));
const lift = (mv, m, sets, cue = '') => ({ id: uid(), type: 'lift', mv, m, sets, cue });
const metcon = (format, mins, lines, cue = '', rounds = '') => ({ id: uid(), type: 'metcon', format, mins, rounds, lines, cue });
const line = (mv, reps, pct = '', note = '') => ({ mv, reps, pct, note });

/** All 48 sessions of the Strength cycle. */
export function strengthCycle(programme_id) {
  const out = [];
  CURVE.forEach((I, w) => {
    const week = w + 1, light = week === 4 || week === 8, test = week === 12;
    const ramp = (n, top, reps) => Array.from({ length: n }, (_, i) => [reps, cap(top - Math.max(0, 2 - i) * 5)]);
    const rpeBuild = (tops) => tops.map((e) => [1, e]);
    // Monday: snatch
    out.push({ id: uid(), programme_id, week, day: 1, title: test ? 'Snatch: light' : 'Snatch', blocks: [
      lift('sn', 'pct', ramp(light ? 4 : 5, test ? 75 : I, 2), 'Fast turnover. Own the catch before you stand.'),
      lift('snb', 'pct', Array(light ? 3 : 4).fill([2, cap(I + 10)]), 'Punch down under the bar, not up. Feet land flat.'),
      lift('fs', 'pct', Array(light ? 3 : 4).fill([3, cap(test ? 70 : I + 5)]), 'Stand up fast. Elbows high out of the hole.'),
      metcon('AMRAP', 10, [line('psn', '6', 50), line('bob', '9'), line('row', '12 cal')], 'Touch-and-go power snatches only while they stay clean.'),
    ] });
    // Tuesday: clean & jerk
    out.push({ id: uid(), programme_id, week, day: 2, title: test ? 'Clean & jerk: light' : 'Clean & jerk', blocks: [
      lift('cj', 'pct', ramp(light ? 4 : 5, test ? 75 : I, 1), 'One clean and one jerk. Re-grip between reps if you need to.'),
      lift('clp', 'pct', Array(light ? 3 : 4).fill([3, cap(I + 20)]), 'Stay over the bar until the finish.'),
      lift('bs', 'pct', Array(light ? 3 : 5).fill([3, cap(test ? 70 : I + 5)]), 'Controlled down, fast up.'),
      metcon('EMOM', 10, [line('bike', '12 cal', '', 'odd minutes'), line('wb', '12', '', 'even minutes, 9/6 kg')], 'Hold the same pace every minute.'),
    ] });
    // Thursday: power and press
    out.push({ id: uid(), programme_id, week, day: 4, title: 'Power and press', blocks: [
      lift('psn', 'rpe', (light ? [7, 7, 7] : [7, 7.5, 8, 8]).map((e) => [2, e]), 'Crisp doubles. Stop adding weight when the catch gets low.'),
      lift('pcl', 'rpe', (light ? [7, 7, 7] : [7, 7.5, 8, 8]).map((e) => [2, e]), 'Fast elbows.'),
      lift('pp', 'pct', Array(light ? 3 : 4).fill([4, cap(I)]), 'Dip straight down, drive straight up.'),
      lift('rdl', 'rpe', Array(3).fill([6, 7]), 'Slow down, hinge from the hips.'),
      metcon('For time', 12, [line('pcl', '10', 50), line('bur', '10'), line('kbs', '15', '', '24/16 kg')], 'Cap 12 minutes.', 3),
    ] });
    // Friday: heavy singles, or testing in week 12
    out.push({ id: uid(), programme_id, week, day: 5, title: test ? 'Test day' : light ? 'Technique day' : 'Heavy singles', blocks: test ? [
      lift('sn', 'rpe', rpeBuild([7, 8, 9, 9.5, 10]), 'Build to a new 1RM. Three misses at a weight and you are done.'),
      lift('cj', 'rpe', rpeBuild([7, 8, 9, 9.5, 10]), 'Build to a new 1RM. Update your maxes afterwards.'),
    ] : [
      lift('sn', 'rpe', rpeBuild(light ? [6.5, 7, 7] : [7, 8, 8.5, 9]), 'Build to the top single. Every rep the same.'),
      lift('cj', 'rpe', rpeBuild(light ? [6.5, 7, 7] : [7, 8, 8.5, 9]), 'Build to the top single. Stop if the jerk gets soft.'),
      lift('fs', 'rpe', Array(light ? 2 : 3).fill([2, light ? 7 : 8]), 'Heavy doubles, all with the same speed.'),
    ] });
  });
  return out;
}

/** Everything demo mode starts with. */
export function demoStore() {
  const progs = programmes(), sc = progs[1];
  const start = ymd(addDays(mondayOf(new Date()), -14));
  return {
    v: 1,
    movements: MOVEMENTS.map((m) => ({ ...m })),
    programmes: progs,
    sessions: strengthCycle(sc.id),
    people: [
      { id: 'demo-athlete', name: 'Sample athlete', email: 'athlete@example.com', role: 'athlete', active: true },
      { id: 'demo-coach', name: 'Sample coach', email: 'coach@example.com', role: 'coach', active: true },
    ],
    enrol: { 'demo-athlete': { programme_id: sc.id, start_date: start }, 'demo-coach': { programme_id: sc.id, start_date: start } },
    maxes: { 'demo-athlete': { sn: 90, cj: 112, cl: 115, jk: 115, bs: 150, fs: 128, dl: 180 }, 'demo-coach': { sn: 90, cj: 112, cl: 115, jk: 115, bs: 150, fs: 128, dl: 180 } },
    logs: {},
    enquiries: [],
  };
}
