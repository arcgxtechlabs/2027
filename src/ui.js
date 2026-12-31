import * as card from './card.js';
// the page around the picture: score, buttons, names, sending
export const $ = (id) => document.getElementById(id);
const I = (d, w = 2.2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SP = '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.400 3.400a.7.7 0 0 0 1.200-.5z"/>', IC = { on: SP + '<path d="M16 9a5 5 0 0 1 0 6M19.400 18.400a9 9 0 0 0 0-12.800"/>', off: SP + '<path d="m22 9-6 6M16 9l6 6"/>', close: '<path d="M18 6 6 18M6 6l12 12"/>', life: '<path d="M12 3 21 21l-9-4.500L3 21z" fill="currentColor"/>' };
export const LINK = 'https://arcgxtechlabs.github.io/2027/';
export const KINDS = { all: 'Health, joy, success and love for you in 2027.', family: 'May our home be full of health, laughter and good food in 2027.', friends: 'More trips, more laughs and good days together in 2027.', work: 'Thank you for 2026. Wishing you good projects and steady growth in 2027.' };
const clean = (s) => (s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24), num = (n) => Math.round(n).toLocaleString();
const q = new URLSearchParams(location.search);
export const names = { me: '', to: clean(q.get('to')), from: clean(q.get('from')), kind: KINDS[q.get('for')] ? q.get('for') : 'all', score: Math.min(9999999, Math.max(0, parseInt(q.get('s'), 10) || 0)) };
const stage = $('stage'), keep = { get: (k) => { try { return localStorage.getItem('ride2027' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem('ride2027' + k, v); } catch { /* private window */ } } };

$('sound').innerHTML = I(IC.on, 2); document.querySelector('.x').innerHTML = I(IC.close, 2.4); $('lives').innerHTML = I(IC.life, 1).repeat(3); const slots = [...$('year').children], lives = [...$('lives').children];
if (names.to || names.from) { $('hello').textContent = names.from ? `${names.from} sent you a ride` : 'This ride is for you'; $('hello').hidden = false; }
if (names.score) $('homeSub').textContent = `${names.from || 'Your friend'} scored ${num(names.score)}. Can you beat it?`;

// ---- his own name comes first, so the wish at the end is for him
$('me').value = names.to || keep.get('name') || keep.get('from'); let asked = false; const greet = () => { const n = clean($('me').value); $('ask').textContent = n ? `Hello ${n}` : 'What is your name?'; $('ask').className = n.length > 14 ? 'long' : ''; }; $('me').oninput = greet; greet();
/** takes the name from the start card. Without a name it asks one more time, then he may ride without */
export function me() { const i = $('me'), n = clean(i.value); if (!n && !asked) { asked = true; $('ask').textContent = 'Your name, for the wish at the end'; $('ask').className = 'long'; $('homeSub').textContent = 'Or press Start again to ride without a name'; again(i, 'miss'); i.focus(); return false; } names.me = n; if (n) keep.set('name', n); i.blur(); return true; }
/** who the wish comes from: always ArcGX, and the friend who sent the link */
const sender = (n) => `From ${n ? n + ' and ' : ''}ArcGX TechLabs`;

let shown = '', due = 0;
export function score(g) { const now = performance.now(); if (now < due) return; due = now + 90; const k = `${Math.floor(g.score)}|${g.taken}|${g.mult}|${g.lives}`; if (k === shown) return; shown = k; $('score').textContent = num(Math.floor(g.score)); $('lightsN').textContent = g.taken; $('mult').textContent = 'x' + g.mult; lives.forEach((e, i) => e.classList.toggle('gone', i >= g.lives)); }
const again = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
export function digit(n) { const i = (n - 1) % 4; if (i === 0) slots.forEach((e) => { e.className = ''; }); slots[i].className = 'ok'; again(slots[i], 'hit'); again($('mult'), 'hit'); }
export function start() { due = 0; shown = ''; slots.forEach((e) => { e.className = ''; }); $('power').replaceChildren(); $('pop').replaceChildren(); phase('run'); }
/** a small bar that shows how long the golden hour lasts */
export function power(name, secs) { const P = $('power'); P.replaceChildren(); if (!name) return; const e = document.createElement('span'); e.textContent = name; e.style.setProperty('--t', secs.toFixed(2) + 's'); P.append(e); }
export function pop(t, plus, bad) { const p = $('pop'); p.className = bad ? 'no' : ''; const s = document.createElement('span'); s.textContent = t; if (plus) { const b = document.createElement('small'); b.textContent = plus; s.append(b); } p.replaceChildren(s); }
export function hint(k) { const h = $('hint'); if (!k) { if (!h.hidden) h.hidden = true; return; } $('hintT').textContent = { slide: 'Slide to steer', day: 'Tap for the day', night: 'Tap for the night' }[k]; h.className = k === 'slide' ? 'slide' : 'tap'; h.hidden = false; }
export function phase(p) { stage.classList.toggle('riding', p === 'run'); stage.classList.toggle('done', p !== 'run' && p !== 'home'); $('top').hidden = false; if (p !== 'end') { $('wish').hidden = true; $('end').hidden = true; } if (p !== 'run') { hint(null); $('power').replaceChildren(); } if (p === 'sky' || p === 'home') $('pop').replaceChildren(); }
export const day = (v) => { stage.classList.toggle('day', v); };
export function progress(u) { $('load').firstElementChild.style.transform = `scaleX(${u.toFixed(3)})`; $('load').setAttribute('aria-valuenow', Math.round(u * 100)); }
export function ready() { stage.classList.add('on'); $('startT').textContent = 'Start'; $('start').disabled = false; }
export function fail(t) { $('homeSub').textContent = t; $('startT').textContent = 'Try again'; $('start').disabled = false; }
let mine = 0;
export function wish() {
  $('wishA').textContent = names.me ? `Happy New Year, ${names.me}` : 'Happy New Year'; $('wishB').textContent = KINDS[names.kind]; $('wishC').textContent = sender(names.from); $('wish').hidden = false;
  const h = $('wishA'), max = h.parentElement.clientWidth; let f = Math.min(43, Math.max(33, max * .108)); h.style.whiteSpace = 'nowrap'; h.style.fontSize = f + 'px'; h.style.display = 'inline-block'; const w = h.offsetWidth; h.style.display = ''; if (w > max) { f *= max / w; if (f < 19) { f = Math.min(26, max * .076); h.style.whiteSpace = ''; } h.style.fontSize = f + 'px'; }          // long names stay on one line when they can
}
export function actions(g) { mine = Math.floor(g.score); const old = +keep.get('best') || 0, best = Math.max(old, mine); keep.set('best', best); $('rs').textContent = num(mine); $('rb').textContent = names.score && mine > names.score ? num(names.score) : num(best); $('rbT').textContent = names.score ? (mine > names.score ? `You beat ${names.from || 'your friend'}` : names.from || 'To beat') : mine > old && old ? 'New best' : 'Best'; if (names.score && mine <= names.score) $('rb').textContent = num(names.score); $('end').hidden = false; }
export function soundIcon(on) { $('sound').innerHTML = I(on ? IC.on : IC.off, 2); $('sound').setAttribute('aria-pressed', on); $('sound').setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); }
export const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- sending: the link with names, and the picture
const sheet = $('sheet'), base = () => (/(^|\.)(arcgxtechlabs\.github\.io|arcgx\.in)$/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') : LINK);
let kind = 'all', form = 'story', job = 0, file = null;
export const onsend = { f: null };
function pack() {
  const to = clean($('to').value), from = clean($('from').value), u = new URL(base()); if (to) u.searchParams.set('to', to); if (from) u.searchParams.set('from', from); if (kind !== 'all') u.searchParams.set('for', kind); if (mine) u.searchParams.set('s', mine); keep.set('from', from);
  return { to, from, link: u.href, text: `Happy New Year${to ? ' ' + to : ''}! ${KINDS[kind]} ${sender(from)}.\n\nI made a small ride for you${mine ? `, my score is ${num(mine)}. Can you beat it?` : '.'}` };
}
function links() { const p = pack(), e = encodeURIComponent, L = e(p.link), T = e(p.text); $('wa').href = 'https://wa.me/?text=' + e(p.text + '\n' + p.link); const N = { in: 'https://www.linkedin.com/sharing/share-offsite/?url=' + L, fb: 'https://www.facebook.com/sharer/sharer.php?u=' + L, x: `https://twitter.com/intent/tweet?text=${T}&url=${L}`, tg: `https://t.me/share/url?url=${L}&text=${T}`, ml: `mailto:?subject=${e('Happy New Year 2027')}&body=${e(p.text + '\n' + p.link)}` }; for (const a of $('nets').querySelectorAll('a')) a.href = N[a.dataset.n]; $('copy').textContent = 'Copy link'; clearTimeout(job); job = setTimeout(picture, 260); }
function picture() { try { const p = pack(), c = card.draw(form, { to: p.to, from: sender(p.from), text: KINDS[kind], link: base().replace(/^https?:\/\//, '').replace(/\/$/, '') }); c.toBlob((b) => { if (!b) return; file = new File([b], `Happy New Year 2027${p.to ? ' ' + p.to.replace(/[^\p{L}\p{N} ]/gu, '') : ''}.jpg`, { type: 'image/jpeg' }); const i = $('shot'); if (i.src.startsWith('blob:')) URL.revokeObjectURL(i.src); i.src = URL.createObjectURL(b); i.className = form; $('picT').textContent = 'Picture for Instagram, stories and status'; }, 'image/jpeg', .92); } catch (e) { console.error(e); $('picT').textContent = 'The picture could not be made on this phone'; } }
const can = () => { try { return !!(navigator.canShare && file && navigator.canShare({ files: [file] })); } catch { return false; } };
$('send').onclick = () => { $('from').value ||= names.me || keep.get('from'); $('more').hidden = !navigator.share; sheet.showModal(); sheet.scrollTop = 0; document.activeElement.blur(); links(); };
$('to').oninput = $('from').oninput = links;
for (const [id, set] of [['kinds', (b) => { kind = b.dataset.k; }], ['forms', (b) => { form = b.dataset.f; }]]) $(id).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of $(id).children) x.setAttribute('aria-checked', x === b); set(b); links(); };
$('wa').onclick = () => { if (onsend.f) onsend.f(); };
$('copy').onclick = async () => { const p = pack(); try { await navigator.clipboard.writeText(p.link); $('copy').textContent = 'Copied'; } catch { const t = document.createElement('textarea'); t.value = p.link; sheet.append(t); t.select(); $('copy').textContent = document.execCommand('copy') ? 'Copied' : 'Copy failed'; t.remove(); } };
$('more').onclick = () => { const p = pack(); navigator.share({ title: 'A New Year ride for you', text: p.text, url: p.link }).catch(() => {}); };
const save = () => { if (!file) return; const a = document.createElement('a'); a.href = $('shot').src; a.download = file.name; document.body.append(a); a.click(); a.remove(); $('picT').textContent = 'Saved. You can also press and hold the picture'; };
$('savepic').onclick = save; $('sharepic').onclick = async () => { if (!can()) { save(); return; } try { await navigator.share({ files: [file], text: pack().text + '\n' + pack().link }); } catch (e) { if (e.name !== 'AbortError') save(); } };
// cards with a field stay above the keyboard
const vv = window.visualViewport, lift = () => { const k = Math.max(0, innerHeight - vv.height - vv.offsetTop), up = k > 70 ? k : 0; stage.style.setProperty('--kb', up + 'px'); sheet.style.bottom = up ? up + 'px' : ''; sheet.style.maxHeight = up ? vv.height + 'px' : ''; }; if (vv) { vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift); }
document.addEventListener('focusin', (e) => { if (e.target.matches('input')) document.documentElement.classList.add('typing'); }); document.addEventListener('focusout', () => { setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input')) { document.documentElement.classList.remove('typing'); scrollTo(0, 0); } }, 120); });
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); }); for (const n of ['pointerdown', 'pointermove', 'pointerup']) sheet.addEventListener(n, (e) => e.stopPropagation());
