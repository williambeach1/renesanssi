// Moottori: renderöinti, taivas, kerrostetut materiaalit ja geometrian keruu.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE };
export const E = { quality: 1, time: { value: 0 }, tex: {}, mats: {}, geo: {} };

export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function initRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.shadowMap.autoUpdate = false;
  r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.22;
  E.renderer = r;
  E.camera = new THREE.PerspectiveCamera(62, 1, .08, 1400);
  E.scene = new THREE.Scene();
  return r;
}

const TEX = ['plaster', 'stone', 'brick', 'ashlar', 'marble', 'paving', 'cobble', 'terra', 'wood', 'cloth', 'duomo'];
// Mallit ovat base64-muotoista glTF:ää JSON-tiedostossa
async function mesh64(url) { const r = await fetch(url); if (!r.ok) throw new Error(url); const s = atob((await r.json())[0]), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
export async function loadAssets(progress) {
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader(); let done = 0; const jobs = [];
  const an = Math.min(8, E.renderer.capabilities.getMaxAnisotropy());
  const T = (key, url, srgb) => jobs.push(tl.loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; E.tex[key] = t; }));
  for (const n of TEX) { T(n, `assets/${n}_c.jpg`, true); T(n + '_n', `assets/${n}_n.jpg`); }
  T('water_n', 'assets/water_n.jpg'); T('noise', 'assets/noise.png'); T('leaf', 'assets/leaf.png', true);
  for (const n of ['ehtoollinen', 'tuomio', 'aatami', 'venus', 'primavera', 'ateena', 'mona', 'anna', 'hansikas', 'kaana']) T('art_' + n, `assets/art_${n}.jpg`, true);
  for (const n of ['david', 'head']) jobs.push(mesh64(`assets/${n}.json`).then(d => gl.parseAsync(d, '')).then(g => { g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) E.geo[n] = unquant(o); }); }));
  jobs.forEach(j => j.then(() => progress(++done / jobs.length)));
  await Promise.all(jobs); makeMaterials();
}
function unquant(mesh) {
  const g = mesh.geometry, o = new THREE.BufferGeometry(), n = g.attributes.position.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(mesh.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(g.attributes.normal, i).normalize().toArray(q, i * 3); v.fromBufferAttribute(g.attributes.color, i).toArray(c, i * 3); }
  o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); o.setIndex(g.index.clone()); return o;
}

// Kerrostettu materiaali: pohjakuva + suurpiirteinen värivaihtelu + valumajäljet + maalika + jäkälä yläpinnoilla.
export function layered(m, { vary = .3, streak = .4, dirt = .5, moss = .15, rvar = .25 } = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = { value: E.tex.noise };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpL=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwpL=instanceMatrix*wpL;\n#endif\nvWp=(modelMatrix*wpL).xyz;vWn=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform sampler2D uNoise;float lyR;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float wall=1.-abs(vWn.y); vec2 a=vec2(vWp.x+vWp.z,vWp.y+vWp.x*.3-vWp.z*.2);
        vec3 n1=texture2D(uNoise,a*.021).rgb, n2=texture2D(uNoise,vWp.xz*.017+vWp.y*.05).rgb;
        float s1=texture2D(uNoise,vec2((vWp.x-vWp.z)*.16,vWp.y*.012)).b;
        diffuseColor.rgb*=1.+${vary.toFixed(2)}*(n1.r+n2.g-1.)*1.6;
        float st=smoothstep(.52,.86,s1)*wall*${streak.toFixed(2)}; diffuseColor.rgb*=1.-st*vec3(.5,.56,.62);
        float d=(1.-smoothstep(.0,2.2,vWp.y+(n1.b-.5)*2.6))*wall*${dirt.toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.35,.27),d);
        float ms=smoothstep(.55,.8,n2.b)*max(vWn.y,0.)*${moss.toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.13,.055),ms);
        lyR=(n1.g-.5)*${rvar.toFixed(2)}+st*.1; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+lyR,.05,1.);');
  };
  m.customProgramCacheKey = () => 'ly' + [vary, streak, dirt, moss, rvar].join();
  return m;
}
export const SCALE = { plaster: 5, stone: 3.4, brick: 2.2, ashlar: 4.4, marble: 3, paving: 5.2, cobble: 3, terra: 2, wood: 2.2, beam: 1.6, cloth: .5, duomo: 8, gold: 1, iron: 1, dark: 1, wmarble: 3, marblefl: 2.4 };
function makeMaterials() {
  const t = E.tex, S = THREE.MeshStandardMaterial, P = THREE.MeshPhysicalMaterial, M = E.mats, V = { vertexColors: true };
  const std = (n, rough, ns, o = {}, l) => layered(new S({ map: t[n], normalMap: t[n + '_n'], normalScale: new THREE.Vector2(ns, ns), roughness: rough, ...V, ...o }), l);
  M.plaster = std('plaster', .93, .9, {}, { vary: .32, streak: .6, dirt: .65 });
  M.stone = std('stone', .92, 1.3); M.brick = std('brick', .9, 1.2); M.ashlar = std('ashlar', .88, 1.3, {}, { vary: .28, streak: .65, dirt: .6 });
  M.cobble = std('cobble', .74, 1.35, {}, { vary: .5, streak: 0, dirt: 0, moss: .35, rvar: .5 });
  M.paving = std('paving', .66, 1.1, {}, { vary: .4, streak: 0, dirt: 0, moss: .12, rvar: .55 });
  M.terra = std('terra', .86, .7, { side: 2 }, { vary: .4, streak: 0, dirt: 0, moss: .3 });
  M.wood = std('wood', .72, .9, {}, { vary: .3, streak: .1, dirt: .3 }); M.beam = std('wood', .85, 1.2, { color: 0x6b5140 }, { vary: .4, streak: .3, dirt: .3 });
  M.duomo = std('duomo', .55, .8, {}, { vary: .16, streak: .5, dirt: .3, moss: 0 });
  // Marmori: kiillotettu lakkakerros vaimean kiven päällä
  M.marble = layered(new P({ map: t.marble, normalMap: t.marble_n, roughness: .48, clearcoat: .35, clearcoatRoughness: .3, ...V }), { vary: .14, streak: .45, dirt: .25, moss: .05 });
  M.wmarble = layered(new P({ color: 0xf3ebdf, map: t.marble, normalMap: t.marble_n, roughness: .5, clearcoat: .2, clearcoatRoughness: .4, sheen: .3, sheenColor: 0xffc9a0, sheenRoughness: .5, ...V }), { vary: .1, streak: .25, dirt: 0, moss: 0 });
  M.cloth = new P({ map: t.cloth, normalMap: t.cloth_n, normalScale: new THREE.Vector2(.28, .28), roughness: .88, sheen: .7, sheenRoughness: .45, sheenColor: 0x8a6a58, side: 2, ...V });
  M.gold = layered(new P({ color: 0xe0a13c, metalness: 1, roughness: .3, normalMap: t.terra_n, normalScale: new THREE.Vector2(.25, .25), clearcoat: .3, ...V }), { vary: .2, streak: 0, dirt: 0, moss: 0, rvar: .5 });
  M.iron = layered(new S({ color: 0x4a443f, metalness: .85, roughness: .5, normalMap: t.terra_n, normalScale: new THREE.Vector2(.5, .5), ...V }), { vary: .4, streak: 0, dirt: 0, moss: 0, rvar: .5 });
  M.dark = new S({ color: 0x120d0a, roughness: .95 });
  M.skin = new P({ vertexColors: true, roughness: .52, sheen: .35, sheenColor: 0xff7a55, sheenRoughness: .5, normalMap: t.terra_n, normalScale: new THREE.Vector2(.0, .0) });
  M.paper = new S({ map: pageTex(), color: 0xe9dcc2, roughness: .85, side: 2 });
  M.glass = new P({ map: leadTex(), color: 0xffffff, roughness: .16, metalness: .15, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.7 });
  M.lit = new S({ map: leadTex(), emissive: 0xffa24a, emissiveMap: leadTex(1), emissiveIntensity: 2.1, roughness: .3 });
  M.leaf = new S({ map: t.leaf, alphaTest: .4, side: 2, roughness: .75, ...V });
  M.ground = layered(new S({ color: 0x8a7a55, map: t.terra, roughness: 1, side: 2, ...V }), { vary: .5, streak: 0, dirt: 0, moss: 0 });
}
export function cv(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function pageTex() {
  return cv(512, 700, (g, w, h) => {
    g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h); const r = rng(3);
    for (let c = 0; c < 2; c++) for (let l = 0; l < 42; l++) { let x = 58 + c * 208; const y = 60 + l * 13; while (x < 240 + c * 208) { const n = 6 + r() * 22; g.fillStyle = r() > .96 ? '#a3281c' : 'rgba(28,20,14,.88)'; for (let i = 0; i < n; i += 3.4) g.fillRect(x + i, y - (r() > .8 ? 3 : 0), 2.1, 7.5 + (r() > .85 ? 3 : 0)); x += n + 4; } }
    g.fillStyle = '#1c4a9a'; g.fillRect(58, 58, 44, 50); g.fillStyle = '#b3271b'; g.font = '700 44px serif'; g.fillText('G', 65, 98);
    g.strokeStyle = '#b3271b'; g.lineWidth = 2; g.beginPath(); g.moveTo(44, 50); g.bezierCurveTo(26, 200, 60, 300, 36, 480); g.stroke();
  });
}
function leadTex(lit) {
  const t = cv(256, 256, (g, w, h) => { const r = rng(9); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = r(); g.fillStyle = lit ? `rgb(${190 + k * 65},${125 + k * 70},${50 + k * 40})` : `rgb(${26 + k * 34},${32 + k * 36},${34 + k * 34})`; g.fillRect(x * 32, y * 32, 32, 32); } g.strokeStyle = lit ? '#3a1c08' : '#0c0b0a'; g.lineWidth = lit ? 2.5 : 4; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- Geometrian keruu: kaikki osat yhdistetään materiaaleittain ----------
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _m3 = new THREE.Matrix3();
export class Batch {
  constructor() { this.b = {}; this.stack = [new THREE.Matrix4()]; this.off = 0; this.tris = 0; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.stack.push(this.top.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)))); }
  pop() { this.stack.pop(); }
  at(x, y, z, ry, f, s) { this.push(x, y, z, ry, s); f(); this.pop(); }
  add(geo, mat, x = 0, y = 0, z = 0, o = {}) {
    const g = geo, p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, vc = g.attributes.color, n = p.count;
    _m.compose(_v.set(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1));
    const loc = _m.clone(), w = this.top.clone().multiply(loc), N1 = new THREE.Matrix3().getNormalMatrix(loc), N2 = new THREE.Matrix3().getNormalMatrix(w);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), sc = 1 / (o.scale || SCALE[mat] || 1), col = new THREE.Color(o.color ?? 0xffffff), off = o.off ?? this.off;
    for (let i = 0; i < n; i++) {
      _v.fromBufferAttribute(p, i); const l = _v.clone().applyMatrix4(loc); _v.applyMatrix4(w).toArray(P, i * 3);
      _n.fromBufferAttribute(nn, i); const a = _n.clone().applyMatrix3(N1); _n.applyMatrix3(N2).normalize().toArray(N, i * 3);
      if (o.uv === 'keep') { U[i * 2] = uv.getX(i) * (o.ux || 1); U[i * 2 + 1] = uv.getY(i) * (o.uy || 1); }
      else { const ax = Math.abs(a.x), ay = Math.abs(a.y), az = Math.abs(a.z); let u, v; if (ay > ax && ay > az) { u = l.x; v = -l.z; } else if (ax > az) { u = -l.z * Math.sign(a.x); v = l.y; } else { u = l.x * Math.sign(a.z); v = l.y; } if (o.swap) [u, v] = [v, u]; U[i * 2] = u * sc + off; U[i * 2 + 1] = v * sc + (o.offv || 0); }
      const cc = vc ? [vc.getX(i), vc.getY(i), vc.getZ(i)] : [1, 1, 1]; C[i * 3] = col.r * cc[0]; C[i * 3 + 1] = col.g * cc[1]; C[i * 3 + 2] = col.b * cc[2];
    }
    let I; if (g.index) I = g.index.array; else { I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; }
    (this.b[mat] ||= []).push({ P, N, U, C, I, n }); this.tris += I.length / 3; return this;
  }
  build(scene) {
    const out = [];
    for (const k in this.b) {
      const L = this.b[k]; let n = 0, m = 0; for (const e of L) { n += e.n; m += e.I.length; }
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), I = new Uint32Array(m); let a = 0, b = 0;
      for (const e of L) { P.set(e.P, a * 3); N.set(e.N, a * 3); U.set(e.U, a * 2); C.set(e.C, a * 3); for (let i = 0; i < e.I.length; i++) I[b + i] = e.I[i] + a; a += e.n; b += e.I.length; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const me = new THREE.Mesh(g, E.mats[k]); me.castShadow = me.receiveShadow = true; if (k === 'leaf') me.receiveShadow = false; scene.add(me); out.push(me);
    } this.b = {}; return out;
  }
}

E.Batch = Batch;

// ---------- Taivas kultaisella hetkellä ----------
export function makeSky(scene, { sun, warm = [1., .52, .2], zenith = [.16, .27, .5], mid = [.62, .5, .5], cloud = .55, seed = 0 }) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uS: { value: sun.clone().normalize() }, uW: { value: new THREE.Vector3(...warm) }, uZ: { value: new THREE.Vector3(...zenith) }, uM: { value: new THREE.Vector3(...mid) }, uC: { value: cloud }, uK: { value: seed } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 uS,uW,uZ,uM;uniform float uC,uK;
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.),c=max(dot(v,uS),0.);
      vec3 k=mix(uM,uZ,pow(smoothstep(0.,.75,y),.65));
      k=mix(k,uW*1.25,exp(-y*7.)*(.35+.65*pow(c*.5+.5,2.5)));
      k+=uW*pow(c,6.)*.45+vec3(1.,.72,.42)*pow(c,48.)*1.4;
      vec2 q=v.xz/(v.y+.14)*1.25+uK;float w=fb(q*.6+fb(q*1.3)*.9);float cl=smoothstep(.62-uC*.25,.9,w+.12*fb(q*4.))*smoothstep(.015,.2,v.y);
      float l=fb((q+uS.xz*.12)*.6+fb(q*1.3)*.9);float lit=clamp((w-l)*4.+.55,0.,1.);
      vec3 cc=mix(vec3(.36,.3,.38),mix(vec3(1.35,.78,.5),uW*2.1,pow(c,3.)),lit);k=mix(k,cc,cl*.85);
      float ci=smoothstep(.5,.85,fb(vec2(q.x*.7+q.y*.4,q.y*3.)))*.35*smoothstep(.1,.4,v.y);k=mix(k,vec3(1.1,.72,.55),ci);
      k+=vec3(1.,.8,.5)*smoothstep(.99955,.9998,dot(v,uS))*40.;
      if(v.y<0.)k=mix(k,vec3(.62,.42,.31),smoothstep(0.,-.08,v.y));
      gl_FragColor=vec4(k,1.);}`
  });
  const s2 = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), mat); s2.add(dome);
  const rt = new THREE.WebGLCubeRenderTarget(E.quality > 0 ? 1024 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 50, rt);
  cc.update(E.renderer, s2); scene.background = rt.texture;
  // Ympäristövalosta jätetään aurinko pois, jotta se ei valaise kahdesti
  mat.fragmentShader = mat.fragmentShader.replace('*40.', '*0.').replace('*1.4;', '*.5;'); mat.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(E.renderer); const env = pm.fromScene(s2, 0, .1, 50); scene.environment = env.texture; pm.dispose(); dome.geometry.dispose();
  return () => { rt.dispose(); env.dispose(); mat.dispose(); };
}

const FinalShader = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector3() }, uT: E.time, uAsp: { value: 1 }, uRays: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec3 uSun;uniform float uT,uAsp,uRays;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
  void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;
   if(uSun.z>0.&&uRays>.5){vec2 dl=(uSun.xy-vUv);float fade=smoothstep(1.3,.0,length(dl*vec2(uAsp,1.)));if(fade>0.){vec2 st=dl/26.;vec2 p=vUv+st*h(vUv);vec3 r=vec3(0.);float w=1.;for(int i=0;i<26;i++){vec3 s=texture2D(tDiffuse,clamp(p,0.,1.)).rgb;r+=max(s-1.15,0.)*w;w*=.955;p+=st;}c+=min(r/26.,vec3(1.6))*vec3(1.,.72,.42)*fade*.5;}
    float g=exp(-length(dl*vec2(uAsp,1.))*2.6);c+=vec3(1.,.5,.2)*g*.07*uSun.z;}
   float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.15);c=max(c,0.);l=dot(c,vec3(.3,.59,.11));c*=clamp(pow(max(l,.0001)/.2,.26),.0,1.7);c*=mix(vec3(.93,.97,1.07),vec3(1.05,1.,.93),smoothstep(0.,.6,l));
   vec2 q=vUv-.5;c*=1.-dot(q,q)*.55;c+=(h(vUv+fract(uT))-.5)*.012*(l+.15);gl_FragColor=vec4(c,1.);}`
};
export function buildComposer() {
  const { renderer: r, scene, camera, quality: q } = E; if (E.composer) E.composer.dispose?.();
  const sz = r.getDrawingBufferSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: q > 0 ? 4 : 0 });
  const c = new EffectComposer(r, rt); c.setPixelRatio(1); c.setSize(sz.x, sz.y); c.addPass(new RenderPass(scene, camera));
  if (q > 1) { const g = new GTAOPass(scene, camera, sz.x, sz.y); g.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 12 }); g.blendIntensity = .9; g._overrideVisibility = function () { this.scene.traverse(o => { if ((o.isPoints || o.isLine || o.isSprite || o.material === E.mats.leaf) && o.visible) { o.visible = false; this._visibilityCache.push(o); } }); }; c.addPass(g); }
  if (q > 0) c.addPass(new UnrealBloomPass(new THREE.Vector2(sz.x / 2, sz.y / 2), .26, .7, 1.05));
  E.final = new ShaderPass(FinalShader); E.final.uniforms.uT = E.time; E.final.uniforms.uRays.value = q > 0 ? 1 : 0; c.addPass(E.final); c.addPass(new OutputPass()); E.composer = c;
}
export function resize(w, h) {
  const pr = Math.min(devicePixelRatio || 1, [.85, 1.25, 1.75][E.quality]) * (E.scaleDown || 1);
  E.renderer.setPixelRatio(pr); E.renderer.setSize(w, h, false); E.camera.aspect = w / h; E.camera.fov = w < h ? 74 : 62; E.camera.updateProjectionMatrix(); buildComposer(); E.final.uniforms.uAsp.value = w / h;
}
export function sunLight(scene, dir, { color = 0xffb67c, power = 6.2, size = 62, center = [0, 0, 0] } = {}) {
  const l = new THREE.DirectionalLight(color, power), d = dir.clone().normalize(); l.position.set(...center).addScaledVector(d, 190); l.target.position.set(...center);
  l.castShadow = true; const m = [2048, 4096, 4096][E.quality]; l.shadow.mapSize.set(m, m); const c = l.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 10; c.far = 420; l.shadow.bias = -.00025; l.shadow.normalBias = .05; l.shadow.radius = 2.2;
  scene.add(l, l.target); E.sun = d; return l;
}
const _p = new THREE.Vector3();
export function render(dt) {
  if (E.skip) { E.time.value += dt; return; }
  E.time.value += dt; const c = E.camera; c.updateMatrixWorld(); _p.copy(c.position).addScaledVector(E.sun, 500).project(c); const f = c.getWorldDirection(new THREE.Vector3()).dot(E.sun);
  E.final.uniforms.uSun.value.set(_p.x * .5 + .5, _p.y * .5 + .5, f > .1 ? Math.min(1, f * 1.6) : 0); E.composer.render(dt);
}
