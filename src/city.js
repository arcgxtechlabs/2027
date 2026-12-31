import { InstancedBufferGeometry, InstancedBufferAttribute, BufferGeometry, BufferAttribute, ShaderMaterial, Mesh, Points, AdditiveBlending, PlaneGeometry, DoubleSide, FrontSide, BackSide, SphereGeometry } from 'three';
import * as Path from './path.js';
import { U, GL, rng, clamp } from './common.js';

export const SHORE = 88;                                            // the river starts south of this line
const CELL = 13;
// nearest point of the road, coarse grid for speed
const RP = []; for (let i = 0; i < Path.COUNT; i += 3) RP.push([Path.pointX(i), Path.pointZ(i), i]);
function near(x, z) { let b = 1e9, k = 0; for (const p of RP) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; k = p[2]; } } return [Math.sqrt(b), k]; }
export const roadGap = (x, z) => near(x, z)[0];

/** puts scan points on the walls and the roof of a house */
export const scanner = (r, pts, ptb) => (x, z, w, d, h, seed, n) => { for (let i = 0; i < n; i++) { const f = r(); let px, py, pz; if (f < .30) { px = x + (Math.round((r() - .5) * w / .7) * .7); pz = z + (r() - .5) * d; py = h; } else { const s = r() * 2 * (w + d), t = r(); py = Math.min(h, Math.round((1 - (1 - t) ** 1.3) * h / .62) * .62); if (s < w) { px = x - w / 2 + s; pz = z + d / 2; } else if (s < 2 * w) { px = x - w / 2 + s - w; pz = z - d / 2; } else if (s < 2 * w + d) { px = x + w / 2; pz = z - d / 2 + s - 2 * w; } else { px = x - w / 2; pz = z - d / 2 + s - 2 * w - d; } } pts.push(px, py, pz); ptb.push(x, z, seed, r()); } };

/** many boxes with lit windows. run: on the endless street */
export function boxGeo(A, B, run) {
  const g = new InstancedBufferGeometry(), P = [], N = [], I = []; const face = (n, a, b, c, d) => { const k = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) N.push(...n); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const h = .5; face([0, 0, 1], [-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h]); face([0, 0, -1], [h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h]); face([1, 0, 0], [h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h]); face([-1, 0, 0], [-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h]); face([0, 1, 0], [-h, 1, h], [h, 1, h], [h, 1, -h], [-h, 1, -h]);
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
  const vs = (run ? '#define RUN\n' : '') + GL + /* glsl */`
attribute vec4 iA,iB;uniform float uMir;varying vec3 vW;flat varying vec3 vN;flat varying vec4 vB;varying vec2 vG;flat varying vec2 vSz;flat varying float vE;varying float vD;
void main(){vec2 c0=iA.xy;
#ifdef RUN
 c0.y=wrapZ(c0.y);
#endif
 float e=grown(c0,iB.z);vE=e;float r=1.-pow(max(0.,1.-e),3.);r+=.10*sin(e*3.14159)*sin(e*9.);vec3 n=normal;
 vec3 p=vec3(c0.x+position.x*iA.z,(iB.x+position.y*iB.y)*r,c0.y+position.z*iA.w);
 vG=vec2(abs(n.x)>.5?position.z*iA.w:position.x*iA.z,abs(n.y)>.5?position.z*iA.w:iB.x+position.y*iB.y);vSz=vec2(abs(n.x)>.5?iA.w:iA.z,abs(n.y)>.5?iA.w:iB.y);
 vN=n;vB=vec4(iB.x,iB.x+iB.y,iB.z,iB.w);if(uMir>.5)p.y=-p.y-.02;vW=p;
#ifdef RUN
 p=bend(p);
#endif
 vec4 mv=viewMatrix*vec4(p,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;if(e<.004)gl_Position=vec4(2.,2.,2.,1.);}`;
  const fs = (run ? '#define RUN\n' : '') + GL + /* glsl */`
uniform float uMir;varying vec3 vW;flat varying vec3 vN;flat varying vec4 vB;varying vec2 vG;flat varying vec2 vSz;flat varying float vE;varying float vD;
void main(){
#ifdef RUN
 float dy=dayAt(vW.xz);
#else
 float dy=uDay;
#endif
 float seed=vB.z,top=step(.5,vN.y);vec3 base=mix(vec3(.010,.030,.048),vec3(.018,.030,.052),h11(seed*91.));
 float y=vW.y*(uMir>.5?-1.:1.);vec3 c=base*(.62+.38*abs(vN.z)+.30*top);
 vec2 ed=vSz*.5-abs(vec2(vG.x,top>.5?vG.y:vG.y-(vB.x+vB.y)*.5));vec2 fw=fwidth(vG);
 if(top<.5){vec2 cs=vec2(1.12,1.42);vec2 q=vG/cs+vec2(seed*7.,0.);vec2 id=floor(q),f=fract(q);vec2 w=fwidth(q)*1.2+.02;float rn=h21(id+floor(seed*977.)+vN.xz*13.);float th=.60+.28*h11(seed*37.+3.);
  vec2 a=smoothstep(vec2(.20)-w*.5,vec2(.20)+w*.5,f)*(1.-smoothstep(vec2(.80)-w*.5,vec2(.80)+w*.5,f));float m=a.x*a.y*step(th,rn);float far=sat((max(w.x,w.y)-.55)*1.6);m=mix(m,.36*(1.-th),far);
  vec3 wc=mix(vec3(1.,.70,.40),vec3(1.,.86,.66),h11(rn*71.));wc=mix(wc,vec3(.42,.88,1.),step(.80,h11(seed*17.+floor(q.y*.12))));float tw=.75+.25*sin(uTime*.7+rn*60.);c+=wc*m*(.55+1.1*h11(rn*33.))*tw*step(vB.w,1.5)*step(1.9,vB.y);}
 float ln=(1.-smoothstep(0.,.07+fw.x,ed.x))*.5+(1.-smoothstep(0.,.09+fw.y,ed.y));ln*=sat(1.4-vD/95.);c+=vec3(.05,.55,.70)*ln*(top>.5?.42:.20);
 c+=vec3(.03,.50,.66)*vB.w*step(vB.w,1.5)*exp(-max(0.,y)/3.4)*(.30+.22*uBeat)*uDim*(1.-top);
 if(vB.w>1.5)c=vec3(.03,.05,.07)+vec3(1.4,.16,.10)*smoothstep(vB.y-1.1,vB.y,y)*(.5+.5*sin(uTime*3.+seed*30.));
 float wv=vE*(1.-vE)*4.;c+=vec3(.06,.80,1.)*wv*(.10+.9*exp(-abs(y-vB.y*vE)*2.2))+vec3(.03,.35,.45)*wv*step(.86,fract(y*1.3));
 c+=uFlash*(.030+.10*top+.05*sat(dot(vN,vec3(0.,.3,.9))));
 if(dy>.01){float hy=sat(y/46.);vec3 dc=mix(vec3(.034,.075,.150),vec3(.075,.095,.150),h11(seed*53.))*(.74+.26*abs(vN.z))*(1.+.35*hy);dc=mix(dc,vec3(1.1,.42,.13),top*.9);if(top<.5&&vB.w<1.5){vec2 q=vG/vec2(1.12,1.42)+vec2(seed*7.,0.);vec2 f=fract(q),w=fwidth(q)*1.2+.02;vec2 a=smoothstep(vec2(.2)-w*.5,vec2(.2)+w*.5,f)*(1.-smoothstep(vec2(.8)-w*.5,vec2(.8)+w*.5,f));float m=mix(a.x*a.y,.34,sat((max(w.x,w.y)-.55)*1.6));float rn=h21(floor(q)+floor(seed*977.)),gold=step(.88,rn);dc=mix(dc,mix(mix(vec3(.07,.18,.28),vec3(.40,.36,.40),sat(hy*1.3+rn*.3-.1)),vec3(1.5,.68,.20),gold),m*.74);}
  if(vN.x>.5)dc+=vec3(1.0,.36,.09)*.42;dc+=vec3(1.3,.52,.15)*ln*(top>.5?.6:.22);if(vB.w>1.5)dc=vec3(.10,.15,.22);c=mix(c,dc,dy);}
 
#ifdef RUN
 c+=vec3(.9,.75,.5)*waveAt(vW.xz)*(.25+.6*ln);
#endif
 c=foggy(c,vW);if(uMir>.5)c*=mix(.55,.72,uDay);gl_FragColor=vec4(c,1.);}`;
  const mk = (mir) => new ShaderMaterial({ uniforms: { ...U, uMir: { value: mir } }, vertexShader: vs, fragmentShader: fs, side: mir ? BackSide : FrontSide });
  return { g, mk };
}

/** laser scan points of the houses */
export function scanPoints(pts, ptb, run) {
  const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3)); pg.setAttribute('aB', new BufferAttribute(new Float32Array(ptb), 4));
  const pm = new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: (run ? '#define RUN\n' : '') + GL + /* glsl */`
attribute vec4 aB;varying vec3 vC;void main(){vec2 c0=aB.xy;vec3 p=position;
#ifdef RUN
 c0.y=wrapZ(aB.y);p.z+=c0.y-aB.y;
#endif
 float e=grown(c0,aB.z);float lift=smoothstep(.12,1.,e);p.y+=lift*(3.+9.*aB.w);p.xz+=(vec2(h11(aB.w*77.),h11(aB.w*31.))-.5)*lift*5.;
 vec3 p1=p;
#ifdef RUN
 p1=bend(p);
#endif
 vec4 mv=viewMatrix*vec4(p1,1.);float d=-mv.z;gl_Position=projectionMatrix*mv;float k=pow(sat(position.y/44.),.62);vec3 c=mix(vec3(.02,.22,.34),vec3(.05,.72,.90),smoothstep(.0,.35,k));c=mix(c,vec3(.75,.97,1.),smoothstep(.35,.8,k));c=mix(c,vec3(1.,.42,.36),smoothstep(.86,1.,k));
 float sw=fract(uTime*.10+.13);float ring=exp(-sq((distance(p.xz,uFocus.xz)-sw*260.)/7.));float a=(1.-smoothstep(.35,.95,e))*(1.-.9*fogK(d*.82));vC=c*a*(.95+.9*aB.w+2.2*ring);
#ifdef RUN
 vC*=1.-.92*dayAt(c0);
#endif
 gl_PointSize=clamp(uPx*(130./d),uPx*1.15,uPx*3.4);if(a<.01)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: 'precision mediump float;varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float a=smoothstep(.5,.2,length(q));gl_FragColor=vec4(vC*a,1.);}' });
  const points = new Points(pg, pm); points.frustumCulled = false; points.renderOrder = 3; return points;
}

export function buildCity(q) {
  const r = rng(27), A = [], B = [], pts = [], ptb = [];            // boxes and scan points
  const box = (x, z, w, d, y0, h, seed, glow) => { A.push(x, z, w, d); B.push(y0, h, seed, glow); };
  const tall = (x, z) => 52 * Math.exp(-(((x + 52) / 58) ** 2 + ((z + 128) / 40) ** 2)) + 44 * Math.exp(-(((x - 66) / 62) ** 2 + ((z + 118) / 38) ** 2)) + 40 * Math.exp(-(((x + 232) / 46) ** 2 + ((z - 20) / 70) ** 2)) + 34 * Math.exp(-(((x - 222) / 50) ** 2 + ((z - 10) / 80) ** 2)) + 12 * Math.exp(-(((x) / 200) ** 2 + ((z - 74) / 16) ** 2));
  const scan = scanner(r, pts, ptb);
  const put = (x, z, w, d, near_, k) => {
    const nr = near_ || near(x, z), dr = nr[0], seed = r(); let lim = 1e3;
    if (dr < 24) lim = 2.2 + Math.max(0, dr - 5) * .8;
    let h = 3 + 7 * r() ** 1.6 + tall(x, z) * (.42 + .75 * r()) + (r() > .93 ? 13 * r() : 0); h = Math.max(1.1, Math.min(h, lim * (.75 + .4 * r()))) * (k || 1);
    const glow = Math.exp(-Math.max(0, dr - 5) / 6);
    if (h > 24 && w > 6) { const a = .55 + .2 * r(), b = .66 + .12 * r(); box(x, z, w, d, 0, h * a, seed, glow); box(x, z, w * b, d * b, h * a, h * (1 - a) * .78, seed, glow); box(x, z, w * b * .55, d * b * .55, h * (a + (1 - a) * .78), h * (1 - a) * .22, seed, glow); if (r() > .45) box(x, z, .34, .34, h, 5 + 9 * r(), seed, 2); }
    else if (h > 11 && r() > .5) { const a = .72 + .15 * r(); box(x, z, w, d, 0, h * a, seed, glow); box(x + w * .1 * (r() - .5), z, w * .62, d * .7, h * a, h * (1 - a), seed, glow); }
    else box(x, z, w, d, 0, h, seed, glow);
    scan(x, z, w, d, h, seed, Math.round(q.points * (6 + Math.min(40, h * 1.15)) * .45));
  };
  for (let ix = -24; ix < 24; ix++) for (let iz = -19; iz < 7; iz++) {
    const x = (ix + .5) * CELL, z = (iz + .5) * CELL; if (z > SHORE - 6 || Math.abs(x) > 175 + 130 * clamp((-z + 120) / 200) + 60 * r()) continue;
    const n = near(x, z), need = Path.HALF + 1.5;
    if (n[0] > need + 7.3) { if (r() > .95 && n[0] > 16) { for (let i = 0; i < 60 * q.points; i++) { pts.push(x + (r() - .5) * 10, .4 + 1.6 * r(), z + (r() - .5) * 10); ptb.push(x, z, 0, r()); } continue; } if (r() > .72) { const a = r() > .5; for (const s of [-1, 1]) put(x + (a ? s * 2.75 : 0), z + (a ? 0 : s * 2.75), a ? 4.9 : 10.3, a ? 10.3 : 4.9, null, 1); } else put(x, z, 9.2 + 1.2 * r(), 9.2 + 1.2 * r(), n); }
    else for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = x + sx * 2.75, pz = z + sz * 2.75, m = near(px, pz); if (m[0] > need + 3.2) put(px, pz, 4.5 + .4 * r(), 4.5 + .4 * r(), m); else if (m[0] > need + 1.9) put(px, pz, 2.4, 2.4, m, .8); }
  }
  const { g, mk } = boxGeo(A, B, false);
  const city = new Mesh(g, mk(0)); city.frustumCulled = false; const mirror = new Mesh(g, mk(1)); mirror.frustumCulled = false; mirror.visible = false;
  // ---- scan points, seen where the city is not yet solid
  for (let i = 0; i < 9000 * q.points; i++) { const x = (r() - .5) * 560, z = -235 + r() * (SHORE + 235); pts.push(x, .05, z); ptb.push(x, z, .5, r()); }
  const points = scanPoints(pts, ptb, false);
  // ---- ground: dark map with thin streets
  const gg = new PlaneGeometry(1100, 640, 1, 1); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, SHORE - 320);
  const ground = new Mesh(gg, new ShaderMaterial({ uniforms: U, vertexShader: GL + 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: GL + /* glsl */`
varying vec3 vW;void main(){vec2 p=vW.xz;float d=distance(vW,cameraPosition);vec2 q=p/${CELL.toFixed(1)};vec2 f=abs(fract(q)-.5),w=fwidth(q);vec2 l=smoothstep(vec2(.5)-.012-w*1.1,vec2(.5),f);float e=grown(p,.5);float ln=max(l.x,l.y);
 vec3 c=vec3(.004,.014,.022)+vec3(.004,.016,.022)*h21(floor(q));float cars=step(.93,h21(vec2(floor(q.x*1.),floor(p.y*.55+uTime*3.*(h11(floor(q.x))-.5)))))*l.x+step(.93,h21(vec2(floor(q.y*1.)+50.,floor(p.x*.55+uTime*3.*(h11(floor(q.y)+9.)-.5)))))*l.y;
 c+=vec3(.02,.30,.40)*ln*(.22+.5*(1.-e))+vec3(1.,.66,.35)*cars*.35*e;float sh=exp(-abs(p.y-${(SHORE - 1.2).toFixed(1)})*1.5);c+=vec3(1.,.74,.45)*sh*.8;c+=uFlash*.02;gl_FragColor=vec4(foggy(c,vW),1.);}` }));
  ground.frustumCulled = false; ground.renderOrder = 1;
  // ---- river, seen at the end
  const wg = new PlaneGeometry(1100, 420, 1, 1); wg.rotateX(-Math.PI / 2); wg.translate(0, 0, SHORE + 210);
  const water = new Mesh(wg, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: GL + 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: GL + /* glsl */`
varying vec3 vW;float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){float d=distance(vW,cameraPosition);vec2 p=vW.xz;float r=n2(vec2(p.x*.16,p.y*1.5+uTime*.9))+.5*n2(vec2(p.x*.4+uTime*.3,p.y*3.4-uTime*1.3));r/=1.5;float k=smoothstep(.36,.66,r);vec3 c=vec3(.004,.020,.032)+vec3(.02,.10,.14)*k*.35;float sp=smoothstep(.80,.95,r)*sat(1.-d/170.);c+=vec3(.10,.42,.52)*sp*.5+uFlash*(.03+.18*k);if(uDay>.01){float dz=max(1.,cameraPosition.z-p.y),cx=cameraPosition.x+dz*SUNX,w=2.2+dz*.085,sun=exp(-sq((p.x-cx)/w));vec3 dc=mix(vec3(.010,.095,.155),vec3(.10,.34,.44),k*.85);dc=mix(dc,vec3(1.02,.36,.13),smoothstep(6.,150.,d)*(.45+.35*k));dc=mix(dc,vec3(1.3,.48,.12),sun*(.10+.46*k));dc+=vec3(2.8,1.5,.45)*smoothstep(.60,.80,r)*sun;c=mix(c,dc,uDay);}float a=mix(.52,.93,k);a=mix(a,1.,sat(d/420.));a=mix(a,mix(.78,.97,k),uDay*(1.-sat(d/300.)));gl_FragColor=vec4(foggy(c,vW),a);}` }));
  water.frustumCulled = false; water.renderOrder = 2;
  // ---- sky
  const sky = new Mesh(new SphereGeometry(900, 24, 16), new ShaderMaterial({ uniforms: U, side: BackSide, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: GL + /* glsl */`
varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=fogC(d);float h=d.y;c=mix(c,vec3(.004,.016,.036),smoothstep(.10,.75,h));vec2 a=vec2(atan(d.z,d.x),h);float nb=sin(a.x*3.+h*5.)*sin(a.x*2.-h*3.+1.);c+=vec3(.05,.02,.10)*sat(nb)*smoothstep(.05,.4,h)*(1.-smoothstep(.5,1.,h));
 vec2 q=vec2(a.x*46./max(.2,sqrt(1.-h*h)*.0+1.),h*46.);vec2 id=floor(q);float s=h21(id);vec2 o=vec2(h21(id+7.),h21(id+19.))*.7+.15;float st=smoothstep(.10,.0,length(fract(q)-o))*step(.80,s);c+=vec3(.75,.92,1.)*st*(.35+.65*h11(s*99.))*(.7+.3*sin(uTime*2.+s*80.))*smoothstep(.04,.25,h);c+=uFlash*.05*smoothstep(.7,.0,h);
 if(uDay>.005){float u=uDay;vec3 dc=mix(vec3(1.10,.27,.065),vec3(1.02,.40,.16),smoothstep(.0,.15,h));dc=mix(dc,vec3(.80,.47,.42),smoothstep(.11,.27,h));dc=mix(dc,vec3(.27,.45,.60),smoothstep(.22,.41,h));dc=mix(dc,vec3(.035,.19,.46),smoothstep(.34,.70,h));
  vec3 sd=sunDir();float m=max(0.,dot(d,sd)),an=atan(d.x-sd.x,d.y-sd.y);float ray=.5+.5*sin(an*11.+uTime*.12)*sin(an*7.-uTime*.08);dc+=vec3(1.0,.34,.06)*pow(m,14.)*.30+vec3(1.5,.62,.14)*pow(m,130.)*.70+vec3(1.0,.50,.18)*ray*pow(m,9.)*.20;dc=mix(dc,vec3(5.0,3.5,1.6),smoothstep(.99868,.99902,m));
  vec2 cp=d.xz/(max(h,.0)+.16)*1.05+vec2(uTime*.014,0.);float n=0.,am=.5,n1=0.;for(int i=0;i<4;i++){vec2 ip=floor(cp),fp=fract(cp);fp=fp*fp*(3.-2.*fp);n+=am*mix(mix(h21(ip),h21(ip+vec2(1,0)),fp.x),mix(h21(ip+vec2(0,1)),h21(ip+vec2(1,1)),fp.x),fp.y);if(i==1)n1=n;cp=cp*vec2(1.86,2.10)+7.;am*=.5;}
  float cl=smoothstep(.46,.74,n)*smoothstep(.10,.22,h);vec3 cc=mix(vec3(1.10,.36,.20),vec3(1.0,.74,.66),smoothstep(.18,.46,h));cc=mix(cc,vec3(.40,.34,.48),smoothstep(.62,.90,n)*.5);dc=mix(dc,cc,cl*.72);
  // the morning grows from the horizon upwards
  float g=smoothstep(0.,1.,u*2.2-h*mix(1.25,1.75,uGold));c=mix(c,dc,sat(g)*smoothstep(0.,.22,u));}
 gl_FragColor=vec4(c,1.);}` }));
  sky.frustumCulled = false; sky.renderOrder = 2;
  return { city, mirror, points, ground, water, sky, boxes: A.length / 4, dots: pts.length / 3 };
}
