import { WebGLRenderer, Scene, PerspectiveCamera, Vector3, Quaternion, Matrix4, Euler, Group, Color, LinearSRGBColorSpace } from 'three';
import * as Path from './path.js';
import { U, clamp, lerp, ss, ease, outBack, damp, rng, CY, CORAL, WARM } from './common.js';
import { buildCity } from './city.js';
import { buildRoad, buildSign, atlas, LANES, WISH_S } from './road.js';
import { loadRider, studio } from './rider.js';
import { bursts, rings, streaks, trail, fireworks, weather, here } from './fx.js';
import { Post } from './post.js';
import * as ui from './ui.js';
import * as A from './audio.js';

const { T_MONTH, JUMPS, T_LAUNCH, T_HITS, T_FINAL, LANE, LENGTH } = Path, PRE = A.PRE, PI = Math.PI, dbg = new URLSearchParams(location.search).has('debug');
const stage = ui.$('stage'), canvas = ui.$('view'), SOFT = ui.still() ? .25 : 1;      // less shaking for people who asked for less motion

// ---- picture size and quality. The page measures itself and gets lighter when a phone needs it
const LEVELS = [[2, 1], [1.75, 1], [1.5, 1], [1.3, 1], [1.15, 1], [1, 1], [1, 0], [.8, 0]];
const mem = navigator.deviceMemory || 8; let level = mem <= 2 ? 4 : mem <= 3 ? 3 : mem <= 4 ? 1 : 0; const points = mem <= 3 ? .55 : mem <= 4 ? .8 : 1;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent); let gl, post, W = 0, H = 0, dpr = 1; const scene = new Scene(), cam = new PerspectiveCamera(50, .5, .35, 1500);
function size(force) {
  const w = stage.clientWidth || 390, h = stage.clientHeight || 844, [cap, bl] = LEVELS[level], d = Math.min(cap, Math.max(1, devicePixelRatio || 1) * (cap < 1 ? cap : 1)); if (!force && w === W && h === H && d === dpr && post.bloom === bl) return; W = w; H = h; dpr = d;
  gl.setPixelRatio(d); gl.setSize(w, h, false); post.bloom = bl; post.samples = d >= 1.75 ? 2 : 4; post.size(Math.round(w * d), Math.round(h * d)); cam.aspect = w / h; U.uPx.value = Math.max(.9, h * d / 844);
}

// ---- places
const V = () => new Vector3(), p0 = {}, v1 = V(), v2 = V(), v3 = V(), q1 = new Quaternion(), q2 = new Quaternion(), m1 = new Matrix4(), e1 = new Euler(0, 0, 0, 'YXZ'), Y = new Vector3(0, 1, 0);
/** any place on the way, also a little before the start and after the end */
function way(s, o) { const c = clamp(s, 0, LENGTH - .01), d = s - c; Path.at(c, o); if (d) { o.x += Math.cos(o.a) * d; o.z -= Math.sin(o.a) * d; } return o; }
const P0 = way(0, {}), PE = way(LENGTH, {}), A0 = P0.a;
const TOP = 670, SIGN = { p: new Vector3(0, 118, -40), k: .335 }, SEAT = new Vector3(0, 7.2, 202.9), END = { p: new Vector3(0, 8.4, 210.6), pitch: .10, f: 56 };

// ---- state
const st = { mode: 'load', T: -PRE, x: 0, tx: 0, vx: 0, got: 0, wish: 0, dot: 0, block: 0, clip: '', shake: 0, kick: 0, hop: 0, ca: 0, home: 0, end: 0, flags: {}, fw: 0, slow: 0 };
let city, road, sign, signM, R, lights, bs, rg, sl, tr, fw, wx, gps; const rp = V(), ryaw = { v: 0 }, cp = { p: V(), y: 0, x: 0, r: 0, f: 50 }, noise = (t, k) => Math.sin(t * 1.7 + k * 5.1) * .5 + Math.sin(t * 2.9 + k * 1.3) * .3 + Math.sin(t * 5.3 + k * 2.7) * .2, rnd = rng(77);
const once = (k) => (st.flags[k] ? false : (st.flags[k] = true));
const angTo = (a, b, u) => { let d = b - a; d -= Math.round(d / (2 * PI)) * 2 * PI; return a + d * u; };

// ---- camera positions. each one gives place, turn (y), tilt (x), roll and width
function look(o, px, py, pz, tx, ty, tz, f, r = 0) { o.p.set(px, py, pz); const dx = tx - px, dy = ty - py, dz = tz - pz; o.y = Math.atan2(-dx, -dz); o.x = Math.atan2(dy, Math.hypot(dx, dz)); o.f = f; o.r = r; return o; }
const cH = { p: V() }, cR = { p: V() }, cT = { p: V() }, cE = { p: V() };
function camHome(o) { const t = st.home, a = A0 + .30 + .26 * Math.sin(t * .33), d = 6.5 - .25 * Math.sin(t * .21), px = P0.x + Math.cos(a) * d, pz = P0.z - Math.sin(a) * d; return look(o, px, 1.55 + .18 * Math.sin(t * .27), pz, P0.x, .80, P0.z, 40); }
const cs = {};
function camRide(o, T) {
  const s = Path.dist(clamp(T, 0, T_LAUNCH)), sp = Path.speed(clamp(T, .05, T_LAUNCH - .05)) / 40, back = 7.7; way(s - back, cs); const ry = rp.y, bx = Math.sin(cs.a), bz = Math.cos(cs.a), lx = st.cx * .72; let px = cs.x + bx * lx, pz = cs.z + bz * lx, py = lerp(cs.y, ry, .72) + 3.75; way(s + 9, cs); const tx = cs.x + Math.sin(cs.a) * st.cx * .42, tz = cs.z + Math.cos(cs.a) * st.cx * .42, ty = lerp(cs.y, ry, .6) + 1.15;
  look(o, px, py, pz, tx, ty, tz, 61 + 7 * clamp(sp - .6, 0, 1), -st.vx * .006); { v3.set(0, 1.2, 0).applyQuaternion(R.group.quaternion); const ar = Math.atan2(-(rp.x + v3.x - px), -(rp.z + v3.z - pz)), d = angTo(0, o.y - ar, 1), m = .075; o.y = ar + m * Math.tanh(d / m); }
  const j = air(T); if (j.w > 0) {                                    // in the air the camera swings round to his face
    const w = ease(j.w), dx = px - rp.x, dz = pz - rp.z, dy = py - rp.y - 1, r = Math.hypot(dx, dz), az = Math.atan2(-dz, dx), el = Math.atan2(dy, r), d = Math.hypot(r, dy), a = way(s, cs).a, sd = j.i === 1 ? .95 : 1.15, az2 = angTo(az, a - sd, 1); let da = az2 - az; if (da < 0) da += 2 * PI;                  // always over his right side
    const na = az + da * w, ne = lerp(el, [-.10, .16, -.04][j.i], w), nd = lerp(d, [5.5, 6.0, 5.4][j.i], w); const qx = rp.x + Math.cos(na) * Math.cos(ne) * nd, qz = rp.z - Math.sin(na) * Math.cos(ne) * nd, qy = rp.y + 1 + Math.sin(ne) * nd; const oy = angTo(0, o.y - Math.atan2(-(rp.x - px), -(rp.z - pz)), 1), ox = o.x - Math.atan2(rp.y + .92 - py, r), f = lerp(o.f, 50, w), ro = lerp(o.r, [.10, -.08, .10][j.i], w); look(o, qx, qy, qz, rp.x, rp.y + .92, rp.z, f, ro); o.y += oy * (1 - w); o.x += ox * (1 - w);
  } return o;
}
const jw = { i: 0, w: 0 }; function air(T) { jw.w = 0; for (let i = 0; i < 3; i++) { const a = JUMPS[i][0]; if (T > a - .1 && T < a + 2.75) { jw.i = i; jw.w = ss(a - .1, a + .85, T) * (1 - ss(a + 1.35, a + 2.75, T)); } } return jw; }
const cL = { p: V(), v: 0 }; function camTop(o, T) { const u = clamp((T - T_LAUNCH) / 4.4), k = u * u * (3 - 2 * u); const dr = cL.v * (1 - Math.exp(-2.6 * (T - T_LAUNCH))) / 2.6; o.p.set(lerp(cL.p.x - Math.sin(cL.y) * dr, 0, k), lerp(cL.p.y, TOP, k ** 1.22), lerp(cL.p.z - Math.cos(cL.y) * dr, .01, k)); o.y = angTo(cL.y, 0, ease(clamp(u * 1.2 - .06))); o.x = lerp(cL.x, -PI / 2, ss(0, .42, u)); o.f = lerp(cL.f, 64, u); o.r = 0; return o; }
function camEnd(o, T) { const t = T - T_FINAL, u = ease(t / 2.7), sw = ss(2.5, 7, t); o.p.set(Math.sin(t * .16) * 1.5 * sw, lerp(TOP, END.p.y + .25 * Math.sin(t * .3) * sw, 1 - (1 - u) ** 1.35), lerp(0, END.p.z, u ** 1.2)); o.x = lerp(-PI / 2, END.pitch, ease(clamp(t / 2.7 * 1.02))); o.y = Math.sin(t * .16) * .012 * sw; o.f = lerp(64, END.f, u); o.r = 0; return o; }
const mix = (o, a, b, u) => { o.p.lerpVectors(a.p, b.p, u); o.y = angTo(a.y, b.y, u); o.x = lerp(a.x, b.x, u); o.f = lerp(a.f, b.f, u); o.r = lerp(a.r, b.r, u); return o; };

// ---- what happens in the ride
function beat(T) { const b = ((T % .5) + .5) % .5; return Math.exp(-b * 7); }
function caught(i) { st.got++; road.hit[i] = U.uTime.value; v1.copy(road.wishAt[i]); v1.copy(rp); v1.y += 1.1; bs.at(v1, WC[i % 4], 3.6, rp); rg.at(rp.x, rp.y + .1, rp.z, WC[i % 4], 5.2, 0, 1); st.kick = 1; st.hop = 1; ui.nav.got(i); ui.pop(WISH[i]); A.fx.wish(i); st.joy = 1.1; if (navigator.vibrate) try { navigator.vibrate(12); } catch { /* not allowed */ } }
const WISH = Path.WISHES, WC = [CY, WARM, CORAL, '#9d99ff'];
function events(T0, T) {
  const s0 = Path.dist(T0), s = Path.dist(T);
  while (st.wish < 12 && s >= WISH_S[st.wish] - .4) { const i = st.wish++; if (Math.abs(st.x - LANES[i] * LANE) < 1.75) caught(i); else { ui.nav.miss(i); A.fx.miss(); } st.note = T + .75; }
  while (st.dot < road.dots.length && s >= road.dots[st.dot].s - .5) { const d = road.dots[st.dot++]; if (Math.abs(st.x - d.x) < 1.15) { road.dotHit.array[d.k] = U.uTime.value; road.dotHit.needsUpdate = true; st.run = (st.run || 0) + 1; A.fx.dot(st.run); } else st.run = 0; }
  while (st.block < road.blocks.length && s >= road.blocks[st.block].s - .9) { const b = road.blocks[st.block++]; if (Math.abs(st.x - b.x) < 1.42) { b.hit = U.uTime.value; b.side = st.x > b.x ? -1 : 1; st.shake = 1; A.fx.crash(); A.say(st.hits++ ? 'whoa' : 'closed', .95); v1.copy(b.p); v1.y += .8; bs.at(v1, CORAL, 3.6); R.once('whoa', 'ride', .1, 1.15, .3); st.ouch = .8; ui.pop('Road closed', true); ui.nav.closed(); st.note = T + .9; } }
  if (T > 0 && T < T_LAUNCH) { const j = Path.jumpAt(T); if (j >= 0) { ui.nav.jump(j); } else if (T > (st.note || 0) && st.wish < 12) { const i = st.wish; ui.nav.next(i, LANES[i]); } }
  JUMPS.forEach(([a, b], i) => { if (T >= a && T0 < a) { R.play('air', .22); A.say(['woohoo', 'whoa3', 'view'][i]); st.kick = 1; } if (T >= b && T0 < b) { R.play('tuck', .12); setClip = T + .55; st.shake = .7; rg.at(rp.x, .15, rp.z, '#0b7f94', 34); st.kick = .8; } });
  if (setClip && T >= setClip) { setClip = 0; R.play('ride', .4); }
}
let setClip = 0, sk = 1;
function rider(T, dt) {                                               // where he is and how he leans
  const s = Path.dist(clamp(T, 0, T_LAUNCH)); way(s, p0); const free = Path.jumpAt(T) >= 0 ? .6 : 1; st.tx = clamp(st.tx, -2.75, 2.75);
  const px = st.x; const k = 120, c = 19; st.vx += ((st.tx - st.x) * k - st.vx * c) * dt * free; st.x += st.vx * dt; st.cx = damp(st.cx ?? 0, st.x, 7, dt); st.hop = damp(st.hop, 0, 5, dt);
  const rx = Math.sin(p0.a), rz = Math.cos(p0.a); rp.set(p0.x + rx * st.x, p0.y + .26 + .035 * Math.sin(T * 5) + .32 * Math.sin(Math.min(1, st.hop) * PI) * 1, p0.z + rz * st.x);
  const sp = Path.speed(clamp(T, .02, T_LAUNCH - .02)), s2 = Path.at(Math.min(LENGTH - 1, s + 1.2), cs), up = Math.atan2(s2.y - p0.y, 1.2) * (Path.jumpAt(T) >= 0 ? .75 : 1), steer = Math.atan2(st.vx, Math.max(14, sp)) * .9; st.pitch = damp(st.pitch || 0, up, 9, dt); st.roll = damp(st.roll || 0, clamp(st.vx * .055 - p0.k * sp * .16, -.62, .62), 10, dt);
  bs.follow(rp.x, rp.y, rp.z, true); rg.follow(rp.x, rp.y + .1, rp.z); ryaw.v = p0.a + PI / 2 - steer; e1.set(-st.pitch, ryaw.v, -st.roll, 'YXZ'); R.group.quaternion.setFromEuler(e1); R.group.position.copy(rp); return p0;
}

// ---- the show at the end
const FC = ['#12c2e0', '#ff6b5e', '#ffd9a0', '#a7f0ff', '#ffb347', '#8f8bff'];
function shoot(x, y, z, big, d = 0, c) { fw.fire(x, y, z, c || FC[(rnd() * 6) | 0], (big ? 52 : 36) * (.85 + .3 * rnd()), rnd() < .24 ? 1 : rnd() < .34 ? 2 : 0, d); A.fx.fire(.85 + d, big ? 1.4 : 2.4); }
function finale(T, dt) {
  const t = T - T_FINAL; st.fw -= dt; if (t > 2.2 && st.fw < 0) { const k = st.fn = (st.fn || 0) + 1; st.fw = k < 12 ? .5 : 1; const sd = k % 2 ? 1 : -1, low = k % 3 === 0; shoot(sd * (low ? 48 + 24 * rnd() : 10 + 56 * rnd()), low ? 70 + 26 * rnd() : 158 + 30 * rnd(), -95 - 35 * rnd(), k % 4 === 0); if (k % 8 === 0) shoot(-sd * (12 + 50 * rnd()), 160 + 20 * rnd(), -110, true, .25); }
  if (t > 1.9 && once('arrive')) R.play('fly', .01);
  if (t > 3.35 && once('cheer')) { R.play('cheer', .35); A.say('hny'); }
  if (t > 5.9 && once('wave')) { R.once('wave', 'idle', .3); if (!ui.names.from) A.say('us'); }
  if (t > 3.6 && once('wish')) { ui.wish(st.got); ui.phase('end'); }
  if (t > 5.2 && once('acts')) ui.actions();
  if (t > 9) { st.idle = (st.idle || 0) - dt; if (st.idle < 0) { const n = st.in = (st.in || 0) + 1; st.idle = 6.5; if (n > 1) R.once(['thanks', 'thumb', 'wave', 'jump'][n % 4], 'idle', .3); } }
  // he comes from above, makes a turn and stops in front of the lens
  const u = ss(1.9, 3.5, t), b = 1 - outBack(clamp((t - 1.9) / 1.7)); rp.set(cp.p.x * .86 + b * 9 + .10 * Math.sin(T * .9), SEAT.y + b * 9 - .3 * Math.sin(u * PI) + .07 * Math.sin(T * 1.9), SEAT.z - b * 26); R.group.position.copy(rp); e1.set(.05 - .5 * Math.max(0, b), (1 - u) * -2.2 + .10 * Math.sin(T * .7), .5 * Math.max(0, b) + .02 * Math.sin(T * 1.3), 'YXZ'); R.group.quaternion.setFromEuler(e1);
}

// ---- the year changes its colours: winter teal, spring blue, rain violet, autumn dusk
const SEA = [[[.006, .036, .062], [.020, .130, .190]], [[.007, .034, .072], [.018, .118, .230]], [[.016, .026, .078], [.070, .085, .240]], [[.030, .020, .060], [.190, .080, .150]]].map((a) => a.map((c) => new Color(...c)));
function season(T) { let u = 0; if (T > -1 && T < 41) u = ss(8.2, 10.4, T) + ss(18.2, 20.4, T) + ss(28.2, 30.4, T) - 3 * ss(37, 40, T); u = clamp(u, 0, 3); const i = Math.min(2, u | 0), f = u - i; U.uFogC.value.copy(SEA[i][0]).lerp(SEA[i + 1][0], f); U.uHaze.value.copy(SEA[i][1]).lerp(SEA[i + 1][1], f); }
const month = (T) => { for (let i = 0; i < 12; i++) if (T < T_MONTH[i] + .9) return i; return 11; };
const WX = [0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4];

// ---- one step of time
function step(dt) {
  U.uTime.value += dt; const time = U.uTime.value; st.kick = damp(Math.min(st.kick, SOFT * 1.6), 0, 4, dt); st.shake = damp(Math.min(st.shake, SOFT), 0, 4.5, dt); st.joy = Math.max(0, (st.joy || 0) - dt); st.ouch = Math.max(0, (st.ouch || 0) - dt);
  if (st.mode === 'load' || st.mode === 'home') {
    st.home += dt; U.uBeat.value = .4 + .3 * Math.sin(time * 2); U.uFocus.value.set(P0.x, 0, P0.z); U.uR.value = 3 + 2 * Math.sin(time * .6); U.uS.value = -9; camHome(cp); rp.set(P0.x, .26 + .05 * Math.sin(time * 1.6), P0.z); R.group.position.copy(rp); e1.set(.02 * Math.sin(time * 1.1), A0 + PI / 2, .025 * Math.sin(time * .9), 'YXZ'); R.group.quaternion.setFromEuler(e1);
    st.idle = (st.idle ?? 1.6) - dt; if (st.idle < 0) { st.idle = 7.5; const n = st.in = (st.in || 0) + 1; R.once(['wave', 'thumb', 'wave', 'cheer'][n % 4], 'idle', .3); } R.head[0] = (.30 + .26 * Math.sin(st.home * .33)) * .8; R.head[1] = -.05; R.face({ smile_big: .62, happy: .04, brow_up: .10 }); sl.material.uniforms.uV.value = 0; tr.visible = false; R.group.visible = true;
  } else {
    const T0 = st.T; st.T += dt; const c = A.clock(); if (c !== null) { const e = c - PRE - st.T; if (st.T < T_FINAL + 10) { if (Math.abs(e) > .3) st.T += e > 0 ? Math.min(e, .3) : 0; else st.T += e * Math.min(1, dt * 3); } } const T = st.T; U.uBeat.value = T > T_LAUNCH + 1 && T < T_FINAL ? 0 : beat(T);
    if (T < T_LAUNCH) {
      const pr = way(Path.dist(Math.max(0, T)), p0); U.uFocus.value.set(lerp(P0.x, 0, ss(0, 14, T)), 0, lerp(P0.z, 0, ss(0, 14, T))); U.uR.value = 4 + 174 * ease((T + PRE) / 3.6) + 330 * ss(.5, 9, T); U.uS.value = Path.dist(Math.max(0, T)); rider(T, dt); if (T >= 0) events(Math.max(0, T0), T);
      if (T > -1.75 && once('go')) { R.play('ride', .7); A.say('go', 1); } if (T > .2 && once('hint') && !st.moved) ui.hint(true); if (T > 3.6 && once('hintoff')) ui.hint(false);
      camRide(cR, Math.max(0, T)); const u = ease((T + PRE) / 1.95); if (u < 1) { camHome(cH); arcCam(cH, cR, u); } else mix(cp, cR, cR, 0); st.home += dt;
      const sp = Path.speed(clamp(T, .02, 35.9)), j = Path.jumpAt(T) >= 0; sl.material.uniforms.uV.value = damp(sl.material.uniforms.uV.value, clamp((sp - 24) / 34) * (T > 0 ? 1 : 0) * (air(T).w > .05 ? .25 : 1), 5, dt); sl.material.uniforms.uZ.value += sp * dt * .9; U.uRide.value = 1; R.head[1] = 0; tr.visible = T > .3; v1.set(0, -.09, -.85).applyQuaternion(R.group.quaternion).add(rp); v2.set(1, 0, 0).applyQuaternion(R.group.quaternion); tr.push(v1.x, v1.y, v1.z, v2.x, v2.z, dt); tr.material.uniforms.uA.value = 1;
      R.head[0] = j ? 0 : clamp(-st.vx * .05, -.4, .4) - .10; R.twist = clamp(-st.vx * .02, -.25, .25); R.face(st.ouch > 0 ? { eye_wide: .9, brow_up: .8, mouth_O: .8 } : j ? { laugh: .85, happy: .6, brow_up: .5 } : st.joy > 0 ? { grin: .8, happy: .8 } : { smile_big: .5, squint: .15 });
    } else if (T < T_FINAL) {                                          // up into the sky, the road goes dark, then the year lights up
      if (once('launch')) { camRide(cL, T_LAUNCH); cL.v = Path.speed(T_LAUNCH - .1); R.play('fly', .4); ui.nav.end(); ui.phase('fly'); st.kick = 1.2; rg.at(rp.x, .2, rp.z, CORAL, 40); e1.set(cL.x, cL.y, 0, 'YXZ'); st.lc = rp.clone().sub(cL.p).applyQuaternion(q1.setFromEuler(e1).invert()); st.lq = R.group.quaternion.clone(); }
      camTop(cp, T); U.uFocus.value.set(0, 0, 0); U.uR.value = 520; U.uFogD.value = lerp(.0085, .0006, ss(36, 39.5, T)); U.uRide.value = 1 - ss(37.2, 39.4, T); U.uDim.value = 1 - .8 * ss(38, 40.5, T); U.uS.value = LENGTH + 2; sl.material.uniforms.uV.value = ss(36, 36.6, T) * (1 - ss(37.5, 39, T)) * .6; sl.material.uniforms.uZ.value += 60 * dt; tr.material.uniforms.uA.value = 1 - ss(36, 37, T);
      cam.position.copy(cp.p); e1.set(cp.x, cp.y, 0, 'YXZ'); q1.setFromEuler(e1); const u = ss(36, 37.6, T), o = ss(38.7, 39.9, T); rider(T_LAUNCH, dt); v1.set(.15 * Math.sin(T * 2), -.95 + 9 * o * o, -9.6 + 5.5 * o); v2.lerpVectors(st.lc, v1, u).applyQuaternion(q1).add(cp.p); rp.copy(v2); e1.set(cp.x * .92 + .35 * (1 - u), cp.y + PI, 0, 'YXZ'); q2.setFromEuler(new Euler(-(cp.x) * .80, cp.y + PI, .12 * Math.sin(T * 2.2), 'YXZ')); R.group.quaternion.copy(st.lq).slerp(q2, u); R.group.position.copy(rp); R.group.visible = o < .98; R.face({ laugh: .8, happy: .7 }); R.head[0] = 0; R.twist = 0;
      if (T > 40.4 && once('there')) { A.say('arrived'); ui.nav.there(); } T_HITS.forEach((h, i) => { if (T >= h && T0 < h) { const a = Path.roads[i], q = Path.at((a.s0 + a.s1) / 2, {}); rg.at(-129 + i * 86, .3, 0, i === 3 ? CORAL : CY, 150); st.shake = .9; st.kick = 1.3; } }); const L = U.uLit.value, l = (h) => (T < h ? 0 : 1 + 1.3 * Math.exp(-(T - h) * 5)); L.set(l(T_HITS[0]), l(T_HITS[1]), l(T_HITS[2]), l(T_HITS[3])); U.uGnd.value = 1;
    } else {                                                           // the year stays, the world turns to the river
      if (once('final')) { ui.phase('sky'); U.uLit.value.set(1, 1, 1, 1); st.shake = 1; st.kick = 1.6; post.u.uWhite.value = .55; for (let i = 0; i < 5; i++) shoot((i - 2) * 30, 150 + 34 * rnd(), -100, i === 2, 1.5 + i * .16); }
      const t = T - T_FINAL; if (T > T_FINAL + 9) U.uLit.value.setScalar(1); camEnd(cp, T); U.uFocus.value.set(0, 0, 0); U.uR.value = 520; U.uFogD.value = lerp(.0006, .0031, ss(.6, 2.6, t)); U.uDim.value = lerp(.2, 1, ss(.5, 2, t)); U.uGnd.value = 1 - ss(0, .35, t); U.uRide.value = .12 * ss(1, 3, t); city.mirror.visible = t > 1.1; signM.visible = t > 1.1; sl.material.uniforms.uV.value = 0; tr.visible = false; R.group.visible = t > 1.9; finale(T, dt); R.face(t < 5.6 ? { smile_big: .8, happy: .35, brow_up: .5 } : { smile_big: .75, happy: .12, brow_up: .06 }); R.head[0] = 0;
      cam.position.copy(cp.p); e1.set(cp.x, cp.y, 0, 'YXZ'); cam.quaternion.setFromEuler(e1); const u = ease(t / 2.7); if (u < 1) { camEnd(cE, T_FINAL + 2.7); e1.set(cE.x, cE.y, 0, 'YXZ'); q1.setFromEuler(e1); v2.copy(SIGN.p).sub(cE.p).applyQuaternion(q2.copy(q1).invert()); v1.set(0, 0, -TOP).lerp(v2, u); const D = v1.length(), ry = v3.copy(v1).applyQuaternion(cam.quaternion).y / D, nd = ry < -.01 ? Math.min(D, .62 * cp.p.y / -ry) : D; sk = nd / D; v1.multiplyScalar(sk); sign.position.copy(v1).applyQuaternion(cam.quaternion).add(cam.position); sign.quaternion.copy(cam.quaternion).multiply(q1.identity().slerp(q2, u)); sign.scale.setScalar(Math.exp(lerp(0, Math.log(SIGN.k), u)) * sk); } else { sign.position.copy(SIGN.p); sign.quaternion.identity(); sign.scale.setScalar(SIGN.k * (1 + .012 * U.uBeat.value)); } sign.visible = true; signM.position.set(SIGN.p.x, -SIGN.p.y, SIGN.p.z); signM.scale.set(SIGN.k, -SIGN.k, SIGN.k);
    }
  }
  season(st.mode === 'ride' ? st.T : -2); { const ride = st.mode === 'ride' && st.T > -.5 && st.T < T_LAUNCH + .4, sp = ride ? Path.speed(clamp(st.T, .02, 35.9)) : 0; v3.set(0, 21, 0).applyQuaternion(q2.copy(cam.quaternion).invert()); wx.set(ride ? WX[month(st.T)] : 0, ride || st.mode !== 'ride', dt, Math.atan2(v3.x, v3.y)); } if (st.mode === 'ride') gps.a(ss(39.9, 40.5, st.T) * (1 - ss(41.8, 42, st.T))); else gps.a(0);
  R.speak = A.mouth(); fw.light(); post.u.uWhite.value = damp(post.u.uWhite.value, 0, 3.2, dt);
  // camera with a little life in it
  cam.position.copy(cp.p); const sh = st.shake * st.shake, hi = cp.p.y > 100 ? 7 : 1; cam.position.x += noise(time * 9, 1) * sh * .16 * hi; cam.position.y += noise(time * 9, 2) * sh * .16 * hi; e1.set(cp.x + noise(time * 11, 3) * sh * .014 + .0016 * noise(time, 7), cp.y + .0022 * noise(time * .8, 8), cp.r + noise(time * 10, 4) * sh * .018, 'YXZ'); cam.quaternion.setFromEuler(e1); cam.fov = cp.f + st.kick * 2.2; cam.near = cp.p.y > 60 && st.mode === 'ride' && !R.group.visible ? 5 : .35; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  city.points.visible = U.uR.value < 440; road.halo.visible = U.uGnd.value > .01 && U.uLit.value.x > .01; road.wish.visible = road.dotMesh.visible = st.mode === 'ride' && st.T < 37; for (const b of road.blocks) { const m = b.mesh; m.visible = st.mode === 'ride' && st.T < T_LAUNCH && (b.hit === false || time - b.hit < 1.6); if (m.visible) { const near = 1 - ss(70, 95, m.position.distanceTo(cam.position)); m.scale.setScalar(1.12 * near); if (b.hit !== false) { const a = time - b.hit; m.position.set(b.p.x, b.p.y + 7 * a - 9 * a * a, b.p.z); v1.set(Math.sin(b.y - PI / 2) * b.side * 7 * a + Math.cos(b.y - PI / 2) * 26 * a, 0, Math.cos(b.y - PI / 2) * b.side * 7 * a - Math.sin(b.y - PI / 2) * 26 * a); m.position.add(v1); m.rotation.set(a * 6, b.y + a * 3, a * 4); } else { m.position.copy(b.p); m.rotation.set(0, b.y, 0); } } }
  R.update(dt); lights.follow(cam, rp); const g = post.u; g.uTime.value = time; g.uCA.value = .34 + 2.3 * st.kick; g.uBlur.value = clamp(st.kick * .5 + (st.mode === 'ride' && st.T < 36 ? sl.material.uniforms.uV.value * .55 : 0) + (st.mode === 'ride' && st.T > 36 && st.T < 40 ? .5 * (1 - ss(38, 40, st.T)) : 0)); g.uBloom.value = .82 + .16 * U.uBeat.value + .25 * st.kick;
}
/** the swing from his face to his back goes round him, not through him */
function arcCam(a, b, u) { const cx = P0.x, cz = P0.z, aa = Math.atan2(-(a.p.z - cz), a.p.x - cx), ab = Math.atan2(-(b.p.z - cz), b.p.x - cx); let d = ab - aa; while (d > 0) d -= 2 * PI; while (d < -2 * PI) d += 2 * PI; const an = aa + d * u, ra = Math.hypot(a.p.x - cx, a.p.z - cz), rb = Math.hypot(b.p.x - cx, b.p.z - cz), r = lerp(ra, rb, u) + 1.2 * Math.sin(u * PI), y = lerp(a.p.y, b.p.y, u); const px = cx + Math.cos(an) * r, pz = cz - Math.sin(an) * r, w = ss(.25, 1, u), oy = angTo(0, b.y - Math.atan2(-(cx - b.p.x), -(cz - b.p.z)), 1), ox = b.x - Math.atan2(.92 - b.p.y, rb); look(cp, px, y, pz, cx, lerp(.80, .92, u), cz, lerp(a.f, b.f, u), .10 * Math.sin(u * PI)); cp.y += oy * w; cp.x += ox * w; }

// ---- hands
let drag = null; const auto = { on: false };
function down(e) { if (st.mode !== 'ride') return; if (e.target.closest('button,a,dialog,input')) return; if (st.T > T_FINAL + 2.4) { const r = stage.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - .5) * 2, y = 1 - (e.clientY - r.top) / r.height; if (y > .3) shoot(x * 58, 20 + y * 118, -80, true); return; } drag = { id: e.pointerId, x: e.clientX, tx: st.tx, t: performance.now(), m: 0 }; }
function move(e) { if (!drag || e.pointerId !== drag.id) return; const d = e.clientX - drag.x; drag.m = Math.max(drag.m, Math.abs(d)); const v = drag.tx + d / W * 9.5; st.tx = clamp(v, -2.75, 2.75); if (v !== st.tx) { drag.x = e.clientX; drag.tx = st.tx; } if (drag.m > 14 && !st.moved) { st.moved = true; ui.hint(false); } }
function up(e) { if (!drag || e.pointerId !== drag.id) return; if (drag.m < 9 && performance.now() - drag.t < 320) { const r = stage.getBoundingClientRect(), s = e.clientX > r.left + r.width / 2 ? 1 : -1; st.tx = clamp(Math.round(st.tx / LANE) * LANE + s * LANE, -LANE, LANE); st.moved = true; ui.hint(false); } drag = null; }
stage.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', () => { drag = null; });
stage.addEventListener('touchmove', (e) => { if (e.cancelable && !e.target.closest('dialog')) e.preventDefault(); }, { passive: false }); stage.addEventListener('contextmenu', (e) => e.preventDefault());
const keys = {}; addEventListener('keydown', (e) => { if (e.target.closest && e.target.closest('input')) return; keys[e.key] = true; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { st.moved = true; ui.hint(false); } }); addEventListener('keyup', (e) => { keys[e.key] = false; });
function pilot(dt) { if (auto.on && st.mode === 'ride') { const i = Math.min(11, st.wish); let x = LANES[i] * LANE; const s = Path.dist(Math.max(0, st.T)); const b = road.blocks[st.block]; if (b && b.s - s < 20 && b.s < WISH_S[i] - 6 && Math.abs(b.x - x) < 1.4) x = b.x > 0 ? 0 : b.x < 0 ? 0 : LANE; if (WISH_S[i] - s > 62) x = i ? LANES[i - 1] * LANE : 0; st.tx = damp(st.tx, x, 7, dt); } if (keys.ArrowLeft || keys.a) st.tx -= 9 * dt; if (keys.ArrowRight || keys.d) st.tx += 9 * dt; }

// ---- start, again
function reset() { Object.assign(st, { T: -PRE, x: 0, tx: 0, vx: 0, cx: 0, got: 0, wish: 0, dot: 0, block: 0, shake: 0, kick: 0, hop: 0, flags: {}, fw: 0, fn: 0, in: 0, idle: 0, note: 0, moved: false, pitch: 0, roll: 0, run: 0, hits: 0 }); setClip = 0; road.hit.fill(-1); road.dotHit.array.fill(-1); road.dotHit.needsUpdate = true; road.blocks.forEach((b) => { b.hit = false; }); U.uLit.value.set(0, 0, 0, 0); U.uRide.value = U.uDim.value = U.uGnd.value = 1; U.uFogD.value = .0085; sign.visible = signM.visible = city.mirror.visible = false; R.group.visible = true; R.speak = 0; tr.reset(); }
let going = false; async function go() { const again = st.mode === 'ride' && st.T > T_FINAL + 4; if (going || (st.mode !== 'home' && !again)) return; going = true; const sound = A.start(0); A.fx.tap(); await Promise.race([sound, new Promise((r) => setTimeout(r, 420))]); reset(); if (again) { post.u.uWhite.value = .8; R.play('idle', .01); $end(); } ui.nav.clear(); ui.nav.ready(); ui.phase('ride'); st.mode = 'ride'; settle(); going = false; }
A.late.f = () => { if (st.mode === 'ride' && !A.playing()) A.start(st.T + PRE); };
const $end = () => { ui.$('end').hidden = ui.$('wish').hidden = true; }; ui.onsend.f = () => A.say('thanks');
ui.$('start').onclick = () => { if (st.mode === 'fail') { location.reload(); return; } go(); }; ui.$('again').onclick = () => go(); ui.$('sound').onclick = () => { A.sound(!A.isOn()); ui.soundIcon(A.isOn()); };

// ---- every frame
let last = 0, avg = 16, calm = 0, slow = 0, raf = 0, half = false, odd = false, fast = 16, limit = 19.8, from30 = -1, seen = 0;
const settle = () => { calm = slow = seen = 0; };
function watch(ms) {
  if (ms > 400) return; avg += (Math.min(ms, 120) - avg) * Math.max(.07, 1 / ++seen); calm += ms; if (calm < 650) return; if (!half) fast = Math.min(fast, avg);
  // screens with 120 pictures a second: keep them only while the phone really holds them, else a steady 60
  if (!half && fast < 10 && avg > 10.6) { slow += ms; if (slow > 250) { half = true; settle(); } return; }
  if (avg < Math.max(limit, level < 5 ? 0 : 24)) { slow = Math.max(0, slow - ms); return; }
  slow += ms; if (slow < (st.mode === 'ride' ? 420 : 260) || level >= LEVELS.length - 1) return;
  // an iPhone in low power mode shows 30 pictures a second whatever we draw, then a softer picture would not help
  if (IOS && avg > 32.2 && avg < 34.6) { if (from30 < 0) from30 = level; else if (level >= from30 + 3) { level = from30; limit = 40; size(); settle(); return; } } else from30 = -1;
  level = Math.min(LEVELS.length - 1, level + (avg > 44 ? 3 : avg > 36 ? 2 : 1)); size(); settle();
}
function frame(now) { raf = requestAnimationFrame(frame); if (half && (odd = !odd)) return; const ms = last ? now - last : 16; last = now; const dt = Math.min(.05, ms / 1000); watch(ms); pilot(dt); let d = dt; while (d > 1e-5) { const h = Math.min(d, 1 / 45); step(h); d -= h; } post.render(scene, cam); }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; A.stop(.2); st.mode = 'fail'; ui.phase('home'); ui.fail('The picture stopped. Tap to load the ride again.'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; A.pause(true); } else if (!raf && st.mode !== 'load' && st.mode !== 'fail') { last = 0; settle(); A.pause(false); raf = requestAnimationFrame(frame); } });
addEventListener('resize', () => { if (post) size(); });

async function boot() {
  try { gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch { st.mode = 'fail'; ui.fail('This phone cannot show 3D in the browser. Please try Chrome or Safari.'); return; }
  gl.outputColorSpace = LinearSRGBColorSpace; gl.info.autoReset = !dbg; post = new Post(gl); ui.progress(.05); const sound = A.decode();
  const font = document.fonts ? document.fonts.load('700 60px Outfit').then(() => document.fonts.load('800 60px Outfit')).catch(() => {}) : null;
  try { R = await loadRider('assets/bose.glb', (a, b) => ui.progress(.05 + .62 * clamp(a / (b || 2666444)))); } catch (e) { st.mode = 'fail'; ui.fail('The ride did not load. Check your connection and try again.'); console.error(e); return; }
  await font; ui.progress(.7); await tick(); city = buildCity({ points }); scene.add(city.sky, city.ground, city.water, city.mirror, city.city, city.points); ui.progress(.8); await tick();
  road = buildRoad(atlas('Outfit')); sign = buildSign(); signM = buildSign(); signM.un.uK.value = .30; bs = bursts(); rg = rings(6); sl = streaks(); tr = trail(); fw = fireworks(points); wx = weather(points); gps = here(); gps.position.set(PE.x, .4, PE.z); gps.scale.setScalar(46); scene.add(road, sign, signM, bs, rg, tr, fw, wx, gps, R.group); cam.add(sl); scene.add(cam); lights = studio(scene); R.play('idle', .01); size(true); ui.progress(.88); await tick();
  // everything is prepared once before the start, so nothing has to be prepared during the ride
  const all = []; scene.traverse((o) => { if (!o.visible) { all.push(o); o.visible = true; } }); step(.016); all.forEach((o) => { o.visible = true; }); try { gl.setRenderTarget(post.main); await gl.compileAsync(scene, cam); } catch { /* drawn below */ } post.render(scene, cam); all.forEach((o) => { o.visible = false; }); reset(); st.mode = 'home'; step(.016); post.render(scene, cam); ui.progress(.96); await Promise.race([sound, new Promise((r) => setTimeout(r, 2500))]); ui.progress(1); ui.phase('home'); ui.ready();
  if (dbg) { window.__ride = { st, U, cam, scene, gl, post, R, city, road, cp, sign, auto, step, size: (l) => { level = l; size(true); }, draw: () => post.render(scene, cam), go: () => { reset(); ui.nav.clear(); ui.nav.ready(); ui.phase('ride'); st.mode = 'ride'; }, to(t, h = 1 / 30) { while (st.T < t) { const d = Math.min(h, t - st.T + 1e-4); pilot(d); step(d); } }, info: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles, pts: gl.info.render.points }) }; auto.on = true; window.__ride.clock = A.clock; window.__ride.level = () => [level, half, +avg.toFixed(1)]; if (!/[?&]live/.test(location.search)) return; }
  last = 0; raf = requestAnimationFrame(frame);
}
const tick = () => new Promise((r) => setTimeout(r, 0));
boot();
