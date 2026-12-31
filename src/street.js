import { BufferGeometry, BufferAttribute, InstancedBufferGeometry, InstancedBufferAttribute, ShaderMaterial, Mesh, Points, Group, AdditiveBlending, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, CanvasTexture, LinearMipmapLinearFilter, DoubleSide, BoxGeometry, PlaneGeometry, DynamicDrawUsage, Vector3 } from 'three';
import { U, GL, rng } from './common.js';
import { boxGeo, scanPoints, scanner } from './city.js';
// the endless street: houses, lights, signs, and everything that stands on it. All of it has two looks: night and day

export const HALF3 = 3.62, TALL = 2.05, CUBE = 1.62;                  // half width of the street, height of a wall, size of an old block
const AWAY = 1e5, V = GL + 'varying vec3 vW;';
const dyn = (n, k) => { const a = new InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(DynamicDrawUsage); return a; };
const inst = (g) => { const o = new InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); if (g.index) o.setIndex(g.index); return o; };

function houses(q) {
  const r = rng(41), A = [], B = [], pts = [], ptb = [], scan = scanner(r, pts, ptb); const box = (x, z, w, d, y0, h, s, g) => { A.push(x, z, w, d); B.push(y0, h, s, g); };
  const put = (x, z, w, d, h, n) => { const s = r(), g = Math.exp(-Math.max(0, Math.abs(x) - w / 2 - 7.6) / 7); if (h > 20) { const a = .5 + .22 * r(), b = .62 + .14 * r(); box(x, z, w, d, 0, h * a, s, g); box(x, z, w * b, d * b, h * a, h * (1 - a) * .78, s, g); box(x, z, w * b * .5, d * b * .5, h * (a + (1 - a) * .78), h * (1 - a) * .22, s, g); if (r() > .5) box(x, z, .34, .34, h, 4 + 8 * r(), s, 2); } else if (h > 9 && r() > .45) { const a = .7 + .15 * r(); box(x, z, w, d, 0, h * a, s, g); box(x, z + d * .1 * (r() - .5), w * .7, d * .62, h * a, h * (1 - a), s, g); } else box(x, z, w, d, 0, h, s, g); scan(x, z, w, d, h, s, Math.round(n * q)); };
  for (const sd of [-1, 1]) for (const [x0, w0, w1, d0, d1, h0, h1, n, off] of [[7.9, 6, 10, 8, 14, 4.5, 14, 170, 0], [19.5, 9, 13, 11, 17, 11, 34, 150, 3], [35, 12, 16, 14, 22, 18, 56, 120, 7], [54, 14, 20, 20, 32, 28, 84, 90, 5]]) { let z = off; while (z < 656) { const m = z % 66; if (m > 57 && x0 < 30) { z += 66 - m + 1.5; continue; } const d = Math.min(d0 + (d1 - d0) * r(), 657 - z), w = w0 + (w1 - w0) * r(), h = h0 + (h1 - h0) * r() ** 1.7; if (d > 5) put(sd * (x0 + w / 2 + (x0 > 10 ? 3 * r() : 0)), z + d / 2, w, d - .7, h, n); z += d; } }
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) box(s * 4.75, 40 + k * 132, .22, .22, 0, 8.4, .5, 0);                 // posts of the big signs
  for (let i = 0; i < 6500 * q; i++) { const x = (r() - .5) * 130, z = r() * 660; if (Math.abs(x) < 4.4) continue; pts.push(x, .05, z); ptb.push(x, z, .5, r()); }
  const { g, mk } = boxGeo(A, B, true), m = new Mesh(g, mk(0)); m.frustumCulled = false; const p = scanPoints(pts, ptb, true); return { m, p };
}

function ground() {
  const g = new PlaneGeometry(190, 330, 1, 120); g.rotateX(-Math.PI / 2); const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...U, uGo: { value: 0 } }, vertexShader: V + 'uniform float uGo;void main(){vec3 p=position;p.z+=floor(uZ0/4.)*4.+mix(20.,-118.,uGo);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);}', fragmentShader: V + /* glsl */`
void main(){vec2 p=vW.xz;float ax=abs(p.x),d=distance(vW,cameraPosition),fx=fwidth(p.x)+.002,far=sat(1.-d/110.);
 vec2 q=vec2(p.x/13.,p.y/13.2);vec2 f=abs(fract(q)-.5),w=fwidth(q);vec2 l=smoothstep(vec2(.5)-.012-w*1.1,vec2(.5),f);float e=grown(p,.5);
 vec3 g=vec3(.004,.014,.022)+vec3(.02,.30,.40)*max(l.x,l.y)*(.2+.5*(1.-e));
 float cr=abs(fract(p.y/66.+.06)-.5)*66.,side=smoothstep(28.9,29.2,cr);                       // side streets
 float tile=max(smoothstep(.44,.5,abs(fract(p.x*.9)-.5)),smoothstep(.44,.5,abs(fract(p.y*.45)-.5)));vec3 pv=vec3(.012,.030,.042)+vec3(.02,.12,.16)*tile*far*.5;pv+=vec3(.9,.55,.26)*exp(-sq(ax-5.8)*.9)*.06;pv=mix(pv,g,side);
 vec3 c=mix(g,pv,smoothstep(4.36,4.42+fx,ax)*(1.-smoothstep(7.5,7.6+fx,ax)));
 vec3 r=vec3(.008,.021,.031)*(.8+.5*h21(floor(p*5.)));
 float dy=dayAt(p);float me=length((p-uMe.xz)*vec2(.62,.36)),lift=exp(-max(0.,uMe.y-.4)*.35);r+=vec3(.02,.52,.70)*exp(-me*me*.55)*.55*lift*uRide;
 float back=smoothstep(uMe.z-.5,uMe.z+1.5,p.y)*exp(-max(0.,p.y-uMe.z)*.10);r+=vec3(.03,.58,.78)*exp(-sq(p.x-uMe.x)*2.2)*back*.42*lift*uRide;
 float ed=exp(-abs(ax-3.86)*mix(8.,4.,sat(d/80.)));r+=vec3(.05,.66,.86)*ed*(.92+.5*uBeat)*(1.-side*.75);
 float ln=smoothstep(.075+fx,.02,ax)*step(.5,fract(p.y/6.6));r+=vec3(.10,.42,.52)*ln*.62*far*(1.-side);
 
 float zb=smoothstep(27.4,27.5,cr)*(1.-smoothstep(28.7,28.8,cr))*step(.5,fract(p.x*.72+.25));r+=vec3(.30,.55,.62)*zb*.32*far;
 float wet=h21(floor(vec2(p.x*2.2,p.y*.18)));r+=vec3(.55,.42,.26)*step(.86,wet)*.035*far;
 c=mix(r,c,smoothstep(4.30,4.34+fx,ax));
 // the same street in the morning: cool shade, a golden road of light from the sun
 if(dy>.003){vec3 gd=vec3(.080,.070,.088)+vec3(.16,.07,.03)*max(l.x,l.y)*.5;vec3 pd=vec3(.34,.20,.15)*(.90+.10*h21(floor(p*vec2(.9,.45))))-vec3(.07,.05,.04)*tile*far;pd=mix(pd,gd,side);vec3 cd=mix(gd,pd,smoothstep(4.36,4.42+fx,ax)*(1.-smoothstep(7.5,7.6+fx,ax)));
  vec3 rd=vec3(.062,.064,.094)*(.93+.14*ns(p*vec2(5.,1.6)));float dz=max(1.,cameraPosition.z-p.y),gl=exp(-sq((p.x-cameraPosition.x-dz*SUNX)/(1.1+dz*.10)));rd+=vec3(1.5,.58,.15)*gl*(.07+.30*smoothstep(.42,.86,ns(vec2(p.x*3.2,p.y*.30))))*sat(dz/26.);rd+=vec3(.80,.34,.12)*side*.22;
  rd=mix(rd,vec3(.95,.80,.70),(smoothstep(.13+fx,.05,abs(ax-3.86))*.85+ln*.75*far)*(1.-side)+zb*.70*far);rd*=1.-.62*exp(-me*me*1.5)*lift*uRide;rd+=vec3(.02,.30,.40)*exp(-sq(p.x-uMe.x)*3.)*back*.20*lift*uRide;
  c=mix(c,mix(rd,cd,smoothstep(4.30,4.34+fx,ax)),dy);}
 c+=vec3(1.,.80,.50)*waveAt(p)*.9;gl_FragColor=vec4(foggy(c,vW),1.);}` }));
  m.frustumCulled = false; m.renderOrder = 1; return m;
}

function bulbs() {
  const r = rng(9), P = [], C = [], b = (x, y, z, c, s) => { P.push(x, y, z); C.push(c[0], c[1], c[2], s); }, cl = [[1, .72, .40], [1, .80, .55], [.35, .92, 1], [1, .45, .38]];
  let n = 0; for (let z = 3; z < 658; z += 9.4, n++) for (const sd of [-1, 1]) { const x = sd * 5.75, z1 = z + (sd > 0 ? 4 : 0), c = n % 5 === 3 ? cl[2] : cl[0]; for (let i = 0; i < 16; i++) { const t = r() * 6.283, u = r() * 2 - 1, k = Math.sqrt(1 - u * u) * (.55 + .45 * r()); b(x + Math.cos(t) * k * .8, 2.35 + u * 1.25, z1 + Math.sin(t) * k * .8, c, .75 + .5 * r()); } for (let i = 0; i < 3; i++) b(x, .25 + i * .32, z1, cl[1], .6); }
  for (let z = 18; z < 655; z += 33) for (let i = 0; i <= 40; i++) { const u = i / 40; b((u * 2 - 1) * 7.4, 8.2 - 1.7 * 4 * u * (1 - u), z, i % 4 === 1 ? cl[2] : i % 8 === 5 ? cl[3] : cl[1], .62); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aC', new BufferAttribute(new Float32Array(C), 4));
  const m = new Points(g, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: GL + 'attribute vec4 aC;varying vec3 vC;void main(){vec3 p=position;p.z=wrapZ(p.z);float e=grown(p.xz,.5);vec4 mv=viewMatrix*vec4(bend(p),1.);float d=-mv.z;float s=250.*aC.a/d;float px=clamp(s,1.1,26.);float tw=.72+.28*sin(uTime*(2.+3.*h11(position.x*3.1))+position.z*9.);vC=aC.rgb*tw*min(1.,s/1.1)*e*(1.-fogK(d))*mix(1.,.45,smoothstep(12.,26.,px))*.95*(1.-.86*dayAt(p.xz));gl_PointSize=px*uPx;gl_Position=projectionMatrix*mv;if(e<.02||d<1.2)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'precision mediump float;varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(.42,.22,r)*1.05+exp(-r*3.6)*smoothstep(1.,.6,r)*.55;gl_FragColor=vec4(vC*a,1.);}' })); m.frustumCulled = false; m.renderOrder = 5; return m;
}

/** signs over and beside the street, all words in one picture */
function signs(font) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  ['Happy New Year 2027', 'Road to 2027', 'ArcGX TechLabs', 'New year, new maps', 'Good morning 2027'].forEach((t, i) => { x.font = '800 96px ' + font; x.fillText(t, 512, 68 + i * 128); }); const S = ['ArcGX', 'GIS', 'LiDAR', '2027', 'Drones', 'Maps', 'Web GIS', '2027', 'arcgx.in', 'Survey', 'Cities', '2027']; S.forEach((t, i) => { x.font = `800 ${t.length > 6 ? 56 : 72}px ${font}`; x.fillText(t, 128 + (i % 4) * 256, 640 + 68 + ((i / 4) | 0) * 128); });
  const tx = new CanvasTexture(c); tx.anisotropy = 4; tx.minFilter = LinearMipmapLinearFilter; const A = [], B = [], K = [], n = [];
  for (let k = 0; k < 5; k++) { A.push(0, 7.6, 40 + k * 132, 4.7); B.push(0, 1 - (k + 1) / 8, 1, 1 / 8); K.push(.62, k === 2 ? 1 : 0); } for (let k = 0; k < 20; k++) { const s = k % 2 ? 1 : -1, i = (k * 5) % 12; A.push(s * 6.0, 4.9, 12 + k * 33, 1.25); B.push((i % 4) / 4, 1 - (5 + ((i / 4) | 0) + 1) / 8, .25, 1 / 8); K.push(.62, i % 3 === 2 ? 1 : 0); }
  const g = inst(new PlaneGeometry(2, 2)); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(B), 4)); g.setAttribute('iK', new InstancedBufferAttribute(new Float32Array(K), 2)); g.instanceCount = K.length / 2;
  const m = new Mesh(g, new ShaderMaterial({ uniforms: { ...U, tA: { value: tx } }, side: DoubleSide, vertexShader: V + 'attribute vec4 iA,iB;attribute vec2 iK;varying vec2 vT,vQ;varying float vK,vA;void main(){vQ=position.xy;vK=iK.y;vA=iA.w/iK.x;vT=iB.xy+(position.xy*.5+.5)*iB.zw;vec3 p=vec3(iA.x,iA.y,wrapZ(iA.z));float e=grown(p.xz,.6);p.xy+=position.xy*vec2(iA.w,iK.x)*sat(e*1.5);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);if(e<.02)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: V + 'uniform sampler2D tA;varying vec2 vT,vQ;varying float vK,vA;void main(){float a=texture2D(tA,vT).a,b=texture2D(tA,vT,3.).a;vec3 n=vK>.5?vec3(1.,.34,.28):vec3(.10,.80,1.);vec2 q=(1.-abs(vQ))*vec2(vA,1.);float ed=exp(-min(q.x,q.y)*14.);vec3 c=vec3(.006,.022,.034)+n*(b*.30+ed*.75)+(n*.35+vec3(.72))*a*1.05;float dy=dayAt(vW.xz);if(dy>.01){vec3 dc=vK>.5?vec3(.50,.055,.035):vec3(.0,.115,.185);dc=mix(dc,vec3(1.,.93,.86),max(a,smoothstep(.10,.06,min(q.x,q.y))*.85));c=mix(c,dc,dy);}gl_FragColor=vec4(foggy(c,vW),1.);}' })); m.frustumCulled = false;
  /** the first sign over the street says good morning to him */
  m.hello = (name) => { const t = 'Good morning ' + (name || '2027'); let s = 96; x.clearRect(0, 512, 1024, 128); x.font = `800 ${s}px ${font}`; const w = x.measureText(t).width; if (w > 950) s *= 950 / w; x.font = `800 ${s}px ${font}`; x.fillText(t, 512, 68 + 512); tx.needsUpdate = true; }; return m;
}

// ---- things that stay in one place: put once, taken when he reaches them. Each kind is one drawing with many copies
function pool(geo, mat, n) {
  const g = inst(geo), O = dyn(n, 4), Q = dyn(n, 4); g.setAttribute('iO', O); g.setAttribute('iQ', Q); g.instanceCount = n; const m = new Mesh(g, mat); m.frustumCulled = false; let k = 0;
  /** puts one copy on the street and gives its number */
  m.put = (x, z, a, b = 1, c = 1, d = 0, e = 0) => { const i = k; k = (k + 1) % n; O.setXYZW(i, x, z, a, -1); Q.setXYZW(i, b, c, d, e); O.needsUpdate = Q.needsUpdate = true; return i; };
  m.move = (i, z) => { O.setY(i, z); O.needsUpdate = true; }; m.hit = (i, side = 0) => { O.setW(i, U.uTime.value); Q.setZ(i, side); O.needsUpdate = Q.needsUpdate = true; }; m.clear = () => { for (let i = 0; i < n; i++) O.setXYZW(i, 0, AWAY, 1, -1); k = 0; O.needsUpdate = true; }; m.clear(); return m;
}
/** walls and blocks move and change, so their list is written new for every picture, the far ones first */
function list(geo, mat, n) {
  const g = inst(geo), O = dyn(n, 4), Q = dyn(n, 4); g.setAttribute('iO', O); g.setAttribute('iQ', Q); g.instanceCount = 0; const m = new Mesh(g, mat); m.frustumCulled = false;
  m.show = (a) => { let k = 0; for (let i = a.length - 1; i >= 0 && k < n; i--) { const o = a[i]; O.setXYZW(k, o.x, -o.s0, o.hw, o.kind || 0); Q.setXYZW(k, o.type || 0, o.h || 0, o.seed || 0, o.gone || 0); k++; } g.instanceCount = k; m.visible = k > 0; O.needsUpdate = Q.needsUpdate = true; }; return m;
}

/** walls of light: neon walls are there at night, sun walls by day. In the other half of the day only their outline is left */
function walls(n) {
  const m = list(new BoxGeometry(1, 1, 1), new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: V + /* glsl */`attribute vec4 iO,iQ;varying vec3 vL;flat varying vec3 vN;flat varying vec3 vI;varying float vF;
void main(){vec3 p=vec3(position.x*2.*iO.z,(position.y+.5)*iQ.y,position.z*.20);vL=p;vN=normal;vI=vec3(iO.z,iQ.x,iQ.y);p+=vec3(iO.x,.10,iO.y);vW=p;float d=uMe.z-p.z;vF=(1.-smoothstep(.3,3.2,-d))*(1.-smoothstep(150.,172.,d));p.y*=1.-smoothstep(150.,172.,d);gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);if(vF<.01)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: V + /* glsl */`varying vec3 vL;flat varying vec3 vN;flat varying vec3 vI;varying float vF;
float moon(vec2 u,float w){float a=length(u)-.44,b=length(u-vec2(.20,.10))-.38;return smoothstep(w,-w,max(a,-b));}
float sun(vec2 u,float w){float r=length(u),an=atan(u.y,u.x)*1.2732395;float k=abs(fract(an+.5)-.5)*r*.785;return max(smoothstep(w,-w,r-.24),smoothstep(w,-w,max(k-.055,max(.31-r,r-.46))));}
void main(){float w=vI.x,H=vI.z,dy=dayAt(vW.xz),nt=1.-step(.5,vI.y),on=mix(dy,1.-dy,nt);on=smoothstep(.35,.85,on)*(1.-uGold);vec2 q=vL.xy;float e=min(w-abs(q.x),min(q.y,H-q.y)),fw=fwidth(q.x)+fwidth(q.y),face=step(.5,abs(vN.z));
 vec2 u=vec2(q.x,q.y-H*.5);if(w>2.6)u.x-=2.4*clamp(floor(u.x/2.4+.5),-1.,1.);else if(w>1.7)u.x-=1.8*(step(0.,u.x)-.5);float r=length(u),ic=nt>.5?moon(u,fw*.8+.004):sun(u,fw*.8+.004);
 vec3 s;float sa;
 if(nt>.5){float t=abs(fract(q.x/.48+.5)-.5)*.48,k=smoothstep(.52,.70,r);float fl=.86+.14*sin(uTime*9.+q.x*3.);s=vec3(.004,.030,.075)+vec3(.10,.55,1.)*exp(-t*22.)*k*.95*fl+vec3(.55,.90,1.)*smoothstep(.030+fw*.5,.0,t)*k*.8+vec3(.55,.95,1.)*exp(-max(0.,e-.05)*16.)*1.25+vec3(.80,.97,1.)*ic*1.7+vec3(.10,.42,.95)*exp(-r*3.2)*.5;sa=.90;}
 else{float pl=smoothstep(.02+fw,.0,abs(fract(q.x/.62)-.5)*.62);s=mix(vec3(.66,.075,.045),vec3(.80,.12,.06),q.y/H)*(1.-.45*pl);s=mix(s,vec3(1.05,.93,.84),smoothstep(.115+fw,.115,e));s=mix(s,vec3(1.45,1.02,.42),ic);sa=1.;}
 if(face<.5){s=nt>.5?vec3(.35,.85,1.)*1.1:vec3(1.3,.62,.26);}
 // only a drawing of it
 vec3 gc=nt>.5?mix(vec3(.20,.72,1.),vec3(.03,.20,.36),dy):mix(vec3(1.,.34,.24),vec3(.60,.12,.06),dy);float ds=step(.42,fract((q.x+q.y)*1.55-uTime*.35)),ln=smoothstep(.055+fw,.02,e)*ds*face;float ga=max(ln*.95,ic*.30*face)+.05*face;ga=mix(ga,ga*1.5,uGold);
 vec3 c=mix(gc*ga,s*sa,on);float a=mix(ga,sa,on);c+=vec3(1.,.85,.6)*waveAt(vW.xz)*.5*a;vec3 v=vW-cameraPosition;float d=length(v);c=mix(c,fogC(v/d)*a,fogK(d));gl_FragColor=vec4(c*vF,a*vF);}` }), n); m.renderOrder = 6; return m;
}

/** heavy blocks of the old year. They are there day and night */
function blocks(n, font) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '800 92px ' + font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('2026', 128, 70); const t = new CanvasTexture(c); t.anisotropy = 4; t.minFilter = LinearMipmapLinearFilter;
  const m = list(new BoxGeometry(1, 1, 1), new ShaderMaterial({ uniforms: { ...U, tN: { value: t } }, vertexShader: V + /* glsl */`attribute vec4 iO,iQ;varying vec3 vL,vN;flat varying float vS;void main(){float w=(iQ.z-.5)*.42,c=cos(w),s=sin(w);mat2 m=mat2(c,s,-s,c);vec3 p=position;vL=p;vec3 n=normal;p*=1.62;p.xz=m*p.xz;n.xz=m*n.xz;vN=n;vS=iQ.z;p+=vec3(iO.x,.83,iO.y);vW=p;float d=uMe.z-p.z;p.y*=1.-smoothstep(150.,172.,d);gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);}`, fragmentShader: V + /* glsl */`uniform sampler2D tN;varying vec3 vL,vN;flat varying float vS;
void main(){vec3 a=abs(vL);float dy=dayAt(vW.xz);vec2 q=a.z>.499?vL.xy:a.y>.499?vec2(vL.x,-vL.z):vec2(vL.z*sign(-vL.x),vL.y);float e=.5-max(abs(q.x),abs(q.y)),bv=smoothstep(.0,.055,e);float tx=texture2D(tN,vec2(q.x*1.12+.5,q.y*2.05+.5)).a;if(abs(q.y)>.24||abs(q.x)>.44)tx=0.;
 float l=.45+.55*sat(dot(normalize(vN),normalize(vec3(.15,.8,.55))));float cr=abs(sin(q.x*13.+vS*40.+2.*sin(q.y*9.+vS*9.))+sin(q.y*11.-vS*17.)*.8);float ck=smoothstep(.12,.0,cr);
 vec3 n=vec3(.020,.026,.040)*l*(1.+.6*h21(floor(q*9.)+vS*50.));n+=vec3(1.,.26,.18)*((1.-bv)*.75+exp(-e*16.)*.22)+vec3(1.,.44,.32)*tx*1.25;
 vec3 d=mix(vec3(.105,.090,.115),vec3(.62,.34,.20),step(.5,vN.y))*(.8+.3*h21(floor(q*9.)+vS*50.));d=mix(d,vec3(.95,.52,.26),(1.-bv)*.55);d=mix(d,vec3(1.,.90,.82),tx*.95);
 vec3 c=mix(n,d,dy);c+=vec3(1.4,.80,.25)*(ck*.9+(1.-bv)*.8)*uGold;c+=vec3(1.,.8,.5)*waveAt(vW.xz)*.35;gl_FragColor=vec4(foggy(c,vW),1.);}` }), n); return m;
}

/** stars for the night, suns for the day. In the wrong time they are only small sparks */
function lights(n, day) {
  const P = [], N = [], K = []; const tri = (a, b, c, k) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m); for (const p of [a, b, c]) { P.push(...p); N.push(m[0] / l, m[1] / l, m[2] / l); K.push(k); } };
  const at = (r, i, m, o = 0) => [r * Math.sin((i + o) / m * 2 * Math.PI), r * Math.cos((i + o) / m * 2 * Math.PI), 0];
  for (const s of [1, -1]) { const f = (a, b, c, k) => (s > 0 ? tri(a, b, c, k) : tri(a, c, b, k)); if (!day) for (let i = 0; i < 10; i++) f([0, 0, .15 * s], at((i + 1) % 2 ? .23 : .54, i + 1, 10), at(i % 2 ? .23 : .54, i, 10), 0); else { for (let i = 0; i < 12; i++) f([0, 0, .16 * s], at(.29, i + 1, 12), at(.29, i, 12), 0); for (let i = 0; i < 8; i++) { const a = at(.34, i, 8, -.20), b = at(.34, i, 8, .20), t = at(.58, i, 8), m = at(.40, i, 8); m[2] = .05 * s; f(m, t, a, 1); f(m, b, t, 1); f(m, a, b, 1); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aK', new BufferAttribute(new Float32Array(K), 1));
  return pool(g, new ShaderMaterial({ uniforms: { ...U, uTy: { value: day ? 1 : 0 } }, vertexShader: V + /* glsl */`attribute vec4 iO,iQ;attribute float aK;uniform float uTy;varying vec3 vN;varying float vA,vK,vO;void main(){float dy=dayAt(iO.xy),on=max(mix(1.-dy,dy,uTy),uGold);on=smoothstep(.35,.85,on);vO=on;float t=uTime*2.4+iO.y*.16,c=cos(t),s=sin(t);mat2 m=mat2(c,s,-s,c);vec3 p=position*mix(.34,1.08,on);p.xz=m*p.xz;vec3 n=normal;n.xz=m*n.xz;vN=n;vK=aK;float a=iO.w<0.?0.:uTime-iO.w;float u=sat(a/.17);vA=a;vec3 o=vec3(iO.x,iO.z+.09*sin(uTime*3.+iO.y*.5),iO.y);if(a>0.){o=mix(o,uMe+vec3(0.,1.1,-.2),u*u);p*=1.-u*.75;}float d=distance(o.z,uMe.z);p*=1.-smoothstep(120.,140.,d);p+=o;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);if(a>.18||d>141.)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: V + /* glsl */`uniform float uTy;varying vec3 vN;varying float vA,vK,vO;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float l=.42+.58*sat(dot(n,normalize(vec3(-.4,.7,.6)))),f=pow(1.-sat(abs(dot(n,v))),2.5),sp=pow(sat(dot(reflect(-v,n),normalize(vec3(-.3,.8,.5)))),18.);
 vec3 on=uTy<.5?mix(vec3(.70,.33,.05),vec3(1.10,.80,.30),l)+vec3(1.,.9,.6)*(f*.35+sp*1.2):vK<.5?mix(vec3(1.0,.34,.05),vec3(1.60,.86,.24),l)+vec3(1.,.9,.6)*sp:mix(vec3(.95,.13,.04),vec3(1.35,.34,.08),l);vec3 off=uTy<.5?vec3(.10,.16,.24):vec3(.50,.14,.06);vec3 c=mix(off,on,vO);c+=vec3(1.,.9,.6)*step(.001,vA)*.8;gl_FragColor=vec4(mix(c,fogC(-v),fogK(distance(vW,cameraPosition)*.7)),1.);}` }), n);
}

/** a wedge over the whole street for the long jump */
function ramps(n) {
  const P = [], N = [], E = [], X = [], I = []; const quad = (v, nn, edge) => { const o = P.length / 3; v.forEach(([s, y, z], i) => { P.push(0, y, z); N.push(...nn); E.push(edge ? edge[i] : 0); X.push(s); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quad([[-1, 0, 0], [1, 0, 0], [1, 1, -1], [-1, 1, -1]], [0, .8, .6]); quad([[-1, 0, 0], [-1, 1, -1], [-1, 0, -1], [-1, 0, -1]], [-1, 0, 0]); quad([[1, 0, 0], [1, 0, -1], [1, 1, -1], [1, 1, -1]], [1, 0, 0]);
  const e = (s) => { const w = .05; quad([[s, .0, 0], [s * (1 - w), .012, 0], [s * (1 - w), 1.012, -1], [s, 1.0, -1]].map((v) => [v[0], v[1] + .02, v[2]]), [0, .8, .6], [1, 1, 1, 1]); }; e(-1); e(1);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aE', new BufferAttribute(new Float32Array(E), 1)); g.setAttribute('aX', new BufferAttribute(new Float32Array(X), 1)); g.setIndex(I);
  return pool(g, new ShaderMaterial({ uniforms: U, side: DoubleSide, vertexShader: V + /* glsl */`attribute float aX,aE;attribute vec4 iO,iQ;varying vec3 vN,vL;varying float vE;void main(){vec3 p=position;p.x+=aX*iO.z;p.z*=iQ.x;p.y*=iQ.y;vL=p;vN=normal;vE=aE;p+=vec3(iO.x,0.,iO.y);vW=p;p.y*=1.-smoothstep(150.,175.,distance(p.z,uMe.z));gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);}`, fragmentShader: V + /* glsl */`varying vec3 vN,vL;varying float vE;void main(){float f=abs(fract(vL.x/2.35+.5)-.5),a=fract(vL.z*.30-f*.9+uTime*2.2),s=smoothstep(.0,.08,a)*(1.-smoothstep(.34,.42,a)),up=step(.3,vN.y),dy=dayAt(vW.xz);vec3 c=vec3(.010,.040,.056)+vec3(.05,.72,.92)*s*.75*up+vec3(.03,.34,.44)*(1.-up)*.6+vec3(.10,.85,1.)*vE*1.1;vec3 d=mix(vec3(.02,.20,.29),vec3(1.05,.96,.88),max(s*.9,vE))*mix(.6,1.,up);c=mix(c,d,dy);gl_FragColor=vec4(foggy(c,vW),1.);}` }), n);
}

/** round lights with a sign inside: the golden hour (half sun, half moon) and one more life */
function gifts(n) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#fff'; x.save(); x.beginPath(); x.rect(0, 0, 61, 128); x.clip(); x.beginPath(); x.arc(64, 64, 19, 0, 7); x.fill(); x.lineWidth = 7; x.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * Math.PI + .39; x.beginPath(); x.moveTo(64 + 27 * Math.cos(a), 64 + 27 * Math.sin(a)); x.lineTo(64 + 38 * Math.cos(a), 64 + 38 * Math.sin(a)); x.stroke(); } x.restore(); x.save(); x.beginPath(); x.rect(67, 0, 61, 128); x.clip(); x.beginPath(); x.arc(64, 64, 34, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(56, 58, 27, 0, 7); x.fill(); x.restore(); x.beginPath(); x.moveTo(192, 30); x.lineTo(224, 94); x.lineTo(192, 78); x.lineTo(160, 94); x.closePath(); x.fill();
  const t = new CanvasTexture(c); const m = pool(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { ...U, tA: { value: t } }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: V + 'attribute vec4 iO,iQ;varying vec2 vQ;varying float vK,vA;void main(){vQ=position.xy;vK=iQ.x;float a=iO.w<0.?0.:uTime-iO.w;vA=1.-sat(a/.3);vec3 p=vec3(iO.x,iO.z+.14*sin(uTime*2.4),iO.y);p=bend(p);vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;mv.xy+=position.xy*1.95*(1.+a*3.)*(1.-smoothstep(110.,130.,d));gl_Position=projectionMatrix*mv;if(vA<.01)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: V + 'uniform sampler2D tA;varying vec2 vQ;varying float vK,vA;void main(){float r=length(vQ),an=atan(vQ.y,vQ.x);vec3 c=vK<.5?mix(vec3(1.,.55,.16),vec3(.52,.44,1.),smoothstep(-.3,.3,vQ.x)):vec3(1.,.40,.36);vec2 u=vQ/1.12;float ic=abs(u.x)<.5&&abs(u.y)<.5?texture2D(tA,vec2((min(vK,1.)+u.x+.5)*.5,u.y+.5)).a:0.;float disc=smoothstep(.50,.47,r);float ring=exp(-sq((r-.52)*24.));float orb=exp(-sq((r-.66-.03*sin(uTime*4.))*26.))*(.5+.5*sin(an*2.+uTime*4.));float halo=exp(-r*3.)*smoothstep(1.,.55,r);vec3 o=c*(halo*.9+ring*1.5+orb+disc*.30)+vec3(1.)*ic*1.15;gl_FragColor=vec4(o*vA,sat(disc*.70+ic)*vA);}' }), n); m.renderOrder = 8; return m;
}

/** a thing that he hits falls apart into scan points */
function shards(n = 900) {
  const r = rng(8), P = [], D = []; for (let i = 0; i < n; i++) { const f = (r() * 3) | 0, p = [r() - .5, r() - .5, r() - .5]; p[f] = r() > .5 ? .5 : -.5; P.push(...p); D.push(r() - .5, r(), r() - .5, r()); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aD', new BufferAttribute(new Float32Array(D), 4)); const un = { ...U, uC: { value: new Vector3() }, uSz: { value: new Vector3() }, uT: { value: -99 }, uCa: { value: new Vector3(.05, .72, .95) } };
  const m = new Points(g, new ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: GL + 'attribute vec4 aD;uniform vec3 uC,uSz;uniform float uT;uniform vec3 uCa;varying vec3 vC;void main(){float a=uTime-uT,l=.7+.7*aD.w,k=a/l;vec3 p=uC+position*uSz+vec3(aD.x*9.,aD.y*7.,aD.z*7.-uV*.75)*a;p.y-=3.*a*a;vec4 mv=viewMatrix*vec4(p,1.);vC=mix(vec3(.75,.98,1.),mix(uCa,vec3(1.,.80,.50),step(.75,aD.w)),sat(k*2.))*(1.-k)*1.5;gl_PointSize=uPx*clamp(60./-mv.z,1.5,7.);gl_Position=projectionMatrix*mv;if(a<0.||k>1.)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'precision mediump float;varying vec3 vC;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*smoothstep(.5,.2,r),1.);}' })); m.frustumCulled = false; m.renderOrder = 9; m.at = (x, y, z, w, h, d, c) => { un.uCa.value.set(...(c || [.05, .72, .95])); un.uC.value.set(x, y, z); un.uSz.value.set(w, h, d); un.uT.value = U.uTime.value; }; return m;
}

export function buildStreet(q, font) {
  const root = new Group(), h = houses(q.points), g = ground(), o = { root, ground: g, houses: h.m, points: h.p, bulbs: bulbs(), signs: signs(font), wall: walls(40), block: blocks(48, font), star: lights(260, false), sun: lights(260, true), ramp: ramps(4), gift: gifts(6), shard: shards() }; root.add(g, h.m, h.p, o.bulbs, o.signs, o.block, o.wall, o.star, o.sun, o.ramp, o.gift, o.shard);
  o.clear = () => { for (const k of ['ramp', 'star', 'sun', 'gift']) o[k].clear(); o.wall.show([]); o.block.show([]); }; o.go = (v) => { g.material.uniforms.uGo.value = v; }; return o;
}
