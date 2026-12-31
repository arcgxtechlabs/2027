// The road of the year. Four roads shaped like 2, 0, 2, 7 with three jumps between them.
// Everything runs on the clock of the music: 120 beats a minute, two seconds for each month.
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WISHES = ['Health', 'Joy', 'Courage', 'Family', 'Growth', 'Travel', 'Friends', 'Peace', 'Learning', 'Success', 'Rest', 'Love'];
export const T_MONTH = [3, 5, 7, 12, 14, 16, 22, 24, 26, 31, 33, 35];      // when he passes the wish of each month
export const DIGITS = [[0, 8], [10, 18], [20, 28], [30, 36]];              // on the road, seconds
export const JUMPS = [[8, 10], [18, 20], [28, 30]];                        // in the air, seconds
export const T_LAUNCH = 36, T_DARK = 40, T_HITS = [42, 42.5, 43, 43.5], T_FINAL = 44;
export const HALF = 3.9, LANE = 2.2, W = 62, H = 100, GAP = 24;            // road half width, side step, size of a digit

const PITCH = W + GAP, X0 = -(3 * PITCH + W) / 2, Y0 = -H / 2;
const arc = (cx, cy, r, a0, a1, o = []) => { const n = Math.ceil(Math.abs(a1 - a0) / 3); for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
// outlines in the box of one digit, y goes up
const R = W / 2;
/** corner c between a and b as a round turn with radius r */
function turn(a, c, b, r) { const ua = Math.atan2(a[1] - c[1], a[0] - c[0]); let d = Math.atan2(b[1] - c[1], b[0] - c[0]) - ua; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; const h = Math.abs(d) / 2, m = ua + d / 2, q = [c[0] + r / Math.sin(h) * Math.cos(m), c[1] + r / Math.sin(h) * Math.sin(m)], g = Math.sign(d), o = [], n = 40, f0 = ua - g * Math.PI / 2, span = -g * (Math.PI - 2 * h); for (let i = 0; i <= n; i++) { const w = f0 + span * i / n; o.push([q[0] + r * Math.cos(w), q[1] + r * Math.sin(w)]); } return o; }
const A2 = arc(R, H - R, R, 165, -42), TWO = [...A2, ...turn(A2[A2.length - 1], [-14, 0], [W, 0], 11), [W, 0]];
const ZERO = [[R, 0], ...arc(R, R, R, -88, 0), ...arc(R, H - R, R, 0, 180), ...arc(R, R, R, 180, 270)];
const SEVEN = [[22, 0], ...turn([22, 0], [W + 6, H], [0, H], 12), [0, H]];

function resample(p, step) { const o = [p[0].slice()]; let left = step; for (let i = 1; i < p.length; i++) { let [ax, ay] = p[i - 1]; const [bx, by] = p[i]; let d = Math.hypot(bx - ax, by - ay); while (d >= left) { ax += (bx - ax) * left / d; ay += (by - ay) * left / d; o.push([ax, ay]); d = Math.hypot(bx - ax, by - ay); left = step; } left -= d; } const e = p[p.length - 1]; if (Math.hypot(e[0] - o[o.length - 1][0], e[1] - o[o.length - 1][1]) > step * .3) o.push(e.slice()); return o; }
function smooth(p, sigma, step, closed) { const r = Math.ceil(sigma * 3 / step), k = []; let s = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-.5 * (i * step / sigma) ** 2); k.push(v); s += v; } const n = p.length; return p.map((_, i) => { let x = 0, y = 0; for (let j = -r; j <= r; j++) { let q = i + j, a; if (closed) a = p[((q % n) + n) % n]; else if (q < 0) a = [2 * p[0][0] - p[-q][0], 2 * p[0][1] - p[-q][1]]; else if (q >= n) { const m = 2 * n - 2 - q; a = [2 * p[n - 1][0] - p[m][0], 2 * p[n - 1][1] - p[m][1]]; } else a = p[q]; x += a[0] * k[j + r]; y += a[1] * k[j + r]; } return [x / s, y / s]; }); }
const STEP = .5;
const shapes = [TWO, ZERO, TWO, SEVEN].map((p, i) => { const q = smooth(resample(p, STEP), 3, STEP, i === 1); return resample(q.map(([x, y]) => [x + X0 + i * PITCH, y + Y0]), STEP); });

// one list of points for the whole way: x, height, z (north is -z), piece number (even = road, odd = jump)
const P = [], G = [], DG = [];                    // points, height, digit (-1 in the air)
const segs = [];                                  // [first point, last point, on road, t0, t1]
function dirAt(p, end) { const n = p.length, a = end ? p[n - 5] : p[0], b = end ? p[n - 1] : p[4], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; }
shapes.forEach((p, i) => {
  const f = P.length; p.forEach((q) => { P.push(q); G.push(0); DG.push(i); }); segs.push([f, P.length - 1, true, ...DIGITS[i]]);
  if (i < 3) { const a = p[p.length - 1], b = shapes[i + 1][0], da = dirAt(p, true), db = dirAt(shapes[i + 1], false), L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = L * [1, 1.1, .95][i], c = []; for (let j = 0; j <= 200; j++) { const u = j / 200, u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = -2 * u3 + 3 * u2, h3 = u3 - u2; c.push([h0 * a[0] + h1 * da[0] * k + h2 * b[0] + h3 * db[0] * k, h0 * a[1] + h1 * da[1] * k + h2 * b[1] + h3 * db[1] * k]); } const r = resample(c, STEP).slice(1, -1), g = P.length, up = [15, 19, 16][i]; r.forEach((q, j) => { const u = (j + 1) / (r.length + 1); P.push(q); G.push(4 * up * u * (1 - u)); DG.push(-1); }); segs.push([g - 1, P.length, false, ...JUMPS[i]]); }
});
const N = P.length;
export const COUNT = N;
export const S = new Float32Array(N); for (let i = 1; i < N; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], 0);
export const LENGTH = S[N - 1];
// heading without jumps in the number, softened
const HD = new Float32Array(N); for (let i = 0; i < N; i++) { const a = P[Math.max(0, i - 2)], b = P[Math.min(N - 1, i + 2)]; HD[i] = Math.atan2(b[1] - a[1], b[0] - a[0]); if (i) { let d = HD[i] - HD[i - 1]; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; HD[i] = HD[i - 1] + d; } }
{ const r = 8, c = HD.slice(); for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let j = -r; j <= r; j++) { const q = i + j; if (q < 0 || q >= N) continue; s += c[q]; w++; } HD[i] = s / w; } }
export const roads = segs.filter((s) => s[2]).map((s) => ({ i0: s[0], i1: s[1], s0: S[s[0]], s1: S[s[1]] }));
export const pointX = (i) => P[i][0], pointZ = (i) => -P[i][1], pointH = (i) => G[i], pointA = (i) => HD[i], pointD = (i) => DG[i];

/** place on the way for a distance. out: x, y, z, angle (0 = east), k = bend */
export function at(s, out) { s = Math.min(Math.max(s, 0), LENGTH - 1e-3); let a = 0, b = N - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } const u = (s - S[a]) / (S[b] - S[a] || 1); out.x = P[a][0] + (P[b][0] - P[a][0]) * u; out.z = -(P[a][1] + (P[b][1] - P[a][1]) * u); out.y = G[a] + (G[b] - G[a]) * u; out.a = HD[a] + (HD[b] - HD[a]) * u; const c = Math.max(0, a - 6), d = Math.min(N - 1, a + 6); out.k = (HD[d] - HD[c]) / (S[d] - S[c] || 1); out.d = DG[a]; return out; }

// time for every point: slower in tight turns, exact at every start and landing
export const TT = new Float32Array(N);
{ let v = new Float32Array(N); for (let i = 0; i < N; i++) { const c = Math.max(0, i - 8), d = Math.min(N - 1, i + 8), k = Math.abs(HD[d] - HD[c]) / (S[d] - S[c] || 1); v[i] = (i < 60 ? .16 + .84 * (i / 60) ** .7 : 1) / Math.sqrt(1 + (k * 17) ** 2 * (DG[i] < 0 ? .3 : 1)); } const fit = () => { for (const [a, b, , t0, t1] of segs) { let q = 0; for (let i = a; i < b; i++) q += (S[i + 1] - S[i]) * 2 / (v[i] + v[i + 1]); q /= t1 - t0; for (let i = a; i < b; i++) v[i] *= q; if (b === N - 1) v[b] *= q; } }; for (let n = 0; n < 30; n++) { fit(); const c = v.slice(), r = n < 22 ? 9 : 5; let acc = 0; for (let i = 0; i < N; i++) { let q = 0, w = 0; for (let j = -r; j <= r; j++) { const m = i + j; if (m < 0 || m >= N) continue; q += c[m]; w++; } v[i] = q / w; } } fit(); let t = 0; for (const [a, b, , t0] of segs) { t = t0; for (let i = a; i < b; i++) { TT[i] = t; t += (S[i + 1] - S[i]) * 2 / (v[i] + v[i + 1]); } } TT[N - 1] = T_LAUNCH; }
/** distance for a time */
export function dist(t) { if (t <= 0) return 0; if (t >= T_LAUNCH) return LENGTH; let a = 0, b = N - 1; while (b - a > 1) { const m = (a + b) >> 1; if (TT[m] <= t) a = m; else b = m; } return S[a] + (S[b] - S[a]) * (t - TT[a]) / (TT[b] - TT[a] || 1); }
export const speed = (t) => (dist(t + .02) - dist(t - .02)) / .04;
export const jumpAt = (t) => { for (let i = 0; i < 3; i++) if (t >= JUMPS[i][0] && t < JUMPS[i][1]) return i; return -1; };
