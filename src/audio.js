// music and voice come from two small files, the short sounds are made live
let C = null, out = null, mus = null, fxg = null, buf = {}, src = null, t0 = 0, on = true, duck = null;
const url = { music: 'assets/music.mp3', voice: 'assets/voice.mp3' }; let raw = {};
export const LOOP = [66, 82];                                        // seconds in the music file that repeat at the end
export const PRE = 2;                                                // one bar before he starts to move
export const VOICE = {};                                             // name: [start, length], filled from voice.json
export const load = Promise.all(Object.entries(url).map(([k, u]) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { raw[k] = b; }).catch(() => {})).concat(fetch('assets/voice.json').then((r) => r.json()).then((j) => Object.assign(VOICE, j)).catch(() => {})));
export const late = { f: null };                                     // called when the sound comes after the start
function make() { if (C) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A({ latencyHint: 'interactive' }); C.onstatechange = () => { if (C.state === 'running' && !src && late.f) late.f(); }; /* some phones need a moment to open the speaker */ out = C.createGain(); out.gain.value = on ? 1 : 0; const l = C.createDynamicsCompressor(); l.threshold.value = -4; l.knee.value = 3; l.ratio.value = 12; l.attack.value = .002; l.release.value = .12; out.connect(l).connect(C.destination); mus = C.createGain(); duck = C.createGain(); mus.connect(duck).connect(out); fxg = C.createGain(); fxg.gain.value = .8; fxg.connect(out); }
export async function decode() { await load; try { make(); } catch { return; } if (!C) return; await Promise.all(Object.keys(raw).map(async (k) => { if (!raw[k]) return; try { buf[k] = await C.decodeAudioData(raw[k]); } catch { /* no sound file, the ride still works */ } raw[k] = null; })); if (late.f) late.f(); }
export async function start(at = 0) { try { make(); if (!C) return false; if (C.state !== 'running') await Promise.race([C.resume(), new Promise((r) => setTimeout(r, 350))]); stop(0); if (!buf.music || C.state !== 'running') return false; src = C.createBufferSource(); src.buffer = buf.music; src.loop = true; src.loopStart = LOOP[0]; src.loopEnd = Math.min(LOOP[1], buf.music.duration); src.connect(mus); mus.gain.cancelScheduledValues(0); mus.gain.setValueAtTime(1, C.currentTime); t0 = C.currentTime + .05 - at; src.start(C.currentTime + .05, at < LOOP[1] ? at : LOOP[0] + (at - LOOP[0]) % (LOOP[1] - LOOP[0])); return true; } catch { return false; } }
/** seconds since the music began, or null when there is no sound */
export const playing = () => !!src;
export function clock() { return C && src && C.state === 'running' ? C.currentTime - t0 - Math.min(.12, C.outputLatency || C.baseLatency || 0) : null; }
export function stop(f = .6) { if (!src) return; const s = src; src = null; try { if (f) { mus.gain.setValueAtTime(1, C.currentTime); mus.gain.linearRampToValueAtTime(0, C.currentTime + f); s.stop(C.currentTime + f + .05); } else s.stop(); } catch { /* already over */ } }
export function sound(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 1 : 0, C.currentTime, .03); }
export const isOn = () => on;
export const pause = (p) => { if (C) p ? C.suspend() : C.resume(); };
let talk = null; export function say(k, vol = 1) { const v = VOICE[k]; if (!C || !buf.voice || !v || C.state !== 'running') return 0; const s = C.createBufferSource(), g = C.createGain(), t = C.currentTime; s.buffer = buf.voice; g.gain.value = vol; s.connect(g).connect(out); s.start(t, v[0], v[1]); talk = VOICE.env && VOICE.env[k] ? [VOICE.env[k], t] : null; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.74, t, .04); duck.gain.setTargetAtTime(1, t + v[1] - .45, .2); return v[1]; }
/** how far his mouth is open for the words that play now */
export function mouth() { if (!talk || !C) return 0; const i = (C.currentTime - talk[1]) * 50, e = talk[0], k = i | 0; if (k >= e.length - 1) { talk = null; return 0; } return i < 0 ? 0 : e[k] + (e[k + 1] - e[k]) * (i - k); }
const osc = (f, t, d, v, type = 'sine', to = 0) => { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(g).connect(fxg); o.start(t); o.stop(t + d + .03); };
let nz = null; const noise = (t, d, v, f0, f1, Q = .8, type = 'bandpass') => { if (!nz) { nz = C.createBuffer(1, C.sampleRate, C.sampleRate); const x = nz.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = nz; s.loop = true; b.type = type; b.Q.value = Q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, d * .2)); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(b).connect(g).connect(fxg); s.start(t, Math.random() * .5); s.stop(t + d + .03); };
const SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31]; const hz = (k) => 392 * 2 ** (SC[k] / 12);
const live = () => C && C.state === 'running' && on;
export const fx = {
  wish(i) { if (!live()) return; const t = C.currentTime, k = i % 6 + (i > 5 ? 2 : 0); [0, 1, 2].forEach((n) => { const f = hz(Math.min(13, k + n * 2)); osc(f, t + n * .055, .75 - n * .1, .20, 'sine'); osc(f * 2, t + n * .055, .35, .07, 'triangle'); }); noise(t, .5, .05, 5200, 9800, .7); },
  dot(n) { if (!live()) return; const t = C.currentTime; osc(hz(5 + n % 7), t, .13, .055, 'sine'); },
  miss() { if (!live()) return; const t = C.currentTime; osc(330, t, .22, .07, 'sine', 220); },
  crash() { if (!live()) return; const t = C.currentTime; osc(150, t, .30, .5, 'sine', 48); noise(t, .24, .34, 1500, 320, .6); [1.9, 2.76, 4.1].forEach((m, i) => osc(410 * m, t + i * .012, .22, .06, 'square')); },
  tap() { if (!live()) return; const t = C.currentTime; osc(620, t, .10, .12, 'sine', 930); },
  fire(d = .85, far = 1) { if (!live()) return; const t = C.currentTime + d; noise(t - d, d, .025, 900, 2600, 6); osc(90, t, .5, .34 / far, 'sine', 34); noise(t, .55, .20 / far, 1100, 180, .4, 'lowpass'); noise(t + .22, .7, .035 / far, 5200, 7800, 1.2); },
};
