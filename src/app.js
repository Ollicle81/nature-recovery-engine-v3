import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NRE = window.NRE, d3 = window.d3, DATA = window.__DATA;
const MAP = 125, TF = 4, VN = 250, N1 = VN + 1;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const isMobile = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer:coarse)').matches;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y, s) => vnoise(x, y, s) * .55 + vnoise(x * 2.1, y * 2.1, s + 7) * .3 + vnoise(x * 4.3, y * 4.3, s + 13) * .15;
function blur(a, w, h, r, passes = 2) {
  let src = a, tmp = new Float32Array(a.length);
  for (let p = 0; p < passes; p++) {
    const dst = new Float32Array(a.length), k = 2 * r + 1;
    for (let y = 0; y < h; y++) { let acc = 0; const row = y * w; for (let x = -r; x <= r; x++) acc += src[row + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { tmp[row + x] = acc / k; acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { dst[y * w + x] = acc / k; acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
    src = dst;
  }
  return src;
}
async function unz(b64) { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const txt = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); return JSON.parse(txt); }

/* ---------- palette ---------- */
const GROUND = { 0: ['#e9e2cf', '#ddd5bd'], 1: ['#86ac68', '#76a05b'], 2: ['#5f8a6d', '#53795f'], 3: ['#9ab36e', '#8aa764'], 4: ['#bddb90', '#addb80'], 5: ['#aed27f', '#a0c773'], 6: ['#e3d79e', '#d6cc8f'], 7: ['#ac9d66', '#9d8f5b'], 8: ['#a98fa9', '#9a7f9d'], 9: ['#7e7758', '#706a4e'], 10: ['#9bb98e', '#8cad82'], 11: ['#b6b59a', '#aaa98f'], 12: ['#d9d2c6', '#cdc5b7'], 13: ['#e6dbd6', '#dccfc9'], 14: ['#ecdfbc', '#e2d3ac'] };
const SPC = { 'Plants': '#3E9E57', 'Fungi and lichens': '#B8794D', 'Birds': '#3A87D0', 'Mammals': '#B0673A', 'Amphibians': '#1FA897', 'Reptiles': '#9AAA2A', 'Fish': '#1797BE', 'Insects': '#E0A81E', 'Molluscs': '#B15AA3', 'Other invertebrates': '#7F6FD0', 'Other': '#8E8E8A' };
const WALLS = ['#eee8e4', '#e6dedb', '#e0d6d2', '#e9e3d9', '#e4e3dd'], ROOFS = ['#b9a299', '#a99690', '#96918f', '#a8a09b', '#9aa0a0'];
const BRO = ['#7fae5f', '#6f9f55', '#8bb766', '#5f9150', '#97bd6c'], CON = ['#3f6f58', '#386450', '#497a62'], NEWC = ['#f08a4b', '#e5733a', '#f6a46a', '#d9622d'];

/* ---------- renderer, camera, light ---------- */
const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-96, 96, 60, -60, 1, 1000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .09; controls.minZoom = .6; controls.maxZoom = 14;
controls.minPolarAngle = .35; controls.maxPolarAngle = 1.3; controls.screenSpacePanning = true; controls.autoRotateSpeed = .7;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
scene.add(new THREE.HemisphereLight(0xfff4ec, 0xb7c8b0, 1.25));
const sun = new THREE.DirectionalLight(0xfff0dc, 2.5);
sun.position.set(-60, 95, 40); sun.castShadow = !isMobile;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 92, bottom: -92, near: 10, far: 300 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 3;
scene.add(sun);
const TICK = { uTime: { value: 0 }, uScale: { value: 1 }, uGrow: { value: 0 }, uMute: { value: 0 } };
function muted(mat, k = 1) { const prev = mat.onBeforeCompile; mat.onBeforeCompile = sh => { prev && prev(sh); sh.uniforms.uMute = TICK.uMute; sh.fragmentShader = 'uniform float uMute;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum * .85 + .3, lum * .85 + .28, lum * .85 + .26), uMute * ${k.toFixed(2)});`); }; return mat; }
function resize() { const w = innerWidth, h = innerHeight, a = w / h, hw = 96; renderer.setSize(w, h, false); camera.left = -hw; camera.right = hw; camera.top = hw / a; camera.bottom = -hw / a; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const VIEW = { az: Math.PI / 4, pol: 1.0, zoom: innerWidth / innerHeight < 1 ? 1.2 : 1, tgt: new THREE.Vector3(0, 0, 0) };
function applyView(az, pol, zoom, tgt) { const dist = 300, sp = Math.sin(pol); camera.position.set(tgt.x + dist * sp * Math.sin(az), tgt.y + dist * Math.cos(pol), tgt.z + dist * sp * Math.cos(az)); camera.zoom = zoom; camera.updateProjectionMatrix(); controls.target.copy(tgt); controls.update(); }
const tweens = [];
function tweenView(to, ms = 900) {
  const from = { az: controls.getAzimuthalAngle(), pol: controls.getPolarAngle(), zoom: camera.zoom, t: controls.target.clone() };
  let da = (to.az ?? from.az) - from.az; da = Math.atan2(Math.sin(da), Math.cos(da));
  tweens.push({ t0: performance.now(), ms, f(k) { const e = 1 - Math.pow(1 - k, 3); applyView(from.az + da * e, from.pol + ((to.pol ?? from.pol) - from.pol) * e, from.zoom + ((to.zoom ?? from.zoom) - from.zoom) * e, from.t.clone().lerp(to.tgt || from.t, e)); } });
}

/* ---------- state ---------- */
const S = { id: null, focus: 'grass', pct: 3, mode: 1, lay: { sp: true, cor: true, edge: true, lab: true, det: true }, threat: true, groups: null, tilt: 1 };
let P = null, R = null, s41 = new Map(), Hh = null, sel = null;
const world = new THREE.Group(), dyn = new THREE.Group(), spg = new THREE.Group();
scene.add(world, dyn, spg);
const sites = [], spInst = { mesh: null, pts: [] };
let growth = 0, hl = 0, fu = 0, overlayFut = null, plantItems = [], plantMesh = null, plantTrunk = null, overlayPick = null, coreOverlay = null, groupWorld = {};
function clearGroup(grp) { grp.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { ['map', 'alphaMap'].forEach(k => m[k] && m[k].dispose()); m.dispose(); }); }); grp.clear(); }

/* ---------- geometry kit ---------- */
const ni = g => (g.index ? g.toNonIndexed() : g);
function paint(g, hex) { g = ni(g); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function merge(list) { list = list.map(ni); list.forEach(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); }); return mergeGeometries(list, false); }
function prism(w, d, h) { const x = w / 2, z = d / 2, v = [], T = (a, b, c) => v.push(...a, ...b, ...c);
  T([-x, 0, z], [x, 0, z], [x, h, 0]); T([-x, 0, z], [x, h, 0], [-x, h, 0]); T([x, 0, -z], [-x, 0, -z], [-x, h, 0]); T([x, 0, -z], [-x, h, 0], [x, h, 0]);
  T([-x, 0, -z], [-x, 0, z], [-x, h, 0]); T([x, 0, z], [x, 0, -z], [x, h, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); return g; }
function kit() {
  const K = {};
  const ca = new THREE.IcosahedronGeometry(.46, 0); ca.scale(1, .9, 1); ca.translate(0, .64, 0);
  const cb = new THREE.IcosahedronGeometry(.34, 0); cb.translate(.27, .48, .08); const cc = new THREE.IcosahedronGeometry(.32, 0); cc.translate(-.25, .52, -.1);
  K.bro = merge([ca, cb, cc]); K.trunk = new THREE.CylinderGeometry(.05, .08, .44, 6).translate(0, .22, 0);
  K.con = merge([new THREE.ConeGeometry(.38, .72, 7).translate(0, .55, 0), new THREE.ConeGeometry(.3, .62, 7).translate(0, .93, 0), new THREE.ConeGeometry(.2, .5, 7).translate(0, 1.27, 0)]);
  K.bush = new THREE.IcosahedronGeometry(.28, 0).scale(1, .72, 1).translate(0, .2, 0);
  K.heath = new THREE.IcosahedronGeometry(.2, 0).scale(1.35, .62, 1.35).translate(0, .1, 0);
  K.tuss = new THREE.IcosahedronGeometry(.2, 0).scale(1.1, .7, 1.1).translate(0, .1, 0);
  K.rock = new THREE.IcosahedronGeometry(.22, 0).scale(1, .7, 1).translate(0, .1, 0);
  K.brk = new THREE.ConeGeometry(.3, .34, 5).scale(1, .65, 1).translate(0, .14, 0);
  K.flower = new THREE.IcosahedronGeometry(.085, 0).translate(0, .14, 0);
  const r1 = new THREE.ConeGeometry(.045, .75, 4).translate(0, .37, 0), r2 = new THREE.ConeGeometry(.04, .6, 4).translate(0, .3, 0), r3 = new THREE.ConeGeometry(.04, .66, 4).translate(0, .33, 0);
  r2.rotateZ(.25); r2.translate(.1, 0, 0); r3.rotateZ(-.22); r3.translate(-.1, 0, .05); K.reed = merge([r1, r2, r3]);
  const sb = new THREE.IcosahedronGeometry(.2, 0).scale(1, .85, 1.3).translate(0, .24, 0), sh = new THREE.IcosahedronGeometry(.085, 0).translate(0, .27, .27);
  K.sheep = merge([paint(sb, '#fbf7f1'), paint(sh, '#3d3a38')]);
  K.house = new THREE.BoxGeometry(.56, .3, .4).translate(0, .15, 0); K.roof = prism(.66, .5, .2).translate(0, .3, 0);
  K.hedge = new THREE.BoxGeometry(1.0, .22, .15).translate(0, .11, 0);
  K.sap = merge([new THREE.IcosahedronGeometry(.24, 0).translate(0, .52, 0)]); K.sapT = new THREE.CylinderGeometry(.03, .045, .34, 5).translate(0, .17, 0);
  return K;
}
const std = (o = {}) => new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, flatShading: true, ...o });
function inst(geom, mat, items, o = {}) {
  const n = Math.min(items.length, o.cap || 50000); if (!n) return null;
  const mesh = new THREE.InstancedMesh(geom, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const it = items[i], y = (it.y ?? heightAt(it.x, it.z)) + (o.lift || 0), k = it.s || 1;
    e.set(0, it.r || 0, 0); q.setFromEuler(e); s.set(k * (it.sx || 1), k * (it.sy || 1), k * (it.sz || 1)); p.set(it.x, y, it.z); m.compose(p, q, s); mesh.setMatrixAt(i, m);
    if (o.colors) { c.set(o.colors[Math.floor((it.h || 0) * o.colors.length) % o.colors.length]).offsetHSL(((it.h2 || .5) - .5) * .03, 0, ((it.h2 || .5) - .5) * .07); mesh.setColorAt(i, c); } }
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = !!o.cast && !isMobile; mesh.receiveShadow = !!o.recv; mesh.frustumCulled = false; return mesh;
}
function growMat(mat) { mat.onBeforeCompile = sh => { sh.uniforms.uGrow = TICK.uGrow; sh.vertexShader = 'uniform float uGrow;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position * uGrow;'); }; return mat; }
function bobMat(mat, amp = .12) { mat.onBeforeCompile = sh => { sh.uniforms.uTime = TICK.uTime; sh.uniforms.uScale = TICK.uScale; sh.vertexShader = 'uniform float uTime; uniform float uScale;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position * uScale; transformed.y += sin(uTime*1.7 + instanceMatrix[3].x*1.3 + instanceMatrix[3].z*1.7) * ${amp.toFixed(2)};`); }; return mat; }

/* ---------- terrain ---------- */
function heightAt(x, z) { const u = (x / MAP + .5) * VN, v = (z / MAP + .5) * VN, x0 = clamp(Math.floor(u), 0, VN - 1), y0 = clamp(Math.floor(v), 0, VN - 1), fx = clamp(u - x0, 0, 1), fy = clamp(v - y0, 0, 1), i = y0 * N1 + x0; return Hh[i] * (1 - fx) * (1 - fy) + Hh[i + 1] * fx * (1 - fy) + Hh[i + N1] * (1 - fx) * fy + Hh[i + N1 + 1] * fx * fy; }
let terrainGeom = null;
function hashStr(s) { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 2654435761); return h >>> 0; }
function buildTerrain(g, d, seed) {
  const W = g.W, vc = new Uint8Array(N1 * N1), wRaw = new Float32Array(N1 * N1), bRaw = new Float32Array(N1 * N1), cnt = new Uint8Array(15);
  for (let vy = 0; vy < N1; vy++) for (let vx = 0; vx < N1; vx++) { cnt.fill(0);
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) cnt[d.cls[clamp(2 * vy + dy, 0, W - 1) * W + clamp(2 * vx + dx, 0, W - 1)]]++;
    let m = 0; for (let c = 1; c < 15; c++) if (cnt[c] > cnt[m]) m = c; const i = vy * N1 + vx; vc[i] = m; wRaw[i] = cnt[11] / 4; bRaw[i] = cnt[13] / 4; }
  const wm = blur(wRaw, N1, N1, 2, 2), ww = blur(wRaw, N1, N1, 9, 2), bm = blur(bRaw, N1, N1, 3, 2);
  Hh = new Float32Array(N1 * N1);
  for (let vy = 0; vy < N1; vy++) for (let vx = 0; vx < N1; vx++) { const i = vy * N1 + vx;
    let h = .25 + Math.pow(fbm(vx / 46, vy / 46, seed), 1.15) * 4.8; h *= 1 - .92 * clamp(ww[i] * 2.2, 0, 1); h -= 1.7 * smooth(.12, .7, wm[i]); h = h * (1 - .55 * bm[i]) + .55 * bm[i] * 1.1; Hh[i] = h; }
  const pos = new Float32Array(N1 * N1 * 3), uv = new Float32Array(N1 * N1 * 2), col = new Float32Array(N1 * N1 * 3), idx = new Uint32Array(VN * VN * 6), c1 = new THREE.Color(), c2 = new THREE.Color(), sand = new THREE.Color('#eadcb6');
  for (let vy = 0; vy < N1; vy++) for (let vx = 0; vx < N1; vx++) { const i = vy * N1 + vx, c = vc[i];
    pos[i * 3] = (vx / VN - .5) * MAP; pos[i * 3 + 1] = Hh[i]; pos[i * 3 + 2] = (vy / VN - .5) * MAP; uv[i * 2] = vx / VN; uv[i * 2 + 1] = vy / VN;
    c1.set(GROUND[c][0]); c2.set(GROUND[c][1]); let t = vnoise(vx / 6, vy / 6, seed + 3);
    if (c === 6) t = ((Math.floor(vy / 1.5 + Math.floor(vnoise(vx / 30, vy / 30, seed) * 7)) & 1) ? .9 : .1);
    if (c === 5) t = vnoise(vx / 11, vy / 11, seed + 5);
    c1.lerp(c2, t); c1.offsetHSL(0, 0, (hash2(vx, vy, seed) - .5) * .02);
    c1.lerp(sand, smooth(.06, .5, wm[i]) * .65 * (1 - smooth(.55, .9, wm[i]) * .4));
    col[i * 3] = c1.r; col[i * 3 + 1] = c1.g; col[i * 3 + 2] = c1.b; }
  let k = 0; for (let y = 0; y < VN; y++) for (let x = 0; x < VN; x++) { const a = y * N1 + x, b = a + 1, c = a + N1, e = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = e; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals(); geo.userData.shared = true;
  terrainGeom = geo;
  const terrain = new THREE.Mesh(geo, muted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 }), .6)); terrain.receiveShadow = true; world.add(terrain);
  // diorama skirt with soil strata
  const levels = [Infinity, -.2, -1.15, -2.1, -3.0], bands = ['#6f5541', '#b9855f', '#efe7d6', '#8d8a82'], sv = [], sc = [];
  const side = (fnPos) => { for (let i = 0; i < VN; i++) { const A = fnPos(i), B = fnPos(i + 1);
    for (let b = 0; b < 4; b++) { const t0 = Math.min(A.h, levels[b]), t1 = Math.min(A.h, levels[b + 1]), u0 = Math.min(B.h, levels[b]), u1 = Math.min(B.h, levels[b + 1]); if (t0 - t1 < 1e-4 && u0 - u1 < 1e-4) continue;
      const cc = new THREE.Color(bands[b]); sv.push(A.x, t0, A.z, A.x, t1, A.z, B.x, u0, B.z, B.x, u0, B.z, A.x, t1, A.z, B.x, u1, B.z); for (let q = 0; q < 6; q++) sc.push(cc.r, cc.g, cc.b); } } };
  const H = i => Hh[i], hw = MAP / 2;
  side(i => ({ x: -hw + i * MAP / VN, z: -hw, h: H(i) })); side(i => ({ x: hw - i * MAP / VN, z: hw, h: H((VN) * N1 + (VN - i)) }));
  side(i => ({ x: -hw, z: hw - i * MAP / VN, h: H((VN - i) * N1) })); side(i => ({ x: hw, z: -hw + i * MAP / VN, h: H(i * N1 + VN) }));
  // winding differs per side, so render double-sided
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); sg.computeVertexNormals();
  world.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
  const bot = new THREE.Mesh(new THREE.PlaneGeometry(MAP, MAP).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8d8a82', roughness: 1 })); bot.position.y = -3.0; world.add(bot);
  // soft contact shadow under the diorama
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(128, 128, 40, 128, 128, 128); gr.addColorStop(0, 'rgba(60,40,35,.34)'); gr.addColorStop(.6, 'rgba(60,40,35,.12)'); gr.addColorStop(1, 'rgba(60,40,35,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(MAP * 1.7, MAP * 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); sh.position.y = -3.2; world.add(sh);
  // water
  const wc = document.createElement('canvas'); wc.width = wc.height = N1; const wx = wc.getContext('2d'), img = wx.createImageData(N1, N1); let anyW = 0;
  for (let i = 0; i < N1 * N1; i++) { const v = Math.round(smooth(.16, .5, wm[i]) * 255); anyW += v > 0; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  if (anyW) { wx.putImageData(img, 0, 0); const wmat = new THREE.MeshPhysicalMaterial({ color: '#7cb8cd', roughness: .1, metalness: 0, transparent: true, opacity: .9, alphaMap: new THREE.CanvasTexture(wc), depthWrite: false, clearcoat: .6 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(MAP, MAP).rotateX(-Math.PI / 2), wmat); water.position.y = -.55; water.renderOrder = 1; world.add(water); groupWorld.water = water; }
}

/* ---------- scatter: trees, houses, hedges, sheep ---------- */
function scatter(g, d, seed) {
  const W = g.W, T = W / TF, rng = mulberry32(seed), cls = d.cls, ts = MAP / T, K = kit(), L = { bro: [], con: [], bush: [], heath: [], reed: [], flo: [], rock: [], brk: [], tus: [], hou: [], hed: [], shp: [] }, cnt = new Uint16Array(15), tcl = new Uint8Array(T * T);
  const cellAt = (tx, ty, fx, fy) => cls[Math.min(W - 1, ty * TF + Math.floor(fy * TF)) * W + Math.min(W - 1, tx * TF + Math.floor(fx * TF))];
  const R3 = () => rng();
  for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) {
    cnt.fill(0); for (let y = 0; y < TF; y++) for (let x = 0; x < TF; x++) cnt[cls[(ty * TF + y) * W + tx * TF + x]]++;
    let m = 0; for (let c = 1; c < 15; c++) if (cnt[c] > cnt[m]) m = c; tcl[ty * T + tx] = m; if (m === 11 && cnt[11] > 11) continue;
    const x0 = (tx / T - .5) * MAP, z0 = (ty / T - .5) * MAP;
    for (let k = 0; k < 5; k++) { const fx = R3(), fy = R3(), c = cellAt(tx, ty, fx, fy), x = x0 + fx * ts, z = z0 + fy * ts, it = { x, z, s: 1, r: R3() * 6.28, h: R3(), h2: R3() };
      if (c === 1 && R3() < .9) { it.s = 1.05 + R3() * .55; L.bro.push(it); }
      else if (c === 2 && R3() < .92) { it.s = 1.0 + R3() * .55; L.con.push(it); }
      else if (c === 3 && R3() < .8) { it.s = .9 + R3() * .6; L.bush.push(it); }
      else if (c === 4 && R3() < .75) { for (let q = 0; q < 2; q++) L.flo.push({ x: x + (R3() - .5) * .3, z: z + (R3() - .5) * .3, s: .8 + R3() * .6, h: R3(), h2: R3() }); }
      else if (c === 7 && R3() < .7) { it.s = .9 + R3() * .6; L.brk.push(it); }
      else if (c === 8 && R3() < .85) { it.s = .9 + R3() * .7; L.heath.push(it); }
      else if (c === 9 && R3() < .55) { it.s = .9 + R3() * .6; L.tus.push(it); }
      else if (c === 10 && R3() < .9) { it.s = .9 + R3() * .7; L.reed.push(it); }
      else if ((c === 12 || c === 14) && R3() < .3) { it.s = .7 + R3() * 1.1; L.rock.push(it); } }
    if (cnt[13] >= 6) for (let sx = 0; sx < 2; sx++) for (let sy = 0; sy < 2; sy++) { const fx = (sx + .5) / 2 + (R3() - .5) * .16, fy = (sy + .5) / 2 + (R3() - .5) * .16;
      if (cellAt(tx, ty, fx, fy) !== 13 || R3() < .72) continue; L.hou.push({ x: x0 + fx * ts, z: z0 + fy * ts, s: .72 + R3() * .2, r: R3() < .5 ? 0 : Math.PI / 2, h: R3(), h2: R3(), tall: R3() }); }
    if (m === 5 && R3() < .07) for (let q = 0; q < 3; q++) L.shp.push({ x: x0 + (.25 + R3() * .5) * ts, z: z0 + (.25 + R3() * .5) * ts, s: 1.1 + R3() * .3, r: R3() * 6.28 });
  }
  const agri = c => c === 5 || c === 6 || c === 4;
  for (let ty = 0; ty < T - 1; ty++) for (let tx = 0; tx < T - 1; tx++) { const a = tcl[ty * T + tx], x0 = (tx / T - .5) * MAP, z0 = (ty / T - .5) * MAP;
    const b = tcl[ty * T + tx + 1], c = tcl[(ty + 1) * T + tx];
    if (agri(a) && agri(b) && a !== b && rng() > .45) L.hed.push({ x: x0 + ts, z: z0 + ts / 2, r: Math.PI / 2, s: 1, sx: 1, h: rng(), h2: rng() });
    if (agri(a) && agri(c) && a !== c && rng() > .45) L.hed.push({ x: x0 + ts / 2, z: z0 + ts, r: 0, s: 1, sx: 1, h: rng(), h2: rng() }); }
  const out = [], cap = isMobile ? 14000 : 36000, thin = a => a.length > cap ? a.filter(() => rng() < cap / a.length) : a;
  L.bro = thin(L.bro); L.con = thin(L.con);
  const push = (m, veg = true) => { if (!m) return; if (veg) muted(m.material, .6); out.push(m); };
  push(inst(K.trunk, std({ color: '#7a5a44' }), L.bro, { cap })); push(inst(K.bro, std(), L.bro, { colors: BRO, cast: true, cap }));
  push(inst(K.con, std(), L.con, { colors: CON, cast: true, cap }));
  push(inst(K.bush, std(), L.bush, { colors: ['#8fa863', '#7e9b58', '#9ab16c'] }));
  push(inst(K.heath, std(), L.heath, { colors: ['#9b7aa8', '#b48fb8', '#8a6f9f', '#a888ae'] }));
  push(inst(K.reed, std(), L.reed, { colors: ['#8fa86c', '#9db77a', '#7f9a62', '#b4b27a'] }));
  push(inst(K.flower, std(), L.flo, { colors: ['#fffaf0', '#f3d35c', '#e98fb2', '#a68bd3', '#ffffff'], cap: 30000 }));
  push(inst(K.rock, std(), L.rock, { colors: ['#b9b5ad', '#a9a59d', '#c8c3ba'], cast: true }));
  push(inst(K.brk, std(), L.brk, { colors: ['#b0814f', '#bc9157', '#a47649'] }));
  push(inst(K.tuss, std(), L.tus, { colors: ['#837a58', '#6f6d4d', '#8d845f'] }));
  const hs = L.hou.map(h => ({ ...h, sy: h.tall < .12 ? 1.8 : 1, y: undefined })); const hr = hs.map(h => ({ ...h }));
  push(inst(K.house, muted(std({ flatShading: true }), .5), hs, { colors: WALLS, cast: true, recv: true }), false); push(inst(K.roof, muted(std(), .5), hr.map(h => ({ ...h, sy: h.sy })), { colors: ROOFS, cast: true }), false);
  push(inst(K.hedge, std(), L.hed, { colors: ['#5f8d4f', '#527d46', '#6a9857'], cast: false }));
  push(inst(K.sheep, std({ vertexColors: true }), L.shp, {}), false);
  // roofs of tall houses must sit on top of the taller body: handled by scaling both by sy; roof height scales too, which reads as a steeper gable
  out.forEach(mm => world.add(mm));
  return tcl;
}

/* ---------- dynamic: model output ---------- */
function cellW(i, W) { const x = i % W, y = (i / W) | 0; return { x: ((x + .5) / W - .5) * MAP, z: ((y + .5) / W - .5) * MAP }; }
function contourOf(mask, W, blurR) { const b = blur(Float32Array.from(mask), W, W, blurR, 2); return d3.contours().size([W, W]).thresholds([.5]).smooth(true)(b)[0]; }
function overlayTex(mask, W, fill, stroke, halo) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048; const cx = cv.getContext('2d'), k = 2048 / W, mp = contourOf(mask, W, 1);
  cx.beginPath(); for (const poly of mp.coordinates) for (const ring of poly) { ring.forEach((p, i) => i ? cx.lineTo(p[0] * k, p[1] * k) : cx.moveTo(p[0] * k, p[1] * k)); cx.closePath(); }
  cx.fillStyle = fill; cx.fill('evenodd'); cx.lineJoin = 'round'; cx.strokeStyle = halo; cx.lineWidth = 12; cx.stroke(); cx.strokeStyle = stroke; cx.lineWidth = 5.5; cx.stroke();
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function letterTex(ch) { const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d');
  x.shadowColor = 'rgba(45,61,57,.35)'; x.shadowBlur = 10; x.shadowOffsetY = 4; x.fillStyle = '#fff'; x.strokeStyle = '#CD8161'; x.lineWidth = 11;
  x.beginPath(); x.arc(80, 66, 44, 0, 7); x.fill(); x.shadowColor = 'transparent'; x.stroke();
  x.fillStyle = '#CD8161'; x.beginPath(); x.moveTo(62, 104); x.lineTo(98, 104); x.lineTo(80, 134); x.fill();
  x.fillStyle = '#2D3D39'; x.font = '700 54px Inter,system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 80, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function rebuildDynamic() {
  clearGroup(dyn); sites.length = 0; const g = P.g, d = P.d, W = g.W; R = NRE.run(g, d, S.focus, S.pct); const rng = mulberry32(hashStr(P.id + S.focus) + 5), K = dynKit || (dynKit = kit());
  // overlays that drape on the terrain
  const mk = (tex, order) => { const geo = terrainGeom.clone(); const mt = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const m = new THREE.Mesh(geo, mt); m.renderOrder = order; return m; };
  coreOverlay = mk(overlayTex(R.core, W, 'rgba(45,61,57,.17)', '#2D3D39', 'rgba(255,255,255,.8)'), 2); coreOverlay.visible = S.lay.edge; dyn.add(coreOverlay);
  overlayPick = mk(overlayTex(R.pick, W, 'rgba(214,112,64,.82)', '#CD8161', 'rgba(255,255,255,.85)'), 3); overlayPick.material.opacity = hl; dyn.add(overlayPick);
  const FUT = { wood: 'rgba(120,170,92,.75)', grass: 'rgba(150,200,100,.75)', wet: 'rgba(120,175,150,.75)', heath: 'rgba(150,115,165,.7)' }; overlayFut = mk(overlayTex(R.pick, W, FUT[S.focus], 'rgba(0,0,0,0)', 'rgba(0,0,0,0)'), 2); overlayFut.material.opacity = fu; dyn.add(overlayFut);
  // new-habitat plants
  const T = W / TF, ts = MAP / T, items = [];
  for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) { let any = false; for (let y = 0; y < TF && !any; y++) for (let x = 0; x < TF; x++) if (R.pick[(ty * TF + y) * W + tx * TF + x]) { any = true; break; } if (!any) continue;
    for (let k = 0; k < 10; k++) { const fx = rng(), fy = rng(); if (!R.pick[(ty * TF + Math.floor(fy * TF)) * W + tx * TF + Math.floor(fx * TF)]) continue; items.push({ x: ((tx + fx) / T - .5) * MAP, z: ((ty + fy) / T - .5) * MAP, s: 1.3 + rng() * .8, r: rng() * 6.28, h: rng(), h2: rng() }); } }
  const grp = new THREE.Group(); const f = S.focus;
  const geoPlant = f === 'wood' ? K.sap : f === 'grass' ? K.flower.clone().scale(1.7, 1.7, 1.7) : f === 'wet' ? K.reed.clone().scale(2.6, 1.8, 2.6) : K.heath.clone().scale(1.6, 1.6, 1.6);
  if (f === 'wood') { const t = inst(K.sapT, growMat(std({ color: '#8a6a50' })), items, {}); t && grp.add(t); }
  const pm = inst(geoPlant, growMat(std({ emissive: '#e5733a', emissiveIntensity: .22 })), items, { colors: NEWC, lift: 0 }); if (pm) grp.add(pm);
  plantItems = items; plantMesh = pm; recolourPlants();
  grp.userData.plants = true; dyn.add(grp);
  // corridors: dotted ink path, with a travelling pulse
  const cor = new THREE.Group(), dots = []; let arc0 = 0;
  for (const l of R.chosen) { if (!l.halves || l.halves.length < 2) continue; const idx = [...l.halves[0].slice().reverse(), ...l.halves[1]]; let pts = idx.filter((_, i) => i % 3 === 0 || i === idx.length - 1).map(i => cellW(i, W));
    for (let p = 0; p < 3; p++) pts = pts.map((q, i) => i && i < pts.length - 1 ? { x: pts[i - 1].x * .25 + q.x * .5 + pts[i + 1].x * .25, z: pts[i - 1].z * .25 + q.z * .5 + pts[i + 1].z * .25 } : q);
    let carry = 0, run = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], sl = Math.hypot(b.x - a.x, b.z - a.z); let s0 = carry; while (s0 < sl) { const t = s0 / sl; dots.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, s: 1, arc: arc0 + run + s0 }); s0 += .62; } carry = s0 - sl; run += sl; } arc0 += run + 7; }
  const dg = new THREE.IcosahedronGeometry(.3, 1), dm = bobMat(new THREE.MeshStandardMaterial({ color: '#fffaf3', emissive: '#ffe9d2', emissiveIntensity: .35, roughness: .5 }), .0);
  const dmesh = inst(dg, dm, dots.map(q => ({ ...q, y: heightAt(q.x, q.z) + .22 })), { cap: 6000 }); if (dmesh) { cor.add(dmesh); }
  const ring = inst(new THREE.CylinderGeometry(.46, .46, .05, 14), new THREE.MeshBasicMaterial({ color: '#2D3D39', transparent: true, opacity: .5 }), dots.map(q => ({ ...q, y: heightAt(q.x, q.z) + .04 })), { cap: 6000 }); if (ring) cor.add(ring);
  cor.userData = { dots }; cor.visible = S.lay.cor; dyn.add(cor); dyn.userData.cor = cor;
  // site pins
  const lab = new THREE.Group();
  R.sites.forEach((o, i) => { const p = cellW(Math.round(o.cy) * W + Math.round(o.cx), W), y = heightAt(p.x, p.z), spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: letterTex(o.letter), depthTest: false, transparent: true }));
    spr.position.set(p.x, y + 4.6, p.z); spr.renderOrder = 20; spr.userData = { site: o, p, y }; lab.add(spr); sites.push(spr);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 4, 6), new THREE.MeshBasicMaterial({ color: '#CD8161', transparent: true, opacity: .75 })); beam.position.set(p.x, y + 2, p.z); lab.add(beam);
    const rg = new THREE.Mesh(new THREE.RingGeometry(.9, 1.25, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#CD8161', transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); rg.position.set(p.x, y + .12, p.z); rg.userData.pulse = i; lab.add(rg); });
  lab.visible = S.lay.lab; dyn.add(lab); dyn.userData.lab = lab; dyn.userData.plants = grp;
  updateStats();
}
let dynKit = null;
const NAT = { wood: BRO, grass: ['#fffaf0', '#f3d35c', '#e98fb2', '#a68bd3', '#ffffff'], wet: ['#8fa86c', '#9db77a', '#7f9a62', '#b4b27a'], heath: ['#9b7aa8', '#b48fb8', '#8a6f9f', '#a888ae'] };
function recolourPlants() {
  if (!plantMesh) return; const pal = S.mode === 2 ? NAT[S.focus] : NEWC, c = new THREE.Color();
  plantItems.forEach((it, i) => { c.set(pal[Math.floor(it.h * pal.length) % pal.length]).offsetHSL((it.h2 - .5) * .03, 0, (it.h2 - .5) * .07); plantMesh.setColorAt(i, c); });
  plantMesh.instanceColor.needsUpdate = true; plantMesh.material.emissiveIntensity = S.mode === 2 ? 0 : .22;
}
function updateStats() {
  const fmt = n => n >= 100 ? Math.round(n).toLocaleString('en-GB') : n.toFixed(1);
  $('#stNew').textContent = fmt(R.newHa); $('#stSites').textContent = R.allSites;
  $('#stJoin').textContent = Math.round(R.before.share * 100) + '% \u2192 ' + Math.round(R.after.share * 100) + '%';
  $('#pctLab').textContent = `Land budget: ${S.pct}% of the square, about ${fmt(R.landHa * S.pct / 100)} ha`;
}


/* ---------- species icon atlas ---------- */
const ICON_ORDER = ['Plants', 'Fungi and lichens', 'Birds', 'Mammals', 'Amphibians', 'Reptiles', 'Fish', 'Insects', 'Molluscs', 'Other invertebrates', 'Other'];
function E(p, x, y, rx, ry, rot = 0) { p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function poly(p, pts) { p.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]); p.closePath(); }
const ICONS = {
  'Plants': p => { E(p, 50, 34, 13, 25); E(p, 29, 55, 9, 19, -.95); E(p, 71, 55, 9, 19, .95); poly(p, [46, 56, 54, 56, 54, 92, 46, 92]); },
  'Fungi and lichens': p => { p.moveTo(12, 58); p.bezierCurveTo(12, 16, 88, 16, 88, 58); p.closePath(); poly(p, [37, 56, 63, 56, 60, 90, 40, 90]); },
  'Birds': p => { p.moveTo(8, 74); p.lineTo(20, 58); p.bezierCurveTo(20, 40, 40, 34, 58, 40); p.bezierCurveTo(62, 26, 78, 24, 84, 34); p.lineTo(97, 40); p.lineTo(84, 44); p.bezierCurveTo(82, 54, 74, 62, 66, 66); p.bezierCurveTo(58, 78, 42, 78, 34, 70); p.closePath(); poly(p, [44, 76, 50, 76, 50, 90, 44, 90]); poly(p, [56, 72, 62, 70, 64, 88, 58, 88]); },
  'Mammals': p => { E(p, 42, 68, 28, 19); E(p, 72, 52, 14, 12); E(p, 68, 26, 5.5, 17, .15); E(p, 79, 27, 5.5, 16, .5); E(p, 14, 64, 8, 8); E(p, 30, 86, 10, 5); E(p, 64, 86, 10, 5); },
  'Amphibians': p => { E(p, 50, 62, 32, 22); E(p, 33, 38, 11, 11); E(p, 67, 38, 11, 11); E(p, 18, 84, 14, 6, -.35); E(p, 82, 84, 14, 6, .35); E(p, 22, 66, 9, 5, .6); E(p, 78, 66, 9, 5, -.6); },
  'Reptiles': p => { E(p, 50, 50, 25, 11); E(p, 80, 48, 11, 8); poly(p, [28, 47, 14, 50, 8, 62, 10, 80, 18, 82, 20, 66, 28, 58, 34, 54]); E(p, 36, 34, 5, 11, -.4); E(p, 64, 34, 5, 11, .4); E(p, 36, 66, 5, 11, .4); E(p, 64, 66, 5, 11, -.4); },
  'Fish': p => { E(p, 44, 50, 33, 21); poly(p, [70, 50, 96, 28, 92, 50, 96, 72]); poly(p, [38, 30, 54, 30, 48, 18]); },
  'Insects': p => { E(p, 31, 36, 21, 16, -.5); E(p, 69, 36, 21, 16, .5); E(p, 35, 66, 15, 12, .5); E(p, 65, 66, 15, 12, -.5); E(p, 50, 52, 5, 24); poly(p, [46, 32, 38, 10, 42, 9, 50, 30]); poly(p, [54, 32, 62, 10, 58, 9, 50, 30]); },
  'Molluscs': p => { E(p, 58, 46, 25, 25); E(p, 46, 80, 42, 9); E(p, 20, 66, 9, 15, .35); E(p, 13, 44, 3, 9); E(p, 23, 42, 3, 9); },
  'Other invertebrates': p => { E(p, 50, 56, 13, 17); E(p, 50, 34, 9, 9); for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const a = (-.7 + i * .5) * sx, y = 36 + i * 11; E(p, 50 + sx * 24, y, 24, 3.2, a * .6 * 1 + (sx < 0 ? Math.PI : 0) * 0 + (sx < 0 ? -(-.0) : 0)); } },
  'Other': p => { E(p, 50, 68, 22, 17); E(p, 21, 46, 8.5, 12, -.35); E(p, 38, 28, 8.5, 12, -.1); E(p, 62, 28, 8.5, 12, .1); E(p, 79, 46, 8.5, 12, .35); }
};
const DETAIL = {
  'Birds': c => { c.beginPath(); c.arc(74, 36, 3.2, 0, 7); c.fill(); },
  'Amphibians': c => { for (const x of [33, 67]) { c.beginPath(); c.arc(x, 38, 5, 0, 7); c.fill(); } },
  'Fish': c => { c.beginPath(); c.arc(28, 44, 3.6, 0, 7); c.fill(); },
  'Mammals': c => { c.beginPath(); c.arc(76, 50, 2.6, 0, 7); c.fill(); },
  'Reptiles': c => { c.beginPath(); c.arc(84, 46, 2.2, 0, 7); c.fill(); },
  'Molluscs': c => { c.lineWidth = 3.4; c.beginPath(); c.arc(58, 46, 7, 0, 5.2); c.stroke(); }
};
function iconAtlas() {
  const C = 192, cv = document.createElement('canvas'); cv.width = C * 4; cv.height = C * 3; const x = cv.getContext('2d');
  ICON_ORDER.forEach((g, i) => { const col = SPC[g] || '#8E8E8A', p = new Path2D(); ICONS[g](p); x.save(); x.translate((i % 4) * C + 12, Math.floor(i / 4) * C + 12); x.scale((C - 24) / 100, (C - 24) / 100);
    x.lineJoin = 'round'; x.shadowColor = 'rgba(45,61,57,.35)'; x.shadowBlur = 8; x.shadowOffsetY = 3; x.strokeStyle = '#fff'; x.lineWidth = 11; x.stroke(p); x.shadowColor = 'transparent'; x.fillStyle = col; x.fill(p);
    if (DETAIL[g]) { x.fillStyle = '#fff'; x.strokeStyle = '#fff'; DETAIL[g](x); } x.restore(); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.userData = { cv }; return t;
}
let ATLAS = null, ICON_MAT = null;
function iconMat() {
  if (ICON_MAT) return ICON_MAT; ATLAS = iconAtlas(); window.__atlas = ATLAS.userData.cv;
  ICON_MAT = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { uTime: TICK.uTime, uPx: { value: 30 }, map: { value: ATLAS } },
    vertexShader: `uniform float uTime; uniform float uPx; attribute float ic; varying float vI; void main(){ vI = ic; vec3 p = position; p.y += sin(uTime*1.7 + p.x*1.3 + p.z*1.7) * .25; vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv; gl_PointSize = uPx; }`,
    fragmentShader: `uniform sampler2D map; varying float vI; void main(){ vec2 uv = gl_PointCoord; float col = mod(vI, 4.), row = floor(vI / 4.); vec2 a = vec2((col + uv.x) / 4., 1. - (row + uv.y) / 3.); vec4 c = texture2D(map, a); if (c.a < .06) discard; gl_FragColor = c;\n#include <colorspace_fragment>\n}` });
  return ICON_MAT;
}

/* ---------- species ---------- */
const tierOf = k => { const t = s41.get(k); if (!t) return 3; return /^(VU|EN|CR|RE|EX)/.test(t.r || '') || t.b === 'R' ? 1 : t.r === 'NT' || t.b === 'A' ? 2 : 3; };
function buildSpecies() {
  clearGroup(spg); spInst.mesh = null; spInst.pts = []; const sp = P.sp; if (!sp || !sp.pts) return; const seen = new Set(), rng = mulberry32(99), items = [], by = {};
  for (const q of sp.pts) { const [k, x, y, yr, u] = Array.isArray(q) ? q : [q.k, q.x, q.y, q.yr, q.u], t = s41.get(k); if (!t || x < 0 || y < 0 || x > P.g.size || y > P.g.size) continue; const key = k + '_' + x + '_' + y; if (seen.has(key)) continue; seen.add(key); by[t.g] = (by[t.g] || 0) + 1;
    if (S.threat && tierOf(k) !== 1) continue; if (S.groups && !S.groups.has(t.g)) continue;
    items.push({ k, t, yr, u, x: (x / P.g.size - .5) * MAP, z: (y / P.g.size - .5) * MAP }); }
  P.spCounts = by; let use = items; if (use.length > 4500) use = use.filter(() => rng() < 4500 / items.length);
  if (!use.length) return;
  const sh = [], pa = new Float32Array(use.length * 3), ia = new Float32Array(use.length);
  use.forEach((it, i) => { const y = heightAt(it.x, it.z) + 3.6; pa[i * 3] = it.x; pa[i * 3 + 1] = y; pa[i * 3 + 2] = it.z; ia[i] = Math.max(0, ICON_ORDER.indexOf(it.t.g)); if (ia[i] === 0 && it.t.g !== 'Plants') ia[i] = 10; it.y = y; sh.push({ x: it.x, z: it.z, s: .7, y: y - 3.5, sy: .2 }); });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pa, 3)); pg.setAttribute('ic', new THREE.BufferAttribute(ia, 1));
  const mesh = new THREE.Points(pg, iconMat()); mesh.frustumCulled = false; mesh.renderOrder = 10; spg.add(mesh); spInst.mesh = mesh;
  const stick = inst(new THREE.CylinderGeometry(.07, .07, 1, 5).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: '#2D3D39', transparent: true, opacity: .55 }), use.map(it => ({ x: it.x, z: it.z, y: it.y - 3.5 + .05, sy: 2.5 })), { cap: 5000 }); if (stick) spg.add(stick); spInst.pts = use;
  const shadow = inst(new THREE.CircleGeometry(.8, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2D3D39', transparent: true, opacity: .28, depthWrite: false }), sh.map(a => ({ x: a.x, z: a.z, y: a.y, s: .9 })), { cap: 5000 }); if (shadow) spg.add(shadow);
  spg.visible = S.lay.sp; drawSpFilter();
}
function drawSpFilter() {
  const el = $('#spFilter'), by = P.spCounts || {}; const groups = Object.keys(by).sort((a, b) => by[b] - by[a]); el.hidden = !S.lay.sp || !groups.length;
  el.innerHTML = groups.map(gname => `<button class="chip ${!S.groups || S.groups.has(gname) ? '' : 'off'}" data-g="${gname}" style="${!S.groups || S.groups.has(gname) ? '' : 'opacity:.45'}"><i style="background:${SPC[gname] || '#8E8E8A'}"></i>${gname}</button>`).join('') + `<label class="sw"><input type="checkbox" id="thr" ${S.threat ? 'checked' : ''}> Threatened only</label>`;
  el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const gname = b.dataset.g; if (!S.groups) S.groups = new Set(groups); S.groups.has(gname) ? S.groups.delete(gname) : S.groups.add(gname); if (S.groups.size === groups.length) S.groups = null; buildSpecies(); });
  $('#thr').onchange = e => { S.threat = e.target.checked; buildSpecies(); };
}


/* ---------- roads and place names (OpenStreetMap, live) ---------- */
const detG = new THREE.Group(); scene.add(detG);
const labelSprites = [];
const ROAD = { motorway: [1.25, '#fbe9cf'], trunk: [1.1, '#fbeed7'], primary: [.95, '#fffaf3'], secondary: [.78, '#fffaf5'], tertiary: [.62, '#fffbf8'], unclassified: [.46, '#fbf6f2'], residential: [.38, '#fbf6f2'] };
const toW = (g, lat, lon) => { const [e, n] = NRE.toBNG(lat, lon); return { x: ((e - g.x0) / g.size - .5) * MAP, z: ((g.y1 - n) / g.size - .5) * MAP }; };
function pillTex(text, big, kind) {
  const f = (kind === 'ref' ? 600 : big ? 700 : 600) + ' ' + (kind === 'ref' ? 26 : big ? 40 : 32) + 'px Inter,system-ui,sans-serif', c = document.createElement('canvas'), x = c.getContext('2d'); x.font = f;
  const w = Math.ceil(x.measureText(text).width) + 36, h = (kind === 'ref' ? 44 : big ? 64 : 54); c.width = w; c.height = h; x.font = f; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (kind === 'ref') { x.fillStyle = 'rgba(255,255,255,.88)'; x.strokeStyle = 'rgba(45,61,57,.35)'; x.lineWidth = 3; x.beginPath(); x.roundRect(3, 3, w - 6, h - 6, 12); x.fill(); x.stroke(); x.fillStyle = 'rgba(45,61,57,.8)'; x.fillText(text, w / 2, h / 2 + 1); }
  else { x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = 'rgba(255,252,250,.92)'; x.strokeText(text, w / 2, h / 2 + 1); x.fillStyle = 'rgba(45,61,57,.82)'; x.fillText(text, w / 2, h / 2 + 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { w, h }; return t;
}
function ribbon(pts, width) {
  const pos = [], idx = []; let k = 0;
  const rs = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = rs[rs.length - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 1.2); for (let q = 1; q <= n; q++) rs.push({ x: a.x + (b.x - a.x) * q / n, z: a.z + (b.z - a.z) * q / n }); }
  const hw = width / 2;
  for (let i = 0; i < rs.length; i++) { const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)]; let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const nx = -dz * hw, nz = dx * hw, p = rs[i];
    for (const s of [-1, 1]) { const x = p.x + nx * s, z = p.z + nz * s; pos.push(x, heightAt(clamp(x, -MAP / 2, MAP / 2), clamp(z, -MAP / 2, MAP / 2)) + .1, z); } if (i) { const a0 = k - 2; idx.push(a0, a0 + 1, k, a0 + 1, k + 1, k); } k += 2; }
  return { pos, idx };
}
function overpassQuery(g) {
  const [la0, lo0] = NRE.fromBNG(g.x0, g.y1 - g.size), [la1, lo1] = NRE.fromBNG(g.x0 + g.size, g.y1), bb = [Math.min(la0, la1), Math.min(lo0, lo1), Math.max(la0, la1), Math.max(lo0, lo1)].map(v => v.toFixed(5)).join(',');
  return `[out:json][timeout:30];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"](${bb});way["railway"="rail"](${bb});node["place"~"^(city|town|village|suburb|hamlet|locality|neighbourhood)$"](${bb}););out geom tags;`;
}
async function loadDetail(g) {
  clearGroup(detG); labelSprites.length = 0; if (!S.lay.det && S.lay.det !== undefined) { }
  let j = null; const key = 'nre3osm:' + Math.round(g.x0 / 100) + ':' + Math.round(g.y1 / 100) + ':' + g.size;
  try { const c = localStorage.getItem(key); if (c) j = JSON.parse(c); } catch (e) { }
  if (!j) {
    const q = overpassQuery(g);
    for (const host of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
      try { const r = await fetch(host + '?data=' + encodeURIComponent(q)); if (r.ok) { j = await r.json(); break; } } catch (e) { }
      if (P.g !== g) return;
    }
    if (j) try { localStorage.setItem(key, JSON.stringify(j)); } catch (e) { }
  }
  if (!j || P.g !== g) return;
  const casing = [], fill = [], rail = [], places = [], refs = []; const mk = () => ({ pos: [], idx: [], c: [] });
  const bucket = { cas: mk(), fil: mk(), rail: mk() };
  const add = (B, pts, w, col) => { const r = ribbon(pts, w), base = B.pos.length / 3; B.pos.push(...r.pos); r.idx.forEach(i => B.idx.push(i + base)); const c = new THREE.Color(col); for (let i = 0; i < r.pos.length / 3; i++) B.c.push(c.r, c.g, c.b); };
  const ways = (j.elements || []).filter(e => e.type === 'way' && e.geometry && e.geometry.length > 1).sort((a, b) => (ROAD[a.tags.highway] ? ROAD[a.tags.highway][0] : 0) - (ROAD[b.tags.highway] ? ROAD[b.tags.highway][0] : 0));
  for (const w of ways) { const pts = w.geometry.map(q => toW(g, q.lat, q.lon)); const inside = pts.some(q => Math.abs(q.x) < MAP / 2 + 2 && Math.abs(q.z) < MAP / 2 + 2); if (!inside) continue;
    if (w.tags.railway) { add(bucket.rail, pts, .22, '#a9a4a0'); continue; }
    const r = ROAD[w.tags.highway]; if (!r) continue; add(bucket.cas, pts, r[0] + .22, '#cdbfb8'); add(bucket.fil, pts, r[0], r[1]);
    if (w.tags.ref && ['motorway', 'trunk', 'primary'].includes(w.tags.highway)) refs.push({ ref: w.tags.ref.split(';')[0], pts, r: r[0] }); }
  const mat = (o, ord) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  [[bucket.cas, .75, 4], [bucket.rail, .6, 4], [bucket.fil, .92, 5]].forEach(([B, o, ord]) => { if (!B.pos.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); geo.setIndex(B.idx); const m = new THREE.Mesh(geo, mat(o)); m.renderOrder = ord; m.frustumCulled = false; detG.add(m); });
  const PL = { city: 5, town: 4, suburb: 3, village: 3, hamlet: 2, neighbourhood: 1, locality: 1 };
  for (const e of j.elements || []) if (e.type === 'node' && e.tags && e.tags.name && PL[e.tags.place]) { const p = toW(g, e.lat, e.lon); if (Math.abs(p.x) < MAP / 2 - 2 && Math.abs(p.z) < MAP / 2 - 2) places.push({ name: e.tags.name, p, pr: PL[e.tags.place] }); }
  places.sort((a, b) => b.pr - a.pr); const seen = new Set();
  for (const pl of places.slice(0, 40)) { if (seen.has(pl.name)) continue; seen.add(pl.name); const t = pillTex(pl.name, pl.pr >= 4, 'place'), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: .82, depthTest: false, depthWrite: false })); s.renderOrder = 15; s.userData = { w: t.userData.w, h: t.userData.h, pr: pl.pr, p: pl.p, kind: 'place', lift: 2.2 }; s.raycast = () => { }; detG.add(s); labelSprites.push(s); }
  const seenRef = new Set();
  for (const r of refs.sort((a, b) => b.r - a.r)) { if (seenRef.has(r.ref) && seenRef.size > 40) continue; const nSame = [...seenRef].filter(x => x === r.ref).length; if (nSame) continue; seenRef.add(r.ref); const mid = r.pts[Math.floor(r.pts.length / 2)]; if (Math.abs(mid.x) > MAP / 2 - 3 || Math.abs(mid.z) > MAP / 2 - 3) continue; const t = pillTex(r.ref, false, 'ref'), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: .8, depthTest: false, depthWrite: false })); s.renderOrder = 14; s.userData = { w: t.userData.w, h: t.userData.h, pr: 0, p: mid, kind: 'ref', lift: .9 }; s.raycast = () => { }; detG.add(s); labelSprites.push(s); }
  detG.visible = S.lay.det !== false;
}
const _lp = new THREE.Vector3(); let _lt = 0;
function updateLabels(t) {
  if (!labelSprites.length || !detG.visible) return; const z = camera.zoom, k = 4.4 / Math.pow(z, .92), boxes = [];
  const sorted = labelSprites.slice().sort((a, b) => (b.userData.pr + (b.userData.kind === 'place' ? 10 : 0)) - (a.userData.pr + (a.userData.kind === 'place' ? 10 : 0)));
  for (const s of sorted) { const u = s.userData, y = (u.y ??= heightAt(clamp(u.p.x, -MAP / 2, MAP / 2), clamp(u.p.z, -MAP / 2, MAP / 2))) + u.lift; s.position.set(u.p.x, y, u.p.z);
    const sc = u.kind === 'ref' ? k * .62 : k * (u.pr >= 4 ? 1 : u.pr >= 3 ? .86 : .74); s.scale.set(sc * u.w / u.h, sc, 1);
    const minPr = z < 1.4 ? 3 : z < 2.6 ? 2 : 0; let vis = u.kind === 'ref' ? z > 1.2 : u.pr >= minPr;
    if (vis) { _lp.copy(s.position).project(camera); const px = (_lp.x + 1) / 2 * innerWidth, py = (1 - _lp.y) / 2 * innerHeight, w = u.w / u.h * sc * (renderer.domElement.height / renderer.getPixelRatio()) / (camera.top - camera.bottom), h = sc * (renderer.domElement.height / renderer.getPixelRatio()) / (camera.top - camera.bottom);
      const bx = [px - w / 2, py - h / 2, px + w / 2, py + h / 2]; if (boxes.some(b => bx[0] < b[2] && bx[2] > b[0] && bx[1] < b[3] && bx[3] > b[1])) vis = false; else boxes.push(bx); }
    s.visible = vis; }
}

/* ---------- loading a place ---------- */
async function applyArea({ id, name, g, d, cxr, sp, focus }) {
  $('#loading').classList.remove('done'); await new Promise(r => setTimeout(r, 30));
  P = { id, name, g, d, sp, cx: {} }; for (const k of Object.keys(cxr)) { const dec = NRE.decodeLayer(cxr[k]); P.cx[k] = { names: cxr[k].names, dec, lk: NRE.lookup(g, dec) }; }
  S.id = id; S.focus = focus; S.groups = null; clearGroup(world); clearGroup(dyn); clearGroup(spg); clearGroup(detG); labelSprites.length = 0; sel = null; $('#infoCard').hidden = true; $('#report').hidden = true;
  const seed = hashStr(id + name); buildTerrain(g, d, seed); P.tcl = scatter(g, d, seed + 1);
  syncUI(); rebuildDynamic(); buildSpecies();
  $('#loading').classList.add('done'); loadDetail(g);
}
async function loadPlace(id) {
  $('#loading').classList.remove('done'); await new Promise(r => setTimeout(r, 30));
  const pr = DATA.presets[id], j = await unz(pr.j), sp = await unz(pr.sp), cxr = pr.cx ? await unz(pr.cx) : {}, g = NRE.makeGrid(j.e, j.n, j.size), M = g.W * g.H;
  const d = { cls: NRE.unpack(j.cls, M), phi: NRE.unpack(j.phi, M), flags: NRE.unpack(j.flags, M), did: NRE.unpack(j.did, M), names: j.names };
  await applyArea({ id, name: j.name, g, d, cxr, sp, focus: j.focus }); say('');
}

/* ---------- live place search (postcode, town or grid reference) ---------- */
const say = t => { const el = $('#status'); if (el) el.textContent = t; };
async function readJSON(r, onBytes) {
  if (!r.body || !r.body.getReader) { const t = await r.text(); onBytes(t.length); return JSON.parse(t); }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const all = new Uint8Array(n); let k = 0; for (const q of parts) { all.set(q, k); k += q.length; }
  return JSON.parse(new TextDecoder().decode(all));
}
async function fetchRetry(url, tries = 4) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url); if (r.ok || (r.status < 500 && r.status !== 429) || i >= tries - 1) return r; }
    catch (err) { if (i >= tries - 1) throw err; }
    await new Promise(res => setTimeout(res, 700 * 2 ** i));
  }
}
const LAYER_NAME = { phi: 'priority habitat', sssi: 'SSSIs', nnr: 'national nature reserves', lnr: 'local nature reserves', aw: 'ancient woodland', fz: 'flood zones', le: 'Living England' };
async function locate(q) {
  q = q.trim(); if (!q) return null;
  const gr = NRE.parseGridRef(q); if (gr) return { e: gr[0], n: gr[1], name: q.toUpperCase().replace(/\s+/g, ' ') };
  if (/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(q)) {
    const r = await fetch('https://api.postcodes.io/postcodes/' + encodeURIComponent(q)); const j = await r.json();
    if (j.result) return { e: j.result.eastings, n: j.result.northings, name: j.result.postcode + (j.result.admin_district ? ', ' + j.result.admin_district : '') };
  }
  const r = await fetch('https://api.postcodes.io/places?limit=5&q=' + encodeURIComponent(q)); const j = await r.json();
  const pl = (j.result || [])[0]; if (!pl) return null;
  const en = pl.eastings && pl.northings ? [pl.eastings, pl.northings] : NRE.toBNG(pl.latitude, pl.longitude);
  return { e: en[0], n: en[1], name: pl.name_1 + (pl.county_unitary ? ', ' + pl.county_unitary : pl.region ? ', ' + pl.region : '') };
}
async function liveLoad(e, n, name, base) {
  if (S.busy) return; S.busy = true; $('#findBtn').disabled = true; document.querySelectorAll('#pad button').forEach(b => b.disabled = true);
  const g = NRE.makeGrid(Math.round(e), Math.round(n), 6000), L = {}; let bytes = 0;
  const show = () => say(`Fetching Natural England data for ${name}: ${(bytes / 1048576).toFixed(1)} MB received\u2026`); show();
  try {
    const C = {};
    const ctxJobs = ['alc', 'peat', 'cond'].map(async k => { let start = 0, got; const a = C[k] = [];
      do { const r = await fetchRetry(NRE.ctxUrl(k, g, start, 5000)); if (!r.ok) return; const j = await readJSON(r, b => { bytes += b; show(); }); got = (j.features || []).length; a.push(...(j.features || [])); start += got; } while (got === 5000); }).map(pr => pr.catch(() => {}));
    const skipped = new Set(), must = new Set(['le', 'phi']);
    await Promise.all(ctxJobs.concat(NRE.layerList(g).map(async l => {
      let start = 0, got; const a = [];
      try { do {
          const r = await fetchRetry(NRE.wfsUrl(l.slug, l.type, g, start, 5000)); if (!r.ok) throw new Error('the data service replied ' + r.status + ' for ' + LAYER_NAME[l.key]);
          const j = await readJSON(r, b => { bytes += b; show(); }); a.push(...(j.features || [])); got = (j.features || []).length; start += got;
        } while (got === 5000); (L[l.key] = L[l.key] || []).push(...a);
      } catch (err) { if (must.has(l.key)) throw err; skipped.add(LAYER_NAME[l.key]); L[l.key] = L[l.key] || []; }
    })));
    if (!(L.le || []).length) { say(`No Living England data at ${name}. The engine covers England only.`); return; }
    say('Building the 3D map\u2026'); await new Promise(r => setTimeout(r, 20));
    const d = NRE.rasterise(g, L), cxr = {}; for (const k of ['alc', 'peat', 'cond']) if (C[k] && C[k].length) cxr[k] = NRE.vecLayer(k, C[k], g);
    const opt = $('#place').querySelector('option[value="live"]') || (() => { const o = document.createElement('option'); o.value = 'live'; $('#place').appendChild(o); return o; })(); opt.textContent = name;
    await applyArea({ id: 'live', name, g, d, cxr, sp: { loading: true, pts: [] }, focus: S.focus }); P.base = base || name;
    say(`Live data for ${name}, ${(bytes / 1048576).toFixed(1)} MB.` + (skipped.size ? ` Not loaded this time (service busy): ${[...skipped].join(', ')}. Search again to retry.` : '') + ' Species and geology are still loading.');
    liveSpecies(g); loadBgs('rock', g); loadBgs('sup', g);
  } catch (err) {
    if (err instanceof TypeError && !bytes) say('This copy cannot reach the Natural England data service (it only works on the hosted GitHub Pages copy, not inside Claude). The four example places still work.');
    else say(`Natural England\u2019s data service is not answering properly just now (${err instanceof TypeError ? 'no reply' : err.message}). Wait a minute and try again, or use an example.`);
  } finally { S.busy = false; $('#findBtn').disabled = false; document.querySelectorAll('#pad button').forEach(b => b.disabled = false); }
}
async function liveSpecies(g) {
  try {
    const keys = new Map(); let off = 0, first = null, sk;
    do {
      const d = await (await fetch(NRE.gbifFacetUrl(g, off))).json(); if (P.g !== g) return;
      const f = Object.fromEntries((d.facets || []).map(x => [x.field, x.counts])); sk = f.SPECIES_KEY || []; for (const c of sk) keys.set(+c.name, c.count);
      if (!first) first = { total: d.count, cls: (f.CLASS_KEY || []).map(c => [+c.name, c.count]), kd: (f.KINGDOM_KEY || []).map(c => [+c.name, c.count]), ph: (f.PHYLUM_KEY || []).map(c => [+c.name, c.count]) };
      off += 1000;
    } while (sk.length === 1000 && off < 10000);
    first.nsp = keys.size; first.pts = [];
    const pri = [...keys].filter(([k]) => s41.has(k)), batches = []; let cur = [], sum = 0;
    for (const [k, c] of pri.slice().sort((a, b) => a[1] - b[1])) { if (c >= 280) { batches.push([k]); continue; } if (sum + c > 280 && cur.length) { batches.push(cur); cur = []; sum = 0; } cur.push(k); sum += c; }
    if (cur.length) batches.push(cur);
    const getJ = async url => { for (let t = 0; t < 7; t++) { let r; try { r = await fetch(url); } catch { r = { status: 599 }; } if (r.status === 429 || r.status >= 500) { await new Promise(z => setTimeout(z, 900 * (t + 1) + Math.random() * 600)); continue; } if (!r.ok) throw new Error(r.status); return r.json(); } throw new Error('busy'); };
    let ix = 0, done = 0;
    await Promise.all(Array.from({ length: 2 }, async () => { while (ix < batches.length) { const ks = batches[ix++]; if (P.g !== g) return;
      try { let o = 0, j; do { j = await getJ(NRE.gbifPointsUrl(g, ks, o)); first.pts.push(...NRE.spPoints(g, j.results || [])); o += 300; } while (!j.endOfRecords && ks.length > 1 && o < 600); } catch { }
      done++; say(`Mapping priority species records: ${Math.round(done / batches.length * 100)}%\u2026`); } }));
    if (P.g !== g) return; P.sp = first; buildSpecies(); say(`Live data for ${P.name}, including ${pri.length} priority species.`);
  } catch (e) { if (P.g === g) say('Species records could not be fetched from GBIF just now. The map and reports still work without them.'); }
}
async function loadBgs(k, g) {
  try { const feats = []; let off = 0, got;
    do { const r = await fetch(NRE.ctxUrl(k, g, off, 500)); if (!r.ok) throw new Error(r.status); const j = await r.json(); got = j.features || []; feats.push(...got); off += got.length; } while (got.length === 500 && off < 5000);
    if (P.g !== g) return; const v = NRE.vecLayer(k, feats, g, 6), dec = NRE.decodeLayer(v); P.cx[k] = { names: v.names, dec, lk: NRE.lookup(g, dec) };
  } catch (e) { /* geology is optional */ }
}
$('#find').addEventListener('submit', async e => {
  e.preventDefault(); const q = $('#q').value; if (!q.trim() || S.busy) return; say('Finding ' + q + '\u2026'); if (matchMedia('(max-width:760px)').matches) { }
  try { const pl = await locate(q); if (!pl) { say('No match for \u201C' + q + '\u201D. Try a postcode, a town or a grid reference.'); return; } liveLoad(pl.e, pl.n, pl.name); }
  catch (err) { say(err instanceof TypeError ? 'This copy cannot reach the place search (it only works on the hosted GitHub Pages copy, not inside Claude). The four examples still work.' : 'Search failed: ' + err.message); }
});
function syncUI() { $('#place').value = S.id; document.querySelectorAll('#focus button').forEach(b => b.classList.toggle('on', b.dataset.f === S.focus)); $('#pct').value = S.pct; }

/* ---------- picking, tooltips, readout ---------- */
const ray = new THREE.Raycaster(), v3 = new THREE.Vector3(), tip = $('#tip');
function toScreen(x, y, z) { v3.set(x, y, z).project(camera); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight, vis: v3.z < 1 }; }
function nearest(ev) {
  let best = null, bd = 18 * 18;
  for (const s of sites) { if (!dyn.userData.lab.visible) break; const p = toScreen(s.position.x, s.position.y, s.position.z), dx = p.x - ev.clientX, dy = p.y - ev.clientY - 4, dd = dx * dx + dy * dy; if (dd < Math.max(bd, 30 * 30) && dd < (best ? best.dd : 1e9)) best = { kind: 'site', s, dd }; }
  if (best) return best; bd = 24 * 24;
  if (spg.visible && spInst.mesh) { const t = TICK.uTime.value; for (let i = 0; i < spInst.pts.length; i++) { const it = spInst.pts[i], p = toScreen(it.x, it.y, it.z), dx = p.x - ev.clientX, dy = p.y - ev.clientY; if (Math.abs(dx) > 26 || Math.abs(dy) > 26) continue; const dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = { kind: 'sp', it, dd }; } } }
  return best;
}
function groundAt(ev) { ray.setFromCamera({ x: ev.clientX / innerWidth * 2 - 1, y: -(ev.clientY / innerHeight * 2 - 1) }, camera); let h = 1.2, p = new THREE.Vector3();
  for (let i = 0; i < 4; i++) { const t = (h - ray.ray.origin.y) / ray.ray.direction.y; ray.ray.at(t, p); h = heightAt(clamp(p.x, -MAP / 2, MAP / 2), clamp(p.z, -MAP / 2, MAP / 2)); } return p; }
function readout(ev) {
  const p = groundAt(ev), W = P.g.W, cx = Math.floor((p.x / MAP + .5) * W), cy = Math.floor((p.z / MAP + .5) * W), el = $('#readout');
  if (cx < 0 || cy < 0 || cx >= W || cy >= W) { el.hidden = true; return; } const i = cy * W + cx, d = P.d, bits = [NRE.LE[d.cls[i]]]; if (d.phi[i]) bits.push(NRE.GROUPS[d.phi[i]] + ' priority habitat'); if (d.did[i]) bits.push(d.names[d.did[i]]); if (R.pick[i]) bits.push('proposed new habitat');
  el.textContent = bits.join(' \u00B7 '); el.hidden = false;
}
const tierName = k => ['', 'Threatened', 'Near threatened or amber', 'Priority species'][tierOf(k)];
function showSpecies(it) {
  const t = it.t, u = it.u >= 0 ? (it.u <= 10 ? 'within about 10 m' : `within ${it.u} m`) : 'area only';
  return `<b>${t.v || t.n}</b>${t.v ? '<i>' + t.n + '</i><br>' : ''}${t.g} \u00B7 ${tierName(it.k)}<br>${it.yr ? 'Recorded ' + it.yr + ', ' : ''}placed ${u}`;
}
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; spin(false); });
renderer.domElement.addEventListener('pointermove', e => { if (!P || e.buttons) { tip.hidden = true; return; } if (e.pointerType === 'touch') return;
  const n = nearest(e); if (n && n.kind === 'sp') { tip.innerHTML = showSpecies(n.it); tip.hidden = false; tip.style.left = Math.min(e.clientX + 14, innerWidth - 250) + 'px'; tip.style.top = e.clientY + 14 + 'px'; renderer.domElement.style.cursor = 'pointer'; }
  else if (n) { tip.hidden = true; renderer.domElement.style.cursor = 'pointer'; } else { tip.hidden = true; renderer.domElement.style.cursor = ''; readout(e); } });
renderer.domElement.addEventListener('pointerup', e => { if (!down || !P) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null; if (moved > 6 || dt > 500) return;
  const n = nearest(e); if (!n) { $('#infoCard').hidden = true; if (e.pointerType === 'touch') { readout(e); const el = $('#readout'); el.hidden = false; } return; }
  if (n.kind === 'site') cardSite(n.s.userData); else cardSpecies(n.it); });
function cardSite({ site: o, p, y }) {
  const el = $('#infoCard'); const now = NRE.LE[o.now] || 'Mixed'; const near = (o.names || []).filter(Boolean);
  el.innerHTML = `<button class="x" aria-label="Close">\u00D7</button><h3>Site ${o.letter}: ${o.kind === 'Joined' ? 'joins up habitat' : 'makes habitat bigger'}</h3><div class="sub">${S.focus === 'heath' ? 'Heath and bog' : S.focus[0].toUpperCase() + S.focus.slice(1)} focus \u00B7 grid ref ${o.ref}</div><dl><dt>New habitat</dt><dd>${o.ha.toFixed(1)} ha</dd><dt>Today</dt><dd>${now}</dd>${o.joins && o.joins.size ? `<dt>Links</dt><dd>${o.joins.size} habitat patches</dd>` : ''}${near.length ? `<dt>Next to</dt><dd>${near.join(', ')}</dd>` : ''}</dl><button class="go">Fly to site</button><button class="go alt" id="cardRep">Proposal report</button>`;
  el.hidden = false; el.querySelector('.x').onclick = () => el.hidden = true; el.querySelector('.go').onclick = () => tweenView({ zoom: 4.2, tgt: new THREE.Vector3(p.x, y, p.z) }, 1100); el.querySelector('#cardRep').onclick = () => openReport(1 + R.sites.indexOf(o));
}
function cardSpecies(it) { const el = $('#infoCard'); el.innerHTML = `<button class="x" aria-label="Close">\u00D7</button><h3>${it.t.v || it.t.n}</h3><div class="sub"><i>${it.t.n}</i></div><dl><dt>Group</dt><dd>${it.t.g}</dd><dt>Status</dt><dd>${tierName(it.k)}</dd><dt>Recorded</dt><dd>${it.yr || 'date not given'}</dd><dt>Placed</dt><dd>${it.u >= 0 ? 'within ' + Math.max(it.u, 1) + ' m' : 'area only'}</dd></dl>`; el.hidden = false; el.querySelector('.x').onclick = () => el.hidden = true; }


/* ---------- proposal reports ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtHa = v => v >= 10 ? Math.round(v).toLocaleString('en-GB') : v.toFixed(1);
const pctS = v => Math.round(v * 100) + '%';
const FOCUS_NAME = { wood: 'woodland', grass: 'grassland', wet: 'wetland', heath: 'heath' };
const PRINCIPLES = {
  wood: ['Grow out from existing woods, ancient woodland first: they hold the seed, fungi and species new planting lacks.', 'Favour natural regeneration where seed trees are within about 100 m; plant only where it will not come.', 'Build structure: scrub edges, rides and glades matter as much as canopy.', 'Never plant on species-rich grassland, heath, bog or other priority habitat.'],
  grass: ['Use seed or green hay of local provenance, ideally from the next field over.', 'Low fertility is the goal: cut and remove, no fertiliser, and patience.', 'Link along road verges, field margins and slopes as well as whole fields.', 'Keep trees off the best grassland; scattered scrub is fine.'],
  wet: ['Start with water: where it sits, where it can be held, and who else depends on it.', 'Work with the floodplain; new wetland can store flood water as well as wildlife.', 'Make a mosaic of open water, reedbed, fen and wet grassland rather than one type.', 'Check archaeology early: wet ground keeps buried remains, and drainage changes can harm them.'],
  heath: ['Restore before you create: plantations on old heath come back best.', 'Heath needs poor, acid soils: test pH and nutrients before any re-creation.', 'Plan grazing from the start; without it, heath turns to scrub and woodland.', 'Keep open sand and bare ground for invertebrates and reptiles.']
};
const CHECKS = ['Ownership and the landowner\u2019s interest, including farm schemes already in place', 'Local Nature Recovery Strategy maps and measures for the area', 'Species and habitat records from the local environmental records centre', 'Historic environment record and any scheduled monuments', 'Soils on the ground: the land grade, peat and geology here are national-scale and provisional', 'Drainage and services (pipes, cables, overhead lines)', 'Public rights of way and access', 'A baseline habitat survey and the statutory biodiversity metric if Biodiversity Net Gain applies'];
const refOf = i => NRE.gridRef(P.g.x0 + (i % P.g.W + .5) * P.g.cell, P.g.y1 - (((i / P.g.W) | 0) + .5) * P.g.cell, 6);
function groundAtI(i) { const o = {}; for (const k of ['alc', 'peat', 'rock', 'sup']) { const L = P.cx[k]; if (L && L.lk.c[i]) o[k] = L.lk.c[i]; } return o; }
function siteGround(o) {
  const G = groundAtI(Math.min(P.g.H - 1, Math.round(o.cy)) * P.g.W + Math.min(P.g.W - 1, Math.round(o.cx))), C = NRE.CTX, b = [];
  if (G.alc) b.push(C.alc.classes[G.alc].split(',')[0]); if (G.peat) b.push(C.peat.classes[G.peat].toLowerCase());
  if (G.sup) b.push(C.sup.classes[G.sup].toLowerCase()); else if (G.rock) b.push(C.rock.classes[G.rock].toLowerCase());
  return { G, text: b.join(', ') };
}
function groundNote(o) {
  const { G } = siteGround(o), f = S.focus, n = [], rk = G.rock, su = G.sup;
  if (G.peat === 1 || G.peat === 2) n.push(f === 'wood' ? 'Peaty soil is mapped here: do not plant trees on deep peat; re-wetting for bog or wet heath may be the better outcome.' : 'Peaty soil is mapped here, which suits re-wetting.');
  if (f === 'wood' && (G.alc === 1 || G.alc === 2)) n.push(`This is provisionally ${NRE.CTX.alc.classes[G.alc].split(',')[0]}, best and most versatile farmland, so expect it to be contested; check the grade on site.`);
  if (f === 'heath') { if (rk === 1 || rk === 10 || su === 3 || su === 6) n.push('Sandstone or sandy deposits underneath suit acid heath.'); else if (rk === 5 || rk === 6) n.push('Chalk or limestone underneath means lime-rich soils: chalk heath or calcareous grassland is more likely than acid heath.'); }
  if (f === 'grass') { if (rk === 5 || rk === 6) n.push('Chalk or limestone underneath favours species-rich calcareous grassland.'); else if (su === 2) n.push('Alluvium suggests floodplain meadow.'); }
  if (f === 'wet') { if (su === 2 || su === 4 || su === 7) n.push('Alluvium, peat or clays underneath are a good sign for holding water.'); else if (su === 3) n.push('Free-draining sand and gravel underneath: water may be hard to hold.'); }
  return n.join(' ');
}
function action(o) {
  const f = S.focus, c = o.now, fz = o.fzShare > 0.3, name = NRE.LE[c].toLowerCase(), A = {}, Fn = FOCUS_NAME[f][0].toUpperCase() + FOCUS_NAME[f].slice(1);
  A.short = (o.kind === 'Joined' ? Fn + ' link on ' : Fn + ' extension on ') + name;
  if (f === 'wood') { A.how = c === 3 ? 'Let the scrub grow on into woodland by natural regeneration; keep out grazing and browse.' : c === 7 ? 'Control bracken, then plant or let oak, birch and rowan seed in from the next wood.' : 'Plant native broadleaves at varied density with open glades, or fence for natural regeneration where seed trees are near. Give it a graded scrub edge.'; if (fz) A.how += ' It sits in the floodplain, so favour wet woodland (alder, willow) and leaky woody features for natural flood management.'; }
  else if (f === 'grass') A.how = c === 6 ? 'Revert from arable: sow local seed or spread green hay from the nearest species-rich grassland, then cut and remove to bring fertility down.' : 'Stop fertiliser, take a late hay cut and remove it, then add green hay or seed from nearby species-rich grassland. Graze in late summer.';
  else if (f === 'wet') { A.how = 'Raise water levels with ditch blocking and sluices, dig shallow scrapes, and let wet grassland, fen or reedbed form depending on how much the water can be controlled.'; if (!fz) A.how += ' It sits outside the mapped flood zones, so check that water can be held here before committing.'; }
  else A.how = c === 2 ? 'Fell the conifer plantation, clear brash and needle litter to reach the old heath seed bank, then manage by grazing.' : c === 7 ? 'Control bracken, spread heather brash from nearby heath and graze lightly.' : c === 3 ? 'Clear most of the scrub, keep scattered trees, and graze.' : 'Re-create heath: test soil pH first, lower fertility and acidity if needed, then spread heather brash or seed.';
  const near = o.names && o.names.length ? o.names.join(' and ') : '';
  if (o.kind === 'Joined') { const l = o.links[0], ends = l && l.ends ? l.ends.map(refOf) : []; A.why = 'Joined: closes a gap in a least-cost route' + (ends.length ? ` between habitat near ${ends[0]} and near ${ends[1]}` : '') + (l && l.barrier ? `. The route crosses about ${Math.round(l.barrier / 10) * 10} m of built-up land or water, which needs a crossing, street trees or a green bridge` : '') + '.'; }
  else A.why = 'Bigger: extends existing ' + FOCUS_NAME[f] + (near ? ' at ' + near : '') + ', which cuts edge effects and holds more species.';
  A.near = near; const gn = groundNote(o); if (gn) A.how += ' ' + gn; return A;
}
function nearSpeciesList(o, m) {
  if (!P.sp || !P.sp.pts) return []; const g = P.g, x = (o.cx + .5) * g.cell, y = (o.cy + .5) * g.cell, c = new Map();
  for (const q of P.sp.pts) { const [k, qx, qy, , u] = Array.isArray(q) ? q : [q.k, q.x, q.y, q.yr, q.u]; if (u >= 0 && u <= 250 && (qx - x) ** 2 + (qy - y) ** 2 <= m * m) c.set(k, (c.get(k) || 0) + 1); }
  return [...c].filter(([k]) => s41.has(k)).sort((a, b) => tierOf(a[0]) - tierOf(b[0]) || b[1] - a[1]).map(([k]) => { const t = s41.get(k); return { name: t.v || t.n, g: t.g, tier: tierOf(k), tag: t.r ? t.r.replace('(PE)', '') : t.b === 'R' ? 'red-listed' : '' }; });
}
function siteReport(o) {
  const A = action(o), gd = siteGround(o).text, fz = o.fzShare, sp = nearSpeciesList(o, 500), today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const H = [], T = [], title = `Site ${o.letter}: ${A.short}`, FN = FOCUS_NAME[S.focus];
  H.push(`<h3><span class="big">${o.letter}</span>${esc(A.short)}</h3><div class="meta"><span>Grid ref ${esc(o.ref)}</span><span>${fmtHa(o.ha)} ha of new ${FN}</span><span>Today: ${esc(NRE.LE[o.now].toLowerCase())}</span><span>${o.kind === 'Joined' ? 'Joins habitat up' : 'Makes habitat bigger'}</span><span>${esc(P.name)} \u00B7 ${esc(today)}</span></div>`);
  T.push(`Proposal report, ${title}`, `${P.name} \u00B7 grid ref ${o.ref} \u00B7 ${fmtHa(o.ha)} ha new ${FN} \u00B7 today ${NRE.LE[o.now].toLowerCase()} \u00B7 ${today}`, '');
  H.push(`<h4>Why here</h4><p>${esc(A.why)}</p>`); T.push('WHY HERE', A.why, '');
  H.push(`<h4>What to do</h4><p>${esc(A.how)}</p>`); T.push('WHAT TO DO', A.how, '');
  const ctx = []; if (gd) ctx.push('Ground (provisional, national-scale data): ' + gd + '.'); ctx.push(fz > .95 ? 'The whole site is in Flood Zone 2 or 3.' : fz > .3 ? `About ${pctS(fz)} of the site is in Flood Zone 2 or 3.` : fz > .02 ? `A small part (${pctS(fz)}) of the site is in a flood zone.` : 'Not in a mapped flood zone.'); if (A.near) ctx.push('Next to: ' + A.near + '.');
  H.push(`<h4>Site context</h4><ul>${ctx.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); T.push('SITE CONTEXT', ...ctx.map(x => '- ' + x), '');
  const thr = sp.filter(x => x.tier === 1), oth = sp.filter(x => x.tier > 1);
  if (sp.length) { const li = [...thr.slice(0, 8).map(x => `${x.name} (${x.g.toLowerCase()}${x.tag ? ', ' + x.tag : ''})`), ...oth.slice(0, Math.max(0, 8 - thr.length)).map(x => `${x.name} (${x.g.toLowerCase()})`)];
    const intro = `Priority species recorded within about 500 m since 2000: ${thr.length} threatened, ${oth.length} other. Design the new habitat with them in mind.`;
    H.push(`<h4>Species to design for</h4><p>${esc(intro)}</p><ul>${li.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); T.push('SPECIES TO DESIGN FOR', intro, ...li.map(x => '- ' + x), ''); }
  else { const m = 'No precisely located priority species records within about 500 m. That is not the same as none being there: ask the records centre.'; H.push(`<h4>Species to design for</h4><p>${esc(m)}</p>`); T.push('SPECIES TO DESIGN FOR', m, ''); }
  H.push(`<h4>Design principles</h4><ul>${PRINCIPLES[S.focus].map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); T.push('DESIGN PRINCIPLES', ...PRINCIPLES[S.focus].map(x => '- ' + x), '');
  H.push(`<h4>Check before drawing a line</h4><ul>${CHECKS.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); T.push('CHECK BEFORE DRAWING A LINE', ...CHECKS.map(x => '- ' + x), '');
  const cav = 'Generated by the Nature Recovery Opportunity Engine from Natural England, Environment Agency, British Geological Survey and GBIF open data. A modelled first look for discussion, not a survey or a plan.';
  H.push(`<p class="cap">${esc(cav)}</p>`); T.push(cav); return { title, html: H.join(''), text: T.join('\n') };
}
function overviewReport() {
  const b = R.before, a = R.after, FN = FOCUS_NAME[S.focus], today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), H = [], T = [], title = `Overview: new ${FN}, ${P.name}`;
  const aim = b.ha >= 5 ? `Use about ${fmtHa(R.newHa)} ha (${S.pct}% of the land) to make ${FN} more, bigger and better joined. Modelled outcome: ${b.nets} networks become ${a.nets}, the largest grows from ${fmtHa(b.largest)} to ${fmtHa(a.largest)} ha, and the share of habitat in it rises from ${pctS(b.share)} to ${pctS(a.share)}.` : `There is little mapped ${FN} here. Create new ${FN} next to what exists, then look wider for a network to join.`;
  H.push(`<h3>${esc(title)}</h3><div class="meta"><span>${S.pct}% land budget</span><span>${R.allSites} sites, top ${R.sites.length} reported</span><span>${esc(today)}</span></div>`);
  H.push(`<div class="kf"><div><strong>${fmtHa(R.newHa)} ha</strong>new habitat</div><div><strong>${b.nets} \u2192 ${a.nets}</strong>separate networks</div><div><strong>${pctS(b.share)} \u2192 ${pctS(a.share)}</strong>habitat in the largest network</div></div>`);
  H.push(`<h4>The aim</h4><p>${esc(aim)}</p>`); T.push(`Proposal report, ${title}`, `${today}`, '', 'THE AIM', aim, '');
  H.push(`<h4>Sites at a glance</h4><table><thead><tr><th>Site</th><th>Grid ref</th><th>Area</th><th>Now</th><th>Proposal</th></tr></thead><tbody>${R.sites.map(o => `<tr><td><b>${o.letter}</b></td><td>${esc(o.ref)}</td><td>${fmtHa(o.ha)} ha</td><td>${esc(NRE.LE[o.now])}</td><td>${esc(action(o).short)}</td></tr>`).join('')}</tbody></table>`);
  T.push('SITES AT A GLANCE', ...R.sites.map(o => `${o.letter}. ${o.ref}, ${fmtHa(o.ha)} ha, now ${NRE.LE[o.now].toLowerCase()}: ${action(o).short}`), '');
  H.push(`<h4>Design principles</h4><ul>${PRINCIPLES[S.focus].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="cap">Open a site tab for its full report.</p>`); T.push('DESIGN PRINCIPLES', ...PRINCIPLES[S.focus].map(x => '- ' + x));
  return { title, html: H.join(''), text: T.join('\n') };
}
let repCur = 0, repData = [];
function openReport(idx = 0) {
  if (!R) return; repData = [overviewReport(), ...R.sites.map(siteReport)];
  $('#rTabs').innerHTML = ['Overview', ...R.sites.map(o => 'Site ' + o.letter)].map((t, i) => `<button role="tab" data-i="${i}">${t}</button>`).join('');
  $('#rTabs').querySelectorAll('button').forEach(b => b.onclick = () => showRep(+b.dataset.i)); $('#report').hidden = false; showRep(Math.min(idx, repData.length - 1)); $('#infoCard').hidden = true;
}
function showRep(i) { repCur = i; $('#rTabs').querySelectorAll('button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-selected', k === i); }); $('#rTitle').textContent = repData[i].title; $('#rSheet').innerHTML = repData[i].html; $('#rSheet').scrollTop = 0; $('#rCopy').textContent = 'Copy report'; }
$('#rClose').onclick = () => { $('#report').hidden = true; }; $('#report').addEventListener('click', e => { if (e.target.id === 'report') $('#report').hidden = true; });
$('#rCopy').onclick = async () => { const t = repData[repCur].text; try { await navigator.clipboard.writeText(t); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { } ta.remove(); } $('#rCopy').textContent = 'Copied'; setTimeout(() => $('#rCopy').textContent = 'Copy report', 1800); };
$('#repBtn').onclick = () => { openReport(0); $('#panel').classList.remove('open'); };
addEventListener('keydown', e => { if (e.key === 'Escape') $('#report').hidden = true; });


/* ---------- move the mapped square ---------- */
let STEP = 1000;
function nudge(dx, dy) { if (!P || S.busy) return; const g = P.g, x = g.cx + dx * STEP, y = g.cy + dy * STEP, base = (P.base || P.name).replace(/ \(SE?.*\)$/, ''); P.base = base; liveLoad(x, y, `${base} (${NRE.gridRef(x, y, 6)})`, base); }
document.querySelectorAll('#pad [data-d]').forEach(b => b.onclick = () => { const d = b.dataset.d; nudge(d === 'e' ? 1 : d === 'w' ? -1 : 0, d === 'n' ? 1 : d === 's' ? -1 : 0); });
document.querySelectorAll('#step button').forEach(b => b.onclick = () => { STEP = +b.dataset.s; document.querySelectorAll('#step button').forEach(q => q.classList.toggle('on', q === b)); });
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || !e.shiftKey) return; const m = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (m) { e.preventDefault(); nudge(...m); } });

/* ---------- UI ---------- */
function spin(on) { controls.autoRotate = on ?? !controls.autoRotate; $('#spin').classList.toggle('on', controls.autoRotate); }
function setWhen(v) { S.mode = v; document.querySelectorAll('#when button').forEach(b => b.classList.toggle('on', +b.dataset.w === v)); recolourPlants(); }
$('#place').innerHTML = Object.entries(DATA.presets).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
$('#place').onchange = e => { if (e.target.value !== 'live') loadPlace(e.target.value); };
document.querySelectorAll('#focus button').forEach(b => b.onclick = () => { S.focus = b.dataset.f; syncUI(); rebuildDynamic(); });
let pctT = null; $('#pct').oninput = e => { S.pct = +e.target.value; clearTimeout(pctT); pctT = setTimeout(() => rebuildDynamic(), 120); };
document.querySelectorAll('#layers .tog').forEach(b => b.onclick = () => { const k = b.dataset.l; S.lay[k] = !S.lay[k]; b.classList.toggle('on', S.lay[k]); if (k === 'sp') { spg.visible = S.lay.sp; drawSpFilter(); } if (k === 'cor') dyn.userData.cor && (dyn.userData.cor.visible = S.lay.cor); if (k === 'edge') coreOverlay && (coreOverlay.visible = S.lay.edge); if (k === 'lab') dyn.userData.lab && (dyn.userData.lab.visible = S.lay.lab); if (k === 'det') detG.visible = S.lay.det; });
document.querySelectorAll('#when button').forEach(b => b.onclick = () => setWhen(+b.dataset.w));
$('#rotL').onclick = () => tweenView({ az: controls.getAzimuthalAngle() - Math.PI / 2 }, 700); $('#rotR').onclick = () => tweenView({ az: controls.getAzimuthalAngle() + Math.PI / 2 }, 700);
const TILTS = [.72, 1.0, 1.24]; $('#tilt').onclick = () => { S.tilt = (S.tilt + 1) % 3; tweenView({ pol: TILTS[S.tilt] }, 600); };
$('#spin').onclick = () => spin(); $('#reset').onclick = () => { spin(false); S.tilt = 1; tweenView({ az: VIEW.az, pol: VIEW.pol, zoom: VIEW.zoom, tgt: new THREE.Vector3(0, 0, 0) }, 900); };
$('#menuBtn').onclick = () => { const o = $('#panel').classList.toggle('open'); $('#menuBtn').textContent = o ? 'Close' : 'Controls'; $('#menuBtn').setAttribute('aria-expanded', o); };
addEventListener('keydown', e => { if (e.key === 'Escape') $('#infoCard').hidden = true; });

/* ---------- loop ---------- */
const clock = new THREE.Clock(); let introT = null;
function frame() {
  requestAnimationFrame(frame); const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime; TICK.uTime.value = t; TICK.uScale.value = 1 / Math.pow(camera.zoom, .4);
  const now = performance.now(); for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i], k = clamp((now - tw.t0) / tw.ms, 0, 1); tw.f(k); if (k >= 1) tweens.splice(i, 1); }
  const target = S.mode > 0 && !introT ? 1 : 0; const ht = S.mode === 1 && !introT ? 1 : 0; hl += (ht - hl) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(hl - ht) < .002) hl = ht; TICK.uMute.value = hl * hl * (3 - 2 * hl); if (ICON_MAT) ICON_MAT.uniforms.uPx.value = Math.min(110, (renderer.domElement.height / renderer.getPixelRatio()) / (camera.top - camera.bottom) * 4.6 * Math.pow(camera.zoom, .55) * renderer.getPixelRatio()); growth += (target - growth) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(growth - target) < .002) growth = target; TICK.uGrow.value = growth * growth * (3 - 2 * growth);  const ft = S.mode === 2 && !introT ? 1 : 0; fu += (ft - fu) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(fu - ft) < .002) fu = ft; if (overlayPick) overlayPick.material.opacity = hl; if (overlayFut) overlayFut.material.opacity = fu;
  const ss = 7.2 / Math.pow(camera.zoom, .62); sites.forEach((s, i) => { s.scale.set(ss, ss, 1); s.position.y = s.userData.y + 4.6 * (1 / Math.pow(camera.zoom, .15)) + Math.sin(t * 2 + i) * .25; });
  if (dyn.userData.lab) dyn.userData.lab.children.forEach(c => { if (c.userData.pulse !== undefined) { const k = (t * .9 + c.userData.pulse * .3) % 1; c.scale.setScalar(1 + k * 1.6); c.material.opacity = .8 * (1 - k); } });
  const cor = dyn.userData.cor; if (cor && cor.visible && cor.children[0] && cor.userData.dots) { /* pulse via uniform-free trick: slow colour breathing */ cor.children[0].material.emissiveIntensity = .3 + .2 * Math.sin(t * 2.4); }
  const pos = controls.target; const lim = MAP * .46; const before = pos.clone(); pos.x = clamp(pos.x, -lim, lim); pos.z = clamp(pos.z, -lim, lim); camera.position.add(pos.clone().sub(before));
  updateLabels(t); controls.update(); $('#needle').style.transform = `rotate(${controls.getAzimuthalAngle()}rad)`;
  renderer.render(scene, camera);
}

/* ---------- start ---------- */
(async function init() {
  s41 = new Map((await unz(DATA.s41)).map(o => [o.k, o]));
  const first = new URLSearchParams(location.search).get('place') || 'levels';
  applyView(VIEW.az - .7, VIEW.pol - .25, .55 * VIEW.zoom, VIEW.tgt); await loadPlace(DATA.presets[first] ? first : 'levels');
  introT = performance.now(); tweenView({ az: VIEW.az, pol: VIEW.pol, zoom: VIEW.zoom, tgt: VIEW.tgt }, 2200); setTimeout(() => { introT = null; }, 1500);
  frame(); const toast = $('#toast'); setTimeout(() => toast.classList.add('show'), 900); setTimeout(() => toast.classList.remove('show'), 6500);
  window.__v3 = { openReport, ready: true, setView: (az, pol, zoom, x = 0, z = 0) => { tweens.length = 0; applyView(az, pol, zoom, new THREE.Vector3(x, 0, z)); }, load: loadPlace, S, spin, cardSite, sites };
})();
