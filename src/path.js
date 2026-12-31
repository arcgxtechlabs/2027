// The shape of the year: four roads in the city map that read 2, 0, 2, 7. The sign in the sky uses the same lines.
export const HALF = 3.9, W = 62, H = 100, GAP = 24;                        // road half width, size of a digit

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

// one list of points: x, y and the number it belongs to
const P = [], DG = []; export const roads = []; shapes.forEach((p, i) => { const f = P.length; p.forEach((q) => { P.push(q); DG.push(i); }); roads.push({ i0: f, i1: P.length - 1 }); });
export const COUNT = P.length;
export const S = new Float32Array(COUNT); for (let i = 1; i < COUNT; i++) S[i] = S[i - 1] + (DG[i] === DG[i - 1] ? Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) : 0);
const HD = new Float32Array(COUNT); for (const { i0, i1 } of roads) { for (let i = i0; i <= i1; i++) { const a = P[Math.max(i0, i - 2)], b = P[Math.min(i1, i + 2)]; HD[i] = Math.atan2(b[1] - a[1], b[0] - a[0]); if (i > i0) { let d = HD[i] - HD[i - 1]; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; HD[i] = HD[i - 1] + d; } } const c = HD.slice(i0, i1 + 1), n = c.length, r = 8; for (let i = 0; i < n; i++) { let q = 0, w = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { q += c[j]; w++; } HD[i0 + i] = q / w; } }
export const pointX = (i) => P[i][0], pointZ = (i) => -P[i][1], pointA = (i) => HD[i];
