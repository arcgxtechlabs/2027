import { BufferGeometry, BufferAttribute, ShaderMaterial, Mesh, Group, AdditiveBlending, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, DoubleSide, PlaneGeometry, DataTexture, RedFormat, LinearFilter, UnsignedByteType } from 'three';
import * as Path from './path.js';
import { U, GL } from './common.js';
// 2027 three times from the same lines: as roads in the city map, as a sign of light in the sky, and as big numbers on the street

const HW = Path.HALF + .35;
/** flat bands along the numbers. which: only one number. flat: lying on the ground */
function strips(hw, ext, flat, which = -1, k = 1) {
  const P = [], A = [], I = [];
  Path.roads.forEach((r, d) => {
    if (which >= 0 && d !== which) return; let x0 = 0; if (which >= 0) { let a = 1e9, b = -1e9; for (let i = r.i0; i <= r.i1; i++) { a = Math.min(a, Path.pointX(i)); b = Math.max(b, Path.pointX(i)); } x0 = (a + b) / 2; }
    const L = []; for (let i = r.i0; i < r.i1; i += which < 0 ? 2 : 5) L.push([Path.pointX(i), Path.pointZ(i), Path.pointA(i), Path.S[i], 0]); L.push([Path.pointX(r.i1), Path.pointZ(r.i1), Path.pointA(r.i1), Path.S[r.i1], 0]);
    if (d === 1) { const f = L[0], e = L[L.length - 1], t = 2 * Math.PI, m = (f[2] + e[2] - Math.round((e[2] - f[2]) / t) * t) / 2; f[2] = m; e[0] = f[0]; e[1] = f[1]; e[2] = m; }          // the zero is closed
    const a = L[0], b = L[L.length - 1], n = 6, pre = [], post = []; if (d !== 1) for (let q = n; q >= 1; q--) pre.push([a[0] - Math.cos(a[2]) * ext * q / n, a[1] + Math.sin(a[2]) * ext * q / n, a[2], a[3] - ext * q / n, ext * q / n]); if (d !== 1) for (let q = 1; q <= n; q++) post.push([b[0] + Math.cos(b[2]) * ext * q / n, b[1] - Math.sin(b[2]) * ext * q / n, b[2], b[3] + ext * q / n, ext * q / n]);
    const base = P.length / 3; [...pre, ...L, ...post].forEach(([x, z, an, s, e]) => { for (const v of [-1, 1]) { const px = x + Math.sin(an) * hw * v, pz = z + Math.cos(an) * hw * v; flat ? P.push(px, 0, pz) : P.push((px - x0) * k, -pz * k, 0); A.push(s, v * hw, e, d); } });
    const m = (P.length / 3 - base) / 2; for (let q = 0; q < m - 1; q++) { const c = base + q * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aR', new BufferAttribute(new Float32Array(A), 4)); g.setIndex(I); return g;
}
const DIGIT = /* glsl */`float lit(float d){return d<.5?uLit.x:d<1.5?uLit.y:d<2.5?uLit.z:uLit.w;}vec3 neon(float d){return d>2.5?vec3(1.,.30,.24):vec3(.05,.74,.92);}`;
// how far every place is from the line of its number, as a small picture. The soft light round the numbers reads it
const FX = 400, FY = 180, FD = 45; let far = null;
function field() {
  if (far) return far; const w = 320, h = 144, d = new Uint8Array(w * h), P = Path.roads.map((r) => { const o = []; for (let i = r.i0; i < r.i1; i += 4) o.push(Path.pointX(i), -Path.pointZ(i)); o.push(Path.pointX(r.i1), -Path.pointZ(r.i1)); return o; });
  for (let i = 0; i < w; i++) { const x = ((i + .5) / w - .5) * FX, p = P.flatMap((q, n) => (x > n * 86 - 160 - FD && x < n * 86 - 98 + FD ? q : [])); for (let j = 0; j < h; j++) { const y = ((j + .5) / h - .5) * FY; let b = FD * FD; for (let k = 0; k < p.length; k += 2) { const a = p[k] - x, c = p[k + 1] - y, q = a * a + c * c; if (q < b) b = q; } d[j * w + i] = Math.sqrt(b) / FD * 255; } }
  far = new DataTexture(d, w, h, RedFormat, UnsignedByteType); far.magFilter = far.minFilter = LinearFilter; far.unpackAlignment = 1; far.needsUpdate = true; return far;
}
const HALO = /* glsl */`uniform sampler2D tF;varying vec2 vF;float away(){return texture2D(tF,vF/vec2(400.,180.)+.5).r*45.;}vec3 tint(){float x=vF.x,k=smoothstep(78.,94.,x);return mix(vec3(.05,.74,.92),vec3(1.,.30,.24),k)*mix(mix(uLit.x,uLit.y,smoothstep(-94.,-78.,x)),mix(uLit.z,uLit.w,k),smoothstep(-8.,8.,x));}`;

/** the four roads in the city map */
export function buildRoad() {
  const root = new Group(), vs = GL + /* glsl */`attribute vec4 aR;varying vec4 vR;varying vec3 vW;void main(){vR=aR;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const road = new Mesh(strips(HW, HW, true), new ShaderMaterial({ uniforms: U, side: DoubleSide, vertexShader: vs, fragmentShader: GL + DIGIT + /* glsl */`
varying vec4 vR;varying vec3 vW;void main(){float w=vR.z>0.?length(vec2(vR.z,vR.y)):abs(vR.y);if(w>${HW.toFixed(2)})discard;float l=lit(vR.w)*uGnd;vec3 nc=neon(vR.w);float d=distance(vW,cameraPosition);
 vec3 c=vec3(.008,.022,.032)*(.8+.5*h21(floor(vW.xz*5.)));float ed=exp(-abs(w-${(HW - .28).toFixed(2)})*mix(9.,5.,sat(d/80.)));c+=mix(vec3(.05,.66,.86),nc,1.-uRide)*ed*.95*mix(.16,1.,max(uRide,l));
 c+=(nc*(1.35+1.1*exp(-w*w*.16))+vec3(.55)*exp(-w*w*.22))*l;gl_FragColor=vec4(foggy(c,vW),1.);}` }));
  road.position.y = .05; road.frustumCulled = false; road.renderOrder = 1; root.add(road);
  const g = new PlaneGeometry(FX, FY); g.rotateX(-Math.PI / 2); const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...U, tF: { value: field() } }, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 vF;void main(){vF=vec2(position.x,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GL + DIGIT + HALO + 'void main(){float w=away();gl_FragColor=vec4(tint()*exp(-max(0.,w-3.)/6.)*(1.-smoothstep(24.,42.,w))*uGnd*.8,1.);}' })); m.position.y = .3; m.frustumCulled = false; m.renderOrder = 3; m.visible = false; root.add(m); root.halo = m; return root;
}
const TUBE = 'float e=smoothstep(6.2,5.5,w);float run=.82+.18*sin(vR.x*.16-uTime*4.);vec3 c=n*(.75+.9*exp(-w*w*.10))*run+vec3(.80)*exp(-sq(w-4.9)*2.2)+vec3(.62)*exp(-w*w*.30);';
/** the year as a sign of light in the sky */
export function buildSign() {
  const g = new Group(), un = { ...U, uK: { value: 1 }, uW: { value: 1 } };          // uW: how white the tubes are, small signs need more colour
  const a = new Mesh(strips(6.2, 6.2, false), new ShaderMaterial({ uniforms: un, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: GL + 'attribute vec4 aR;varying vec4 vR;void main(){vR=aR;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GL + DIGIT + 'uniform float uK,uW;varying vec4 vR;void main(){float w=vR.z>0.?length(vec2(vR.z,vR.y)):abs(vR.y);if(w>6.2)discard;float l=lit(vR.w)*uK;vec3 n=neon(vR.w);' + TUBE + 'c=mix(n*(1.5+1.1*exp(-w*w*.10)),c,uW);if(uDay>.01){vec2 gw=vec2(dFdx(w),dFdy(w));float rr=sat(w/5.7);vec3 nn=vec3(gw/max(length(gw),1e-5)*rr,sqrt(max(0.,1.-rr*rr)));float df=sat(dot(nn,vec3(-.34,.74,.58)));vec3 dn=vR.w>2.5?vec3(1.10,.17,.10):vec3(.0,.42,.62);vec3 dc=dn*(.42+.80*df)+vec3(1.1)*pow(df,26.)*.85+vec3(1.9,.95,.35)*rr*rr*rr*sat(dot(nn.xy,vec2(.62,-.78)))*.9;float dv=smoothstep(.12,.52,uDay);c=mix(c,dc,dv);l=mix(l,1.,dv*step(.5,uK));gl_FragColor=vec4(c*e*l,e*l*mix(.55,1.,dv));return;}gl_FragColor=vec4(c*e*l,e*l*.55);}' }));
  const b = new Mesh(new PlaneGeometry(FX, FY), new ShaderMaterial({ uniforms: { ...un, tF: { value: field() } }, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 vF;void main(){vF=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GL + DIGIT + HALO + 'uniform float uK;void main(){float w=away();gl_FragColor=vec4(tint()*exp(-max(0.,w-4.)/8.)*(1.-smoothstep(26.,43.,w))*uK*(.27+.07*uBeat)*(1.-smoothstep(.0,.5,uDay)*.95),1.);}' }));
  a.renderOrder = 11; b.renderOrder = 10; a.frustumCulled = b.frustumCulled = false; g.add(b, a); g.visible = false; g.un = un; return g;
}
/** one big number that stands over the street and bursts when he rides through */
export function buildGate() {
  const g = new Group(), un = { ...U, uHit: { value: -1 }, uD: { value: 0 } }, k = .056, mt = new ShaderMaterial({ uniforms: un, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: GL + 'attribute vec4 aR;varying vec4 vR;varying vec2 vP;uniform float uHit;void main(){vR=aR;float a=uHit<0.?0.:(uTime-uHit)/.24;vec3 p=position*(1.+a*.35);p.z-=a*3.;vec4 w=modelMatrix*vec4(p,1.);vP=w.xz;w.xyz=bend(w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: GL + 'uniform float uHit,uD;varying vec4 vR;varying vec2 vP;void main(){float w=vR.z>0.?length(vec2(vR.z,vR.y)):abs(vR.y);if(w>6.2)discard;float a=uHit<0.?0.:(uTime-uHit)/.24;vec3 n=uD>2.5?vec3(1.,.30,.24):vec3(.05,.74,.92);' + TUBE + 'float l=(1.-sat(a))*(1.-sat(a)),dy=dayAt(vP);vec3 dc=(uD>2.5?vec3(1.05,.13,.07):vec3(.0,.33,.50))*(.75+.6*exp(-w*w*.12))+vec3(1.)*exp(-sq(w-4.9)*2.4)*.9+vec3(.9)*exp(-w*w*.8)*.55;c=mix(c,dc,dy);gl_FragColor=vec4(c*e*l*(1.+a*2.*(1.-dy*.6)),e*l*mix(.5,.96,dy));}' });
  const m = [0, 1, 0, 3].map((d) => { const q = new Mesh(strips(6.2, 6.2, false, d, k), mt); q.frustumCulled = false; q.renderOrder = 8; q.visible = false; g.add(q); return q; });
  // a round light behind it
  const h = new Mesh(new PlaneGeometry(13, 11), new ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: GL + 'varying vec2 vQ;void main(){vQ=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);w.xyz=bend(w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: GL + 'uniform float uHit,uD;varying vec2 vQ;void main(){float r=length(vQ),a=uHit<0.?0.:sat((uTime-uHit)/.35),an=atan(vQ.y,vQ.x);vec3 n=uD>2.5?vec3(1.,.30,.24):vec3(.05,.74,.92);float ray=.75+.25*sin(an*12.+uTime*1.5);gl_FragColor=vec4(n*exp(-r*2.6)*smoothstep(1.,.35,r)*ray*.55*(1.-a)*(1.-.9*uDay),1.);}' })); h.frustumCulled = false; h.renderOrder = 7; g.add(h); g.visible = false;
  g.show = (d, z) => { m.forEach((q, i) => { q.visible = i === d; }); un.uD.value = d; un.uHit.value = -1; g.position.set(0, 3.25, z); g.visible = true; }; g.hit = () => { un.uHit.value = U.uTime.value; }; g.un = un; return g;
}
