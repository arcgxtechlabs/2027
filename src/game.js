import { rng, clamp, lerp } from './common.js';
import { HALF3, TALL, CUBE } from './street.js';
// The rules of the ride. One tap turns the city from night to day and back. Neon walls stand only at night, sun walls only by day,
// blocks of the old year stand always. The street is made while he rides, on the beat of the music, and it never ends.

export const BEAT = 60 / 144, BASE = 20, TOP_SPEED = 38, LIVES = 3, GOLD = 16 * BEAT, WISHES = ['Health', 'Joy', 'Success', 'Love'];
const TAU = 80, F = (r) => TOP_SPEED * r - (TOP_SPEED - BASE) * TAU * (1 - Math.exp(-r / TAU));
/** metres after t seconds. He starts softly and gets faster step by step */
export const dist = (t) => (t <= 0 ? 0 : F(t < 1 ? t * t / 2 : t - .5));
export const speed = (t) => (dist(Math.max(.02, t) + .01) - dist(Math.max(.02, t) - .01)) / .02;
const GB = 33.3, VB = 20.8, RH = 2.2, SIDE = 2.75, SLOT = 2.35, at = (b) => dist(b * BEAT), TAU2 = 2 * Math.PI;

export class Game {
  constructor(street, on) { this.w = street; this.on = on; this.walls = []; this.blocks = []; this.gifts = []; this.ramps = []; this.items = []; this.plan = []; this.way = []; this.gates = []; this.hints = []; this.reset(1, true); }
  /** first: the first ride of this visit starts with two easy walls that cost nothing */
  reset(seed, first) {
    Object.assign(this, { r: rng(seed * 7919 + 13), first, t: 0, s: 0, x: 0, vx: 0, tx: 0, key: 0, y: 0, vy: 0, air: false, big: false, inv: 0, lives: LIVES, over: false, day: 0, since: -9, gold: 0, taken: 0, score: 0, row: 0, digit: 0, rounds: 0, chain: 0, B: 1.5, c: 0, n: 0, last: '', no: 0, made: -1, nextDigit: first ? 19 : 15, nextGold: 34, nextBig: 45, nextLife: 80, hint: null, wi: 0 });
    for (const k of ['walls', 'blocks', 'gifts', 'ramps', 'items', 'plan', 'way', 'gates', 'hints']) this[k].length = 0; this.w.clear(); this.way.push([-9, 0]); this.make(); this.show();
  }
  get mult() { return Math.min(9, 1 + this.digit) * (this.gold > 0 ? 2 : 1); }

  // ---- making the street
  go(b, x) { this.way.push([b, clamp(x, -SIDE, SIDE)]); }
  wayAt(b) { const W = this.way; let i = W.length - 1; while (i > 0 && W[i][0] > b) i--; const a = W[i], c = W[i + 1]; if (!c) return a[1]; const u = clamp((b - a[0]) / (c[0] - a[0])); return a[1] + (c[1] - a[1]) * u * u * (3 - 2 * u); }
  light(type, x, y, b) { const s = at(b); this.items.push({ type, x, y, s, i: this.w[type ? 'sun' : 'star'].put(x, -s, y) }); }
  line(type, a, b, d = .36) { for (let q = a; q < b + .01; q += d) this.light(type, this.wayAt(q), .82, q); }
  wall(type, b, x = 0, hw = HALF3, o) { this.walls.push({ type, x, hw, h: TALL, s0: at(b), ...o }); }
  block(x, b) { this.blocks.push({ x, hw: CUBE / 2, s0: at(b), seed: this.r() }); }
  /** here the city has to turn */
  turn(b) { this.n = 1 - this.n; this.plan.push([b, this.n]); }
  any(k = SIDE - .3) { return (this.r() * 2 - 1) * k; }

  make() {
    const far = this.s + 200; let guard = 0; while (at(this.B) < far && guard++ < 40) {
      const B = this.B, h = clamp((B - 40) / 200), i = this.no++; let k = this.first ? ['glide', 'learn', 'learn'][i] : ['glide'][i];
      if (!k) {
        if (B > this.nextDigit) { k = 'number'; this.nextDigit = B + 17; } else if (B > this.nextGold) { k = 'golden'; this.nextGold = B + 74 + 24 * this.r(); } else if (B > this.nextBig) { k = 'bigJump'; this.nextBig = B + 52 + 20 * this.r(); } else if (B > this.nextLife) { k = 'life'; this.nextLife = B + 90 + 30 * this.r(); }
        else { const L = ['one', 'one', 'old', 'side', 'two', 'weave']; if (B > 36) L.push('two', 'four', 'thirds', 'slide', 'old', 'mix'); if (B > 95) L.push('four', 'slide', 'thirds', 'mix'); if (B > 150) { L.splice(0, 2); L.push('four', 'mix', 'slide'); } do k = L[(this.r() * L.length) | 0]; while (k === this.last); }
      }
      this.last = k; this.go(B, this.c); const len = this[k](B, h); this.c = this.wayAt(B + len); this.go(B + len, this.c); this.B = B + len + lerp(.7, .1, h);
    }
  }
  // each piece puts its things on the street and gives its length in beats
  glide(B) { const a = this.r() < .5 ? 2.3 : -2.3; this.go(B + 1.7, a); this.go(B + 3.7, -a); this.go(B + 5.4, a * .3); this.line(this.n, B + .95, B + 5.3, .4); if (this.first) this.hints.push({ b: B - .3, e: B + 4.2, k: 'slide' }); return 5.5; }
  learn(B) { const b = B + 4.2; this.wall(this.n, b, 0, HALF3, { safe: true }); this.line(this.n, B, B + 2.1, .4); this.hints.push({ b: B + 1.6, e: b + .1, k: 'tap', want: 1 - this.n }); this.turn(b - 1.1); this.line(this.n, b - .9, b + 1.0, .36); return 5.4; }
  one(B) { const x = this.any(), b = B + 2.3; this.go(b, x); this.wall(this.n, b); this.line(this.n, B, B + .9); this.turn(B + 1.25); this.line(this.n, B + 1.5, B + 3.1); return 3.2; }
  two(B, h) { const g = h < .35 ? 2.5 : h < .7 ? 2 : 1.5, b = B + 2.2, c = b + g; this.go(b, this.any()); this.go(c, this.any()); this.wall(this.n, b); this.wall(1 - this.n, c); this.line(this.n, B, B + .8); this.turn(b - .95); this.line(this.n, b - .7, c - 1.1); this.turn(c - .8); this.line(this.n, c - .55, c + .7); return 2.2 + g + .8; }
  four(B, h) { const g = h < .3 ? 2 : h < .65 ? 1.5 : 1, b = B + 2.2; for (let i = 0; i < 4; i++) this.go(b + i * g, this.any(1.8)); this.line(this.n, B, b - 1.2); for (let i = 0; i < 4; i++) { const w = b + i * g; this.wall(this.n, w); this.turn(w - (i ? g * .5 : .8)); this.light(this.n, this.wayAt(w - .2), .82, w - .2); this.light(this.n, this.wayAt(w + .15), .82, w + .15); } return 2.2 + 3 * g + .8; }
  side(B) { const d = this.r() < .5 ? -1 : 1, b = B + 2.3; this.go(b - .5, d * 2.05); this.go(b + .5, d * 2.05); this.wall(this.n, b, -d * 1.66, 1.96); this.wall(1 - this.n, b, d * 1.96, 1.66); this.line(this.n, B, b + .7); return 3.2; }
  thirds(B, h) { let b = B + 2.3, f = -1; const m = h > .35 ? 2 : 1; for (let i = 0; i < m; i++) { let g; do g = (this.r() * 3) | 0; while (g === f); f = g; const o = (f + 1 + ((this.r() * 2) | 0)) % 3; for (let q = 0; q < 3; q++) this.wall(q === f ? 1 - this.n : q === o || this.r() < .5 ? this.n : 1 - this.n, b, (q - 1) * 2.413, 1.206); this.go(b - .35, (f - 1) * 2.35); this.go(b + .3, (f - 1) * 2.35); b += 2.2; } this.line(this.n, B, b - 2.2 + .7); return b - B - 2.2 + .9; }
  old(B, h) { let f = Math.round(this.c / SLOT) + 1, b = B + 1.9; const k = 2 + Math.round(h * 2), g = lerp(2.0, 1.5, h); for (let i = 0; i < k; i++) { const p = f, o = [0, 1, 2].filter((q) => q !== p && (Math.abs(q - p) < 2 || g > 1.7)); f = o[(this.r() * o.length) | 0]; const third = 3 - p - f; this.block((p - 1) * SLOT, b); if (this.r() < .25 + .55 * h) this.block((third - 1) * SLOT, b); this.go(b - .45, (f - 1) * SLOT); this.go(b + .3, (f - 1) * SLOT); b += g; } this.line(this.n, B, b - g + .6); return b - B - g + .9; }
  weave(B) { const ph = this.r() < .5 ? 1 : -1; for (let q = .5; q <= 8; q += .5) this.go(B + q, ph * 2.4 * Math.sin(q * TAU2 / 4)); for (let i = 0; i < 4; i++) { this.line(this.n, B + i * 2 + (i ? .3 : 0), B + i * 2 + 1.85, .3); if (i < 3) this.turn(B + i * 2 + 1.95); } return 8.2; }
  slide(B, h) { const m = h < .4 ? 1 : 2; let b = B + 2.5; for (let i = 0; i < m; i++) { const d = this.r() < .5 ? -1 : 1; this.wall(this.n, b, -d * 2.0, 1.55, { mv: 2.0, tm: b * BEAT, ph: -d }); this.go(b - .4, d * 1.75); this.go(b + .35, d * 1.75); b += 2.4; } this.line(this.n, B, b - 2.4 + .7); return b - B - 2.4 + .9; }
  mix(B, h) { const a = this.one(B), g = lerp(1.9, 1.5, h), b = B + 2.3 + g, f = (this.r() * 3) | 0, m = [0, 1, 2].filter((q) => q !== f); this.go(b - .5, (f - 1) * SLOT); this.go(b + .3, (f - 1) * SLOT); this.block((m[0] - 1) * SLOT, b); if (this.r() < .5 + h) this.block((m[1] - 1) * SLOT, b); this.line(this.n, b - .8, b + .6); return a + g - .1; }
  bigJump(B) { const a = B + 1.2, b = B + 1.95, c = this.c; this.ramps.push({ s0: at(a), s1: at(b), i: this.w.ramp.put(0, -at(a), HALF3, at(b) - at(a), RH) }); this.go(b + 3.2, c); this.line(this.n, B + .1, B + 1.0, .45); for (let q = .2; q < 3.05; q += .22) { const t = q * BEAT; if (q > 1.45 && !this.half) { this.half = true; this.turn(b + 1.42); } this.light(this.n, c, RH + .85 + VB * t - GB * t * t / 2, b + q); } this.half = false; return 6.0; }
  number(B) { this.line(this.n, B + .2, B + 1.2, .4); this.gates.push({ s: at(B + 1.7), d: this.made = (this.made + 1) % 4 }); return 2.7; }
  gift(kind, b) { const s = at(b); this.gifts.push({ kind, x: this.wayAt(b), s0: s, i: this.w.gift.put(this.wayAt(b), -s, 1.35, kind ? 1 : 0) }); }
  life(B) { this.line(this.n, B, B + .7); this.gift(3, B + 1.3); this.line(this.n, B + 1.8, B + 2.3); return 2.5; }
  /** the golden hour: for some seconds everything is open. Two lines of light, and old blocks to break */
  golden(B) { this.line(this.n, B, B + .7); this.gift(0, B + 1.3); const o = B + 2.6, e = o + 14, X = (q, k) => k * 2.0 * Math.sin((q - o) * TAU2 / 5.6), c = this.c, k = this.n ? 1 : -1; for (let q = o; q <= e; q += .5) this.go(q, X(q, k) + c * Math.exp(-(q - o) * 2)); for (let q = o + .2; q < e; q += .36) { this.light(this.n, this.wayAt(q), .82, q); this.light(1 - this.n, X(q, -k), .82, q); } for (let q = o + 1.2; q < e - .4; q += 1.4) for (const x of [-SLOT, 0, SLOT]) if (Math.abs(x - this.wayAt(q)) > 1.5 && Math.abs(x - this.wayAt(q + .35)) > 1.35 && Math.abs(x - this.wayAt(q - .35)) > 1.35 && this.r() < .8) this.block(x, q); return e - B + .4; }

  // ---- hands
  steer(d) { if (!this.over) this.tx = clamp(this.tx + d, -SIDE, SIDE); }
  tap() { if (this.over || this.gold > 0 || this.t - this.since < .18) return false;          // not faster than that, quick flicker is not good for the eyes
    this.day = 1 - this.day; this.since = this.t; this.on('turn', this.day); return true; }

  // ---- one step
  crash(o, k) { const w = this.w, y = k === 'block' ? .85 : 1.1; o.gone = 1; w.shard.at(k === 'block' ? o.x : clamp(this.x, o.x - o.hw + .8, o.x + o.hw - .8), y, -o.s0, k === 'block' ? 1.6 : 2.8, k === 'block' ? 1.6 : 2, k === 'block' ? 1.6 : .3, k === 'block' ? [1, .36, .26] : o.type ? [1, .30, .20] : [.10, .75, 1]); if (this.inv > 0) return; this.chain = 0; this.row = 0; if (o.safe) { this.inv = .8; this.on('lesson', this.day); return; } this.inv = 1.7; this.lives--; this.on('crash', k); if (this.lives <= 0) { this.over = true; this.on('over'); } }
  bonus(n, t) { n *= this.mult; this.score += n; this.on('trick', t, n); }
  floor(s) { let g = 0; for (const o of this.ramps) if (s >= o.s0 && s <= o.s1 + .25) g = clamp((s - o.s0) / (o.s1 - o.s0)) * RH; return g; }
  step(t, dt) {
    const s0 = this.s, s = this.s = dist(t), v = speed(t); this.t = t; if (this.over) return; this.make(); if (this.inv > 0) this.inv = Math.max(0, this.inv - dt);
    if (this.gold > 0) { this.gold = this.goldT - t; if (this.gold <= 0) { this.gold = 0; let n = null; for (const o of this.walls) if (o.s0 > s && o.s0 < s + v * 1.9 && !o.gone && o.hw > 3) { n = o; break; } if (n && n.type === this.day) this.day = 1 - this.day; this.since = -9; this.on('off', this.day); } }
    // sideways: he follows the finger like on ice, without overshooting
    if (this.key) this.steer(this.key * 9.5 * dt); this.vx += ((this.tx - this.x) * 250 - this.vx * 29) * dt; this.x += this.vx * dt;
    // up and down: only the long jump
    { const g = this.floor(s); for (const o of this.ramps) if (!o.done && s >= o.s1) { o.done = true; if (this.y > RH - 1.2) { this.air = this.big = true; this.vy = VB; this.y = Math.max(this.y, RH); this.on('big'); } } if (this.air) { this.vy -= GB * dt; this.y += this.vy * dt; if (this.y <= g && this.vy <= 0) { const hard = this.vy; this.y = g; this.vy = 0; this.air = this.big = false; this.on('land', hard); } } else this.y = g > this.y ? Math.min(g, this.y + 28 * dt) : g; }
    // walls
    for (const o of this.walls) {
      if (o.mv && !o.gone) o.x = o.mv * o.ph * Math.cos((t - o.tm) * TAU2 / (4.8 * BEAT)); if (o.done || o.gone || s + .3 < o.s0) continue; o.done = true; const d = Math.abs(this.x - o.x) - o.hw, solid = this.gold <= 0 && o.type === this.day; if (this.y > TALL) continue;
      if (d < .20 && solid) this.crash(o, 'wall'); else if (d < .20 && this.gold <= 0) { const a = t - this.since; if (a < .26) { this.chain++; this.bonus(100, this.chain > 1 ? 'Perfect x' + this.chain : 'Perfect'); } else if (a < .52) this.bonus(50, 'Great'); else this.chain = 0; } else if (solid && d < .75) this.bonus(40, 'Close one');
    }
    // blocks of the old year
    for (const o of this.blocks) { if (o.done || o.gone || s + .25 < o.s0 - CUBE / 2) continue; const d = Math.abs(this.x - o.x) - o.hw; if (s > o.s0 + 1) { o.done = true; continue; } if (this.y > 1.5) { o.done = true; continue; } if (this.gold > 0 ? d < .75 : d < .22) { if (this.gold > 0) { o.gone = 1; this.w.shard.at(o.x, .85, -o.s0, 1.6, 1.6, 1.6, [1, .70, .25]); this.broken = (this.broken || 0) + 1; this.score += 60 * this.mult; this.on('smash', this.broken); } else { o.done = true; this.crash(o, 'block'); } } else if (!o.near && d < .62 && s > o.s0 - .5) { o.near = true; if (this.gold <= 0) this.bonus(40, 'Close one'); } }
    for (const o of this.gifts) if (!o.done && Math.abs(s - o.s0) < 1.2 && Math.abs(this.x - o.x) < 1.6 && this.y < 2.4) { o.done = true; this.w.gift.hit(o.i); let k = o.kind; if (k === 0) { this.gold = GOLD; this.goldT = t + GOLD; this.broken = 0; } else if (this.lives < LIVES) this.lives++; else { k = 4; this.score += 500 * this.mult; } this.on('gift', k); }
    // stars and suns
    for (const p of this.items) { if (p.s > s + 6) break; if (p.hit) continue; const d = p.s - s; if (d < -1) continue; const g = this.gold > 0; if ((g || p.type === this.day) && Math.abs(d) < .95 && Math.abs(p.x - this.x) < (g ? 1.9 : 1.05) && Math.abs(p.y - this.y - .8) < 1.4) { p.hit = true; this.w[p.type ? 'sun' : 'star'].hit(p.i); this.taken++; this.row = t - (this.rowT || 0) < .75 ? this.row + 1 : 0; this.rowT = t; this.score += 10 * this.mult; this.on('light', this.row, p.type); } }
    // the numbers of the year
    if (this.gates.length && s >= this.gates[0].s - .3) { const g = this.gates.shift(); this.digit++; this.score += 200 * this.mult; this.on('digit', g.d, this.digit); if (g.d === 3) { this.rounds++; this.score += 2027; this.on('year', this.rounds); } }
    this.score += (s - s0) * this.mult;
    for (const k of ['walls', 'blocks', 'gifts', 'ramps']) while (this[k].length && this[k][0].s0 < s - 26) this[k].shift(); while (this.items.length && this.items[0].s < s - 12) this.items.shift(); while (this.way.length > 3 && this.way[1][0] * BEAT < t - 3) this.way.shift();
    // help for the first moves
    const b = t / BEAT; let q = null; for (const h of this.hints) if (b >= h.b && b < h.e && !(h.want !== undefined && h.want === this.day)) q = h; const n = q && (q.k === 'tap' ? (q.want ? 'day' : 'night') : q.k); if (n !== this.hint) { this.hint = n; this.on('hint', n); }
  }
  /** hands the list of walls and blocks to the picture */
  show() { const a = (o) => !o.gone && o.s0 > this.s - 4 && o.s0 < this.s + 176; this.w.wall.show(this.walls.filter(a)); this.w.block.show(this.blocks.filter(a)); }
  /** plays by itself, for tests */
  pilot(t) { const b = t / BEAT; this.tx = this.wayAt(b + .34); while (this.plan.length && this.plan[0][0] <= b) { const [, n] = this.plan.shift(); if (this.day !== n && this.gold <= 0) this.tap(); else if (this.gold > 0) this.wish = n; } if (this.gold <= 0 && this.wish !== undefined) { if (this.day !== this.wish) this.tap(); this.wish = undefined; } }
}
