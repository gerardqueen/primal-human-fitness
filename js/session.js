// Draws one day's session for the athlete, and the same view read-only for the coach's preview.
// ctx: { movs (id -> movement), maxes, log (block_id -> data), open (Set of block ids),
//        mcSel (block_id -> movement id), round, bar, readonly }
import { esc, fmt, setLoad, setPct, plates, ytId, ytSearch, RPES, LIFT, e1rm } from './calc.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const mvName = (ctx, id) => ctx.movs[id]?.name || 'Movement';

export function demo(ctx, mvId) {
  const m = ctx.movs[mvId]; if (!m) return '';
  const id = ytId(m.video);
  if (id) return `<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1" title="${esc(m.name)} demo" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div><p class="vcap">${esc(m.name)} demo</p>`;
  return `<a class="vidlink" href="${ytSearch(m.name, m.kind === 'lift')}" target="_blank" rel="noopener"><span class="play"></span><b>${esc(m.name)}</b><small>Find a demo on YouTube</small></a>${ctx.coach ? '<p class="vcap">No video set for this movement yet. Add one on the Library tab.</p>' : ''}`;
}

export function prescription(b) {
  if (!b.sets?.length) return 'No sets yet';
  const reps = [...new Set(b.sets.map((s) => s[0]))], vals = [...new Set(b.sets.map((s) => s[1]))];
  return `${b.sets.length}×${reps.join('/')} @ ${b.m === 'rpe' ? 'RPE ' + vals.join('/') : vals.join('/') + '%'}`;
}

export function liftDone(b, data) { return !!b.sets?.length && b.sets.every((_, i) => data?.sets?.[i]?.d); }
export function blockDone(b, data) { return b.type === 'metcon' ? !!data?.saved : liftDone(b, data); }

function liftBlock(b, i, ctx) {
  const L = ctx.log[b.id] || { sets: [] }, open = ctx.open.has(b.id), mv = ctx.movs[b.mv] || {};
  const loads = b.sets.map((s) => setLoad(b, s, ctx.maxes, ctx.round, ctx.movs));
  const done = b.sets.filter((_, j) => L.sets?.[j]?.d).length;
  const known = loads.filter((x) => x != null);
  let h = `<section class="blk ${done && done === b.sets.length ? 'fin' : ''}"><button class="bh" data-act="toggle" data-b="${b.id}" aria-expanded="${open}"><span class="let">${LETTERS[i]}</span><span><h3>${esc(mv.name || 'Movement')}</h3><p>${prescription(b)}${known.length ? ' · ' + [...new Set(known)].join(' · ') + ' kg' : ''}</p></span><span class="cnt">${ctx.readonly ? '' : done + '/' + b.sets.length}</span></button>`;
  if (!open) return h + '</section>';
  const max = ctx.maxes[mv.base];
  h += `<div class="bd"><p class="base">${mv.base ? `${b.m === 'rpe' ? 'RPE turned into a load estimate' : 'Percentages'} from ${LIFT[mv.base]} 1RM · ${max ? fmt(max) + ' kg' : 'not entered yet'}` : 'No max for this movement'}</p>`;
  if (b.cue) h += `<p class="cue">${esc(b.cue)}</p>`;
  b.sets.forEach((s, j) => {
    const l = L.sets?.[j] || {}, t = loads[j];
    const tgt = t != null ? `${t} kg` : b.m === 'rpe' ? `RPE ${s[1]}` : `${s[1]}%`;
    const sub = b.m === 'rpe' ? `RPE ${s[1]} ≈ ${fmt(setPct(b, s))}%` : `${s[1]}%`;
    const kg = l.kg ?? (t ?? '');
    h += `<div class="set ${l.d ? 'ok' : ''}"><div class="sh"><span class="n">Set ${j + 1}</span><span class="t">${tgt}<small>${t != null ? sub + ' · ' : ''}${s[0]} rep${+s[0] === 1 ? '' : 's'}</small></span><span class="plates" aria-label="Plates each side">${+kg > 0 ? plates(+kg, ctx.bar) : ''}</span></div>`;
    if (!ctx.readonly) h += `<div class="row"><label>Kg lifted<input inputmode="decimal" data-f="kg" data-b="${b.id}" data-i="${j}" value="${esc(kg)}"></label><label>Reps<input inputmode="numeric" data-f="r" data-b="${b.id}" data-i="${j}" value="${esc(l.r ?? s[0])}"></label><label>RPE<select data-f="e" data-b="${b.id}" data-i="${j}"><option value="">–</option>${RPES.map((e) => `<option ${+l.e === e ? 'selected' : ''}>${e}</option>`).join('')}</select></label><button class="tick" data-act="tick" data-b="${b.id}" data-i="${j}" aria-pressed="${!!l.d}" aria-label="Set ${j + 1} done">✓</button></div>`;
    h += '</div>';
  });
  if (!ctx.readonly) {
    let best = 0, bi = -1;
    (L.sets || []).forEach((l, j) => { if (l?.d && l.e && +l.kg > 0) { const v = e1rm(+l.kg, +(l.r || b.sets[j]?.[0] || 1), +l.e); if (v > best) { best = v; bi = j; } } });
    h += `<p class="e1">${bi < 0 ? '<span class="hint">Tick a set with an RPE to see today’s estimated 1RM.</span>' : `Today’s estimated 1RM <b>${fmt(Math.round(best * 2) / 2)} kg</b> <span class="hint">from set ${bi + 1}</span>`}</p>`;
    if (ctx.last?.[b.mv]) h += `<p class="last">Last time: ${esc(ctx.last[b.mv])}</p>`;
    h += `<textarea data-note="${b.id}" placeholder="Notes for your coach" aria-label="Notes for your coach">${esc(L.note || '')}</textarea>`;
  }
  return h + demo(ctx, b.mv) + '</div></section>';
}

function metconBlock(b, i, ctx) {
  const m = ctx.log[b.id] || {}, open = ctx.open.has(b.id);
  const sel = ctx.mcSel[b.id] || b.lines?.[0]?.mv;
  const title = `${b.format}${b.mins ? ' ' + b.mins + (b.format === 'For time' ? ' min cap' : ' min') : ''}${b.rounds ? ' · ' + b.rounds + ' rounds' : ''}`;
  const score = m.saved ? (b.format === 'AMRAP' ? `${m.rd || 0}+${m.rp || 0}` : b.format === 'For time' ? (m.time || '✓') : '✓') : '–';
  let h = `<section class="blk ${m.saved ? 'fin' : ''}"><button class="bh" data-act="toggle" data-b="${b.id}" aria-expanded="${open}"><span class="let mc">${LETTERS[i]}</span><span><h3>Metcon · ${esc(title)}</h3><p>${(b.lines || []).map((l) => esc(l.reps + ' ' + mvName(ctx, l.mv))).join(' · ')}</p></span><span class="cnt">${ctx.readonly ? '' : esc(score)}</span></button>`;
  if (!open) return h + '</section>';
  h += '<div class="bd">';
  if (b.cue) h += `<p class="cue">${esc(b.cue)}</p>`;
  h += `<div class="lines">${(b.lines || []).map((l) => {
    const mv = ctx.movs[l.mv] || {};
    const kg = l.pct && mv.base && ctx.maxes[mv.base] ? Math.round(ctx.maxes[mv.base] * l.pct / 100 / ctx.round) * ctx.round : null;
    const right = [kg != null ? `${kg} kg · ${l.pct}% ${LIFT[mv.base].toLowerCase()}` : l.pct ? `${l.pct}% of max` : '', l.note].filter(Boolean).join(' · ') || 'Tap for demo';
    return `<button class="ln" data-act="mcsel" data-b="${b.id}" data-mv="${esc(l.mv)}" aria-pressed="${sel === l.mv}"><b>${esc(l.reps)} ${esc(mvName(ctx, l.mv).toLowerCase())}</b><span>${esc(right)}</span></button>`;
  }).join('')}</div>`;
  if (!ctx.readonly) {
    h += '<div class="score">';
    if (b.format === 'AMRAP') h += `<label>Rounds<input inputmode="numeric" data-mf="rd" data-b="${b.id}" value="${esc(m.rd ?? '')}"></label><label>Extra reps<input inputmode="numeric" data-mf="rp" data-b="${b.id}" value="${esc(m.rp ?? '')}"></label>`;
    else if (b.format === 'For time') h += `<label style="grid-column:span 2">Time (mm:ss)<input inputmode="numeric" data-mf="time" data-b="${b.id}" placeholder="9:42" value="${esc(m.time ?? '')}"></label>`;
    else h += `<label style="grid-column:span 2">Score or result<input data-mf="time" data-b="${b.id}" placeholder="e.g. all minutes done" value="${esc(m.time ?? '')}"></label>`;
    h += `<div class="seg">${['Rx', 'Scaled'].map((d) => `<button data-act="div" data-b="${b.id}" data-v="${d}" aria-pressed="${(m.div || 'Rx') === d}">${d}</button>`).join('')}</div></div>`;
    h += `<textarea data-note="${b.id}" placeholder="Notes for your coach" aria-label="Notes for your coach">${esc(m.note || '')}</textarea>`;
    h += `<button class="save ${m.saved ? 'ok' : ''}" data-act="mcsave" data-b="${b.id}">${m.saved ? 'Score saved' : 'Save score'}</button>`;
  }
  return h + (sel ? demo(ctx, sel) : '') + '</div></section>';
}

export function renderBlocks(session, ctx) {
  if (!session?.blocks?.length) return '<div class="empty">Nothing written for this day yet.</div>';
  return session.blocks.map((b, i) => (b.type === 'metcon' ? metconBlock(b, i, ctx) : liftBlock(b, i, ctx))).join('');
}
