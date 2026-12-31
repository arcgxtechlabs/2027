import { BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, ShaderMaterial, Mesh, Points, Group, AdditiveBlending, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, CanvasTexture, LinearMipmapLinearFilter, DoubleSide, BoxGeometry, Vector3, PlaneGeometry, DataTexture, RedFormat, LinearFilter, UnsignedByteType } from 'three';
import * as Path from './path.js';
import { U, GL, rng } from './common.js';
import { SHORE } from './city.js';

const q0 = {}, HW = Path.HALF + .35;
export const LANES = [1, -1, 0, -1, 1, 0, 1, 0, -1, 1, -1, 0];      // side of each wish: right, left, middle
export const WISH_S = Path.T_MONTH.map(Path.dist);
/** world point beside the way. x: to the right of the rider */
export function beside(s, x, y, out) { const p = Path.at(s, q0); out.x = p.x + Math.sin(p.a) * x; out.z = p.z + Math.cos(p.a) * x; out.y = p.y + y; out.a = p.a; return out; }

// strips along the four roads. flat: on the ground, else standing for the sign
function strips(hw, ext, flat) {
  const P = [], A = [], I = [];
  Path.roads.forEach((r, d) => {
    const L = []; for (let i = r.i0; i <= r.i1; i += 2) L.push([Path.pointX(i), Path.pointZ(i), Path.pointA(i), Path.S[i], 0]); { const i = r.i1; L.push([Path.pointX(i), Path.pointZ(i), Path.pointA(i), Path.S[i], 0]); }
    const a = L[0], b = L[L.length - 1], n = 6, pre = [], post = []; for (let k = n; k >= 1; k--) pre.push([a[0] - Math.cos(a[2]) * ext * k / n, a[1] + Math.sin(a[2]) * ext * k / n, a[2], a[3] - ext * k / n, ext * k / n]); for (let k = 1; k <= n; k++) post.push([b[0] + Math.cos(b[2]) * ext * k / n, b[1] - Math.sin(b[2]) * ext * k / n, b[2], b[3] + ext * k / n, ext * k / n]);
    const base = P.length / 3; [...pre, ...L, ...post].forEach(([x, z, an, s, e]) => { for (const v of [-1, 1]) { const px = x + Math.sin(an) * hw * v, pz = z + Math.cos(an) * hw * v; flat ? P.push(px, 0, pz) : P.push(px, -pz, 0); A.push(s, v * hw, e, d); } });
    const m = (P.length / 3 - base) / 2; for (let k = 0; k < m - 1; k++) { const c = base + k * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aR', new BufferAttribute(new Float32Array(A), 4)); g.setIndex(I); return g;
}
const DIGIT = /* glsl */`float lit(float d){return d<.5?uLit.x:d<1.5?uLit.y:d<2.5?uLit.z:uLit.w;}vec3 neon(float d){return d>2.5?vec3(1.,.30,.24):vec3(.05,.74,.92);}`;

// how far every place is from the road of its number, as a small picture. The soft light round the numbers reads it
const FX = 400, FY = 180, FD = 45; let far = null;
function field() {
  if (far) return far; const w = 320, h = 144, d = new Uint8Array(w * h), P = Path.roads.map((r) => { const o = []; for (let i = r.i0; i < r.i1; i += 4) o.push(Path.pointX(i), -Path.pointZ(i)); o.push(Path.pointX(r.i1), -Path.pointZ(r.i1)); return o; });
  for (let i = 0; i < w; i++) { const x = ((i + .5) / w - .5) * FX, p = P.flatMap((q, n) => (x > n * 86 - 160 - FD && x < n * 86 - 98 + FD ? q : [])); for (let j = 0; j < h; j++) { const y = ((j + .5) / h - .5) * FY; let b = FD * FD; for (let k = 0; k < p.length; k += 2) { const a = p[k] - x, c = p[k + 1] - y, q = a * a + c * c; if (q < b) b = q; } d[j * w + i] = Math.sqrt(b) / FD * 255; } }
  far = new DataTexture(d, w, h, RedFormat, UnsignedByteType); far.magFilter = far.minFilter = LinearFilter; far.unpackAlignment = 1; far.needsUpdate = true; return far;
}
const HALO = /* glsl */`uniform sampler2D tF;varying vec2 vF;float away(){return texture2D(tF,vF/vec2(400.,180.)+.5).r*45.;}vec3 tint(){float x=vF.x,k=smoothstep(78.,94.,x);return mix(vec3(.05,.74,.92),vec3(1.,.30,.24),k)*mix(mix(uLit.x,uLit.y,smoothstep(-94.,-78.,x)),mix(uLit.z,uLit.w,k),smoothstep(-8.,8.,x));}`;

export function atlas(font) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  Path.MONTHS.forEach((m, i) => { x.font = '800 104px ' + font; x.fillText(m.slice(0, 3).toUpperCase(), 128 + (i % 4) * 256, 66 + (i >> 2) * 128); });
  Path.WISHES.forEach((m, i) => { x.font = '700 62px ' + font; x.fillText(m, 171 + (i % 3) * 341, 448 + 4 + ((i / 3) | 0) * 128); });
  const t = new CanvasTexture(c); t.anisotropy = 4; t.minFilter = LinearMipmapLinearFilter; return t;
}

export function buildRoad(tex) {
  const root = new Group(), r = rng(9), v = new Vector3();
  // ---- road
  const vs = GL + /* glsl */`attribute vec4 aR;varying vec4 vR;varying vec3 vW;void main(){vR=aR;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const road = new Mesh(strips(HW, HW, true), new ShaderMaterial({ uniforms: U, side: DoubleSide, vertexShader: vs, fragmentShader: GL + DIGIT + /* glsl */`
varying vec4 vR;varying vec3 vW;void main(){float w=vR.z>0.?length(vec2(vR.z,vR.y)):abs(vR.y);if(w>${HW.toFixed(2)}||(vR.z>0.&&abs(vR.w-1.)<.5))discard;float s=vR.x,l=lit(vR.w)*uGnd;vec3 nc=neon(vR.w);float fw=fwidth(w)+.001;
 vec3 c=vec3(.008,.022,.032)*(.8+.5*h21(floor(vW.xz*5.)));float d=distance(vW,cameraPosition);
 float ed=exp(-abs(w-${(HW - .28).toFixed(2)})*mix(9.,5.,sat(d/80.)));float done=1.-smoothstep(uS-1.5,uS+.6,s);float ah=s-uS;
 vec3 ec=mix(vec3(.05,.66,.86),nc,uRide<.5?1.:0.);c+=ec*ed*(.95+.5*uBeat)*mix(.16,1.,max(uRide,l));
 float lane=smoothstep(.10+fw,.04,abs(abs(vR.y)-1.25))*step(.45,fract(s/4.));c+=vec3(.10,.40,.50)*lane*.55*uRide*sat(1.-d/70.);
 float ch=fract((s-uTime*11.)/8.+abs(vR.y)*.17);float cm=smoothstep(.0,.05,ch)*(1.-smoothstep(.20,.26,ch))*(1.-smoothstep(1.05,1.25,abs(vR.y)));c+=vec3(.06,.66,.86)*cm*uRide*(1.-done)*.62*exp(-max(0.,ah)*.022);
 float fl=.6+.4*sin(s*.9-uTime*16.);c+=vec3(.03,.58,.78)*done*uRide*(exp(-w*w*.7)*.62*fl+.07)*exp(-max(0.,uS-s)*.012);c+=vec3(.25,.9,1.)*exp(-sq((s-uS)*.42))*exp(-w*w*.45)*.24*uRide;
 float wet=h21(floor(vec2(vR.y*2.2,s*.18)));c+=vec3(.10,.30,.36)*step(.82,wet)*.05*sat(1.-d/60.)*uRide;
 c+=(nc*(1.35+1.1*exp(-w*w*.16))+vec3(.55)*exp(-w*w*.22))*l;c+=nc*sq(max(0.,1.-abs(l-.5)*2.))*.0;
 gl_FragColor=vec4(foggy(c,vW),1.);}` }));
  road.position.y = .05; road.frustumCulled = false; road.renderOrder = 1; root.add(road);
  const spill = new Mesh(strips(17, 15, true), new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: vs, fragmentShader: GL + DIGIT + /* glsl */`
varying vec4 vR;varying vec3 vW;void main(){float w=vR.z>0.?length(vec2(vR.z,vR.y)):abs(vR.y);vec3 nc=vec3(.03,.50,.66);float done=1.-smoothstep(uS-1.5,uS+1.,vR.x);float k=exp(-max(0.,w-2.)/4.2)*(1.-smoothstep(12.,17.,w));float d=distance(vW,cameraPosition);
 vec3 c=nc*k*(uRide*(.055+.11*done*exp(-max(0.,uS-vR.x)*.015)+.10*exp(-sq((vR.x-uS)*.10)))*1.);gl_FragColor=vec4(c*(1.-fogK(d)),1.);}` }));
  spill.position.y = .035; spill.frustumCulled = false; spill.renderOrder = 2; root.add(spill);
  { const g = new PlaneGeometry(FX, FY); g.rotateX(-Math.PI / 2); const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...U, tF: { value: field() } }, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 vF;void main(){vF=vec2(position.x,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GL + DIGIT + HALO + 'void main(){float w=away();gl_FragColor=vec4(tint()*exp(-max(0.,w-3.)/6.)*(1.-smoothstep(24.,42.,w))*uGnd*.8,1.);}' })); m.position.y = .3; m.frustumCulled = false; m.renderOrder = 3; m.visible = false; root.add(m); root.halo = m; }
  // ---- names of the months on the road
  { const P = [], T = [], K = [], I = []; Path.T_MONTH.forEach((t, i) => { const p = beside(Path.dist(t - .62), 0, .11, {}), a = p.a, rx = Math.sin(a), rz = Math.cos(a), dx = Math.cos(a), dz = -Math.sin(a), b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p.x + rx * x * 2.9 + dx * y * 2.7, p.y, p.z + rz * x * 2.9 + dz * y * 2.7); T.push(((i % 4) + (x + 1) / 2) / 4, 1 - ((i >> 2) + (1 - y) / 2) / 8); K.push(i); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(T), 2)); g.setAttribute('aK', new BufferAttribute(new Float32Array(K), 1)); g.setIndex(I);
    const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...U, tA: { value: tex } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: GL + 'attribute float aK;varying vec2 vT;varying float vK;varying vec3 vW;void main(){vT=uv;vK=aK;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: GL + 'uniform sampler2D tA;varying vec2 vT;varying float vK;varying vec3 vW;void main(){float a=texture2D(tA,vT).a,b=texture2D(tA,vT,3.).a;float m=mod(vK,3.);vec3 c=m<.5?vec3(.35,.95,1.):m<1.5?vec3(1.,.86,.62):vec3(1.,.42,.36);float d=distance(vW,cameraPosition);gl_FragColor=vec4((c*b*.30+(c*.75+.12)*a*.85)*uRide*(1.-fogK(d))*smoothstep(4.,15.,d),1.);}' })); m.frustumCulled = false; m.renderOrder = 4; root.add(m); }
  // ---- wishes: a light with its word
  const hit = new Float32Array(12).fill(-1); const wp = WISH_S.map((s, i) => beside(s, LANES[i] * Path.LANE, 1.55, new Vector3()));
  { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const P = [], K = []; wp.forEach((p, i) => { for (const k of [0, 1]) { P.push(p.x, p.y, p.z); K.push(i, k); } }); g.setAttribute('iP', new InstancedBufferAttribute(new Float32Array(P), 3)); g.setAttribute('iK', new InstancedBufferAttribute(new Float32Array(K), 2)); g.instanceCount = 24;
    const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...U, tA: { value: tex }, uHit: { value: hit }, uShow: { value: 1 } }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: GL + /* glsl */`attribute vec3 iP;attribute vec2 iK;uniform float uHit[12];uniform float uShow;varying vec2 vQ,vT;varying vec3 vK;
void main(){int i=int(iK.x);float h=uHit[i];float a=h<0.?0.:uTime-h;vec3 p=iP;p.y+=sin(uTime*2.+iK.x)*.10;float sz=iK.y<.5?1.55:1.;vec2 o=position.xy;if(iK.y>.5){o*=vec2(1.95,.73);p.y+=1.45;}float g=h<0.?1.:1.-smoothstep(0.,.12,a);vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;float vis=(1.-smoothstep(95.,120.,d))*uShow*(iK.y>.5?smoothstep(6.,11.,d):smoothstep(2.,6.,d));float fade=h<0.?1.:(1.-smoothstep(.05,.45,a))*step(iK.y,.5);
 float far=iK.y>.5?1.+smoothstep(14.,70.,d)*1.5:1.;mv.xy+=o*sz*g*far*vis;vQ=position.xy;vK=vec3(iK,vis*fade*(1.-.75*fogK(d)));float c=mod(iK.x,3.),r=floor(iK.x/3.);vT=vec2((c*341.+(position.x*.5+.5)*341.)/1024.,1.-(384.+r*128.+(.5-position.y*.5)*128.)/1024.);gl_Position=projectionMatrix*mv;if(vis<.01||fade<.01)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: GL + /* glsl */`uniform sampler2D tA;varying vec2 vQ,vT;varying vec3 vK;
void main(){float m=mod(vK.x,4.);vec3 c=m<.5?vec3(.20,.90,1.):m<1.5?vec3(1.,.74,.36):m<2.5?vec3(1.,.40,.36):vec3(.62,.60,1.);if(vK.y<.5){float r=length(vQ);float an=atan(vQ.y,vQ.x);float core=smoothstep(.27,.20,r),in_=exp(-r*r*16.);float ring=exp(-sq((r-.47-.02*sin(uTime*5.))*26.))*(.55+.45*sin(an*2.+uTime*3.));float halo=exp(-r*3.4)*smoothstep(1.,.6,r);vec3 o=c*(halo*.85+ring*1.1+in_*1.1)+vec3(1.)*core*1.15;gl_FragColor=vec4(o*vK.z,core*.6*vK.z);}
 else{float a=texture2D(tA,vT).a,b=texture2D(tA,vT,3.5).a;gl_FragColor=vec4((vec3(.93,.98,1.)*a*.95+c*b*.10)*vK.z,sat(max(a,b*1.15))*vK.z);}}` })); m.frustumCulled = false; m.renderOrder = 8; root.add(m); root.wish = m; }
  // ---- small lights that show the way to the next wish
  const dots = []; { let k = 0; const pl = []; Path.T_MONTH.forEach((t, i) => { const from = i ? LANES[i - 1] : 0, to = LANES[i], t0 = i ? Path.T_MONTH[i - 1] : 1.2; for (let j = 1; j < 10; j++) { const tt = t0 + (t - t0) * j / 10; if (Path.jumpAt(tt) >= 0 || Path.jumpAt(tt - .3) >= 0) continue; const u = j / 10, e = u * u * (3 - 2 * u), x = (from + (to - from) * e) * Path.LANE; const s = Path.dist(tt), p = beside(s, x, .85, new Vector3()); dots.push({ s, x, k: k++, hit: false, p }); pl.push(p.x, p.y, p.z); } });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pl), 3)); const h = new BufferAttribute(new Float32Array(k).fill(-1), 1); g.setAttribute('aH', h); root.dotHit = h;
    const m = new Points(g, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: GL + 'attribute float aH;varying float vA;void main(){float a=aH<0.?0.:uTime-aH;vec3 p=position;p.y+=.08*sin(uTime*4.+p.x+p.z)+a*4.;vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;vA=(aH<0.?1.:1.-smoothstep(.0,.35,a))*(1.-smoothstep(70.,95.,d))*uRide;gl_PointSize=uPx*min(46.,360./d)*(1.+a*4.);gl_Position=projectionMatrix*mv;if(vA<.01)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'precision mediump float;varying float vA;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float r=length(q),k=q.x+q.y;float c=smoothstep(.40,.28,k),h=exp(-r*4.)*smoothstep(1.,.5,r);gl_FragColor=vec4((vec3(.80,1.,1.)*c+vec3(.05,.70,.90)*h*.9)*vA,1.);}' })); m.frustumCulled = false; m.renderOrder = 6; root.add(m); root.dotMesh = m; }
  // ---- road closed boards
  const blocks = [[6.0, 1], [13.0, 0], [15.05, 1], [23.1, -1], [25.1, 1], [32.1, 0], [34.05, 1]].map(([t, l]) => ({ s: Path.dist(t), x: l * Path.LANE, hit: false }));
  { const P = [], N = [], C = [], I = []; const add = (w, h, d, x, y, z, col, rx = 0) => { const b = new BoxGeometry(w, h, d); b.rotateX(rx); b.translate(x, y, z); const o = P.length / 3; P.push(...b.attributes.position.array); N.push(...b.attributes.normal.array); for (let i = 0; i < b.attributes.position.count; i++) C.push(...col); for (const i of b.index.array) I.push(i + o); };
    for (const y of [.42, .86]) for (let k = 0; k < 7; k++) add(.30, .27, .09, -.9 + k * .30, y, 0, k % 2 ? [1, .95, .9, .55] : [1, .20, .15, .75]); for (const x of [-.82, .82]) { add(.08, 1.2, .08, x, .58, .16, [.05, .06, .08, 0], .22); add(.08, 1.2, .08, x, .58, -.16, [.05, .06, .08, 0], -.22); add(.2, .2, .14, x, 1.18, 0, [1, .45, .10, 3]); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aC', new BufferAttribute(new Float32Array(C), 4)); g.setIndex(I);
    const mt = new ShaderMaterial({ uniforms: U, vertexShader: GL + 'attribute vec4 aC;varying vec4 vC;varying vec3 vW,vN;void main(){vC=aC;vN=normalize(mat3(modelMatrix)*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: GL + 'varying vec4 vC;varying vec3 vW,vN;void main(){float l=.35+.65*sat(dot(normalize(vN),normalize(vec3(.3,.8,.4))));float e=vC.a>2.?.6+1.8*sq(.5+.5*sin(uTime*9.)):vC.a;gl_FragColor=vec4(foggy(vC.rgb*(l*.35+e),vW),1.);}' });
    blocks.forEach((b) => { const m = new Mesh(g, mt), p = beside(b.s, b.x, .05, new Vector3()); m.position.copy(p); m.rotation.y = p.a + Math.PI / 2; m.scale.setScalar(1.12); m.visible = false; root.add(m); b.mesh = m; b.y = m.rotation.y; b.p = p.clone(); }); root.blocks = blocks; }
  // ---- fairy lights: small trees on both sides and lines over the road
  { const P = [], C = []; const b = (x, y, z, c, s) => { P.push(x, y, z); C.push(c[0], c[1], c[2], s); }; const cl = [[1, .72, .40], [1, .80, .55], [.35, .92, 1], [1, .45, .38]];
    Path.roads.forEach((q) => { let n = 0; for (let s = q.s0 + 2; s < q.s1 - 1; s += 7.2, n++) for (const sd of [-1, 1]) { beside(s + (sd > 0 ? 3.4 : 0), sd * (Path.HALF + 1.25), 0, v); const c = n % 5 === 3 ? cl[2] : cl[0]; for (let i = 0; i < 15; i++) { const t = r() * 6.283, u = r() * 2 - 1, k = Math.sqrt(1 - u * u) * (.55 + .45 * r()); b(v.x + Math.cos(t) * k * .72, 2.1 + u * 1.15, v.z + Math.sin(t) * k * .72, c, .75 + .5 * r()); } for (let i = 0; i < 3; i++) b(v.x, .25 + i * .3, v.z, cl[1], .6); } });
    const line = (s, y, sag, k0) => { for (let i = 0; i <= 40; i++) { const u = i / 40; beside(s, (u * 2 - 1) * (Path.HALF + 1.3), 0, v); b(v.x, y - sag * 4 * u * (1 - u), v.z, i % 4 === 1 ? cl[2] : i % 8 === 5 ? cl[3] : cl[1], .62); } }; Path.T_MONTH.forEach((t) => { line(Path.dist(t - .62), 6.6, 1.3); line(Path.dist(t + .42), 7.2, 1.6); });
    for (let x = -150; x < 150; x += 2.4) b(x + r(), 1.1 + .2 * r(), SHORE - 1.5, cl[0], 1.5);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aC', new BufferAttribute(new Float32Array(C), 4)); const m = new Points(g, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: GL + 'attribute vec4 aC;varying vec3 vC;void main(){vec4 mv=viewMatrix*vec4(position,1.);float d=-mv.z;float e=grown(position.xz,.5);float s=250.*aC.a/d;float px=clamp(s,1.1,26.);float tw=.72+.28*sin(uTime*(2.+3.*h11(position.x*3.1))+position.z*9.);vC=aC.rgb*tw*min(1.,s/1.1)*e*(1.-fogK(d))*uDim*mix(1.,.45,smoothstep(12.,26.,px))*.95;gl_PointSize=px*uPx;gl_Position=projectionMatrix*mv;if(e<.02||d<1.2)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'precision mediump float;varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(.42,.22,r)*1.05+exp(-r*3.6)*smoothstep(1.,.6,r)*.55;gl_FragColor=vec4(vC*a,1.);}' })); m.frustumCulled = false; m.renderOrder = 5; root.add(m); root.bulbs = P.length / 3; }
  root.hit = hit; root.wishAt = wp; root.dots = dots; return root;
}

/** the year as a sign of light: the same four roads, standing in the sky */
export function buildSign() {
  const g = new Group(), vs = GL + 'attribute vec4 aR;varying vec4 vR;varying vec3 vP;void main(){vR=aR;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', un = { ...U, uK: { value: 1 }, uFlip: { value: 0 } };
  const a = new Mesh(strips(6.2, 6.2, false), new ShaderMaterial({ uniforms: un, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: vs, fragmentShader: GL + DIGIT + 'uniform float uK,uFlip;varying vec4 vR;varying vec3 vP;void main(){float w=vR.z>0.?length(vec2(vR.z,vR.y)):abs(vR.y);if(w>6.2||(vR.z>0.&&abs(vR.w-1.)<.5))discard;float l=lit(vR.w)*uK;vec3 n=neon(vR.w);float e=smoothstep(6.2,5.5,w);float run=.82+.18*sin(vR.x*.16-uTime*4.);vec3 c=n*(.75+.9*exp(-w*w*.10))*run+vec3(.80)*exp(-sq(w-4.9)*2.2)+vec3(.62)*exp(-w*w*.30);gl_FragColor=vec4(c*e*l,e*l*.55);}' }));
  const b = new Mesh(new PlaneGeometry(FX, FY), new ShaderMaterial({ uniforms: { ...un, tF: { value: field() } }, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 vF;void main(){vF=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GL + DIGIT + HALO + 'uniform float uK;void main(){float w=away();gl_FragColor=vec4(tint()*exp(-max(0.,w-4.)/8.)*(1.-smoothstep(26.,43.,w))*uK*(.27+.07*uBeat),1.);}' }));
  a.renderOrder = 11; b.renderOrder = 10; a.frustumCulled = b.frustumCulled = false; g.add(b, a); g.visible = false; g.un = un; return g;
}
