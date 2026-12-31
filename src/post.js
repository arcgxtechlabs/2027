import { WebGLRenderTarget, RGBFormat, UnsignedInt101111Type, HalfFloatType, UnsignedByteType, LinearFilter, ShaderMaterial, Mesh, BufferGeometry, BufferAttribute, OrthographicCamera, Vector2, NoBlending, AdditiveBlending, RGBAFormat } from 'three';
// a light film finish: glow, soft dark corners, a little grain. All blur work is done on small pictures.
const VS = 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r) {
    this.r = r; const e = r.extensions, g0 = r.getContext(), F = 0x8C3A; this.type = UnsignedByteType; this.format = RGBAFormat;
    // small numbers with wide range: half the memory traffic of the usual kind, which matters on phones
    if (e.has('EXT_color_buffer_float')) { const n = g0.getInternalformatParameter(g0.RENDERBUFFER, F, g0.SAMPLES), t = g0.createTexture(), f = g0.createFramebuffer(); g0.bindTexture(g0.TEXTURE_2D, t); g0.texStorage2D(g0.TEXTURE_2D, 1, F, 4, 4); g0.bindFramebuffer(g0.FRAMEBUFFER, f); g0.framebufferTexture2D(g0.FRAMEBUFFER, g0.COLOR_ATTACHMENT0, g0.TEXTURE_2D, t, 0); const ok = g0.checkFramebufferStatus(g0.FRAMEBUFFER) === g0.FRAMEBUFFER_COMPLETE && n && n[0] >= 4 && !/[?&]hdr=16/.test(location.search); g0.bindFramebuffer(g0.FRAMEBUFFER, null); g0.deleteFramebuffer(f); g0.deleteTexture(t); r.resetState(); if (ok) { this.type = UnsignedInt101111Type; this.format = RGBFormat; } else this.type = HalfFloatType; } else if (e.has('EXT_color_buffer_half_float')) this.type = HalfFloatType;
    this.samples = 4; this.bloom = 1; this.edge = .42; const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.q = new Mesh(g); this.q.frustumCulled = false; this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = (fs, u, b) => new ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'precision highp float;varying vec2 vU;' + fs, depthTest: false, depthWrite: false, blending: b || NoBlending });
    this.down = m('uniform sampler2D t;uniform vec2 px;uniform float th;vec3 s(vec2 o){vec3 c=min(texture2D(t,vU+o*px).rgb,vec3(14.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-th)/max(l,1e-4);c/=1.+l*.16;}return c;}void main(){vec3 c=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));gl_FragColor=vec4(c*.25,1.);}', { t: { value: null }, px: { value: new Vector2() }, th: { value: 0 } });
    this.up = m('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vU).rgb*4.;c+=(texture2D(t,vU+px*vec2(1.,0.)).rgb+texture2D(t,vU-px*vec2(1.,0.)).rgb+texture2D(t,vU+px*vec2(0.,1.)).rgb+texture2D(t,vU-px*vec2(0.,1.)).rgb)*2.;c+=texture2D(t,vU+px).rgb+texture2D(t,vU-px).rgb+texture2D(t,vU+px*vec2(1.,-1.)).rgb+texture2D(t,vU+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(c/16.*k,1.);}', { t: { value: null }, px: { value: new Vector2() }, k: { value: 1 } }, AdditiveBlending);
    this.fin = m(/* glsl */`uniform sampler2D t,b;uniform float uBloom,uCA,uWhite,uFade,uTime,uVig,uAsp,uBlur;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=vU-.5;float r2=dot(d*vec2(uAsp,1.)*vec2(1.25,1.),d*vec2(uAsp,1.)*vec2(1.25,1.));vec3 c;float ca=uCA*(.002+r2*.010);
 c.r=texture2D(t,vU-d*ca*2.).r;c.g=texture2D(t,vU).g;c.b=texture2D(t,vU+d*ca*2.).b;
 if(uBlur>.004){float w=smoothstep(.02,.20,r2)*uBlur;vec3 s=c;for(int i=1;i<5;i++)s+=texture2D(t,vU-d*w*float(i)*.030).rgb;c=mix(c,s/5.,smoothstep(.0,.12,w));}
 vec3 g=texture2D(b,vU).rgb;c+=g*uBloom;c*=1.-uVig*smoothstep(.06,.36,r2);c=aces(c*1.02);c=pow(c,vec3(1./2.2));float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;c+=n*.022*(1.-c*.6);c=mix(c,vec3(.93,.99,1.),uWhite);c*=uFade;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, b: { value: null }, uBloom: { value: .9 }, uCA: { value: .6 }, uWhite: { value: 0 }, uFade: { value: 1 }, uTime: { value: 0 }, uVig: { value: .55 }, uAsp: { value: .5 }, uBlur: { value: 0 } });
    this.u = this.fin.uniforms; this.lv = [];
  }
  size(w, h) {
    this.free(); const o = { type: this.type, format: this.format, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false }; this.w = w; this.h = h; this.main = new WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.samples }); let a = w, b = h; this.lv = []; const n = this.bloom ? 5 : 1; for (let i = 0; i < n; i++) { a = Math.max(2, Math.round(a / (i ? 2 : 4))); b = Math.max(2, Math.round(b / (i ? 2 : 4))); this.lv.push(new WebGLRenderTarget(a, b, o)); } this.u.uAsp.value = w / h;
  }
  free() { if (this.main) this.main.dispose(); this.lv.forEach((l) => l.dispose()); }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.q, this.cam); }
  render(scene, cam) {
    const r = this.r, L = this.lv; r.autoClear = true; r.setRenderTarget(this.main); r.render(scene, cam); r.autoClear = false;
    if (this.bloom) { let s = this.main; L.forEach((l, i) => { const u = this.down.uniforms; u.t.value = s.texture; u.px.value.set((i ? .5 : 1) / s.width, (i ? .5 : 1) / s.height); u.th.value = i ? 0 : this.edge; this.pass(this.down, l); s = l; }); for (let i = L.length - 1; i > 0; i--) { const u = this.up.uniforms; u.t.value = L[i].texture; u.px.value.set(1 / L[i].width, 1 / L[i].height); u.k.value = [0, .85, .95, 1.05, 1.1][i]; this.pass(this.up, L[i - 1]); } this.u.b.value = L[0].texture; } else this.u.b.value = L[0].texture;
    this.u.t.value = this.main.texture; this.pass(this.fin, null); r.autoClear = true;
  }
}
