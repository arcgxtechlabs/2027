import { WebGLRenderer, Scene, PerspectiveCamera, Vector3, Quaternion, Euler, Group, Color, LinearSRGBColorSpace, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture } from 'three';
import { U, clamp, lerp, ss, ease, outBack, damp, rng, CY, CORAL, WARM } from './common.js';
import { buildCity } from './city.js';
import { buildRoad, buildSign, buildGate } from './sign.js';
import { buildStreet } from './street.js';
import { Game, BEAT, GOLD, WISHES, speed } from './game.js';
import { loadRider, studio } from './rider.js';
import { bursts, rings, streaks, trail, fireworks, weather, here, morning } from './fx.js';
import { Post } from './post.js';
import * as ui from './ui.js';
import * as A from './audio.js';
import * as card from './card.js';

const PRE = A.PRE, PI = Math.PI, query = new URLSearchParams(location.search), dbg = query.has('debug'), sync = !dbg || query.has('live');
const stage = ui.$('stage'), canvas = ui.$('view'), SOFT = ui.still() ? .25 : 1;            // less shaking for people who asked for less motion

// ---- picture size and quality. The page measures itself and gets lighter when a phone needs it
const LEVELS = [[2, 1], [1.75, 1], [1.5, 1], [1.3, 1], [1.15, 1], [1, 1], [1, 0], [.8, 0]];
const mem = navigator.deviceMemory || 8; let level = mem <= 2 ? 4 : mem <= 3 ? 3 : mem <= 4 ? 1 : 0; const points = mem <= 3 ? .55 : mem <= 4 ? .8 : 1;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent); let gl, post, W = 0, H = 0, dpr = 1; const scene = new Scene(), cam = new PerspectiveCamera(50, .5, .35, 1500);
function size(force) {
  const w = stage.clientWidth || 390, h = stage.clientHeight || 844, [cap, bl] = LEVELS[level], d = Math.min(cap, Math.max(1, devicePixelRatio || 1) * (cap < 1 ? cap : 1)); if (!force && w === W && h === H && d === dpr && post.bloom === bl) return; W = w; H = h; dpr = d;
  gl.setPixelRatio(d); gl.setSize(w, h, false); post.bloom = bl; post.samples = d >= 1.75 ? 2 : 4; post.size(Math.round(w * d), Math.round(h * d)); cam.aspect = w / h; U.uPx.value = Math.max(.9, h * d / 844);
}

const V = () => new Vector3(), v1 = V(), v2 = V(), v3 = V(), q1 = new Quaternion(), q2 = new Quaternion(), e1 = new Euler(0, 0, 0, 'YXZ'), Y = new Vector3(0, 1, 0);
const NORTH = PI / 2, TOP = 670, SIGN = { p: new Vector3(0, 118, -40), k: .335 }, SEAT = new Vector3(0, 7.2, 202.9), END = { p: new Vector3(0, 8.4, 210.6), pitch: .10, f: 56 };
// the end: a short fall, up over the map, four lights, the sign. After the first time it goes there at once
const FALL = .45, RISE = 5 * BEAT, HIT = BEAT / 2, TURN = 2.3;

const st = { mode: 'load', T: -PRE, E: 0, quick: false, cx: 0, cy: 0, shake: 0, kick: 0, home: 0, flags: {}, fw: 0, pitch: 0, roll: 0, spin: 0, spinV: 0, sea: 0, big: -9, slide: 0, runs: 0 };
let city, road, sign, signM, R, lights, bs, rg, sl, tr, fw, wx, gps, mo, sw, gate, shade, gm; const mapW = new Group(), rp = V(), cp = { p: V(), y: 0, x: 0, r: 0, f: 50 }, noise = (t, k) => Math.sin(t * 1.7 + k * 5.1) * .5 + Math.sin(t * 2.9 + k * 1.3) * .3 + Math.sin(t * 5.3 + k * 2.7) * .2, rnd = rng(77);
const once = (k) => (st.flags[k] ? false : (st.flags[k] = true)), angTo = (a, b, u) => { let d = b - a; d -= Math.round(d / (2 * PI)) * 2 * PI; return a + d * u; };
const world = (street) => { sw.root.visible = street; gate.visible = gate.visible && street; mapW.visible = !street; };

// ---- camera
function look(o, px, py, pz, tx, ty, tz, f, r = 0) { o.p.set(px, py, pz); const dx = tx - px, dy = ty - py, dz = tz - pz; o.y = Math.atan2(-dx, -dz); o.x = Math.atan2(dy, Math.hypot(dx, dz)); o.f = f; o.r = r; return o; }
const cH = { p: V() }, cR = { p: V() }, cL = { p: V() }, cE = { p: V() }, off = V();
function camHome(o) { const t = st.home, a = HT.a = NORTH + .30 + .26 * Math.sin(t * .33), d = 7.6 - .25 * Math.sin(t * .21); return look(o, Math.cos(a) * d, 1.55 + .14 * Math.sin(t * .27), -Math.sin(a) * d, 0, .93, 0, 40); }
/** 2027 in light behind him, only on the first screen */
const HT = { a: 0, r: 11.5, y: 5.62, s: .0112 };
function title(k) { sign.visible = k > .01; if (!sign.visible) return; const a = HT.a; U.uLit.value.setScalar(k * lerp(.82, 1, st.dk) * (1 + .08 * Math.sin(U.uTime.value * 2.2))); sign.un.uW.value = .12; sign.position.set(-Math.cos(a) * HT.r, HT.y, Math.sin(a) * HT.r); sign.quaternion.setFromAxisAngle(Y, Math.atan2(Math.cos(a), -Math.sin(a))); sign.scale.setScalar(HT.s); }
function camRun(o, dt) {
  const v = speed(Math.max(0, st.T)), z = rp.z; st.cx = damp(st.cx, gm.x * .62, 9, dt); st.cy = damp(st.cy, gm.y, gm.y < st.cy ? 7 : 6, dt);
  look(o, st.cx, 4.40 + st.cy * .84, z + 8.8, st.cx * .45 + U.uBend.value.x * 300, 1.35 + st.cy * .80, z - 11, 61 + 9 * clamp((v - 20) / 18) + 5 * U.uGold.value, -gm.vx * .0075);
  const t = st.T - st.big; if (t < 1.6 && t > 0) {                      // in the long jump the camera swings round to his face
    const w = ease(ss(0, .42, t) * (1 - ss(.80, 1.34, t))); if (w > .001) { const dx = o.p.x - rp.x, dz = o.p.z - rp.z, dy = o.p.y - rp.y - 1, r = Math.hypot(dx, dz), az = Math.atan2(-dz, dx), el = Math.atan2(dy, r), d = Math.hypot(r, dy); let da = angTo(0, NORTH - 1.12 - az, 1); if (da < 0) da += 2 * PI; const na = az + da * w, ne = lerp(el, -.06, w), nd = lerp(d, 5.5, w), oy = angTo(0, o.y - Math.atan2(dx, dz), 1), ox = o.x - Math.atan2(-dy - .08, r), f0 = o.f, ro = o.r; look(o, rp.x + Math.cos(na) * Math.cos(ne) * nd, rp.y + 1 + Math.sin(ne) * nd, rp.z - Math.sin(na) * Math.cos(ne) * nd, rp.x, rp.y + .92, rp.z, lerp(f0, 50, w), lerp(ro, .09, w)); o.y += oy * (1 - w); o.x += ox * (1 - w); } }
  return o;
}
/** the swing from his face to his back goes round him, not through him */
function arcCam(a, b, u) { const aa = Math.atan2(-a.p.z, a.p.x), ab = Math.atan2(-b.p.z, b.p.x); let d = ab - aa; while (d > 0) d -= 2 * PI; while (d < -2 * PI) d += 2 * PI; const an = aa + d * u, ra = Math.hypot(a.p.x, a.p.z), rb = Math.hypot(b.p.x, b.p.z), r = lerp(ra, rb, u) + 1.2 * Math.sin(u * PI), y = lerp(a.p.y, b.p.y, u), w = ss(.25, 1, u), oy = angTo(0, b.y - Math.atan2(b.p.x, b.p.z), 1), ox = b.x - Math.atan2(.92 - b.p.y, rb); look(cp, Math.cos(an) * r, y, -Math.sin(an) * r, 0, lerp(.80, .92, u), 0, lerp(a.f, b.f, u), .10 * Math.sin(u * PI)); cp.y += oy * w; cp.x += ox * w; }
function camEnd(o, t) { const u = ease(t / TURN), sw_ = ss(2.2, 6, t); o.p.set(Math.sin(t * .16) * 1.5 * sw_, lerp(TOP, END.p.y + .25 * Math.sin(t * .3) * sw_, 1 - Math.max(0, 1 - u) ** 1.35), lerp(0, END.p.z, u ** 1.2)); o.x = lerp(-PI / 2, END.pitch, ease(clamp(t / TURN * 1.02))); o.y = Math.sin(t * .16) * .012 * sw_; o.f = lerp(64, END.f, u); o.r = 0; return o; }

// ---- night and day. The change runs over the city like a wave, the sky follows softly
function wave(to, w = 1) { const a = U.uWa.value; a.set(0, a.z, to, w); st.want = to; st.edge = w; }
function daylight(dt) { const a = U.uWa.value; if (a.x < 1e4) { a.x = Math.min(1e4, a.x + dt * (90 + a.x * 7)); a.w = st.edge * (1 - ss(70, 230, a.x)); } U.uGold.value = damp(U.uGold.value, gm.gold > 0 ? 1 : 0, 9, dt); const w = st.want === .5 ? .37 : st.want; st.dk = damp(st.dk, w, 8, dt); if (Math.abs(st.dk - w) < .002) st.dk = w; setDay(st.dk); }          // the golden hour has the sky of dusk
const still_ = () => { U.uWa.value.set(1e4, 0, 0, 0); U.uGold.value = 0; st.dk = st.want = 0; }, buzz = (n) => { if (navigator.vibrate) try { navigator.vibrate(n); } catch { /* not allowed */ } };

// ---- what the game tells
function on(k, a, b) {
  if (k === 'light') { A.fx.light(a, b); if (a % 6 === 5) { v1.copy(rp); v1.y += 1; bs.at(v1, b ? '#ff8a3c' : WARM, 1.8, rp); } }
  else if (k === 'turn') { wave(a); A.mood(a); A.fx.turn(a); st.hop = st.T; st.hopD = a ? 1 : -1; st.kick = Math.max(st.kick, .5); buzz(9); }
  else if (k === 'big') { st.big = st.T; R.play('air', .16); A.fx.big(); A.say(['woohoo', 'whoa3'][(st.bigs = (st.bigs || 0) + 1) % 2]); st.kick = 1; st.spinV = 0; }
  else if (k === 'land') { R.play('ride', .16); st.spinV = 0; st.spin = 0; A.fx.land(Math.min(1, -a / 24)); st.shake = Math.max(st.shake, .55); rg.at(rp.x, rp.y - .1, rp.z, '#0b7f94', 26); st.kick = Math.max(st.kick, .7); }
  else if (k === 'lesson') { st.shake = .5; A.fx.bump(); ui.pop('Tap to switch', '', true); }
  else if (k === 'crash') { st.shake = 1; st.kick = 1; st.ouch = .9; A.fx.crash(); R.once('whoa', 'ride', .08, 1.2, .3); v1.copy(rp); v1.y += .9; bs.at(v1, CORAL, 3.8, rp); if (gm.lives > 0) { A.say(gm.lives === 1 ? 'closed' : 'whoa', .95); ui.pop(gm.lives === 1 ? 'Last life' : 'Careful', '', true); } buzz(60); }
  else if (k === 'smash') { st.shake = Math.max(st.shake, .42); st.joy = 1; A.fx.smash(a); if (a === 1 || a % 6 === 0) ui.pop('Goodbye 2026', '+' + 60 * gm.mult); buzz(14); }
  else if (k === 'trick') { ui.pop(a, '+' + b); st.joy = .8; if (a[0] === 'P') { A.fx.trick(gm.chain); v1.copy(rp); v1.y += .9; bs.at(v1, gm.day ? '#ff8a3c' : CY, 2.6, rp); } }
  else if (k === 'gift') { A.fx.gift(a); st.joy = 1.4; st.kick = 1; v1.copy(rp); v1.y += 1; bs.at(v1, a ? CORAL : WARM, 3.8, rp); if (a === 0) { wave(.5, 1.6); A.mood(.5); A.say('view'); ui.power('Golden hour', GOLD); rg.at(rp.x, .2, rp.z, '#ffb84a', 30); } else ui.pop(a === 3 ? 'One more life' : 'Bonus', a === 3 ? '' : '+' + 500 * gm.mult); }
  else if (k === 'off') { wave(a); A.mood(a); A.fx.turn(a); ui.power(null); }
  else if (k === 'digit') { gate.hit(); st.sea = b % 4; ui.digit(b); A.fx.digit(a); st.kick = 1.1; st.joy = 1.4; v1.copy(rp); v1.y += 1.2; bs.at(v1, a === 3 ? CORAL : CY, 4.6, rp); rg.at(rp.x, rp.y + .1, rp.z, a === 3 ? CORAL : CY, 9, 0, 1); if (a !== 3) ui.pop(WISHES[a], '+' + 200 * gm.mult); }
  else if (k === 'year') { ui.pop('2027 complete', '+2027'); for (let i = 0; i < 5; i++) fw.fire((i - 2) * 16, 34 + 12 * rnd(), rp.z - 95 - 14 * i, FC[(rnd() * 6) | 0], 17, i % 2, .1 + i * .22); A.fx.fire(.9, 1.6); }
  else if (k === 'hint') ui.hint(a);
  else if (k === 'over') finish(true);
}
function finish(crash) { if (st.mode !== 'run') return; gm.over = true; st.mode = 'end'; st.E = 0; st.crash = crash; st.quick = st.runs > 1; st.slide = speed(Math.max(0, st.T)); st.flags = {}; ui.hint(null); A.finale(st.quick, crash); gm.gold = 0; if (st.want) wave(0, .4); if (!crash) st.kick = 1; }

function rider(dt) {                                                   // where he is and how he leans
  const v = speed(Math.max(0, st.T)), t = st.T, up = gm.air ? Math.atan2(gm.vy, v) * .9 : Math.atan2(clamp(gm.floor(gm.s + 1) - gm.floor(gm.s), -.2, .8), 1), h = clamp((t - st.hop) / .30), hp = h < 1 ? Math.sin(Math.PI * h) : 0;
  st.pitch = damp(st.pitch, up, 11, dt); st.roll = damp(st.roll, clamp(gm.vx * .050, -.62, .62), 12, dt); if (st.spinV && gm.air) st.spin = Math.min(1, st.spin + dt / .60);
  rp.set(gm.x, gm.y + .24 + .03 * Math.sin(t * 6) + .34 * hp, -gm.s); e1.set(-st.pitch - .16 * hp, PI - Math.atan2(gm.vx, Math.max(14, v)) * .8 + st.spinV * 2 * PI * ease(st.spin), -st.roll + .22 * st.hopD * Math.sin(2 * Math.PI * h) * (h < 1 ? 1 : 0), 'YXZ'); R.group.quaternion.setFromEuler(e1); R.group.position.copy(rp);
}

// ---- fireworks and the morning
const FC = ['#12c2e0', '#ff6b5e', '#ffd9a0', '#a7f0ff', '#ffb347', '#8f8bff'];
function shoot(x, y, z, big, d = 0, c) { fw.fire(x, y, z, c || FC[(rnd() * 6) | 0], (big ? 52 : 36) * (.85 + .3 * rnd()), rnd() < .24 ? 1 : rnd() < .34 ? 2 : 0, d); A.fx.fire(.85 + d, big ? 1.4 : 2.4); }
function finale(t, dt) {
  const day = ss(1.3, 4.3, t); setDay(day); st.fw -= dt; if (t > 1.7 && t < 3.6 && st.fw < 0) { const k = st.fn = (st.fn || 0) + 1; st.fw = .32; const sd = k % 2 ? 1 : -1, low = k % 3 === 0; shoot(sd * (low ? 48 + 24 * rnd() : 10 + 56 * rnd()), low ? 70 + 26 * rnd() : 158 + 30 * rnd(), -95 - 35 * rnd(), k % 3 === 0); }
  if (t > 1.3 && once('arrive')) R.play('fly', .01); if (t > 2.6 && once('cheer')) { R.play('cheer', .35); A.say('hny'); } if (t > 5.0 && once('wave')) { R.once('wave', 'idle', .3); A.say('us'); }
  if (t > 2.35 && once('wish')) { ui.wish(gm); ui.phase('end'); } if (t > 2.4 && once('birds')) mo.start(); mo.set(ss(2.6, 4.2, t)); if (t > 3.4 && once('acts')) ui.actions(gm);
  if (t > 8.5) { st.idle = (st.idle || 0) - dt; if (st.idle < 0) { const n = st.in = (st.in || 0) + 1; st.idle = 6.5; if (n > 1) R.once(['thanks', 'thumb', 'wave', 'jump'][n % 4], 'idle', .3); } }
  const u = ss(1.3, 2.9, t), b = 1 - outBack(clamp((t - 1.3) / 1.7)); rp.set(cp.p.x * .86 + b * 9 + .10 * Math.sin(t * .9), SEAT.y + b * 9 - .3 * Math.sin(u * PI) + .07 * Math.sin(t * 1.9), SEAT.z - b * 26); R.group.position.copy(rp); e1.set(.05 - .5 * Math.max(0, b), (1 - u) * -2.2 + .10 * Math.sin(t * .7), .5 * Math.max(0, b) + .02 * Math.sin(t * 1.3), 'YXZ'); R.group.quaternion.setFromEuler(e1);
}
const D0 = new Color(.006, .036, .062), D1 = new Color(.020, .130, .190), N0 = new Color(.74, .44, .40), N1 = new Color(.98, .32, .11);
function setDay(u) { if (st.day === u) return; st.day = u; U.uDay.value = u; lights.day(u); post.edge = lerp(.42, 1.05, u); post.u.uVig.value = lerp(.55, .20, u); ui.day(u > .26); if (st.mode === 'end' && st.flags.final) { U.uFogC.value.copy(D0).lerp(N0, u); U.uHaze.value.copy(D1).lerp(N1, u); } }

// ---- the year changes its colours with every number: winter teal, spring blue, rain violet, autumn dusk
const SEA = [[[.006, .036, .062], [.020, .130, .190]], [[.007, .034, .072], [.018, .118, .230]], [[.016, .026, .078], [.070, .085, .240]], [[.030, .020, .060], [.190, .080, .150]]].map((a) => a.map((c) => new Color(...c))), WX = [4, 1, 2, 3];

const NF = [SEA[0][0].clone(), SEA[0][1].clone()]; function fog(f) { const s = SEA[st.sea]; NF[0].lerp(s[0], f); NF[1].lerp(s[1], f); U.uFogC.value.copy(NF[0]).lerp(N0, st.dk); U.uHaze.value.copy(NF[1]).lerp(N1, st.dk); }

// ---- one step of time
function step(dt) {
  U.uTime.value += dt; const time = U.uTime.value; st.kick = damp(Math.min(st.kick, SOFT * 1.6), 0, 4, dt); st.shake = damp(Math.min(st.shake, SOFT), 0, 4.5, dt); st.joy = Math.max(0, (st.joy || 0) - dt); st.ouch = Math.max(0, (st.ouch || 0) - dt); let sky = 0, ang = 0;
  if (st.mode === 'load' || st.mode === 'home') {
    st.home += dt; world(true); st.turnT = (st.turnT ?? 4.2) - dt; if (st.turnT < 0 && st.mode === 'home') { st.turnT = 4.6; wave(st.want ? 0 : 1, .8); } daylight(dt); fog(1); U.uBeat.value = .4 + .3 * Math.sin(time * 2); U.uFocus.value.set(0, 0, 0); U.uR.value = 3 + 2 * Math.sin(time * .6); U.uZ0.value = 0; U.uBk.value = 330; sw.go(0); camHome(cp); title(1); rp.set(0, .26 + .05 * Math.sin(time * 1.6), 0); R.group.position.copy(rp); U.uMe.value.copy(rp); e1.set(.02 * Math.sin(time * 1.1), PI, .025 * Math.sin(time * .9), 'YXZ'); R.group.quaternion.setFromEuler(e1);
    st.idle = (st.idle ?? 1.6) - dt; if (st.idle < 0) { st.idle = 7.5; const n = st.in = (st.in || 0) + 1; R.once(['wave', 'thumb', 'wave', 'cheer'][n % 4], 'idle', .3); } R.head[0] = (.30 + .26 * Math.sin(st.home * .33)) * .8; R.head[1] = -.05; R.face({ smile_big: .62, happy: .04, brow_up: .10 }); sl.material.uniforms.uSp.value = 0; tr.visible = false; R.group.visible = true; shade.visible = false; sky = 0;
  } else if (st.mode === 'run') {
    st.T += dt; const c = sync ? A.clock() : null; if (c !== null) { const e = c - PRE - st.T; st.T += Math.abs(e) > .3 ? (e > 0 ? Math.min(e, .3) : 0) : e * Math.min(1, dt * 3); } const T = st.T, v = speed(Math.max(0, T)); world(true); U.uBeat.value = Math.exp(-((((T % BEAT) + BEAT) % BEAT) / BEAT) * 3.4); U.uRide.value = 1;
    if (T > 0) gm.step(T, dt); gm.show(); daylight(dt); rider(dt); const z = rp.z; U.uZ0.value = z; U.uMe.value.copy(rp); U.uFocus.value.set(0, 0, z); U.uR.value = lerp(4, 112, ease((T + PRE) / 3.2)); U.uBk.value = T > -.25 ? 46 : 330; sw.go(T > -.25 ? 1 : 0); U.uV.value = v; const bend = ss(.5, 5, T); U.uBend.value.set((.00062 * Math.sin(T * .23) + .00042 * Math.sin(T * .41 + 1.2)) * bend, .00085 * bend + .0002 * Math.sin(T * .31) * bend, 0);
    if (T < 0) { const k = 1 - ss(-PRE, -PRE + .55, T); if (k > .01) title(k); else if (sign.visible) { sign.visible = false; U.uLit.value.set(0, 0, 0, 0); } } if (once('ride')) R.play('ride', .7); if (T > -PRE + .12 && once('go')) A.say('go');
    if (!gm.air && T > 0 && !R.busy() && R.now() !== 'ride') R.play('ride', .2);
    if (gm.gates.length && !gate.visible) gate.show(gm.gates[0].d, -gm.gates[0].s); if (gate.visible && gate.position.z > z + 9) gate.visible = false;
    camRun(cR, dt); const u = ease((T + PRE) / (PRE * .98)); if (u < 1) { camHome(cH); arcCam(cH, cR, u); st.home += dt; } else { cp.p.copy(cR.p); cp.y = cR.y; cp.x = cR.x; cp.f = cR.f; cp.r = cR.r; }
    const fast = clamp((v - 21) / 17) * (st.T - st.big < 1.3 ? .3 : 1) * (T > 0 ? 1 : 0); sl.material.uniforms.uSp.value = damp(sl.material.uniforms.uSp.value, .10 + .9 * fast, 5, dt); sl.material.uniforms.uZ.value += v * dt * .9; tr.visible = T > .2; v1.set(0, -.09, -.85).applyQuaternion(R.group.quaternion).add(rp); v2.set(1, 0, 0).applyQuaternion(R.group.quaternion); tr.push(v1.x, v1.y, v1.z, v2.x, v2.z, dt); tr.material.uniforms.uA.value = 1 - .5 * st.dk;
    const g = gm.floor(gm.s); shade.visible = T > 0; shade.position.set(gm.x, g + .07, z); shade.scale.setScalar(1.25 - .55 * clamp((gm.y - g) / 5)); shade.material.opacity = .62 * (1 - clamp((gm.y - g) / 11)); R.group.visible = !(gm.inv > .1 && gm.inv < 1.5 && Math.sin(time * 44) > .35);
    R.head[0] = clamp(-gm.vx * .035, -.4, .4) - .10; R.head[1] = 0; R.twist = clamp(-gm.vx * .02, -.25, .25); R.face(st.ouch > 0 ? { eye_wide: .9, brow_up: .8, mouth_O: .8 } : gm.big || gm.gold > 0 ? { laugh: .85, happy: .6, brow_up: .5 } : st.joy > 0 ? { grin: .8, happy: .7 } : { smile_big: .5, squint: .15 }); bs.follow(rp.x, rp.y, rp.z, true); rg.follow(rp.x, rp.y + .1, rp.z); ui.score(gm); sky = 1; v3.set(0, 21, 0).applyQuaternion(q2.copy(cam.quaternion).invert()); ang = Math.atan2(v3.x, v3.y + v * .15);
    fog(1 - Math.exp(-1.4 * dt)); U.uFogD.value = .0085 - .0012 * st.dk;
  } else {
    const E0 = st.E; st.E += dt; const c = sync ? A.endClock() : null; if (c !== null && st.E > FALL && st.E < 20) { const e = c + FALL - st.E; if (Math.abs(e) < .5) st.E += Math.max(e * Math.min(1, dt * 4), -.5 * dt); } const E = st.E, TF = st.quick ? FALL : FALL + RISE + 4 * HIT, t = E - TF; shade.visible = false; gm.gates.length = 0; if (!st.flags.final) { daylight(dt); if (E < FALL) fog(0); }
    if (E < FALL) {                                                    // he is thrown off the way, time nearly stops
      st.slide *= Math.exp(-7 * dt); gm.s += st.slide * dt; const u = E / FALL; if (st.crash) { gm.y += (3.2 * (1 - u)) * dt * 2.2; } rp.set(gm.x, gm.y + .24, -gm.s); R.group.position.copy(rp); if (once('fall')) { st.fq = R.group.quaternion.clone(); if (!st.crash) R.play('cheer', .2); } e1.set(st.crash ? -.9 * u : 0, 0, st.crash ? .5 * u : 0, 'YXZ'); R.group.quaternion.copy(st.fq).multiply(q1.setFromEuler(e1)); R.group.visible = true; camRun(cR, dt); const k = ease(u); cp.p.set(cR.p.x + 2.4 * k, cR.p.y - 1.1 * k, cR.p.z - 1.7 * k); cp.y = cR.y + .17 * k; cp.x = cR.x; cp.f = cR.f - 6 * k; cp.r = -.10 * k; U.uZ0.value = rp.z; U.uMe.value.copy(rp); U.uFocus.value.set(0, 0, rp.z); sl.material.uniforms.uSp.value *= Math.exp(-8 * dt); tr.material.uniforms.uA.value = 1 - u; bs.follow(rp.x, rp.y, rp.z, true); R.face(st.crash ? { eye_wide: 1, mouth_O: .9, brow_up: .9 } : { laugh: .8, happy: .6 }); if (st.quick && E > FALL - .09) post.u.uWhite.value = 1; sky = 1;
    } else if (t < 0) {                                                // up over the city, then the year lights up
      if (once('up')) { cL.p.copy(cp.p); cL.y = cp.y; cL.x = cp.x; cL.f = cp.f; cL.r = cp.r; off.set(cL.p.x - 40, 0, cL.p.z - 30); e1.set(cL.x, cL.y, cL.r, 'YXZ'); st.lc = rp.clone().sub(cL.p).applyQuaternion(q1.setFromEuler(e1).invert()); st.lq = R.group.quaternion.clone(); R.play('fly', .3); st.kick = 1.2; rg.at(rp.x, .2, rp.z, CY, 40); ui.phase('fly'); A.say('arrived'); U.uLit.value.set(0, 0, 0, 0); U.uGnd.value = 1; U.uDim.value = 1; }
      const u = clamp((E - FALL) / RISE), k = u * u * (3 - 2 * u), cut = u > .30; if (cut && once('cut')) { post.u.uWhite.value = .95; tr.visible = false; } world(!cut); cp.p.set(lerp(40, 0, k), lerp(cL.p.y, TOP, k ** 1.22), lerp(30, .01, k)); if (!cut) cp.p.add(off); cp.y = angTo(cL.y, 0, ease(clamp(u * 1.2 - .06))); cp.x = lerp(cL.x, -PI / 2, ss(0, .40, u)); cp.f = lerp(cL.f, 64, u); cp.r = lerp(cL.r, 0, ss(0, .3, u)); U.uBend.value.multiplyScalar(Math.exp(-6 * dt)); if (!cut) { U.uZ0.value = off.z + 30 - 9; U.uFogD.value = lerp(.0085, .004, u / .3); } else { U.uFocus.value.set(0, 0, 0); U.uR.value = 520; U.uFogD.value = lerp(.0026, .0006, ss(.3, .9, u)); U.uRide.value = 1 - ss(.45, .8, u); const f = ss(.3, .7, u); U.uFogC.value.lerp(D0, f); U.uHaze.value.lerp(D1, f); }
      sl.material.uniforms.uSp.value = ss(0, .1, u) * (1 - ss(.55, .85, u)) * .7; sl.material.uniforms.uZ.value += 60 * dt; e1.set(cp.x, cp.y, cp.r, 'YXZ'); q1.setFromEuler(e1); const w = ss(0, .42, u), o = ss(.62, .90, u); v1.set(.15 * Math.sin(E * 2), -.95 + 9 * o * o, -9.6 + 5.5 * o); v2.lerpVectors(st.lc, v1, w).applyQuaternion(q1).add(cp.p); rp.copy(v2); q2.setFromEuler(new Euler(-(cp.x) * .80, cp.y + PI, .12 * Math.sin(E * 2.2), 'YXZ')); R.group.quaternion.copy(st.lq).slerp(q2, w); R.group.position.copy(rp); R.group.visible = o < .98; R.face({ laugh: .8, happy: .7 }); R.head[0] = 0; R.twist = 0;
      const L = U.uLit.value, l = (i) => { const h = FALL + RISE + i * HIT; if (E >= h && E0 < h) { rg.at(-129 + i * 86, .3, 0, i === 3 ? CORAL : CY, 150); st.shake = .8; st.kick = 1.2; } return E < h ? 0 : 1 + 1.3 * Math.exp(-(E - h) * 6); }; L.set(l(0), l(1), l(2), l(3)); gps.a(ss(.86, .95, u) * (E < FALL + RISE ? 1 : 0));
    } else {                                                           // the year stays, the world turns to the river, the sun rises
      if (once('final')) { world(false); still_(); setDay(0); sign.un.uW.value = 1; ui.phase('sky'); U.uBend.value.set(0, 0, 0); U.uFocus.value.set(0, 0, 0); U.uR.value = 520; U.uFogC.value.copy(D0); U.uHaze.value.copy(D1); st.shake = 1; st.kick = 1.6; post.u.uWhite.value = st.quick ? 1 : .55; tr.visible = false; gps.a(0); for (let i = 0; i < 5; i++) shoot((i - 2) * 30, 150 + 34 * rnd(), -100, i === 2, .9 + i * .14); }
      U.uLit.value.setScalar(1 + 1.3 * Math.exp(-t * 5)); camEnd(cp, t); U.uFogD.value = lerp(lerp(.0006, .0031, ss(.5, 2.2, t)), .0042, st.day || 0); U.uDim.value = lerp(.2, 1, ss(.4, 1.7, t)); U.uGnd.value = 1 - ss(0, .3, t); U.uRide.value = .12 * ss(.8, 2.5, t); city.mirror.visible = t > .9; signM.visible = t > .9; sl.material.uniforms.uSp.value = 0; R.group.visible = t > 1.3; finale(t, dt); R.face(t < 5 ? { smile_big: .8, happy: .30, brow_up: .5 } : { smile_big: .75, happy: .12, brow_up: .06 }); R.head[0] = 0; R.head[1] = 0; R.twist = 0;
      cam.position.copy(cp.p); e1.set(cp.x, cp.y, 0, 'YXZ'); cam.quaternion.setFromEuler(e1); const u = ease(t / TURN); let sk = 1; if (u < 1) { camEnd(cE, TURN); e1.set(cE.x, cE.y, 0, 'YXZ'); q1.setFromEuler(e1); v2.copy(SIGN.p).sub(cE.p).applyQuaternion(q2.copy(q1).invert()); v1.set(0, 0, -TOP).lerp(v2, u); const D = v1.length(), ry = v3.copy(v1).applyQuaternion(cam.quaternion).y / D, nd = ry < -.01 ? Math.min(D, .62 * cp.p.y / -ry) : D; sk = nd / D; v1.multiplyScalar(sk); sign.position.copy(v1).applyQuaternion(cam.quaternion).add(cam.position); sign.quaternion.copy(cam.quaternion).multiply(q1.identity().slerp(q2, u)); sign.scale.setScalar(Math.exp(lerp(0, Math.log(SIGN.k), u)) * sk); } else { sign.position.copy(SIGN.p); sign.quaternion.identity(); sign.scale.setScalar(SIGN.k * (1 + .012 * U.uBeat.value * (1 - (st.day || 0)))); } sign.visible = true; signM.position.set(SIGN.p.x, -SIGN.p.y, SIGN.p.z); signM.scale.set(SIGN.k, -SIGN.k, SIGN.k);
    } U.uBeat.value = E < TF ? 0 : Math.exp(-(((t % BEAT) + BEAT) % BEAT) / BEAT * 3.4);
  }
  wx.set(sky ? WX[st.sea] : 0, st.mode !== 'end' || sky, dt, ang); R.speak = A.mouth(); fw.light(); post.u.uWhite.value = damp(post.u.uWhite.value, 0, 3.4, dt); draw3(dt, time);
}
function draw3(dt, time) {                                              // camera with a little life in it, light, film finish
  cam.position.copy(cp.p); const sh = st.shake * st.shake, hi = cp.p.y > 100 ? 7 : 1; cam.position.x += noise(time * 9, 1) * sh * .16 * hi; cam.position.y += noise(time * 9, 2) * sh * .16 * hi; e1.set(cp.x + noise(time * 11, 3) * sh * .014 + .0016 * noise(time, 7), cp.y + .0022 * noise(time * .8, 8), cp.r + noise(time * 10, 4) * sh * .018, 'YXZ'); cam.quaternion.setFromEuler(e1); cam.fov = cp.f + st.kick * 2.2; cam.near = cp.p.y > 60 && !R.group.visible ? 5 : .35; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  city.points.visible = U.uR.value < 440; road.halo.visible = U.uGnd.value > .01 && U.uLit.value.x > .01; R.update(dt); lights.follow(cam, rp); const g = post.u, V_ = sl.material.uniforms.uSp.value; g.uTime.value = time; g.uCA.value = .34 + 2.3 * st.kick; g.uBlur.value = clamp(st.kick * .5 + V_ * .55); g.uBloom.value = lerp(.82 + .16 * U.uBeat.value + .25 * st.kick, .42, st.day || 0);
}

// ---- hands: slide to steer, tap to turn night into day. A second finger can tap while the first one steers
const P = new Map(), auto = { on: false }, tap = () => { if (st.mode === 'run' && st.T > -.2) gm.tap(); };
stage.addEventListener('pointerdown', (e) => { if (st.mode !== 'run' || e.target.closest('button,a,dialog,input')) return; const two = P.size > 0; P.set(e.pointerId, { x: e.clientX, x0: e.clientX, t: performance.now(), moved: false, two }); if (two) tap(); });
addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const d = e.clientX - p.x; p.x = e.clientX; if (!p.moved && Math.abs(e.clientX - p.x0) > 9) p.moved = true; if (p.moved && !p.two && st.mode === 'run') gm.steer(d / W * 9.4); }, { passive: true });
addEventListener('pointerup', (e) => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (!p.moved && !p.two && performance.now() - p.t < 420) tap(); }); addEventListener('pointercancel', (e) => P.delete(e.pointerId));
stage.addEventListener('touchmove', (e) => { if (e.cancelable && !e.target.closest('dialog')) e.preventDefault(); }, { passive: false }); stage.addEventListener('contextmenu', (e) => { if (!e.target.closest('img')) e.preventDefault(); });
const KEY = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }; addEventListener('keydown', (e) => { if (st.mode !== 'run' || (e.target.closest && e.target.closest('input,button,a'))) return; if (KEY[e.key]) gm.key = KEY[e.key]; else if ([' ', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) { if (!e.repeat) tap(); } else return; e.preventDefault(); }); addEventListener('keyup', (e) => { if (KEY[e.key] === gm?.key) gm.key = 0; });

// ---- start, again
function reset() { Object.assign(st, { T: -PRE, E: 0, cx: 0, cy: 0, hop: -9, hopD: 1, turnT: 4.2, shake: 0, kick: 0, flags: {}, fw: 0, fn: 0, in: 0, idle: 0, pitch: 0, roll: 0, spin: 0, spinV: 0, sea: 0, big: -9, bigs: 0, joy: 0, ouch: 0 }); P.clear(); still_(); NF[0].copy(SEA[0][0]); NF[1].copy(SEA[0][1]); gm.reset((st.runs + 1) * 31 + (dbg ? 0 : (Math.random() * 1e5) | 0), st.runs < 2); gate.visible = false; U.uLit.value.set(0, 0, 0, 0); U.uRide.value = U.uDim.value = U.uGnd.value = 1; U.uFogD.value = .0085; U.uBend.value.set(0, 0, 0); setDay(0); U.uFogC.value.copy(SEA[0][0]); U.uHaze.value.copy(SEA[0][1]); sign.visible = signM.visible = city.mirror.visible = false; mo.set(0); gps.a(0); R.group.visible = true; tr.reset(); tr.visible = false; R.head[1] = 0; }
let going = false; async function go() { if (going || (st.mode !== 'home' && !(st.mode === 'end' && st.flags.acts))) return; going = true; const again = st.mode === 'end', sound = A.start(); A.fx.tap(); await Promise.race([sound, new Promise((r) => setTimeout(r, 420))]); st.runs++; reset(); if (again) { post.u.uWhite.value = .9; R.play('idle', .01); } ui.start(gm); st.mode = 'run'; settle(); going = false; }
A.late.f = () => { if (st.mode === 'run' && !A.playing()) A.start(st.T + PRE).then(() => A.mood(st.want)); };
ui.onsend.f = () => A.say('thanks'); ui.$('begin').onsubmit = (e) => { e.preventDefault(); if (st.mode === 'fail') { location.reload(); return; } if (st.mode === 'home' && ui.me()) { sw.signs.hello(ui.names.me); go(); } }; ui.$('start').onmousedown = (e) => e.preventDefault(); for (const n of ['pointerup', 'touchend', 'keyup']) addEventListener(n, () => { if (st.mode === 'run' || st.mode === 'end') A.wake(); }, { passive: true }); ui.$('again').onclick = go; ui.$('skip').onclick = () => { if (st.mode === 'run' && st.T > 0) finish(false); }; ui.$('sound').onclick = () => { A.sound(!A.isOn()); ui.soundIcon(A.isOn()); };

// ---- the wish picture: the same place in the morning, drawn once in full size
card.shot.f = (w, h, o = {}) => {
  const tall = w / h < .7, keep = [st.day, cam.aspect, cam.fov, R.group.position.clone(), R.group.quaternion.clone(), U.uPx.value, sign.visible, sign.position.clone(), sign.quaternion.clone(), sign.scale.x, mapW.visible, sw.root.visible, U.uFogD.value, U.uBeat.value]; world(false); setDay(1); U.uFogD.value = .0042; U.uR.value = 520; U.uFocus.value.set(0, 0, 0); U.uGnd.value = 0; U.uRide.value = .12; U.uLit.value.setScalar(1); U.uBeat.value = 0; city.mirror.visible = signM.visible = sign.visible = true; sign.position.copy(SIGN.p); sign.quaternion.identity(); sign.scale.setScalar(SIGN.k * (tall ? 1 : .86)); mo.start(); U.uTime.value += 2.9; mo.set(1);
  R.pose(o.pose || 'cheer', o.t ?? .95); R.set({ smile_big: .85, happy: .10, brow_up: .35 }); R.group.visible = true; R.group.position.set(o.x || 0, o.y ?? (tall ? 6.60 : 7.10), o.z ?? (tall ? 202.9 : 202.4)); e1.set(.03, o.r ?? -.07, 0, 'YXZ'); R.group.quaternion.setFromEuler(e1); cam.position.set(0, 8.4, 210.6); e1.set(tall ? .10 : .112, 0, 0, 'YXZ'); cam.quaternion.setFromEuler(e1); cam.aspect = w / h; cam.fov = tall ? 56 : 48; cam.near = .35; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uPx.value = h / 844; lights.follow(cam, R.group.position); post.u.uCA.value = .1; post.u.uBlur.value = 0; post.u.uWhite.value = 0; post.u.uBloom.value = .42;
  gl.setPixelRatio(1); gl.setSize(w, h, false); post.samples = 4; post.size(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), J = [[0, 0], [.32, -.14], [-.30, .20], [.12, .38], [-.16, -.36], [.42, .22]];
  for (let i = 0; i < J.length; i++) { cam.setViewOffset(w, h, J[i][0], J[i][1], w, h); post.render(scene, cam); x.globalAlpha = 1 / (i + 1); x.drawImage(canvas, 0, 0); } cam.clearViewOffset(); x.globalAlpha = 1;          // six looks, each a part of a pixel aside, make fine hair smooth
  U.uTime.value -= 2.9; [, cam.aspect, cam.fov] = keep; R.group.position.copy(keep[3]); R.group.quaternion.copy(keep[4]); U.uPx.value = keep[5]; sign.visible = keep[6]; sign.position.copy(keep[7]); sign.quaternion.copy(keep[8]); sign.scale.setScalar(keep[9]); mapW.visible = keep[10]; sw.root.visible = keep[11]; U.uFogD.value = keep[12]; U.uBeat.value = keep[13]; setDay(keep[0] || 0); R.play('idle', .01); size(true); cam.updateProjectionMatrix(); post.render(scene, cam); settle(); return c;
};

// ---- every frame
let last = 0, avg = 16, calm = 0, slow = 0, raf = 0, half = false, odd = false, fast = 16, limit = 19.8, from30 = -1, seen = 0;
const settle = () => { calm = slow = seen = 0; };
function watch(ms) {
  if (ms > 400) return; avg += (Math.min(ms, 120) - avg) * Math.max(.07, 1 / ++seen); calm += ms; if (calm < 650) return; if (!half) fast = Math.min(fast, avg);
  // screens with 120 pictures a second: keep them only while the phone really holds them, else a steady 60
  if (!half && fast < 10 && avg > 10.6) { slow += ms; if (slow > 250) { half = true; settle(); } return; }
  if (avg < Math.max(limit, level < 5 ? 0 : 24)) { slow = Math.max(0, slow - ms); return; }
  slow += ms; if (slow < (st.mode === 'run' ? 420 : 260) || level >= LEVELS.length - 1) return;
  // an iPhone in low power mode shows 30 pictures a second whatever we draw, then a softer picture would not help
  if (IOS && avg > 32.2 && avg < 34.6) { if (from30 < 0) from30 = level; else if (level >= from30 + 3) { level = from30; limit = 40; size(); settle(); return; } } else from30 = -1;
  level = Math.min(LEVELS.length - 1, level + (avg > 44 ? 3 : avg > 36 ? 2 : 1)); size(); settle();
}
function frame(now) { raf = requestAnimationFrame(frame); if (half && (odd = !odd)) return; const ms = last ? now - last : 16; last = now; const dt = Math.min(.12, ms / 1000); watch(ms); if (auto.on && st.mode === 'run') gm.pilot(st.T); let d = dt; while (d > 1e-5) { const h = Math.min(d, 1 / 55); step(h); d -= h; } post.render(scene, cam); }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; A.stop(.2); st.mode = 'fail'; ui.phase('home'); ui.fail('The picture stopped. Tap to load the ride again.'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; A.pause(true); } else if (!raf && st.mode !== 'load' && st.mode !== 'fail') { last = 0; settle(); A.pause(false); raf = requestAnimationFrame(frame); } });
addEventListener('resize', () => { if (post) size(); });

async function boot() {
  try { gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch { st.mode = 'fail'; ui.fail('This phone cannot show 3D in the browser. Please try Chrome or Safari.'); return; }
  gl.outputColorSpace = LinearSRGBColorSpace; gl.info.autoReset = !dbg; post = new Post(gl); ui.progress(.05); const sound = A.decode();
  const font = document.fonts ? document.fonts.load('700 60px Outfit').then(() => document.fonts.load('800 60px Outfit')).catch(() => {}) : null;
  try { R = await loadRider('assets/bose.glb', (a, b) => ui.progress(.05 + .60 * clamp(a / (b || 2666444)))); } catch (e) { st.mode = 'fail'; ui.fail('The ride did not load. Check your connection and try again.'); console.error(e); return; }
  await font; ui.progress(.68); await tick(); city = buildCity({ points: points * .6 }); mapW.add(city.ground, city.water, city.mirror, city.city, city.points); ui.progress(.76); await tick();
  road = buildRoad(); sign = buildSign(); signM = buildSign(); signM.un.uK.value = .30; mapW.add(road, signM); scene.add(sign); sw = buildStreet({ points }, 'Outfit'); gate = buildGate(); ui.progress(.84); await tick();
  bs = bursts(); rg = rings(6); sl = streaks(); tr = trail(); fw = fireworks(points); wx = weather(points); mo = morning(points); gps = here(); gps.position.set(40, .4, 30); gps.scale.setScalar(46); mapW.add(gps);
  { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), h = x.createRadialGradient(32, 32, 2, 32, 32, 31); h.addColorStop(0, 'rgba(0,8,14,.9)'); h.addColorStop(.55, 'rgba(0,8,14,.5)'); h.addColorStop(1, 'rgba(0,8,14,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 64); shade = new Mesh(new PlaneGeometry(2.5, 2.9), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false })); shade.rotation.x = -PI / 2; shade.renderOrder = 4; }
  scene.add(city.sky, mapW, sw.root, gate, shade, bs, rg, tr, fw, wx, mo, R.group); cam.add(sl); scene.add(cam); lights = studio(scene); gm = new Game(sw, on); R.play('idle', .01); size(true); ui.progress(.90); await tick();
  // everything is prepared once before the start, so nothing has to be prepared during the ride
  const all = []; scene.traverse((o) => { if (!o.visible) { all.push(o); o.visible = true; } }); step(.016); scene.traverse((o) => { if (!o.visible) { all.push(o); o.visible = true; } }); try { gl.setRenderTarget(post.main); await gl.compileAsync(scene, cam); } catch { /* drawn below */ } post.render(scene, cam); all.forEach((o) => { o.visible = false; }); R.group.visible = true; reset(); st.mode = 'home'; step(.016); post.render(scene, cam); ui.progress(.96); await Promise.race([sound, new Promise((r) => setTimeout(r, 2500))]); ui.progress(1); ui.phase('home'); ui.ready();
  if (dbg) { window.__ride = { st, U, cam, scene, gl, post, R, city, sw, gm, cp, sign, auto, lights, setDay, gate, shade, tr, sl, wx, audio: A, step, finish, card, size: (l) => { level = l; size(true); }, draw: () => post.render(scene, cam), go: () => { st.runs++; reset(); ui.start(gm); st.mode = 'run'; }, to(t, h = 1 / 60) { while (st.mode === 'run' && st.T < t) { const d = Math.min(h, t - st.T + 1e-4); if (auto.on) gm.pilot(st.T); step(d); } }, end(t, h = 1 / 60) { if (st.mode !== 'run' && st.mode !== 'end') { this.go(); this.to(6); } if (st.mode === 'run') finish(true); while (st.E < t) step(Math.min(h, t - st.E + 1e-4)); }, info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles, pts: gl.info.render.points }), clock: A.clock, level: () => [level, half, +avg.toFixed(1)] }; auto.on = true; if (!sync) return; }
  last = 0; raf = requestAnimationFrame(frame);
}
const tick = () => new Promise((r) => setTimeout(r, 0));
boot();
