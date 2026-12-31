import { Group, AnimationMixer, LoopOnce, LoopRepeat, MeshStandardMaterial, MeshBasicMaterial, MeshPhysicalMaterial, CanvasTexture, RepeatWrapping, AdditiveBlending, Mesh, PlaneGeometry, Quaternion, Vector3, DirectionalLight, HemisphereLight, Color, SRGBColorSpace, DoubleSide } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clamp, damp, ss } from './common.js';

const Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), q1 = new Quaternion();
/** colours and roughness live in the points of the model; a soft light edge keeps him clear of the night */
function skinMat(o, rim) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...o }); m.userData.rim = rim; const ur = rimU;
  m.onBeforeCompile = (s) => { s.uniforms.uRim = ur; s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor=vec4(color.rgb*color.rgb,color.a);'); s.fragmentShader = 'uniform vec3 uRim;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb;').replace('#include <roughnessmap_fragment>', `float roughnessFactor=${rim.hair ? 'mix(.42,.80,hairT)' : 'max(vColor.a,.08)'};`).replace('#include <emissivemap_fragment>', rim.eyes ? 'if(vColor.a<.01)totalEmissiveRadiance+=vec3(1.1);' : '').replace('#include <opaque_fragment>', `float fr=pow(1.-sat3(dot(normalize(vViewPosition),normal)),${rim.p.toFixed(1)});outgoingLight+=(uRim*(.35+.65*sat3(normal.y*.6+.5))*${rim.k.toFixed(2)}${rim.face ? '*smoothstep(.02,.12,dot(diffuseColor.rgb,vec3(.34)))' : ''}+diffuseColor.rgb*.35)*fr;${rim.face ? 'outgoingLight*=mix(.22,1.,smoothstep(.006,.045,dot(diffuseColor.rgb,vec3(.34))));if(vColor.a>.2&&vColor.a<.43)outgoingLight=diffuseColor.rgb*vec3(.82,.80,.79);' : ''}\n#include <opaque_fragment>`).replace('void main() {', 'float sat3(float x){return clamp(x,0.,1.);}\nvoid main() {'); if (rim.hair) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float hairT=texture2D(map,vMapUv).g;diffuseColor.rgb*=.45+1.35*hairT;'); };
  return m;
}
const rimU = { value: new Color(.10, .55, .72) };
function strands() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), d = x.createImageData(128, 64); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = Array.from({ length: 128 }, () => r()), b = Array.from({ length: 32 }, () => r()); for (let i = 0; i < 128; i++) for (let j = 0; j < 64; j++) { const w = i + 3 * Math.sin(j / 64 * 6.283), k = ((w % 128) + 128) % 128, v = .55 * a[k | 0] + .45 * b[(k / 4) | 0]; const o = (j * 128 + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = 40 + 215 * v; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(4, 4); t.anisotropy = 4; return t; }

export async function loadRider(url, onProgress) {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); const g = await new Promise((ok, no) => l.load(url, ok, (e) => onProgress && onProgress(e.loaded, e.total), no));
  const group = new Group(), tilt = new Group(); group.scale.setScalar(.72); group.add(tilt); tilt.add(g.scene); const M = {}, B = {}; g.scene.traverse((o) => { if (o.isMesh) { M[o.name] = o; o.frustumCulled = false; } if (o.isBone) B[o.name] = o; });
  const n = (k) => M[k] || Object.values(M).find((o) => o.name.startsWith(k));
  n('body').material = skinMat({}, { p: 3.0, k: .45 }); n('face').material = skinMat({}, { p: 3.2, k: .42, face: true }); n('eyes').material = skinMat({}, { p: 4, k: .1, eyes: true }); n('hair').material = skinMat({ map: strands() }, { p: 3.4, k: .22, hair: true }); n('board').material = skinMat({ color: new Color(.50, .56, .60), emissive: new Color(.0, .05, .07) }, { p: 2.4, k: .55 });
  const ct = n('card').material.map; n('card').material = new MeshStandardMaterial({ map: ct, roughness: .5, emissive: '#ffffff', emissiveMap: ct, emissiveIntensity: .12 });
  n('lens').material = new MeshStandardMaterial({ color: '#8f8ad0', transparent: true, opacity: .085, roughness: .06, metalness: 0, depthWrite: false }); n('lens').renderOrder = 3;
  n('glow').material = new MeshBasicMaterial({ color: new Color(.14, .92, 1.15) });
  // soft shadow of the feet on the board
  { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), h = x.createRadialGradient(32, 32, 2, 32, 32, 31); h.addColorStop(0, 'rgba(0,20,34,.62)'); h.addColorStop(.6, 'rgba(0,20,34,.34)'); h.addColorStop(1, 'rgba(0,20,34,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 64); const s = new Mesh(new PlaneGeometry(1.7, 1.5), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.set(0, .006, -.10); s.renderOrder = 2; tilt.add(s); group.userData.shadow = s; }
  const mixer = new AnimationMixer(g.scene), acts = {}; g.animations.forEach((a) => { acts[a.name] = mixer.clipAction(a); });
  const dict = n('face').morphTargetDictionary, inf = n('face').morphTargetInfluences; inf.fill(0); const want = new Float32Array(inf.length), cur = new Float32Array(inf.length);
  const base = ['chest', 'neck', 'head', 'eyeL', 'eyeR'].map((k) => [B[k], B[k].quaternion.clone()]);
  let now = null, back = null; const R = { group, tilt, mixer, B, M, acts, look: [0, 0], head: [0, 0, 0], twist: 0, speak: 0, faceK: 9 }; let hy = 0, hp = 0, hr = 0, tw = 0, ex = 0, ey = 0, blink = 2, bt = -1, tm = 0;
  R.play = (name, fade = .35, speed = 1) => { const a = acts[name]; if (!a || now === a) return; a.reset(); a.setLoop(LoopRepeat, Infinity); a.clampWhenFinished = false; a.timeScale = speed; a.enabled = true; a.setEffectiveWeight(1); if (now) { a.play(); now.crossFadeTo(a, fade, false); } else a.play(); now = a; back = null; };
  R.once = (name, then, fade = .22, speed = 1, out = .35) => { const a = acts[name]; a.reset(); a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = speed; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (now && now !== a) now.crossFadeTo(a, fade, false); now = a; back = [then, a.getClip().duration / speed - out, out]; };
  R.busy = () => !!back; R.now = () => (now ? now.getClip().name : '');
  /** face as parts: names without a side set both sides */
  R.face = (o, k = 9) => { want.fill(0); for (const n in o) { if (dict[n] !== undefined) want[dict[n]] = o[n]; else { want[dict[n + '_L']] = o[n]; want[dict[n + '_R']] = o[n]; } } R.faceK = k; };
  /** stands still in one moment of a movement, for the picture */
  R.pose = (name, t) => { mixer.stopAllAction(); const a = acts[name]; a.reset(); a.setLoop(LoopRepeat, Infinity); a.setEffectiveWeight(1); a.timeScale = 1; a.play(); now = a; back = null; for (const [b, q] of base) b.quaternion.copy(q); mixer.update(t); for (const [b, q] of base) q.copy(b.quaternion); inf.fill(0); for (const k in dict) inf[dict[k]] = 0; };
  R.set = (o) => { for (const n in o) for (const k of dict[n] !== undefined ? [n] : [n + '_L', n + '_R']) { inf[dict[k]] = cur[dict[k]] = o[n]; } };
  R.update = (dt) => {
    tm += dt; if (back) { back[1] -= dt; if (back[1] <= 0) { const b = back; back = null; R.play(b[0], b[2]); } }
    for (const [b, q] of base) b.quaternion.copy(q); mixer.update(dt); for (const [b, q] of base) q.copy(b.quaternion);      // the mixer skips values that did not change, so keep the plain pose
    hy = damp(hy, R.head[0], 7, dt); hp = damp(hp, R.head[1], 7, dt); hr = damp(hr, R.head[2], 7, dt); tw = damp(tw, R.twist, 6, dt); ex = damp(ex, R.look[0], 16, dt); ey = damp(ey, R.look[1], 16, dt);
    B.chest.quaternion.multiply(q1.setFromAxisAngle(Y, tw)); B.neck.quaternion.multiply(q1.setFromAxisAngle(Y, hy * .35)); B.head.quaternion.multiply(q1.setFromAxisAngle(Y, hy * .65)).multiply(q1.setFromAxisAngle(X, hp)).multiply(q1.setFromAxisAngle(Z, hr));
    for (const s of ['eyeL', 'eyeR']) B[s].quaternion.multiply(q1.setFromAxisAngle(Z, -ex)).multiply(q1.setFromAxisAngle(X, ey));
    blink -= dt; if (blink < 0) { bt = 0; blink = 1.8 + 2.6 * ((Math.sin(tm * 91.7) * 43758.5) % 1 + 1) % 1; } let bl = 0; if (bt >= 0) { bt += dt; bl = bt < .06 ? bt / .06 : bt < .11 ? 1 : 1 - ss(.11, .22, bt); if (bt > .22) bt = -1; }
    const k = 1 - Math.exp(-R.faceK * dt); for (let i = 0; i < inf.length; i++) { cur[i] += (want[i] - cur[i]) * k; inf[i] = cur[i]; } const s = clamp(R.speak); if (s > .01) { for (const m of ['grin', 'laugh', 'smile_big']) inf[dict[m]] *= 1 - .7 * s; inf[dict.mouth_A] = Math.max(inf[dict.mouth_A], s * .75); inf[dict.mouth_O] = Math.max(inf[dict.mouth_O], s * .30); }
    const h = Math.max(inf[dict.happy_L] || 0, (inf[dict.laugh] || 0) * .8); inf[dict.blink_L] = Math.max(inf[dict.blink_L], bl * (1 - .8 * h)); inf[dict.blink_R] = Math.max(inf[dict.blink_R], bl * (1 - .8 * h));
  };
  return R;
}
/** lights that travel with the camera, so his face is always in good light */
const C1 = new Color();
export function studio(scene) {
  const key = new DirectionalLight('#fff0de', 2.7), rl = new DirectionalLight('#35c6ff', 3.4), rr = new DirectionalLight('#ffa262', 2.4), he = new HemisphereLight('#7fb6d8', '#0c7f9c', 1.05); scene.add(key, key.target, rl, rl.target, rr, rr.target, he); const f = new Vector3(), r = new Vector3(), v = new Vector3();
  return { key, rl, rr, he, rim: rimU.value, day(u) { key.color.set('#fff0de').lerp(C1.set('#fff3e2'), u); key.intensity = 2.7 - .5 * u; rl.color.set('#35c6ff').lerp(C1.set('#ffc062'), u); rl.intensity = 3.4 + 1.2 * u; rr.color.set('#ffa262').lerp(C1.set('#ffb257'), u); rr.intensity = 2.4 + 1.8 * u; he.color.set('#7fb6d8').lerp(C1.set('#bfe4ff'), u); he.groundColor.set('#0c7f9c').lerp(C1.set('#c99a6a'), u); he.intensity = 1.05 + .75 * u; rimU.value.setRGB(.10 + .62 * u, .55 - .10 * u, .72 - .52 * u); }, follow(cam, p) { f.set(0, 0, -1).applyQuaternion(cam.quaternion); f.y = 0; f.normalize(); r.crossVectors(f, Y); const s = (L, a, b, c) => { L.target.position.copy(p); v.copy(p).addScaledVector(r, a).addScaledVector(Y, b).addScaledVector(f, c); L.position.copy(v); }; s(key, -3.2, 5.2, -4.6); s(rl, 4.6, 3.2, 4.2); s(rr, -4.8, 2.6, 4.0); } };
}
