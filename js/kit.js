// Rakennussarja: palatsit, katot, pylväät, kupolit, ihmiset ja esineet korkealla polygonimäärällä.
import { THREE, E, rng, cv, layered } from './engine.js';
const V2 = THREE.Vector2, V3 = THREE.Vector3, PI = Math.PI;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function gridGeo(nu, nv, f, color) { // parametrinen pinta f(u,v,out)
  const P = [], C = [], U = [], I = [], o = new V3(), c = new THREE.Color();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, o); P.push(o.x, o.y, o.z); U.push(i / nu, j / nv); if (color) { color(i / nu, j / nv, c); C.push(c.r, c.g, c.b); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; I.push(a, b, e, a, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const lathe = (pts, seg = 48) => { const g = new THREE.LatheGeometry(pts.map(p => new V2(p[0], p[1])), seg); return g; };
export function smoothPts(a, n = 24) { return new THREE.SplineCurve(a.map(p => new V2(...p))).getPoints(n).map(p => [Math.max(p.x, 0), p.y]); }

// Listoitus kiertää suorakaiteen
export const CORNICE = [[0, 0], [.05, .02], [.06, .08], [.12, .1], [.16, .15], [.2, .23], [.3, .27], [.42, .28], [.42, .36], [.46, .38], [.52, .46], [.52, .5], [0, .54]];
export const STRING = [[0, 0], [.05, .01], [.08, .05], [.1, .08], [.1, .13], [.13, .15], [.13, .18], [0, .2]];
export function mould(b, w, d, y, prof, mat, s = 1, o = {}) {
  const P = [], N = [], U = [], I = [], hw = w / 2, hd = d / 2, sides = [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]];
  for (const [ax, az, bx, bz] of sides) for (let i = 0; i < prof.length - 1; i++) {
    const p = prof[i], q = prof[i + 1], c = [[ax, az, p], [bx, bz, p], [bx, bz, q], [ax, az, q]].map(([sx, sz, r]) => new V3(sx * (hw + r[0] * s), y + r[1] * s, sz * (hd + r[0] * s)));
    const n = c[1].clone().sub(c[0]).cross(c[3].clone().sub(c[0])).normalize(), k = P.length / 3; for (const v of c) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(0, 0); } I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); b.add(g, mat, 0, 0, 0, o);
}

function opening(x, y, w, h, arch) { // aukon muoto: suora, pyörökaari tai goottilainen
  const s = new THREE.Path(), a = x - w / 2, c = x + w / 2, sp = y + h;
  s.moveTo(a, y); s.lineTo(c, y); s.lineTo(c, sp);
  if (arch === 1) s.absarc(x, sp, w / 2, 0, PI, false);
  else if (arch === 2) { s.bezierCurveTo(c, sp + w * .45, x + w * .12, sp + w * .55, x, sp + w * .95); s.bezierCurveTo(x - w * .12, sp + w * .55, a, sp + w * .45, a, sp); }
  else s.lineTo(a, sp);
  s.lineTo(a, y); return s;
}
function shapeOf(p) { const s = new THREE.Shape(); s.curves = p.curves; s.currentPoint = p.currentPoint; return s; }
const extr = (s, d, cs = 14) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: cs });

export function panel(b, w, h, t, ops, mat, o = {}) { // seinä, jossa on oikeat aukot; etupinta z=0
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const p of ops) s.holes.push(opening(p.x, p.y, p.w, p.h, p.a));
  b.add(extr(s, t), mat, 0, 0, -t, o);
}
export function windowTrim(b, p, st, r) {
  const f = p.f ?? .16, ho = new THREE.Shape(); const out = opening(p.x, p.y - (p.door ? 0 : f * .2), p.w + f * 2, p.h + f * .2, p.a); const S = shapeOf(out); S.holes.push(opening(p.x, p.y, p.w, p.h, p.a));
  b.add(extr(S, .11), st.trim, 0, 0, -.02, { color: st.trimC });
  const S2 = shapeOf(opening(p.x, p.y, p.w + f * 1.1, p.h, p.a)); S2.holes.push(opening(p.x, p.y, p.w, p.h, p.a)); b.add(extr(S2, .05), st.trim, 0, 0, .08, { color: st.trimC });
  const topH = p.h + (p.a === 1 ? p.w / 2 : p.a === 2 ? p.w * .95 : 0);
  if (!p.door) { b.add(box(p.w + f * 2.6, .1, .3), st.trim, p.x, p.y - .08, .08, { color: st.trimC }); b.add(box(p.w + f * 2.2, .08, .2), st.trim, p.x, p.y - .17, .05, { color: st.trimC }); }
  if (p.ped) { b.add(box(p.w + f * 3, .1, .28), st.trim, p.x, p.y + topH + .22, .08, { color: st.trimC }); if (p.ped === 2) { const T = new THREE.Shape(); const k = p.w / 2 + f * 1.5; T.moveTo(-k, 0); T.lineTo(k, 0); T.lineTo(0, k * .5); b.add(extr(T, .2), st.trim, p.x, p.y + topH + .27, 0, { color: st.trimC }); } }
  const gm = p.door ? 'wood' : (p.lit ?? r() < st.lit) ? 'lit' : 'glass'; const G = new THREE.PlaneGeometry(p.w, topH); b.add(G, gm, p.x, p.y + topH / 2, -.26, { uv: gm === 'wood' ? 'box' : 'keep', ux: Math.max(1, Math.round(p.w * .7)), uy: Math.max(1, Math.round(topH * .7)), color: st.doorC ?? 0x8a6a4a });
  if (p.door) { for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { b.add(box(p.w * .36, topH * .17, .05), 'wood', p.x + (i - .5) * p.w * .48, p.y + topH * (.14 + j * .21), -.23, { color: 0x7a5636 }); for (const q of [-1, 1]) b.add(new THREE.SphereGeometry(.03, 10, 8), 'iron', p.x + (i - .5) * p.w * .48 + q * p.w * .15, p.y + topH * (.14 + j * .21), -.2); } b.add(new THREE.TorusGeometry(.09, .016, 8, 24), 'iron', p.x + .18, p.y + 1.15, -.18); }
  else { b.add(box(.06, topH, .06), 'wood', p.x, p.y + topH / 2, -.22, { color: 0x5b4028 }); b.add(box(p.w, .06, .06), 'wood', p.x, p.y + p.h * .62, -.22, { color: 0x5b4028 }); }
  if (p.shut) for (const q of [-1, 1]) { const an = .25 + r() * .5; b.at(p.x + q * (p.w / 2 + .04), p.y, .1, q * -an, () => { b.add(box(p.w * .5, p.h, .045), 'wood', q * p.w * .25, p.h / 2, 0, { color: st.shutC }); for (let k = 0; k < Math.floor(p.h / .13); k++) b.add(box(p.w * .4, .03, .07), 'wood', q * p.w * .25, .1 + k * .13, .01, { color: st.shutC, rx: .5 }); }); }
}

// Kourutiilikatto: oikeat tiilirivit ja sävyvaihtelu tiileittäin
export function tileSlope(b, eL, eR, rL, rR, { flat = false, mat = 'terra', color = 0xffffff, r = Math.random, tw = .26, th = .44 } = {}) {
  const A = new V3(...eL), B = new V3(...eR), C = new V3(...rL), D = new V3(...rR), ux = B.clone().sub(A), W = ux.length(); ux.normalize();
  const mid = C.clone().add(D).multiplyScalar(.5).sub(A.clone().add(B).multiplyScalar(.5)), up = mid.clone().addScaledVector(ux, -mid.dot(ux)), L = up.length(); up.normalize(); const nn = ux.clone().cross(up).normalize();
  const c0 = C.clone().sub(A).dot(ux), d0 = D.clone().sub(A).dot(ux), rows = Math.ceil(L / th), P = [], Co = [], U = [], I = [], sg = flat ? 2 : 7, base = new THREE.Color(color), c = new THREE.Color(), p = new V3();
  for (let j = 0; j < rows; j++) {
    const v0 = j / rows, v1 = Math.min(1, (j + 1.12) / rows), x0 = c0 * v0, x1 = W + (d0 - W) * v0, nt = Math.max(1, Math.floor((x1 - x0) / tw)), w = (x1 - x0) / nt;
    for (let i = 0; i < nt; i++) {
      const k = P.length / 3, sh = .68 + r() * .5, jit = (r() - .5) * .03; c.copy(base).multiplyScalar(sh); c.g *= .94 + r() * .1; c.b *= .85 + r() * .25; const odd = flat && j % 2 ? .5 : 0;
      for (let q = 0; q <= sg; q++) for (let e = 0; e < 2; e++) {
        const u = q / sg, hgt = flat ? .015 : u < .62 ? Math.sin(u / .62 * PI) * .085 : -Math.sin((u - .62) / .38 * PI) * .03, x = x0 + Math.min(nt, (i + u + odd)) * w + jit * 0;
        p.copy(A).addScaledVector(ux, x).addScaledVector(up, (e ? v1 : v0) * L + (e ? 0 : jit)).addScaledVector(nn, hgt + (e ? 0 : flat ? .035 : .05) + .02); P.push(p.x, p.y, p.z); U.push(0, 0); Co.push(c.r, c.g, c.b);
      }
      for (let q = 0; q < sg; q++) { const a = k + q * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); }
      // tiilen etureuna
      const f = P.length / 3; for (let q = 0; q <= sg; q++) for (let e = 0; e < 2; e++) { const s = (k + q * 2) * 3; p.set(P[s], P[s + 1], P[s + 2]).addScaledVector(nn, e ? 0 : -.055); P.push(p.x, p.y, p.z); U.push(0, 0); Co.push(c.r * .6, c.g * .6, c.b * .6); }
      for (let q = 0; q < sg; q++) { const a = f + q * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Co, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(g, mat);
}
function ridge(b, a, c, color, rad = .13) { const A = new V3(...a), D = new V3(...c).sub(A), L = D.length(), n = Math.ceil(L / .45), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q); for (let i = 0; i < n; i++) { const p = A.clone().addScaledVector(D, (i + .5) / n); b.add(new THREE.CylinderGeometry(rad, rad * 1.18, L / n * 1.15, 10), 'terra', p.x, p.y + .03, p.z, { rx: e.x, ry: e.y, rz: e.z, color }); } }
export function hipRoof(b, w, d, y, h, o = {}) {
  const W = w / 2 + .55, D = d / 2 + .55, k = w >= d ? [Math.max(0, W - D), 0] : [0, Math.max(0, D - W)], R = [-k[0], y + h, -k[1]], S = [k[0], y + h, k[1]], a = [-W, y, D], c = [W, y, D], e = [W, y, -D], f = [-W, y, -D];
  if (w >= d) { tileSlope(b, a, c, R, S, o); tileSlope(b, e, f, S, R, o); tileSlope(b, c, e, S, S, o); tileSlope(b, f, a, R, R, o); ridge(b, a, R, o.color); ridge(b, f, R, o.color); ridge(b, c, S, o.color); ridge(b, e, S, o.color); }
  else { tileSlope(b, a, c, S, S, o); tileSlope(b, e, f, R, R, o); tileSlope(b, c, e, S, R, o); tileSlope(b, f, a, R, S, o); ridge(b, a, S, o.color); ridge(b, c, S, o.color); ridge(b, e, R, o.color); ridge(b, f, R, o.color); }
  if (k[0] + k[1] > .1) ridge(b, R, S, o.color); b.add(box(w + 1, .12, d + 1), 'beam', 0, y - .02, 0);
}
export function gableRoof(b, w, d, y, h, o = {}) { // harja z-suunnassa, pääty +z
  const W = w / 2 + .5, D = d / 2 + .45, dy = h * .5 / (w / 2); tileSlope(b, [W, y - dy, D], [W, y - dy, -D], [0, y + h, D], [0, y + h, -D], { flat: true, ...o }); tileSlope(b, [-W, y - dy, -D], [-W, y - dy, D], [0, y + h, -D], [0, y + h, D], { flat: true, ...o }); ridge(b, [0, y + h, -D], [0, y + h, D], o.color, .15);
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); b.add(extr(s, d), o.wall || 'plaster', 0, y, -d / 2, { color: o.wallC });
  for (const q of [-1, 1]) { const L = Math.hypot(W, h + dy); for (const z of [D, -D]) b.add(box(.16, L, .1), 'beam', q * W / 2, y + h / 2 - dy / 2, z, { rz: q * Math.atan2(W, h + dy) }); }
}

// Renessanssipalatsi
export function palazzo(b, C, { x, z, w, d, rot = 0, floors = 3, fh = 4.2, gh = 4.8, wall = 'plaster', ground = 'ashlar', color = 0xffffff, groundC = 0xffffff, trim = 'ashlar', trimC = 0xd8c8ae, arch = 1, lit = .12, shut = .5, shutC = 0x4c5a44, roof = 'hip', roofC = 0xffffff, bay = 3.1, seed = 1, door = true, winW = 1.15, sides = true, ped = 0, roofH, solid = true, topArch }) {
  const r = rng(seed), H = gh + (floors - 1) * fh, st = { trim, trimC, lit, shutC, doorC: 0x70492c }; b.off = r();
  b.push(x, 0, z, rot);
  b.add(box(w - .7, H, d - .7), 'dark', 0, H / 2, 0);
  const face = (W, main) => {
    const n = Math.max(1, Math.round((W - 1) / bay)), g = (W) / n; let y = 0;
    for (let f = 0; f < floors; f++) {
      const h = f ? fh : gh, ops = []; const a = f === floors - 1 && topArch != null ? topArch : arch;
      for (let i = 0; i < n; i++) { const X = -W / 2 + g * (i + .5), mid = main && f === 0 && door && i === (n >> 1); if (mid) ops.push({ x: X, y: 0.02, w: 1.7, h: 2.5, a: 1, door: true, f: .3 }); else if (f === 0) { if (r() < .75) ops.push({ x: X, y: 1.7, w: winW * .8, h: 1.1, a: arch === 2 ? 2 : 0, f: .15 }); } else ops.push({ x: X, y: .85, w: winW, h: h * .43, a, f: .17, ped: a === 0 ? ped : 0, shut: a === 0 && r() < shut }); }
      b.at(0, y, 0, 0, () => { panel(b, W, h, .32, ops, f ? wall : ground, { color: f ? color : groundC }); for (const p of ops) windowTrim(b, p, st, r); }); y += h;
    }
  };
  b.at(0, 0, d / 2, 0, () => face(w, true)); if (sides) { b.at(w / 2, 0, 0, PI / 2, () => face(d, false)); b.at(-w / 2, 0, 0, -PI / 2, () => face(d, false)); } else for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * PI / 2, () => panel(b, d, H, .3, [], wall, { color })); b.at(0, 0, -d / 2, PI, () => panel(b, w, H, .3, [], wall, { color }));
  mould(b, w, d, 0, [[.12, 0], [.12, .5], [.05, .6], [0, .62]], ground, 1, { color: groundC }); let y = gh; for (let f = 1; f < floors; f++) { mould(b, w, d, y - .1, STRING, trim, 1.2, { color: trimC }); y += fh; }
  if (ground === 'ashlar') for (const sx of [-1, 1]) for (let q = 0; q < H / .5; q++) b.add(box(q % 2 ? .75 : .5, .46, .1), 'ashlar', sx * (w / 2 - (q % 2 ? .33 : .2)), .25 + q * .5, d / 2 + .02, { color: trimC });
  mould(b, w, d, H - .15, CORNICE, trim, 1.15, { color: trimC }); for (let i = 0; i < w / .62; i++) b.add(box(.18, .2, .4), trim, -w / 2 + .31 + i * .62, H - .08, d / 2 + .2, { color: trimC });
  const rh = roofH ?? Math.min(w, d) * .22; if (roof === 'hip') hipRoof(b, w, d, H + .42, rh, { color: roofC, r }); else if (roof === 'crenel') crenel(b, w, d, H + .3, trim, trimC);
  if (roof === 'hip') for (let i = 0; i < 2; i++) chimney(b, (r() - .5) * w * .6, H + rh * .3, (r() - .5) * d * .4, r); b.pop();
  if (solid) addBox(C, x, z, w, d, rot);
}
export function chimney(b, x, y, z, r) { b.add(box(.7, 2, .6), 'brick', x, y + 1, z); b.add(box(.9, .14, .8), 'plaster', x, y + 2.05, z); b.add(box(.6, .3, .5), 'terra', x, y + 2.25, z); }
export function crenel(b, w, d, y, mat, color, s = 1.1) { for (const [n, L, rx] of [[0, w, 0], [1, d, PI / 2], [2, w, PI], [3, d, -PI / 2]]) b.at(0, y, 0, rx, () => { const D = (n % 2 ? w : d) / 2, k = Math.floor(L / (s * 1.7)); for (let i = 0; i <= k; i++) { const X = -L / 2 + s / 2 + i * (L - s) / k; b.add(box(s, s * 1.3, .5), mat, X, s * .65, D - .25, { color }); b.add(box(s + .16, .14, .66), mat, X, s * 1.3, D - .25, { color }); } b.add(box(L, .6, .45), mat, 0, .2, D - .24, { color }); }); }
export function addBox(C, x, z, w, d, rot = 0) { const q = Math.abs(Math.sin(rot)) > .5; const W = q ? d : w, D = q ? w : d; C.push([x - W / 2 - .35, z - D / 2 - .35, x + W / 2 + .35, z + D / 2 + .35]); }

// Korinttilainen pylväs
export function column(b, x, y, z, h, r, mat = 'marble', { color = 0xffffff, flute = false, cap = 'cor' } = {}) {
  b.push(x, y, z); b.add(box(r * 2.9, r * .5, r * 2.9), mat, 0, r * .25, 0, { color });
  const bs = [[r * 1.4, .5], [r * 1.45, .62], [r * 1.42, .78], [r * 1.25, .86], [r * 1.12, .9], [r * 1.1, 1.0], [r * 1.25, 1.06], [r * 1.24, 1.2], [r * 1.05, 1.28], [r, 1.4]].map(p => [p[0], p[1] * r]); b.add(lathe(bs, 48), mat, 0, 0, 0, { color });
  const y0 = r * 1.4, H = h - y0 - (cap === 'cor' ? r * 2.6 : r * 1.2);
  b.add(gridGeo(flute ? 144 : 40, 10, (u, v, o) => { const e = 1 - .16 * Math.pow(v, 1.8), R = r * e * (flute ? 1 - .06 * Math.pow(Math.abs(Math.sin(u * PI * 20)), .7) : 1), a = -u * 2 * PI; o.set(Math.cos(a) * R, y0 + v * H, Math.sin(a) * R); }), mat, 0, 0, 0, { color, uv: 'keep', ux: 2, uy: 2 });
  const t = r * .84, Y = y0 + H; b.add(new THREE.TorusGeometry(t * 1.06, r * .08, 10, 40), mat, 0, Y, 0, { rx: PI / 2, color });
  if (cap === 'cor') {
    b.add(lathe([[t, 0], [t * 1.02, r * .9], [t * 1.15, r * 1.6], [t * 1.6, r * 2.25]], 32), mat, 0, Y, 0, { color });
    const leaf = (hh, out, wd) => gridGeo(6, 10, (u, v, o) => { const k = (u - .5) * 2, W = wd * Math.sin(Math.min(1, v * 1.25 + .25) * PI * .5) * (1 - Math.pow(v, 5)) * (1 + .12 * Math.sin(v * 22)), cu = v > .7 ? (v - .7) / .3 : 0; o.set(k * W, v * hh - cu * cu * hh * .22, out * (.1 + v * v * .6 + cu * .5) - k * k * .1 * wd); });
    for (let i = 0; i < 8; i++) { b.add(leaf(r * 1.15, r * .45, r * .36), mat, Math.sin(i * PI / 4) * t, Y + .02, Math.cos(i * PI / 4) * t, { ry: i * PI / 4, color }); b.add(leaf(r * 1.95, r * .6, r * .34), mat, Math.sin((i + .5) * PI / 4) * t, Y + .02, Math.cos((i + .5) * PI / 4) * t, { ry: (i + .5) * PI / 4, color }); }
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; b.add(new THREE.TorusGeometry(r * .24, r * .1, 8, 20), mat, Math.sin(a) * t * 1.75, Y + r * 2.0, Math.cos(a) * t * 1.75, { ry: a + PI / 2, color }); }
    b.add(box(r * 2.7, r * .32, r * 2.7), mat, 0, Y + r * 2.42, 0, { color });
  } else { b.add(lathe([[t, 0], [t * 1.1, r * .3], [t * 1.35, r * .6], [t * 1.4, r * .75]], 40), mat, 0, Y, 0, { color }); b.add(box(r * 2.5, r * .4, r * 2.5), mat, 0, Y + r * .95, 0, { color }); }
  b.pop();
}
// Kaariholvi (loggia); keskipisteestä leveydelle n*span, etupinta z=0
export function arcade(b, C, { n, span, h, r = .3, depth = 5, mat = 'marble', wall = 'plaster', color = 0xffffff, colC = 0xffffff, a = 1, up = 2, ceil = true, ox = 0, oz = 0, rot = 0 }) {
  const W = n * span, ops = []; for (let i = 0; i < n; i++) ops.push({ x: -W / 2 + span * (i + .5), y: 0, w: span - r * 2.2, h: a === 2 ? .5 : .02, a }); const top = (a === 2 ? .5 + span * .95 : span / 2) + up;
  for (let i = 0; i <= n; i++) { column(b, -W / 2 + i * span, 0, -.25, h, r, mat, { color: colC }); C && C.push(['c', ox + Math.cos(rot) * (-W / 2 + i * span) - Math.sin(rot) * .25, oz - Math.sin(rot) * (-W / 2 + i * span) - Math.cos(rot) * .25, r + .3]); }
  b.at(0, h, 0, 0, () => { const S0 = new THREE.Shape(), w2 = W / 2 + r * 1.3; S0.moveTo(-w2, 0); for (const p of ops) { const l = p.x - p.w / 2, q = p.x + p.w / 2, sp = p.h; S0.lineTo(l, 0); S0.lineTo(l, sp); if (a === 1) S0.absarc(p.x, sp, p.w / 2, PI, 0, true); else { S0.bezierCurveTo(l, sp + p.w * .45, p.x - p.w * .12, sp + p.w * .55, p.x, sp + p.w * .95); S0.bezierCurveTo(p.x + p.w * .12, sp + p.w * .55, q, sp + p.w * .45, q, sp); } S0.lineTo(q, 0); } S0.lineTo(w2, 0); S0.lineTo(w2, top); S0.lineTo(-w2, top); S0.closePath(); b.add(extr(S0, .5, 24), wall, 0, 0, -.5, { color }); for (const p of ops) { const S = shapeOf(opening(p.x, p.y, p.w + .4, p.h, a)); S.holes.push(opening(p.x, p.y, p.w, p.h, a)); b.add(extr(S, .08, 24), 'ashlar', 0, 0, 0, { color: 0xe0d2ba }); } b.at(0, 0, -depth / 2, 0, () => mould(b, W + r * 2.6, depth, top - .5, CORNICE, 'ashlar', 1, { color: 0xe0d2ba })); });
  if (ceil) { b.add(box(W, .25, depth), 'plaster', 0, h + top - .2, -depth / 2, { color }); for (let i = 0; i <= n * 2; i++) b.add(box(.22, .3, depth), 'beam', -W / 2 + i * span / 2, h + top - .45, -depth / 2); } return h + top;
}
// Kahdeksankulmainen suippokupoli ruoteineen ja lyhtyineen
export function dome(b, r, h, { sides = 8, tile = true, rows = 46, cols = 30, ribC = 0xf4eee2, r0 = rng(5), lantern = true } = {}) {
  const prof = t => { const a = t * 1.22; return [r * (1 - (1 - Math.cos(a)) * 1.36), h * Math.sin(a) / Math.sin(1.22)]; };
  for (let s = 0; s < sides; s++) {
    const a0 = s / sides * 2 * PI + PI / sides, a1 = a0 + 2 * PI / sides;
    b.add(gridGeo(cols * 4, rows * 2, (u, v, o) => { const jj = Math.floor(v * rows - 1e-6), fr = v * rows - jj, [R, y] = prof(v), x0 = Math.sin(a0) * R, z0 = Math.cos(a0) * R, x1 = Math.sin(a1) * R, z1 = Math.cos(a1) * R, am = (a0 + a1) / 2, bump = Math.pow(Math.abs(Math.sin(u * cols * PI)), .8) * .14 + (1 - fr) * .1; o.set(x0 + (x1 - x0) * u + Math.sin(am) * bump, y + .04, z0 + (z1 - z0) * u + Math.cos(am) * bump); }, (u, v, c) => { const k = .74 + .4 * Math.abs(Math.sin(Math.floor(u * cols) * 12.9 + Math.floor(v * rows) * 78.2)); c.setRGB(k, k * .97, k * .92); }), tile ? 'terra' : 'marble');
    const R2 = []; for (let i = 0; i <= 40; i++) { const [R, y] = prof(i / 40); R2.push(new V3(Math.sin(a0) * (R + .15), y + .1, Math.cos(a0) * (R + .15))); }
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(R2), 60, r * .036, 10), 'marble', 0, 0, 0, { color: ribC });
  }
  if (lantern) { const [R, y] = prof(1), q = r / 22; b.push(0, y, 0, 0, q); b.add(new THREE.CylinderGeometry(4.6, 5.4, 1.2, 8), 'marble', 0, .3, 0); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; b.add(box(.7, 9, 1.8), 'marble', Math.sin(a) * 3.1, 5, Math.cos(a) * 3.1, { ry: a }); b.add(box(.5, 5, 2.4), 'marble', Math.sin(a) * 4, 3.2, Math.cos(a) * 4, { ry: a }); } b.add(new THREE.CylinderGeometry(2.4, 2.4, 9, 8), 'glass', 0, 5, 0); b.add(new THREE.CylinderGeometry(4.2, 3.7, 1.1, 32), 'marble', 0, 10, 0); b.add(lathe(smoothPts([[3.7, 0], [2.9, 1.6], [1.3, 5], [.35, 8]], 20), 32), 'marble', 0, 10.5, 0); b.add(new THREE.SphereGeometry(1.25, 32, 20), 'gold', 0, 19.4, 0); b.add(box(.2, 3, .2), 'gold', 0, 21.8, 0); b.add(box(1.5, .2, .2), 'gold', 0, 22.3, 0); b.pop(); }
}

// Ristikkotalo (Mainz, Wittenberg)
export function halftimber(b, C, { x, z, w, d, rot = 0, floors = 3, seed = 1, color = 0xf2e6cf, roofC = 0xd0907a, lit = .25, rh, stone = 'stone', solid = true, door = true }) {
  const r = rng(seed), fh = 2.9, gh = 3.3, st = { trim: 'beam', trimC: 0xffffff, lit, shutC: [0x5e2f24, 0x3f5148, 0x67502c][seed % 3] }; b.off = r(); b.push(x, 0, z, rot); let W = w, D = d, y = 0; const jut = .32;
  for (let f = 0; f < floors; f++) {
    const h = f ? fh : gh; if (f) { W += jut * 2; D += jut * 2; }
    b.add(box(W - .6, h, D - .6), 'dark', 0, y + h / 2, 0);
    const wall = f ? 'plaster' : stone; const side = (L, main) => {
      const n = Math.max(2, Math.round(L / 1.9)), g = L / n, ops = []; for (let i = 0; i < n; i++) { const X = -L / 2 + g * (i + .5); if (!f && main && door && i === (n >> 1)) ops.push({ x: X, y: .02, w: 1.25, h: 2, a: 1, door: true, f: .2 }); else if (r() < (f ? .72 : .6)) ops.push({ x: X, y: .95, w: Math.min(1.05, g * .6), h: 1.25, a: 0, f: .09, shut: r() < .55 }); }
      panel(b, L, h, .3, ops, wall, { color: f ? color : 0xffffff }); for (const p of ops) windowTrim(b, p, st, r);
      if (f) { const B = (w, h, x, y, rz = 0) => b.add(box(w, h, .13), 'beam', x, y, .035, { rz, swap: w > h }); B(L + .1, .26, 0, .13); B(L + .1, .24, 0, h - .12); B(L, .16, 0, .86); for (let i = 0; i <= n; i++) B(.2, h, -L / 2 + i * g + (i ? i === n ? -.1 : 0 : .1), h / 2); for (let i = 0; i < n; i++) { const X = -L / 2 + g * (i + .5), wn = ops.some(o => Math.abs(o.x - X) < .1); if (!wn) { const q = r() < .5 ? 1 : -1, a = Math.atan2(g - .2, h - .5); B(.17, Math.hypot(g - .2, h - .5), X, h / 2, a * q); if (r() < .5) B(.17, Math.hypot(g - .2, h - .5), X, h / 2, -a * q); } else { const a = Math.atan2(g - .2, .62); B(.13, Math.hypot(g - .25, .62), X, .5, a); B(.13, Math.hypot(g - .25, .62), X, .5, -a); } } for (let i = 0; i <= L / .62; i++) b.add(box(.2, .24, .5), 'beam', -L / 2 + .1 + i * .62 * (L - .2) / (Math.floor(L / .62) * .62), -.1, -.06); }
    };
    b.at(0, y, D / 2, 0, () => side(W, true)); b.at(W / 2, y, 0, PI / 2, () => side(D)); b.at(-W / 2, y, 0, -PI / 2, () => side(D)); b.at(0, y, -D / 2, PI, () => panel(b, W, h, .3, [], wall, { color: f ? color : 0xffffff })); y += h;
  }
  const H = rh ?? W * .78; gableRoof(b, W, D, y, H, { color: roofC, r, wallC: color });
  b.at(0, y, D / 2, 0, () => { const B = (w, h, x, y, rz = 0) => b.add(box(w, h, .13), 'beam', x, y, .035, { rz, swap: w > h }); const nl = Math.floor(H / 2.3); for (let k = 0; k <= nl; k++) { const yy = k * H / (nl + .6), L = W * (1 - yy / H); B(L, .2, 0, yy + .1); const m = Math.round(L / 1.7); for (let i = 1; i < m; i++) { const X = -L / 2 + i * L / m, hh = Math.min(H / (nl + .6), H - yy - Math.abs(X) * 2 * H / W); if (hh > .3) B(.17, hh, X, yy + hh / 2); } if (k < nl) { const p = { x: 0, y: yy + .55, w: .8, h: 1, a: 0, f: .08 }; b.at(0, 0, .28, 0, () => windowTrim(b, p, { ...st, lit: .5 }, r)); } } });
  chimney(b, W * .22, y + H * .4, -D * .2, r); b.pop(); if (solid) addBox(C, x, z, w + 1, d + 1, rot);
}

// ---------- Luonto ----------
export function foliage(b, x, y, z, n, size, fn, r, color = 0xffffff) {
  const P = [], N = [], U = [], Co = [], I = [], q = new THREE.Quaternion(), e = new THREE.Euler(), a = new V3(), c = new V3(), nn = new V3(), base = new THREE.Color(color);
  for (let i = 0; i < n; i++) { fn(c, nn, i / n); e.set(r() * 6.3, r() * 6.3, r() * 6.3); q.setFromEuler(e); const k = P.length / 3, s = size * (.7 + r() * .6), t = .6 + r() * .6; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.set(u * s, v * s * .8, 0).applyQuaternion(q).add(c); P.push(a.x, a.y, a.z); N.push(nn.x, nn.y, nn.z); U.push(u * .5 + .5, v * .5 + .5); Co.push(base.r * t, base.g * t, base.b * t); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Co, 3)); g.setIndex(I); b.add(g, 'leaf', x, y, z, { uv: 'keep' });
}
export function cypress(b, x, y, z, h, r) { b.add(new THREE.CylinderGeometry(.14, .22, 1.4, 10), 'beam', x, y + .6, z); foliage(b, x, y + .7, z, Math.floor(h * 75), .34, (c, n) => { const t = Math.pow(r(), 1.2), a = r() * 6.28, R = h * .105 * Math.pow(Math.sin(Math.min(1, t * .94 + .1) * PI), .6) * (.8 + r() * .3); c.set(Math.cos(a) * R, t * h, Math.sin(a) * R); n.set(Math.cos(a), .35, Math.sin(a)).normalize(); }, r, 0x6f8a55); }
export function tree(b, x, y, z, h, r, color = 0xc8c878) { b.add(gridGeo(12, 12, (u, v, o) => { const R = .24 * (1.3 - v * .7) + (v < .1 ? .12 * (1 - v * 10) : 0), a = -u * 6.283; o.set(Math.cos(a) * R + Math.sin(v * 3) * .18, v * h * .55, Math.sin(a) * R); }), 'beam', x, y, z); foliage(b, x, y + h * .66, z, 900, .4, (c, n) => { const a = r() * 6.28, u = r() * 2 - 1, k = Math.sqrt(1 - u * u), l = Math.pow(r(), .35), bl = .82 + .18 * Math.sin(a * 3 + u * 4); n.set(k * Math.cos(a), u, k * Math.sin(a)); c.copy(n).multiplyScalar(h * .3 * l * bl); c.y *= .85; }, r, color); }
export function hills(b, { r0 = 190, r1 = 700, h = 55, color = 0x8c8656, seed = 1, flat = .3, gap = null }) {
  b.add(gridGeo(180, 24, (u, v, o) => { const a = -u * 2 * PI, R = r0 + (r1 - r0) * v; let k = Math.sin(a * 3 + seed) * .3 + Math.sin(a * 7 + seed * 2.3) * .22 + Math.sin(a * 13 + seed) * .1 + .55 + Math.sin(a * 31 + v * 9) * .035; if (gap) { let q = Math.abs(((a + gap + PI * 5) % (PI * 2)) - PI); k *= Math.min(1, Math.max(0, (q - .25) * 2)); } o.set(Math.cos(a) * R, Math.pow(Math.sin(Math.min(1, v * 1.15) * PI / 2), 2) * Math.max(0, k) * h - 1.5, Math.sin(a) * R); }, (u, v, c) => { const k = .75 + .35 * Math.sin(u * 90 + Math.sin(v * 20) * 3) * Math.sin(v * 33 + u * 14); c.setRGB(k, k, k * .9); }), 'ground', 0, 0, 0, { color, uv: 'keep', ux: 60, uy: 10 });
}
export function townRing(b, r, { n = 90, r0 = 62, r1 = 170, color = [0xe8d5b0, 0xd9b98c, 0xe6c7a0, 0xcfae85], roofC = 0xffffff, skip = () => false, steep = .25, clear = 0 }) { // taustakaupunki
  for (let i = 0; i < n; i++) { const a = r() * 6.283, R = r0 + Math.pow(r(), .8) * (r1 - r0), x = Math.cos(a) * R, z = Math.sin(a) * R; const w = 9 + r() * 9, d = 8 + r() * 8; if (skip(x, z, Math.max(w, d))) continue; const h = 8 + r() * 9; b.push(x, 0, z, Math.round(a / (PI / 2)) * PI / 2 + (r() - .5) * .3); b.off = r(); b.add(box(w, h, d), 'plaster', 0, h / 2, 0, { color: color[i % color.length] });
    for (const [q, L, D] of [[0, w, d], [1, d, w], [2, w, d], [3, d, w]]) b.at(0, 0, 0, q * PI / 2, () => { for (let f = 0; f < Math.floor(h / 3.4); f++) for (let k = 0; k < Math.floor(L / 2.8); k++) b.add(new THREE.PlaneGeometry(.95, 1.5), r() < .1 ? 'lit' : 'glass', -L / 2 + 1.5 + k * 2.8, 2 + f * 3.4, D / 2 + .03, { uv: 'keep' }); });
    const o = { color: roofC, r, tw: .5, th: .8, flat: true }; if (steep > .4) gableRoof(b, w, d, h, w * steep, o); else hipRoof(b, w, d, h, Math.min(w, d) * steep, o); b.pop(); }
}

// ---------- Esineet ----------
export function frame(b, w, h, k = .16) { // kaiverrettu kultakehys, tason keskipiste origossa
  const pr = [[0, .0], [.0, .07], [.16, .1], [.22, .05], [.4, .06], [.62, .13], [.8, .15], [.95, .1], [1, 0]]; const n = pr.length;
  for (const [L, D, a] of [[w, h, 0], [h, w, PI / 2], [w, h, PI], [h, w, -PI / 2]]) {
    b.add(gridGeo(Math.ceil(L * 40), n - 1, (u, v, o) => { const [q, z] = pr[Math.round(v * (n - 1))], e = q * k, X = (u - .5) * (L + e * 2), or = q > .3 && q < .9 ? .012 * Math.sin(X * 70) * Math.sin(q * 9) : 0; o.set(X, D / 2 + e, z * k / .16 + or); }), 'gold', 0, 0, 0, { rz: a });
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { b.add(new THREE.SphereGeometry(k * .42, 18, 12), 'gold', sx * (w / 2 + k / 2), sy * (h / 2 + k / 2), .08, { sz: .55 }); for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(k * .22, 12, 8), 'gold', sx * (w / 2 + k / 2) + Math.cos(i * PI / 3) * k * .55, sy * (h / 2 + k / 2) + Math.sin(i * PI / 3) * k * .55, .06, { sz: .5 }); }
  b.add(box(w + k, h + k, .05), 'wood', 0, 0, -.04, { color: 0x5a3f28 });
}
export function painting(scene, b, art, { x, y, z, ry = 0, h, w, tilt = 0, framed = true, easel = false, k = .16, glow = .3 }) {
  const t = E.tex['art_' + art], as = t.image.width / t.image.height; if (!w) w = h * as; else if (!h) h = w / as;
  b.push(x, y, z, ry); if (framed) frame(b, w, h, k);
  if (easel) { const q = y + h * .35; for (const s of [-1, 1]) b.add(box(.07, q + h / 2 + .25, .05), 'wood', s * w * .33, -y + (q + h / 2) / 2, -.14, { rz: s * .06, color: 0x7d5a38 }); b.add(box(.06, q + h / 2 + .2, .05), 'wood', 0, -y + (q + h / 2) / 2, -.55, { rx: .3, color: 0x7d5a38 }); b.add(box(w * .95, .07, .2), 'wood', 0, -h / 2 - k - .05, 0, { color: 0x7d5a38 }); } b.pop();
  // Lasitettu maalikerros: pigmentti, kankaan kohokuva ja kiiltävä lakka
  const m = new THREE.MeshPhysicalMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .3 + glow * .3, color: 0x8c8c8c, envMapIntensity: .35, roughness: .6, normalMap: E.tex.cloth_n, normalScale: new V2(.12, .12), clearcoat: .55, clearcoatRoughness: .22, clearcoatNormalMap: E.tex.terra_n, clearcoatNormalScale: new V2(.12, .12) });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x + Math.sin(ry) * .02, y, z + Math.cos(ry) * .02); p.rotation.y = ry; p.receiveShadow = true; scene.add(p); return p;
}
export function barrel(b, x, y, z, s = 1, lay = 0) { b.push(x, y, z, 0, s); b.add(lathe(smoothPts([[0, 0], [.3, 0], [.38, .25], [.41, .48], [.38, .7], [.3, .95], [.27, .93], [0, .92]], 40), 40), 'wood', 0, 0, 0, { uv: 'keep', ux: 2, color: 0x9a7048 }); for (const [h, r] of [[.1, .345], [.3, .395], [.66, .395], [.86, .34]]) b.add(new THREE.CylinderGeometry(r + .008, r + .008, .05, 40, 1, true), 'iron', 0, h, 0); b.pop(); }
export function crate(b, x, y, z, s = 1, ry = 0) { b.push(x, y, z, ry, s); b.add(box(.86, .66, .56), 'wood', 0, .35, 0, { color: 0x9b7850 }); for (const sy of [.06, .35, .64]) for (const sz of [-1, 1]) b.add(box(.94, .13, .04), 'wood', 0, sy, sz * .3, { swap: true, color: 0xb08a5c }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(box(.09, .7, .09), 'wood', sx * .42, .35, sz * .29, { color: 0x8a6840 }); b.pop(); }
export function table(b, w, d, h = .85, color = 0x8a6242) { for (let i = 0; i < 4; i++) b.add(box(w, .06, d / 4 - .008), 'wood', 0, h, -d / 2 + d / 8 + i * d / 4, { swap: true, color }); for (const x of [-1, 1]) { for (const z of [-1, 1]) b.add(lathe(smoothPts([[.05, 0], [.07, .08], [.04, .2], [.075, .45], [.04, .62], [.06, .8]], 24), 20), 'wood', x * (w / 2 - .12), 0, z * (d / 2 - .12), { color, uv: 'keep' }); b.add(box(.07, .07, d - .2), 'wood', x * (w / 2 - .12), .16, 0, { color }); } b.add(box(w - .2, .1, .05), 'wood', 0, h - .1, d / 2 - .1, { swap: true, color }); }
export function book(b, x, y, z, ry, c, s = 1) { b.push(x, y, z, ry, s); b.add(box(.24, .012, .34), 'cloth', 0, .006, 0, { color: c }); b.add(box(.225, .045, .325), 'paper', .004, .034, 0); b.add(box(.24, .012, .34), 'cloth', 0, .062, 0, { color: c }); b.add(box(.012, .066, .34), 'cloth', -.12, .034, 0, { color: c }); for (const q of [-1, 1]) for (const p of [-1, 1]) b.add(new THREE.SphereGeometry(.012, 10, 8), 'gold', q * .09, .07, p * .13); b.pop(); }
export function sheet(b, w, h, curl = .1) { return gridGeo(10, 14, (u, v, o) => o.set((u - .5) * w, (v - .5) * h, Math.sin(v * 3.1) * curl + (u - .5) ** 2 * curl)); }
export function stall(b, C, x, z, ry, color, r, goods = 0) { b.push(x, 0, z, ry); table(b, 2.4, 1, .9); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(new THREE.CylinderGeometry(.045, .05, 2.6, 12), 'wood', sx * 1.25, 1.3, sz * .75, { color: 0x7a5a3a });
  b.add(gridGeo(40, 16, (u, v, o) => { const s = Math.sin(u * PI * 4); o.set((u - .5) * 2.8, 2.62 - v * .5 - Math.abs(s) * .05 * v - Math.sin(v * PI) * .07, -.95 + v * 2.05); }, (u, v, c) => c.set(Math.floor(u * 10) % 2 ? color : 0xf0e2c8)), 'cloth', 0, 0, 0); b.add(gridGeo(60, 4, (u, v, o) => { o.set((u - .5) * 2.8, 2.12 - v * (.22 + .1 * Math.abs(Math.sin(u * PI * 10))), 1.1 + Math.sin(u * 40) * .015); }, (u, v, c) => c.set(Math.floor(u * 10) % 2 ? color : 0xf0e2c8)), 'cloth');
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const X = -1 + i * .48, Z = -.22 + j * .46; if (goods === 0) { b.add(lathe([[.0, 0], [.13, 0], [.19, .1], [.2, .12], [.17, .1], [0, .05]], 28), 'wood', X, .93, Z, { color: 0xa88050 }); const c = [0xd8572a, 0xc9a227, 0x8c2f1f, 0x7d8f3a, 0xd98c2b][i]; for (let k = 0; k < 9; k++) b.add(new THREE.SphereGeometry(.05, 16, 12), 'skin', X + Math.cos(k * 2.4) * .1 * (k > 0), 1.02 + (k > 5 ? .06 : 0), Z + Math.sin(k * 2.4) * .1 * (k > 0), { color: c }); } else if (goods === 1) { for (let k = 0; k < 2 + (r() * 4 | 0); k++) book(b, X, .93 + k * .07, Z, r() * .5 - .2, [0x7a2222, 0x2e4a36, 0x553a22, 0x243a5e][r() * 4 | 0]); } else vase(b, X, .93, Z, .3 + r() * .2, [0x3f8f9a, 0x9a3f4a, 0xd8b45a, 0x5a7ab0, 0x5a9a6a][i]); }
  b.pop(); const q = Math.abs(Math.sin(ry)) > .5; C.push([x - (q ? .8 : 1.5), z - (q ? 1.5 : .8), x + (q ? .8 : 1.5), z + (q ? 1.5 : .8)]); }
export function vase(b, x, y, z, h, color) { b.add(lathe(smoothPts([[.22, 0], [.1, .06], [.06, .15], [.26, .45], [.3, .62], [.1, .85], [.17, 1], [.15, .99], [.08, .84]].map(p => [p[0] * h, p[1] * h]), 36), 36), 'vglass', x, y, z, { color, uv: 'keep' }); }
export function banner(scene, x, y, z, w, h, color, emblem) { // liehuva lippu
  const t = cv(256, 512, (g, W, H) => { g.fillStyle = color[0]; g.fillRect(0, 0, W, H); g.strokeStyle = color[1]; g.lineWidth = 12; g.strokeRect(14, -20, W - 28, H + 4); g.fillStyle = color[1]; g.save(); g.translate(W / 2, H * .42); emblem?.(g); g.restore(); });
  const m = new THREE.MeshPhysicalMaterial({ map: t, side: 2, roughness: .8, sheen: .6, sheenRoughness: .4, normalMap: E.tex.cloth_n, normalScale: new V2(.3, .3) }); m.onBeforeCompile = s => { s.uniforms.uT = E.time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;float fk=(1.-uv.y);transformed.z+=sin(uv.y*7.+uT*2.1+uv.x*2.)*.16*fk;transformed.x+=sin(uv.y*5.+uT*1.3)*.05*fk;`); };
  const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 24, 48), m); me.position.set(x, y, z); me.castShadow = true; scene.add(me); return me;
}
export const EMB = {
  lily: g => { g.beginPath(); g.moveTo(0, -80); g.bezierCurveTo(40, -30, 20, 20, 0, 60); g.bezierCurveTo(-20, 20, -40, -30, 0, -80); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 8, 40); g.bezierCurveTo(s * 20, -20, s * 60, -60, s * 82, -20); g.bezierCurveTo(s * 90, 10, s * 60, 20, s * 62, -2); g.bezierCurveTo(s * 40, 0, s * 30, 30, s * 14, 60); g.fill(); } g.fillRect(-40, 44, 80, 12); },
  cross: g => { g.fillRect(-12, -90, 24, 180); g.fillRect(-65, -40, 130, 24); }, balls: g => { for (let i = 0; i < 6; i++) { const a = i * PI / 3; g.beginPath(); g.arc(Math.sin(a) * 58, -Math.cos(a) * 64, 22, 0, 7); g.fill(); } },
  keys: g => { g.lineWidth = 14; g.strokeStyle = g.fillStyle; for (const s of [-1, 1]) { g.save(); g.rotate(s * .7); g.fillRect(-7, -70, 14, 140); g.beginPath(); g.arc(0, 84, 22, 0, 7); g.stroke(); g.fillRect(0, -70, s * 34, 14); g.fillRect(0, -44, s * 28, 14); g.restore(); } }, star: g => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * PI / 8, R = i % 2 ? 34 : 86; g.lineTo(Math.sin(a) * R, -Math.cos(a) * R); } g.fill(); }, bars: g => { for (let i = -2; i < 3; i++) g.fillRect(-90, i * 50 - 12, 180, 24); }
};
export function bunting(b, a, c, colors, n = 14) { const A = new V3(...a), D = new V3(...c); const P = t => A.clone().lerp(D, t).add(new V3(0, -Math.sin(t * PI) * 1.4, 0)); b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(P)), 30, .02, 6), 'beam'); const ry = -Math.atan2(D.z - A.z, D.x - A.x); for (let i = 1; i < n; i++) { const p = P(i / n); b.add(gridGeo(6, 6, (u, v, o) => o.set((u - .5) * .5 * (1 - v * .9), -v * .6, Math.sin(v * 4 + i) * .08)), 'cloth', p.x, p.y, p.z, { ry, color: colors[i % colors.length] }); } }

const EZ = 1.8;
// ---------- Ihmiset: veistetty pää, laskostuva viitta ----------
export function person({ robe = 0x7a1f1f, under = 0xe8dcc4, hair = 0x3a2616, skin = 0xd8a07c, hat = null, hatC = 0x1c1614, beard = 0, cape = null, collar = null, belt = 0xb08a3a, h = 1.74, seed = 1, wide = 1, veil = null, hold = null, apron = null }) {
  const r = rng(seed * 77 + 5), g = new THREE.Group(), B = new (E.Batch)(), k = h / 1.815, ph = [r() * 6, r() * 6, r() * 6];
  const fold = (a, v) => { const t = Math.pow(1 - v, 1.1); return (Math.pow(Math.abs(Math.sin(a * 4.5 + ph[0] + Math.sin(v * 3 + ph[1]) * .5)), .55) - .5) * .062 * t + Math.sin(a * 13 + ph[2] + v * 4) * .011 * (t + .15) + Math.sin(a * 23 + v * 9) * .004; };
  const shade = (c, base) => (u, v, o) => { const a = u * 6.283, f = fold(a, v); o.copy(c).multiplyScalar(THREE.MathUtils.clamp(.86 + f * 9, .42, 1.15)); };
  const pr = v => { const P = [[0, .36, .33], [.3, .27, .25], [.55, .205, .175], [.64, .19, .155], [.72, .205, .165], [.84, .225, .165], [.92, .215, .145], [.965, .15, .11], [1, .07, .075]]; let i = 0; while (i < P.length - 2 && v > P[i + 1][0]) i++; const t = Math.min(1, (v - P[i][0]) / (P[i + 1][0] - P[i][0])), s = t * t * (3 - 2 * t); return [P[i][1] + (P[i + 1][1] - P[i][1]) * s, P[i][2] + (P[i + 1][2] - P[i][2]) * s]; };
  const RC = new THREE.Color(robe), H = 1.5; const surf = (grow, ga = 0) => (u, v, o) => { const a = -u * 6.283 + PI / 2, [rx, rz] = pr(v), f = fold(-a + PI / 2, v); o.set(Math.cos(a) * (rx * wide + f + grow), v * H + (v < .02 ? Math.sin(a * 9) * .01 : 0), Math.sin(a) * (rz * wide + f + grow)); };
  B.add(gridGeo(120, 44, surf(0), shade(RC)), 'cloth'); const UC = new THREE.Color(under); B.add(lathe([[.082, 0], [.095, .02], [.09, .06], [.075, .065]], 32), 'cloth', 0, H - .035, .012, { color: collar ?? under });
  B.add(gridGeo(90, 8, (u, v, o) => { surf(.012)(u, .615 + v * .035, o); }), 'cloth', 0, 0, 0, { color: belt }); B.add(new THREE.TorusGeometry(.028, .008, 8, 20), 'gold', .02, .945, .185 * wide);
  if (apron) { const AC = new THREE.Color(apron); B.add(gridGeo(40, 40, (u, v, o) => surf(.022)(.5 + (u - .5) * .42 - .0, .14 + v * .5, o), (u, v, c) => c.copy(AC).multiplyScalar(.8 + .25 * Math.sin(u * 17 + v * 5) * (1 - v))), "cloth", 0, 0, 0, { ry: PI }); }
  for (const s of [-1, 1]) { // hihat ja kädet
    const cu = new THREE.CatmullRomCurve3([new V3(s * .165 * wide, 1.37, -.01), new V3(s * .265 * wide, 1.24, .0), new V3(s * .3 * wide, 1.06, .04), new V3(s * .22, .98, .19), new V3(s * .06, 1.03, .285)]), N = 50, F = cu.computeFrenetFrames(N), pt = new V3();
    B.add(gridGeo(26, N, (u, v, o) => { const i = Math.round(v * N), a = u * 6.283; cu.getPointAt(v, pt); const wd = .068 + .055 * Math.pow(v, 2) + .0055 * Math.sin(v * 36 + Math.sin(a) * 1.8) * (1 - v * .6) + Math.sin(a * 5 + v * 9) * .006, dr = Math.pow(v, 3) * .07; o.copy(pt).addScaledVector(F.normals[i], Math.cos(a) * wd).addScaledVector(F.binormals[i], Math.sin(a) * wd); if (o.y < pt.y) o.y -= dr * 1.6; }, (u, v, c) => c.copy(RC).multiplyScalar(.78 + .3 * Math.sin(v * 42 + Math.sin(u * 6.28) * 1.4) * .5 + .08)), 'cloth');
    B.add(new THREE.CylinderGeometry(.036, .042, .1, 20), 'cloth', s * .075, 1.028, .275, { rz: s * 1.15, rx: .3, color: under });
    B.add(new THREE.SphereGeometry(.043, 20, 14), 'skin', s * .03, 1.045 - s * .012, .305, { sx: 1.15, sy: .62, sz: .85, color: skin }); for (let f = 0; f < 4; f++) B.add(new THREE.CapsuleGeometry(.0105, .055, 5, 10), 'skin', -s * .012, 1.052 - s * .012 - f * .015 + .008, .325 - f * .004, { rz: PI / 2 + s * .25, ry: s * .5, color: skin }); }
  if (cape != null) { const CC = new THREE.Color(cape); B.add(gridGeo(90, 34, (u, v, o) => { const a = (u - .5) * 4.5 - PI / 2, V = 1 - v, [rx, rz] = pr(.12 + V * .87), f = fold(a + 1, .1 + V * .9) * 1.4, e = u < .06 || u > .94 ? .02 : 0; o.set(Math.cos(a) * (rx * wide + .05 + f + .03 * v), (.12 + V * .87) * H + .02, Math.sin(a) * (rz * wide + .06 + f + .06 * v) + e); }, (u, v, c) => { const f = fold((u - .5) * 4.5 - PI / 2 + 1, .1 + (1 - v) * .9); c.copy(CC).multiplyScalar(THREE.MathUtils.clamp(.85 + f * 9, .4, 1.2)); }), 'cloth'); }
  if (hold === 'book') book(B, 0, 1.08, .36, .1, 0x5b1f1a, .8); if (hold === 'scroll') { B.add(new THREE.CylinderGeometry(.028, .028, .34, 20), 'paper', 0, 1.09, .345, { rz: PI / 2 }); }
  if (hold === 'coin') { B.add(lathe(smoothPts([[0, 0], [.07, .02], [.085, .08], [.05, .13], [.06, .16]], 20), 24), 'cloth', 0, .95, .34, { color: 0x6b4526 }); for (let i = 0; i < 8; i++) B.add(new THREE.CylinderGeometry(.018, .018, .004, 20), 'gold', Math.cos(i) * .03, 1.1 + i * .003, .34 + Math.sin(i * 2) * .03, { rx: .4 * Math.sin(i) }); }
  B.build(g);
  // pää: skannatun veistoksen muodot, iho ja hiukset väritetty kerroksittain
  const hg = E.geo.head.clone(), c = E.geo.head.attributes.color, n = c.count, col = new Float32Array(n * 3), sk = new THREE.Color(skin), ha = new THREE.Color(hair), t = new THREE.Color(), pa = hg.attributes.position; const chin = -.75 * .051;
  for (let i = 0; i < n; i++) { const m = c.getX(i), ao = c.getY(i), q = c.getZ(i), y = pa.getY(i) / .051, x = pa.getX(i) / .051, z = pa.getZ(i) / .051; t.copy(sk); const ro = Math.exp(-((y - .75) ** 2 * 3 + (Math.abs(x) - 1) ** 2 * 4)) * (z > .8 ? .35 : 0) + (z > 1.9 && y > .4 && y < 1 ? .2 : 0); t.r *= 1 + ro * .12; t.g *= 1 - ro * .45; t.b *= 1 - ro * .45; if (q > .3 && q < .75) { t.setRGB(sk.r * .85, sk.g * .6, sk.b * .56); } if (q >= .75) t.setRGB(.42, .36, .3); const br = Math.exp(-((y - 2.12) ** 2 * 130)) * (Math.abs(x) > .25 && Math.abs(x) < 1.15 && z > 1 ? 1 : 0); t.lerp(ha, br * .65); if (beard) { const bm = THREE.MathUtils.smoothstep(z, -.3, .3) * (1 - THREE.MathUtils.smoothstep(y, .05 + (Math.abs(x) > .75 ? .9 : .28), .25 + (Math.abs(x) > .75 ? .9 : .32))) * (q > .3 ? 0 : 1); t.lerp(ha, bm * .75); } t.lerp(ha, 1 - m); t.multiplyScalar(m > .5 ? .1 + .78 * Math.pow(ao, 1.5) : .08 + .8 * ao * ao); t.toArray(col, i * 3); }
  if (['doctor', 'cap', 'cardinal', 'turban', 'beret'].includes(hat)) { const q = hg.attributes.position = pa.clone(); for (let i = 0; i < n; i++) { const y = q.getY(i), L = 2.7 * .051; if (y > L && c.getX(i) < .5) { q.setY(i, L + (y - L) * .4); const s = 1 - Math.min(.16, (y - L) * 4); q.setX(i, q.getX(i) * s); q.setZ(i, q.getZ(i) * s); } } }
  hg.setAttribute('color', new THREE.BufferAttribute(col, 3)); const head = new THREE.Group(), hm = new THREE.Mesh(hg, E.mats.skin); hm.castShadow = hm.receiveShadow = true; head.add(hm); const hb = new (E.Batch)();
  if (beard > .3) hb.add(gridGeo(40, 24, (u, v, o) => { const a = (u - .5) * 2.9, L = .06 + beard * .16, W = .069 * (1 - v * v * .7), st = Math.sin(u * 60 + v * 5) * .003 + Math.sin(u * 23 + v * 12) * .004; o.set(Math.sin(a) * (W + st), .034 * (1 - Math.cos(a)) * 1.2 - .004 - v * L * (.55 + .45 * Math.cos(a)), .022 + Math.cos(a) * (.073 - v * .022 + st)); }, (u, v, c) => c.copy(ha).multiplyScalar(.7 + .6 * Math.abs(Math.sin(u * 60 + v * 5)))), 'cloth');
  for (const q of [-1, 1]) { hb.add(new THREE.SphereGeometry(.0068, 20, 14), 'lacquer', q * .66 * .051, 1.74 * .051, EZ * .051, { sz: .42, color: 0x3a2414 }); hb.add(new THREE.SphereGeometry(.003, 14, 10), 'lacquer', q * .66 * .051, 1.74 * .051, EZ * .051 + .0024, { sz: .4, color: 0x050302 }); }
  const hy = .128;
  if (hat === 'beret') { hb.add(gridGeo(72, 20, (u, v, o) => { const a = -u * 6.283, R = .115 + Math.sin(Math.min(1, v * 1.2) * PI) * .06 * (v < .8 ? 1 : .9), RR = v > .75 ? R * (1 - (v - .75) / .25) : R; o.set(Math.cos(a) * RR * (1 + .03 * Math.sin(a * 11)), v * .085 + (v > .5 ? .01 : 0) + Math.cos(a) * .012, Math.sin(a) * RR); }), 'cloth', 0, hy + .01, .0, { color: hatC, rz: .1, rx: -.08 }); }
  if (hat === 'cap') hb.add(gridGeo(60, 24, (u, v, o) => { const a = -u * 6.283, R = .126 * Math.cos(v * PI / 2) ** .6; o.set(Math.cos(a) * R, Math.sin(v * PI / 2) * .12 - (Math.sin(a) < 0 ? -Math.sin(a) * .09 * (1 - v) : 0), Math.sin(a) * R * 1.12); }), 'cloth', 0, hy - .01, 0, { color: hatC, rx: -.1 });
  if (hat === 'doctor') { hb.add(new THREE.CylinderGeometry(.125, .128, .07, 40), 'cloth', 0, hy + .03, 0, { color: hatC, sz: 1.1 }); hb.add(gridGeo(40, 40, (u, v, o) => { const x = (u - .5) * .36, z = (v - .5) * .36; o.set(x, .02 + Math.cos(x * 9) * Math.cos(z * 9) * .025, z); }), 'cloth', 0, hy + .06, 0, { color: hatC, ry: .4 }); }
  if (hat === 'cardinal') { hb.add(lathe(smoothPts([[0, .11], [.08, .1], [.115, .05], [.12, .01], [.2, 0], [.29, .012], [.3, .0], [.29, -.004], [.12, -.004]], 40), 56), 'cloth', 0, hy + .015, 0, { color: hatC, rx: -.08 }); for (const s of [-1, 1]) { b2(hb, s, hatC); } }
  if (hat === 'turban') for (let i = 0; i < 5; i++) hb.add(new THREE.TorusGeometry(.112 - i * .012, .032, 14, 48), 'cloth', 0, hy - .005 + i * .024, -.005, { rx: PI / 2 + (i % 2 ? .16 : -.12), ry: i * .2, color: hatC, sy: 1.12 });
  if (veil != null) hb.add(gridGeo(80, 40, (u, v, o) => { const a = PI * 1.5 + (u - .5) * 4.3, R = v < .3 ? .138 * Math.sin(v / .3 * PI / 2) : .138 + (v - .3) * .17 + Math.sin(u * 40 + v * 3) * .008 * v, y = v < .3 ? .255 - (1 - Math.cos(v / .3 * PI / 2)) * .16 : .095 - (v - .3) * .55; o.set(Math.cos(a) * R * .95, y, Math.sin(a) * R + .012); }), 'cloth', 0, 0, 0, { color: veil });
  hb.build(head); head.position.set(0, 1.605, .012); head.rotation.x = .06; g.add(head); g.scale.setScalar(k); g.userData = { head, ph: r() * 6 }; return g;
}
function b2(hb, s, c) { hb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(s * .13, .14, 0), new V3(s * .13, 0, .05), new V3(s * .1, -.16, .13), new V3(s * .07, -.3, .17)]), 24, .006, 8), 'cloth', 0, 0, 0, { color: c }); hb.add(new THREE.ConeGeometry(.02, .07, 14), 'cloth', s * .07, -.33, .17, { color: c }); }

// Gutenbergin tyyppinen puinen kirjapaino. Palauttaa liikkuvat osat.
export function press(b, scene, x, z, ry) {
  b.push(x, 0, z, ry); const W = (w, h, d, X, Y, Z, o = {}) => b.add(box(w, h, d), 'wood', X, Y, Z, { color: 0x7a5434, ...o });
  for (const s of [-1, 1]) { W(.24, 2.5, .3, s * .62, 1.25, 0); W(.3, .16, .9, s * .62, .08, 0); W(.3, .12, .38, s * .62, 2.5, 0); W(.12, 1.7, .14, s * .62, 2.9, -.0, { rz: 0 }); }
  W(1.5, .3, .34, 0, 2.24, 0, { swap: true }); W(1.24, .16, .3, 0, 1.62, 0, { swap: true }); W(1.24, .2, .4, 0, .62, 0, { swap: true }); W(1.5, .14, .42, 0, 2.58, 0, { swap: true });
  W(.12, .1, 2.2, -.3, .8, .4); W(.12, .1, 2.2, .3, .8, .4); for (const s of [-1, 1]) W(.1, .78, .1, s * .3, .39, 1.4); W(.8, .07, 1, 0, .88, .55); b.add(box(.62, .05, .82), 'marble', 0, .94, .55, { color: 0x8a8580 }); b.add(box(.5, .035, .7), 'iron', 0, .98, .55); b.add(new THREE.PlaneGeometry(.44, .62), 'paper', 0, 1.001, .55, { rx: -PI / 2, uv: 'keep' });
  b.push(0, .97, .99); b.add(box(.62, .9, .03), 'wood', 0, .42, .16, { rx: .35, color: 0xa58a62 }); b.add(new THREE.PlaneGeometry(.46, .66), 'paper', 0, .42, .185, { rx: .35, uv: 'keep' }); b.pop();
  b.add(new THREE.CylinderGeometry(.16, .16, .1, 24), 'wood', .95, .97, .35, { color: 0x5a3d28 }); b.pop();
  // ruuvi ja painolevy omana ryhmänään
  const g = new THREE.Group(), B = new (E.Batch)(); B.add(gridGeo(48, 90, (u, v, o) => { const a = -u * 6.283, R = .075 + .02 * Math.sin(v * 60 - a * 1); o.set(Math.cos(a) * R, 1.3 + v * .85, Math.sin(a) * R); }), 'wood', 0, 0, 0, { color: 0xa87c4c, uv: 'keep' }); B.add(box(.3, .16, .3), 'wood', 0, 1.42, 0, { color: 0x8a6038 }); B.add(new THREE.CylinderGeometry(.028, .035, 1.25, 16), 'wood', .6, 1.42, .0, { rz: PI / 2, color: 0x9a744a }); B.add(box(.56, .09, .5), 'wood', 0, 1.2, 0, { color: 0x6d4a2e }); B.build(g); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g;
}
export function typeCase(b, x, z, ry) { b.push(x, 0, z, ry); table(b, 1.5, .8, .8); b.push(0, .98, 0); b.add(box(1.4, .04, .8), 'wood', 0, 0, 0, { rx: .3, color: 0x7e5a3a }); const r = rng(4); for (let i = 0; i <= 12; i++) b.add(box(.015, .06, .8), 'wood', -.7 + i * 1.4 / 12, .045, .012, { rx: .3 }); for (let j = 0; j <= 7; j++) { const z = -.39 + j * .112; b.add(box(1.4, .06, .015), 'wood', 0, .045 - z * .295, z, { rx: .3 }); } for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) for (let k = 0; k < 5; k++) { const z = -.33 + j * .112 + (r() - .5) * .06; b.add(box(.014, .02, .045), 'iron', -.64 + i * 1.4 / 12 + (r() - .5) * .07, .045 - z * .295, z, { ry: r() * 3, rx: .3, color: 0xc8c8c8 }); } b.pop(); b.pop(); }

// Leonardon lentokone
export function glider() {
  const g = new THREE.Group(), B = new (E.Batch)(), spar = (a, c, r = .03) => { const A = new V3(...a), D = new V3(...c), cu = new THREE.LineCurve3(A, D); B.add(new THREE.TubeGeometry(cu, 1, r, 10), 'wood', 0, 0, 0, { color: 0x9c7448 }); };
  for (const s of [-1, 1]) { const W = (u, v, o) => { const X = u * 4.6, ch = 1.5 * (1 - u * .55) + .1; o.set(s * (X + .25), .18 + Math.sin(u * 2.6) * .42 - v * v * .16 + .09 * Math.sin(v * PI), -.5 + v * ch - u * u * .1 + (v > .9 ? .16 * Math.abs(Math.sin(u * PI * 6)) : 0) + u * .5); }; const G = gridGeo(60, 14, W, (u, v, c) => { const k = .82 + .12 * Math.cos(u * PI * 12); const e = u > .82 || v > .86; c.setRGB(k * (e ? .62 : .95), k * (e ? .1 : .76), k * (e ? .06 : .48)); }); B.add(G, 'cloth');
    for (let i = 0; i <= 6; i++) { const P = []; for (let k = 0; k <= 8; k++) { const o = new V3(); W(i / 6, k / 8, o); o.y += .02; P.push(o); } B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 16, .022, 8), 'wood', 0, 0, 0, { color: 0x8c6238 }); } const L = []; for (let k = 0; k <= 10; k++) { const o = new V3(); W(k / 10, 0, o); L.push(o); } B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 40, .045, 10), 'wood', 0, 0, 0, { color: 0x8c6238 }); spar([0, -.5, -.2], [s * 2.8, .55, .1], .008); spar([0, -.5, .4], [s * 2.8, .5, .6], .008); }
  spar([0, .1, -1.4], [0, .1, 2.6], .05); spar([0, .1, -1.0], [0, -.55, -.3]); spar([0, .1, .9], [0, -.55, .3]); spar([-.4, -.55, -.3], [.4, -.55, -.3]); B.add(gridGeo(16, 12, (u, v, o) => o.set((u - .5) * 1.8 * v, .12 + .05 * Math.abs(Math.sin(u * 9)), 1.7 + v * 1.1)), 'cloth', 0, 0, 0, { color: 0xe8d8b0 }); B.build(g); return g;
}
export function gondola(g = new THREE.Group(), color = 0x1a1512) {
  const B = new (E.Batch)(), C = new THREE.Color(color), hull = (gr) => (u, v, o) => { const t = v * 2 - 1, w = .72 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.4)), .75) + .02, a = (u - .5) * PI, sh = .15 + Math.pow(Math.abs(t), 3.2) * (t < 0 ? 1.0 : .75); o.set(Math.sin(a) * (w + gr), -Math.cos(a) * .45 * (1 - Math.abs(t) * .3) + sh + .3 + (Math.abs(u - .5) > .49 ? .03 : 0), t * 4.8); };
  B.add(gridGeo(24, 80, hull(0)), 'lacquer', 0, 0, 0, { color, uv: 'keep' }); B.add(gridGeo(24, 80, hull(-.05)), 'wood', 0, .02, 0, { color: 0x6a4a30, uv: 'keep', uy: 5 });
  for (const s of [-1, 1]) { const P = []; for (let i = 0; i <= 40; i++) { const o = new V3(); hull(0)(s < 0 ? 0 : 1, i / 40, o); P.push(o); } B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 80, .03, 8), 'gold'); }
  B.push(0, 1.25, -4.85); for (let i = 0; i < 6; i++) B.add(box(.03, .07, .3), 'iron', 0, -.1 + i * .11, -.14, { color: 0xffffff }); B.add(box(.03, .9, .1), 'iron', 0, .15, 0, { color: 0xffffff }); B.add(new THREE.CylinderGeometry(.2, .2, .03, 24, 1, false, 0, PI), 'iron', 0, .6, -.02, { rz: PI / 2, color: 0xffffff }); B.pop();
  for (const z of [-1.2, .2, 1.4]) B.add(box(1.25, .06, .32), 'wood', 0, .36, z, { swap: true, color: 0x7a5030 }); B.add(gridGeo(20, 10, (u, v, o) => o.set((u - .5) * 1.1, .42 + .05 * Math.sin(u * PI) * Math.sin(v * PI), .05 + v * .5)), 'cloth', 0, 0, 0, { color: 0x8a1f2a }); B.build(g); return g;
}
export function extraMats() {
  const M = E.mats, P = THREE.MeshPhysicalMaterial; M.vglass = new P({ vertexColors: true, roughness: .07, transmission: 0, transparent: true, opacity: .8, clearcoat: 1, envMapIntensity: 1.8, side: 2, emissive: 0x201008 }); M.lacquer = new P({ vertexColors: true, roughness: .4, clearcoat: 1, clearcoatRoughness: .08, side: 2 });
}
export { box };
