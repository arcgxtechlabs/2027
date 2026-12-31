import { Vector3, Color, Vector4 } from 'three';
// values shared by every shader
export const U = {
  uTime: { value: 0 }, uFocus: { value: new Vector3() }, uR: { value: 0 }, uFogD: { value: .0085 }, uFogC: { value: new Color(.006, .036, .062) }, uHaze: { value: new Color(.02, .13, .19) },
  uFlash: { value: new Color(0, 0, 0) }, uS: { value: 0 }, uPx: { value: 2 }, uBeat: { value: 0 }, uLit: { value: new Vector4(0, 0, 0, 0) }, uRide: { value: 1 }, uDim: { value: 1 }, uGnd: { value: 1 }, uBend: { value: new Vector3() }, uZ0: { value: 0 }, uBk: { value: 330 }, uMe: { value: new Vector3() }, uV: { value: 0 }, uDay: { value: 0 }, uWa: { value: new Vector4(1e4, 0, 0, 0) }, uGold: { value: 0 },
};
export const GL = /* glsl */`
precision highp float;
uniform float uTime,uR,uFogD,uS,uBeat,uPx,uRide,uDim,uGnd,uZ0,uBk,uV,uDay;uniform vec3 uBend,uMe,uFocus,uFogC,uHaze,uFlash;uniform vec4 uLit,uWa;uniform float uGold;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
#define SUNX .150
/* where the sun stands on the first morning */
vec3 sunDir(){return normalize(vec3(SUNX,mix(-.12,.122,uDay)+uGold*.075,-1.));}
float fogK(float d){float q=d*uFogD;return 1.-exp(-q*q);}
vec3 fogC(vec3 dir){return mix(uHaze,uFogC,smoothstep(-.02,.30,dir.y));}
vec3 foggy(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);vec3 f=fogC(v/d);if(uDay>.01){float m=max(0.,dot(v/d,sunDir()));f+=vec3(1.0,.36,.07)*pow(m,18.)*.42*uDay;}return mix(c,f,fogK(d));}
/* the street bends softly in the distance */
vec3 bend(vec3 p){float d=max(0.,uZ0-p.z);d*=d;p.x+=uBend.x*d;p.y-=uBend.y*d;return p;}
/* night and day at one place: the change runs over the city like a wave. uWa: how far the wave is, before, after, light of its edge */
float dayAt(vec2 p){float d=distance(p,uMe.xz);return mix(uWa.z,uWa.y,smoothstep(uWa.x-5.,uWa.x+5.,d));}
float waveAt(vec2 p){return uWa.w*exp(-sq((distance(p,uMe.xz)-uWa.x)*.22));}
/* the street repeats without an end */
float wrapZ(float z){float lo=uZ0+uBk-660.;return lo+mod(z-lo,660.);}
/* how far a place has grown: 0 only points, 1 solid */
float grown(vec2 c,float seed){float d=distance(c,uFocus.xz);return sat((uR-d)/30.+(seed-.5)*.55);}
`;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, u) => a + (b - a) * u;
export const ss = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const ease = (u) => { u = clamp(u); return u >= 1 ? 1 : u * u * u * (u * (6 * u - 15) + 10); };
export const outBack = (u) => { u = clamp(u) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
export const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** soft follow without overshoot */
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const CY = '#12c2e0', ICE = '#a7f0ff', CORAL = '#ff6b5e', WARM = '#ffd9a0';
