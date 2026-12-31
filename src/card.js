// the wish picture: the sunrise from the ride with the name, ready for a story, a status or a post
export const shot = { f: null };                                      // set by the main file: draws the place without words
export const SIZE = { story: [1080, 1920], post: [1080, 1350] };
const done = {}, logo = new Image(); logo.src = 'assets/logo.svg';
const F = (w, s) => `${w} ${s}px Outfit, system-ui, sans-serif`;
function fit(x, t, w, s, max, min = 40) { x.font = F(w, s); const m = x.measureText(t).width; if (m > max) { s = Math.max(min, s * max / m); x.font = F(w, s); } return s; }
function wrap(x, t, max) { const o = []; let l = ''; for (const w of t.split(' ')) { const n = l ? l + ' ' + w : w; if (x.measureText(n).width > max && l) { o.push(l); l = w; } else l = n; } o.push(l); if (o.length === 2) { let b = null; const W = t.split(' '); for (let i = 1; i < W.length; i++) { const a = W.slice(0, i).join(' '), c = W.slice(i).join(' '), m = Math.max(x.measureText(a).width, x.measureText(c).width); if (m <= max && (!b || m < b[2])) b = [a, c, m]; } if (b) return [b[0], b[1]]; } return o; }
export function draw(form, { to, from, text, link }) {
  const [w, h] = SIZE[form], tall = form === 'story', bg = done[form] ||= shot.f(w, h), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(bg, 0, 0); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const ink = '#04283b', put = (t, y, col = ink) => { x.save(); x.shadowColor = 'rgba(255,255,255,.75)'; x.shadowBlur = 26; x.fillStyle = col; x.fillText(t, w / 2, y); x.shadowBlur = 8; x.fillText(t, w / 2, y); x.restore(); };
  let y = tall ? 652 : 396; const k = tall ? 1 : .84; if (!to) y += 40 * k;
  let s = fit(x, 'Happy New Year', 740, 118 * k, w * .88); put('Happy New Year', y); if (to) { s = fit(x, to, 700, 86 * k, w * .84); y += s * 1.12; put(to, y, '#c22a1f'); }
  x.font = F(560, 47 * k); const L = wrap(x, text, w * .80); y += 74 * k; for (const l of L) { put(l, y); y += 57 * k; } x.font = F(620, 41 * k); y += 8 * k; put(from ? 'From ' + from : 'From all of us at ArcGX', y, '#0a5f7a');
  // foot: the maker and the address of the ride
  const g = x.createLinearGradient(0, h * .84, 0, h); g.addColorStop(0, 'rgba(3,22,34,0)'); g.addColorStop(1, 'rgba(3,22,34,.78)'); x.fillStyle = g; x.fillRect(0, h * .84, w, h * .16); const lh = (tall ? 132 : 104), lw = lh * 4764 / 6673, by = h - (tall ? 96 : 62); if (logo.complete && logo.naturalWidth) x.drawImage(logo, 70, by - lh + 14, lw, lh);
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = F(700, 44 * k); x.fillText('ArcGX TechLabs', 70 + lw + 34, by - 40 * k); x.fillStyle = '#c9f3ff'; x.font = F(540, 34 * k); x.fillText(link, 70 + lw + 34, by + 8 * k); return c;
}
