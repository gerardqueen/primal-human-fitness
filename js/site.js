// The public page: the 12-week chart, programme cards (from the database) and the enquiry form.
import { publicProgrammes, sendEnquiry, DEMO } from './data.js';
import { CURVE } from './seed.js';
import { esc } from './calc.js';

document.getElementById('bars').innerHTML = CURVE.map((v, i) =>
  `<div class="${i < 4 ? 'v' : i < 8 ? 's' : 'p'}${i === 11 ? ' pk' : ''}${i === 3 || i === 7 ? ' dl' : ''}" style="height:${(v - 40) / 60 * 100}%"><b>${v}</b></div>`).join('');
document.getElementById('wk').innerHTML = CURVE.map((v, i) => `<span>${i === 11 ? 'Test' : 'W' + (i + 1)}</span>`).join('');

const progs = await publicProgrammes();
document.getElementById('progs').innerHTML = progs.map((p) => `<article class="pg">
  <span class="who">${esc(p.who)}</span><h3>${esc(p.name)}</h3><span>${esc(p.weeks)} weeks${p.days ? ' · ' + esc(p.days) : ''}</span>
  <ul>${(p.points || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
  <div class="meta">${(p.tags || []).map((x) => `<span>${esc(x)}</span>`).join('')}</div>
  <a class="btn ghost" href="#enquire" data-pick="${esc(p.name)}">Enquire</a></article>`).join('');

const sel = document.getElementById('enqp');
sel.innerHTML = progs.map((p) => `<option>${esc(p.name)}</option>`).join('') + '<option>Not sure yet</option>';
document.addEventListener('click', (e) => { const a = e.target.closest('[data-pick]'); if (a) sel.value = a.dataset.pick; });

const form = document.getElementById('enqf'), note = document.getElementById('enqn');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = form.querySelector('button'); btn.disabled = true; note.className = 'hint'; note.textContent = 'Sending…';
  try {
    await sendEnquiry(Object.fromEntries(new FormData(form)));
    form.reset();
    note.className = 'success';
    note.textContent = DEMO ? 'Thanks. (Demo mode: this is saved in this browser and shows on the coach’s Enquiries tab.)' : 'Thanks. We’ll be in touch soon.';
  } catch (err) {
    note.className = 'error'; note.textContent = 'That didn’t send. Please try again.';
  } finally { btn.disabled = false; }
});
