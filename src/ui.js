import { MONTHS, WISHES } from './path.js';
// the page around the picture: cards, buttons, names, sending
export const $ = (id) => document.getElementById(id);
const I = (d, w = 2.2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  up: '<path d="M12 21V4M5 11l7-7 7 7"/>', right: '<path d="M6 21v-7a5 5 0 0 1 5-5h9M14 3l6 6-6 6"/>', left: '<path d="M18 21v-7a5 5 0 0 0-5-5H4M10 3 4 9l6 6"/>', ok: '<path d="M20 6 9 17l-5-5"/>', no: '<path d="M18 6 6 18M6 6l12 12"/>', jump: '<path d="M3 20c3-11 8-15 17-13M14 3l6 4-4 6"/>', flag: '<path d="M5 22V3h13l-2.5 4.5L18 12H5"/>', close: '<path d="M18 6 6 18M6 6l12 12"/>', block: '<path d="M12 4v9M12 19v.01"/>',
  on: '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.400 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.400a1.400 1.400 0 0 1 1 .4l3.400 3.400a.7.7 0 0 0 1.200-.5zM16 9a5 5 0 0 1 0 6M19.400 18.400a9 9 0 0 0 0-12.800"/>', off: '<path d="M11 4.700a.7.7 0 0 0-1.200-.5L6.400 7.600A1.400 1.400 0 0 1 5.400 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.400a1.400 1.400 0 0 1 1 .4l3.400 3.400a.7.7 0 0 0 1.200-.5zM22 9l-6 6M16 9l6 6"/>',
};
export const LINK = 'https://arcgxtechlabs.github.io/2027/';
const clean = (s) => (s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
const q = new URLSearchParams(location.search);
export const names = { to: clean(q.get('to')), from: clean(q.get('from')) };
const root = document.documentElement, stage = $('stage'); let shown = '';

$('sound').innerHTML = I(IC.on, 2); document.querySelector('.x').innerHTML = I(IC.close, 2.4); $('bars').innerHTML = '<i></i>'.repeat(12); const bars = [...$('bars').children];
if (names.to || names.from) { $('hello').textContent = names.to && names.from ? `${names.to}, ${names.from} sent you a ride` : names.to ? `${names.to}, this ride is for you` : `${names.from} sent you a ride`; $('hello').hidden = false; }

const put = (el, t) => { if (el.textContent === t) return; el.textContent = t; el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); };
function card(icon, a, b, m, bad) { const k = icon + a + b + m; if (k === shown) return; shown = k; $('navIcon').innerHTML = I(IC[icon], 2.500); $('navIcon').classList.toggle('no', !!bad); put($('navA'), a); put($('navB'), b); if (m) put($('navM'), stage.clientWidth < 372 ? m.slice(0, m[0] === '2' ? 4 : 3) : m); }
export const nav = {
  ready: () => card('up', 'Get ready', 'Slide left and right', '2027'),
  next: (i, side) => card(side > 0 ? 'right' : side < 0 ? 'left' : 'up', WISHES[i], side > 0 ? 'On the right' : side < 0 ? 'On the left' : 'In the middle', MONTHS[i]),
  got: (i) => { bars[i].className = 'ok'; card('ok', WISHES[i], 'It is yours', MONTHS[i]); },
  miss: (i) => { bars[i].className = 'no'; card('up', WISHES[i], 'Missed, keep going', MONTHS[i]); },
  jump: (i) => card('jump', 'Hold on', 'Big jump', ['Spring', 'Summer', 'Autumn'][i] ? MONTHS[[3, 6, 9][i]] : ''),
  closed: () => card('block', 'Road closed', 'Go around it', '', true),
  end: () => card('jump', 'Up we go', 'Look at your road', '2027'),
  there: () => card('flag', 'You have arrived', 'Now look down', '2027'),
  clear: () => { bars.forEach((b) => { b.className = ''; }); shown = ''; },
};
export function pop(t, bad) { const p = $('pop'); p.className = bad ? 'no' : ''; const s = document.createElement('span'); s.textContent = t; p.replaceChildren(s); }
export function phase(p) {
  stage.classList.toggle('riding', p === 'ride' || p === 'fly'); stage.classList.toggle('done', p === 'sky' || p === 'end'); $('top').hidden = false;
  if (p !== 'end') { $('wish').hidden = true; $('end').hidden = true; } if (p === 'home') $('pop').replaceChildren(); if (p !== 'ride') hint(false);
}
let ht = 0; export function hint(on) { const h = $('hint'); clearTimeout(ht); if (on) { h.hidden = false; h.className = ''; } else if (!h.hidden) { h.className = 'off'; ht = setTimeout(() => { h.hidden = true; }, 420); } }
export function progress(u) { $('load').firstElementChild.style.transform = `scaleX(${u.toFixed(3)})`; $('load').setAttribute('aria-valuenow', Math.round(u * 100)); }
export function ready() { stage.classList.add('on'); $('startT').textContent = 'Start'; $('start').disabled = false; }
export function fail(t) { $('homeSub').textContent = t; $('startT').textContent = 'Try again'; $('start').disabled = false; }
export function wish(n) {
  $('wishA').textContent = names.to ? `Happy New Year, ${names.to}` : 'Happy New Year';
  $('wishB').textContent = n === 12 ? 'You caught all 12 wishes. May every one of them stay with you in 2027.' : n > 0 ? `You caught ${n} of 12 wishes. May all of them find you in 2027.` : 'You let the wishes fly. May all 12 of them find you in 2027.';
  $('wishC').textContent = names.from ? `From ${names.from}` : 'From all of us at ArcGX'; $('wish').hidden = false;
  const h = $('wishA'), max = h.parentElement.clientWidth; let f = Math.min(43, Math.max(33, max * .108)); h.style.whiteSpace = 'nowrap'; h.style.fontSize = f + 'px'; h.style.display = 'inline-block'; const w = h.offsetWidth; h.style.display = ''; if (w > max) { f *= max / w; if (f < 19) { f = 26; h.style.whiteSpace = ''; } h.style.fontSize = f + 'px'; }          // long names stay on one line when they can
}
export const actions = () => { $('end').hidden = false; };
export function soundIcon(on) { $('sound').innerHTML = I(on ? IC.on : IC.off, 2); $('sound').setAttribute('aria-pressed', on); $('sound').setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); }

// ---- sending
const sheet = $('sheet'), keep = { get: () => { try { return localStorage.getItem('ride2027from') || ''; } catch { return ''; } }, set: (v) => { try { localStorage.setItem('ride2027from', v); } catch { /* private window */ } } };
const base = () => (/(^|\.)(arcgxtechlabs\.github\.io|arcgx\.in)$/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') : LINK);
export function makeLink(to, from) { const u = new URL(base()); if (to) u.searchParams.set('to', to); if (from) u.searchParams.set('from', from); return u.href; }
function pack() { const to = clean($('to').value), from = clean($('from').value); keep.set(from); const link = makeLink(to, from); return { link, text: `Happy New Year${to ? ' ' + to : ''}! I have a small ride for you. Slide left and right, catch 12 wishes and see what your road writes.${from ? ' From ' + from + '.' : ''}` }; }
$('send').onclick = () => { $('from').value ||= keep.get(); $('more').hidden = !navigator.share; $('copy').textContent = 'Copy link'; fill(); sheet.showModal(); };
export const onsend = { f: null };
const fill = () => { const p = pack(); $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(p.text + '\n' + p.link); }; $('to').oninput = $('from').oninput = () => { fill(); $('copy').textContent = 'Copy link'; };
$('wa').onclick = () => { if (onsend.f) onsend.f(); };
$('copy').onclick = async () => { const p = pack(); try { await navigator.clipboard.writeText(p.link); $('copy').textContent = 'Copied'; } catch { const t = document.createElement('textarea'); t.value = p.link; sheet.append(t); t.select(); $('copy').textContent = document.execCommand('copy') ? 'Copied' : 'Copy failed'; t.remove(); } };
$('more').onclick = () => { const p = pack(); navigator.share({ title: 'A New Year ride for you', text: p.text, url: p.link }).catch(() => {}); };
// the sheet stays above the keyboard
const vv = window.visualViewport; if (vv) { const lift = () => { if (!sheet.open) return; sheet.style.bottom = Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'; sheet.style.maxHeight = vv.height + 'px'; }; vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift); sheet.addEventListener('close', () => { sheet.style.bottom = sheet.style.maxHeight = ''; }); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); }); for (const n of ['pointerdown', 'pointermove', 'pointerup']) sheet.addEventListener(n, (e) => e.stopPropagation());
export const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
