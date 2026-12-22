// 제물포 항구 장면. 모든 형태는 코드로 만들고, 화풍은 세 가지 셰이더가 정한다.
//  1) 단청 안료 색만 쓰는 3단 명암  2) 등심선을 따라 결이 생기는 바다  3) 먹선·번짐·종이 결을 입히는 마무리
import * as THREE from "three";
const { PI, sin, cos, exp, max, min, abs, sqrt, floor, hypot } = Math;
const mix = (a, b, t) => a + (b - a) * t, sat = (v) => max(0, min(1, v)), ss = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const seeded = (n) => () => { n = (Math.imul(n ^ (n >>> 15), 2246822519) + 374761393) >>> 0; return n / 4294967296; };
const C = (h) => new THREE.Color(h);
// 단청 안료: 뇌록, 석간주, 장단, 삼청, 호분, 황, 먹
export const PIG = { noerok: "#5c9a86", seok: "#8a3527", jang: "#e2552d", sam: "#2f6d94", ho: "#f1ece0", hwang: "#dfa53c", meok: "#22252b" };

// ---------- 지형 ----------
const shore = (x) => 5 * sin(x * 0.045 + 0.6) + 2.2 * sin(x * 0.13 + 1);
const HILLS = [[-14, -42, 17, 17], [24, -52, 22, 21], [-52, -46, 18, 20], [62, -40, 15, 18], [-84, -30, 14, 17], [92, -58, 22, 24], [2, -84, 27, 30], [-60, -88, 25, 28]];
const ISLE = [[-62, 47, 11, 12], [-72, 56, 9, 10], [-55, 55, 7, 8]];
const REEF = [30, 38];
export function ground(x, z) {
  const d = shore(x) - z; let h;
  if (d > 0) {
    h = 1.75 + ss(0, 5, d) * 0.5 + ss(9, 30, d) * 2.2;
    for (const [a, b, hh, r] of HILLS) h += hh * exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r)) * ss(10, 26, d);
    h += (sin(x * 0.31 + z * 0.17) + sin(z * 0.43 - x * 0.21)) * 0.22 * ss(12, 24, d);
  } else {
    h = max(-6.5, 1.75 * (1 - ss(0, 1.6, -d)) + (0.95 + d * 0.052) * ss(0, 1.6, -d) - ss(30, 46, -d) * 4.6);
    h += sin(x * 0.5 + sin(z * 0.3) * 2) * 0.09 * ss(2, 8, -d);
    const g = abs(x - 14 - 7 * sin(z * 0.07)); h -= 1.5 * exp(-g * g / 9) * ss(3, 12, -d); // 갯골
  }
  for (const [a, b, hh, r] of ISLE) h += hh * exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r)) * 1.05;
  h += 5.2 * exp(-((x - REEF[0]) ** 2 + (z - REEF[1]) ** 2) / 14);
  return h;
}

// ---------- 형태를 모으는 도구 ----------
class Shape {
  p = []; c = []; g = [];
  tri(a, b, d, col, glow = 0) { for (const v of [a, b, d]) { this.p.push(v[0], v[1], v[2]); this.c.push(col.r, col.g, col.b); this.g.push(glow); } return this; }
  quad(a, b, c, d, col, glow) { return this.tri(a, b, c, col, glow).tri(a, c, d, col, glow); }
  box(x, y, z, w, h, d, col, glow = 0) {
    col = col.isColor ? col : C(col); const X = w / 2, Z = d / 2, q = (a, b, c, e) => this.quad(a, b, c, e, col, glow);
    const v = (i, j, k) => [x + i * X, y + j * h, z + k * Z];
    q(v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1)); q(v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1));
    q(v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1)); q(v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1)); q(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1)); return this;
  }
  geo(g, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0) {
    const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position; col = col.isColor ? col : C(col); const c0 = cos(ry), s0 = sin(ry);
    for (let i = 0; i < a.count; i++) { const px = a.getX(i) * sx, py = a.getY(i) * sy, pz = a.getZ(i) * sz; this.p.push(x + px * c0 + pz * s0, y + py, z - px * s0 + pz * c0); this.c.push(col.r, col.g, col.b); this.g.push(0); } return this;
  }
  cyl(x, y, z, r0, r1, h, col, n = 10) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, n), col, x, y + h / 2, z); }
  /** 휘어 올라가는 기와지붕: 골이 보이도록 줄마다 높낮이와 색을 바꾼다 */
  roof(x, y, z, w, d, h, col = "#3a4149", lift = 0.35, hip = 0.55, ribs = 13) {
    const a = C(col), b = a.clone().multiplyScalar(0.72), M = 5, f = (i, j, side) => { const u = (i / ribs) * 2 - 1, t = j / M, px = u * mix(w / 2 * hip, w / 2, t), up = abs(u) ** 3 * lift * t * t; return [x + px, y + h * (1 - t) ** 1.45 + up + (i % 2 ? 0.05 : 0), z + side * t * d / 2]; };
    for (const s of [1, -1]) for (let i = 0; i < ribs; i++) for (let j = 0; j < M; j++) { const q = [f(i, j, s), f(i, j + 1, s), f(i + 1, j + 1, s), f(i + 1, j, s)]; if (s < 0) q.reverse(); this.quad(...q, i % 2 ? a : b); }
    for (const e of [0, ribs]) for (let j = 0; j < M; j++) { const q = [f(e, j, 1), f(e, j, -1), f(e, j + 1, -1), f(e, j + 1, 1)]; if (e) q.reverse(); q.reverse(); this.quad(...q, b); }
    this.box(x, y + h - 0.05, z, w * hip + 0.12, 0.17, 0.2, a.clone().multiplyScalar(1.25)); return this;
  }
  gable(x, y, z, w, d, h, col) { const c = C(col), X = w / 2, Z = d / 2; this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, y + h, z], [x - X, y + h, z], c).quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, y + h, z], [x + X, y + h, z], c); this.tri([x + X, y, z + Z], [x + X, y, z - Z], [x + X, y + h, z], c).tri([x - X, y, z - Z], [x - X, y, z + Z], [x - X, y + h, z], c); return this; }
  win(x, y, z, w, h, side = "z") { return side === "z" ? this.box(x, y, z, w, h, 0.06, "#2b3440", 1) : this.box(x, y, z, 0.06, h, w, "#2b3440", 1); }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("aGlow", new THREE.Float32BufferAttribute(this.g, 1)); g.computeVertexNormals(); return g; }
}
const wood = "#6b4a36", plaster = "#e9dfc8", stone = "#a9a294";
const MODEL = {
  thatch(s) { s.box(0, 0, 0, 2.5, 0.2, 1.8, stone).box(0, 0.2, 0, 2.3, 1, 1.55, plaster); for (const x of [-1.12, -0.4, 0.4, 1.12]) s.box(x, 0.2, 0.79, 0.1, 1, 0.08, wood); s.win(0, 0.3, 0.8, 0.62, 0.72).win(-0.76, 0.55, 0.8, 0.4, 0.38);
    const g = new THREE.SphereGeometry(1, 14, 5, 0, PI * 2, 0, PI / 2); s.geo(g, "#c99f55", 0, 1.1, 0, 1.72, 0.95, 1.3); for (let i = -2; i <= 2; i++) s.box(i * 0.5, 2.02 - abs(i) * 0.12, 0, 0.05, 0.05, 1.1 - abs(i) * 0.2, "#9a7434"); },
  giwa(s) { s.box(0, 0, 0, 3.6, 0.35, 2.4, stone).box(0, 0.35, 0, 3.1, 1.15, 1.9, plaster); for (const x of [-1.52, -0.75, 0, 0.75, 1.52]) s.box(x, 0.35, 0.97, 0.13, 1.15, 0.1, PIG.seok); s.box(0, 1.4, 0.97, 3.15, 0.14, 0.12, PIG.noerok); for (const x of [-1.1, -0.36, 0.38, 1.12]) s.win(x, 0.5, 0.96, 0.5, 0.8); s.roof(0, 1.5, 0, 4.4, 3.3, 1.15); },
  shop(s) { s.box(0, 0, 0, 2.2, 1.35, 2, "#5a4334").box(0, 1.35, -0.1, 2.1, 1.05, 1.7, "#4b382d"); for (const x of [-0.6, 0, 0.6]) s.win(x, 0.2, 1.01, 0.46, 0.85).win(x, 1.6, 0.77, 0.42, 0.5); s.box(0, 1.32, 1.18, 2.4, 0.08, 0.7, "#3a4149"); s.box(-0.85, 0.35, 1.12, 0.24, 0.85, 0.06, PIG.sam); s.roof(0, 2.4, -0.1, 2.7, 2.5, 0.8, "#464c54", 0.08, 0.75, 11); },
  china(s) { s.box(0, 0, 0, 2.3, 2.4, 2.1, "#8d8a80"); for (const x of [-0.72, 0, 0.72]) s.win(x, 1.5, 1.06, 0.4, 0.62).box(x, 0.1, 1.06, 0.5, 0.95, 0.07, PIG.jang); s.box(0, 1.18, 1.12, 2.35, 0.2, 0.12, PIG.hwang).box(0, 2.32, 1.08, 2.4, 0.12, 0.14, PIG.seok); s.roof(0, 2.42, 0, 2.7, 2.6, 0.95, "#4d5a55", 0.42, 0.7, 11); },
  villa(s) { s.box(0, 0, 0, 3.1, 0.4, 2.7, stone).box(0, 0.4, 0, 2.7, 2.3, 2.2, PIG.ho); for (const x of [-1.2, -0.4, 0.4, 1.2]) s.box(x, 0.4, 1.32, 0.12, 1.15, 0.12, "#fff"); s.box(0, 1.5, 1.25, 2.9, 0.12, 0.62, "#dcd3c1"); for (const x of [-0.8, 0, 0.8]) s.win(x, 0.6, 1.11, 0.42, 0.72).win(x, 1.75, 1.11, 0.42, 0.68); s.roof(0, 2.7, 0, 3.2, 2.8, 1.15, "#a4452f", 0, 0.35, 9); s.box(0.8, 3.1, -0.3, 0.34, 1.05, 0.34, "#8a4a38"); },
  customs(s) { s.box(0, 0, 0, 7.2, 0.6, 4.6, stone).box(0, 0.6, 0, 6.2, 3.1, 3.4, "#f4f0e6"); for (let i = 0; i < 8; i++) { const x = -3 + i * 6 / 7; s.box(x, 0.6, 2.05, 0.18, 1.45, 0.18, "#fff").box(x, 2.15, 2.05, 0.16, 1.35, 0.16, "#fff"); } s.box(0, 2.05, 1.95, 6.6, 0.14, 0.75, "#d9d2c2").box(0, 3.5, 1.95, 6.7, 0.16, 0.85, "#d9d2c2"); for (let i = 0; i < 7; i++) { const x = -2.57 + i * 6 / 7; s.win(x, 0.8, 1.71, 0.45, 1).win(x, 2.35, 1.71, 0.45, 0.9); } s.roof(0, 3.7, 0, 7.3, 4.9, 1.45, "#3f6f62", 0, 0.5, 19); s.box(0, 4.4, 0, 1.5, 1.35, 1.5, "#f4f0e6"); s.roof(0, 5.75, 0, 2, 2, 0.95, "#3f6f62", 0.1, 0.12, 7); s.win(0, 4.75, 0.76, 0.5, 0.65); s.cyl(0, 6.6, 0, 0.05, 0.04, 2.6, "#fff", 6); },
  wh(s) { s.box(0, 0, 0, 4.4, 2.2, 3, "#97452f"); for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) s.box(x, 0, 1.52, 0.22, 2.2, 0.14, "#7c3524"); s.box(0, 0.05, 1.56, 0.85, 1.5, 0.08, "#2f4a43").box(-1.65, 0.05, 1.56, 0.55, 1.2, 0.08, "#2f4a43").box(1.65, 0.05, 1.56, 0.55, 1.2, 0.08, "#2f4a43"); s.gable(0, 2.2, 0, 4.8, 3.5, 1.15, "#59626a"); s.box(0, 1.75, 1.6, 1.5, 0.35, 0.06, PIG.ho); },
  gran(s) { for (const x of [-1.9, -0.65, 0.65, 1.9]) for (const z of [-0.7, 0.7]) s.cyl(x, 0, z, 0.16, 0.13, 0.7, stone, 6); s.box(0, 0.7, 0, 4.5, 1.25, 2, "#a57d4e"); for (let i = -4; i <= 4; i++) s.box(i * 0.5, 0.7, 1.03, 0.08, 1.25, 0.06, wood); s.roof(0, 1.95, 0, 5.4, 3.2, 1.05, "#c99f55", 0.1, 0.72, 15); },
  school(s) { MODEL.giwa(s); s.box(-2.5, 0, 1.9, 0.1, 0.8, 0.1, wood).box(2.5, 0, 1.9, 0.1, 0.8, 0.1, wood).cyl(2.1, 0, 1.6, 0.05, 0.04, 3.4, wood, 6).box(2.45, 2.7, 1.6, 0.7, 0.46, 0.04, PIG.ho); },
  guild(s) { s.box(0, 0, 0, 5.2, 0.6, 3.4, stone).box(0, 0.6, -0.2, 4.4, 1.5, 2.3, plaster); for (let i = 0; i < 6; i++) s.cyl(-2.15 + i * 0.86, 0.6, 1.3, 0.12, 0.11, 1.55, PIG.seok, 8); s.box(0, 2.05, 1.3, 4.6, 0.18, 0.18, PIG.noerok).box(0, 2.22, 1.3, 4.6, 0.1, 0.2, PIG.jang); for (const x of [-1.6, -0.55, 0.55, 1.6]) s.win(x, 0.75, 0.97, 0.7, 1.05); s.roof(0, 2.3, 0, 6.4, 4.6, 1.6, "#343b43", 0.62, 0.55, 17); s.box(0, 1.72, 1.45, 1.3, 0.36, 0.06, PIG.meok); },
  light(s) { s.cyl(0, 0, 0, 1.3, 1.2, 0.5, stone, 14).cyl(0, 0.5, 0, 0.92, 0.6, 5, PIG.ho, 14).cyl(0, 2.2, 0, 0.8, 0.74, 0.8, PIG.jang, 14).cyl(0, 5.5, 0, 0.95, 0.95, 0.16, PIG.meok, 14).cyl(0, 5.66, 0, 0.46, 0.46, 0.85, "#f7d98a", 10).cyl(0, 6.5, 0, 0.72, 0.05, 0.6, PIG.jang, 14); for (let i = s.g.length - 1, n = 0; n < 0; n++, i--); },
  stall(s) { for (const [x, z] of [[-0.8, -0.5], [0.8, -0.5], [-0.8, 0.5], [0.8, 0.5]]) s.box(x, 0, z, 0.07, 1.25, 0.07, wood); s.quad([-1, 1.1, 0.75], [1, 1.1, 0.75], [1, 1.45, -0.6], [-1, 1.45, -0.6], C(PIG.ho)); s.box(0, 0, 0.1, 1.5, 0.5, 0.7, "#8b6239").box(-0.4, 0.5, 0.1, 0.4, 0.2, 0.4, PIG.hwang).box(0.25, 0.5, 0.1, 0.5, 0.16, 0.4, "#7f9a4d"); },
  pine(s) { s.cyl(0, 0, 0, 0.16, 0.1, 1.5, "#6a4030", 6); const b = new THREE.SphereGeometry(1, 9, 5); s.geo(b, "#2f5f4a", 0.1, 1.75, 0, 1.15, 0.42, 1).geo(b, "#386d54", -0.25, 2.25, 0.1, 0.85, 0.36, 0.75).geo(b, "#427a5e", 0.15, 2.65, -0.05, 0.52, 0.28, 0.5); },
  man(s) { for (const x of [-0.065, 0.065]) s.box(x, 0, 0, 0.09, 0.36, 0.11, "#e4dcc9").box(x, 0, 0.03, 0.09, 0.06, 0.17, PIG.meok); s.cyl(0, 0.26, 0, 0.17, 0.1, 0.58, PIG.ho, 7).box(-0.15, 0.44, 0.02, 0.08, 0.36, 0.1, "#ded6c4").box(0.15, 0.44, 0.02, 0.08, 0.36, 0.1, "#ded6c4").box(0, 0.6, 0.1, 0.16, 0.04, 0.03, PIG.sam).cyl(0, 0.84, 0, 0.07, 0.075, 0.17, "#cf9d78", 7).cyl(0, 1, 0, 0.23, 0.23, 0.015, PIG.meok, 12).cyl(0, 1.01, 0, 0.085, 0.07, 0.17, PIG.meok, 8); },
  woman(s) { s.cyl(0, 0, 0, 0.23, 0.1, 0.6, PIG.seok, 9).cyl(0, 0.58, 0, 0.115, 0.09, 0.22, PIG.hwang, 7).box(-0.13, 0.5, 0.04, 0.07, 0.27, 0.09, "#e8c88a").box(0.13, 0.5, 0.04, 0.07, 0.27, 0.09, "#e8c88a").cyl(0, 0.79, 0, 0.065, 0.07, 0.15, "#d9ab86", 7).cyl(0, 0.88, -0.02, 0.085, 0.06, 0.1, PIG.meok, 7).box(0, 0.8, -0.1, 0.13, 0.1, 0.09, PIG.meok); s.cyl(0, 0.98, 0, 0.19, 0.15, 0.13, "#c99f55", 9); },
  worker(s) { for (const x of [-0.065, 0.065]) s.box(x, 0, 0, 0.09, 0.38, 0.11, "#d9cfb8"); s.cyl(0, 0.36, 0, 0.13, 0.12, 0.4, "#5f8f82", 7).box(-0.15, 0.42, 0.02, 0.08, 0.33, 0.1, "#e4dcc9").box(0.15, 0.42, 0.02, 0.08, 0.33, 0.1, "#e4dcc9").cyl(0, 0.76, 0, 0.07, 0.075, 0.16, "#c08a64", 7).box(0, 0.86, 0, 0.17, 0.045, 0.17, PIG.ho).cyl(0, 0.9, 0, 0.05, 0.035, 0.08, PIG.meok, 6); },
  bush(s) { const g = new THREE.SphereGeometry(1, 7, 4); s.geo(g, "#5d7a45", 0, 0.15, 0, 0.75, 0.5, 0.65).geo(g, "#6c8a4d", 0.45, 0.15, 0.2, 0.45, 0.36, 0.45); },
  porter(s) { s.box(-0.065, 0, 0, 0.09, 0.34, 0.11, "#d9cfb8").box(0.065, 0, 0, 0.09, 0.34, 0.11, "#d9cfb8").cyl(0, 0.3, 0, 0.13, 0.12, 0.34, "#e6dcc6", 7).cyl(0, 0.6, 0, 0.09, 0.08, 0.17, "#c79169", 6).box(-0.13, 0.12, -0.17, 0.04, 0.85, 0.05, wood).box(0.13, 0.12, -0.17, 0.04, 0.85, 0.05, wood); for (const y of [0.42, 0.68]) { const g = new THREE.CylinderGeometry(0.14, 0.14, 0.56, 7); g.rotateZ(PI / 2); s.geo(g, "#d0a75c", 0, y, -0.32); } s.box(0, 0.74, 0, 0.2, 0.05, 0.2, PIG.ho); },
  sack(s) { const g = new THREE.CylinderGeometry(0.19, 0.19, 0.62, 7); g.rotateZ(PI / 2); s.geo(g, "#d0a75c", 0, 0.19, 0); s.box(-0.16, 0, 0, 0.05, 0.385, 0.39, "#8f6b2f").box(0.16, 0, 0, 0.05, 0.385, 0.39, "#8f6b2f"); },
  jar(s) { const g = new THREE.SphereGeometry(1, 9, 6); for (const [x, z, r] of [[0, 0, 0.3], [0.62, 0.1, 0.24], [0.3, -0.5, 0.34], [-0.42, -0.35, 0.22]]) { s.geo(g, "#5a3528", x, r * 1.05, z, r, r * 1.15, r); s.cyl(x, r * 2, z, r * 0.62, r * 0.66, 0.07, "#3d241c", 9); } },
  fence(s) { for (let i = 0; i < 9; i++) s.box(-1.6 + i * 0.4, 0, sin(i * 3) * 0.04, 0.07, 0.75 + sin(i * 5) * 0.1, 0.07, "#8f6f49"); s.box(0, 0.42, 0.05, 3.4, 0.06, 0.04, "#7c5c3a").box(0, 0.2, 0.05, 3.4, 0.05, 0.04, "#7c5c3a"); },
  wash(s) { s.cyl(-1.3, 0, 0, 0.05, 0.04, 1.6, "#6b4a36", 5).cyl(1.3, 0, 0, 0.05, 0.04, 1.6, "#6b4a36", 5).box(0, 1.5, 0, 2.6, 0.025, 0.025, "#4b382d"); [["#f1ece0", -0.85, 0.7], ["#2f6d94", -0.2, 0.55], ["#f1ece0", 0.4, 0.75], ["#8a3527", 0.95, 0.5]].forEach(([c, x, h]) => s.box(x, 1.5 - h, 0, 0.46, h, 0.03, c)); },
  lamp(s) { s.cyl(0, 0, 0, 0.07, 0.05, 2.1, "#22252b", 6).box(0, 2.1, 0, 0.3, 0.4, 0.3, "#f3c766", 1).box(0, 2.5, 0, 0.42, 0.07, 0.42, "#22252b"); },
  pole(s) { s.cyl(0, 0, 0, 0.09, 0.06, 3.9, "#5a4334", 6).box(0, 3.4, 0, 0.9, 0.07, 0.07, "#5a4334").box(-0.38, 3.47, 0, 0.07, 0.13, 0.07, PIG.ho).box(0.38, 3.47, 0, 0.07, 0.13, 0.07, PIG.ho); },
  stake(s) { s.box(0, 0, 0, 0.13, 1.25, 0.13, PIG.ho).box(0, 1.05, 0, 0.17, 0.24, 0.17, PIG.jang); },
  boat(s) { hull(s, 2.7, 0.95, 0.5, "#8c6340", "#6a4830", 0.35); s.box(0.1, 0.32, 0, 0.7, 0.12, 0.72, "#a57d4e"); },
  hanseon(s) { hull(s, 5.2, 1.9, 0.95, "#8c6340", "#684630", 0.55); s.box(-1.1, 0.75, 0, 1.5, 0.75, 1.2, "#a57d4e"); s.gable(-1.1, 1.5, 0, 1.7, 1.5, 0.4, "#c99f55"); for (const [x, h, w] of [[1.1, 5.4, 2.3], [-0.5, 4.5, 1.9]]) { s.cyl(x, 0.6, 0, 0.09, 0.06, h, "#5a4334", 6); for (let k = 0; k < 6; k++) { const y = 1.4 + k * (h - 1.7) / 6, H = (h - 1.7) / 6 - 0.05, c = C(k % 2 ? "#b9552f" : "#a84a2a"); s.quad([x - 0.05, y, -w * 0.35], [x + 0.18, y, w * 0.65], [x + 0.18, y + H, w * 0.65], [x - 0.05, y + H, -w * 0.35], c).quad([x + 0.18, y, w * 0.65], [x - 0.05, y, -w * 0.35], [x - 0.05, y + H, -w * 0.35], [x + 0.18, y + H, w * 0.65], c); } } },
  steamer(s, band = PIG.jang) { hull(s, 13, 3, 1.9, "#23272e", "#7a2a20", 0.8); s.box(-0.3, 1.75, 0, 6.6, 0.95, 2.1, PIG.ho).box(1.6, 2.7, 0, 2, 0.95, 1.8, PIG.ho).box(1.6, 3.65, 0, 2.4, 0.1, 2.2, "#5a4334"); for (let i = -3; i <= 2; i++) s.win(i * 0.95 + 0.2, 2.05, 1.06, 0.32, 0.32); for (const x of [1.1, 1.6, 2.1]) s.win(x, 3, 0.91, 0.34, 0.42); s.cyl(-0.7, 2.7, 0, 0.52, 0.46, 2.9, "#22252b", 12).cyl(-0.7, 4.4, 0, 0.5, 0.49, 0.55, band, 12); for (const [x, h] of [[4.3, 6.2], [-4.2, 5.4]]) { s.cyl(x, 1.6, 0, 0.12, 0.05, h, "#7c5a3c", 7).box(x, 1.6 + h * 0.66, 0, 0.08, 0.08, 2.5, "#7c5a3c"); } s.box(3.7, 1.75, 0.6, 0.9, 0.5, 0.8, "#a57d4e").box(-3.6, 1.75, -0.4, 1.1, 0.6, 1, "#a57d4e"); },
};
function hull(s, L, W, H, top, bot, sheer) {
  const N = 12, a = C(top), b = C(bot), f = (i, j, k) => { const u = (i / N) * 2 - 1, wx = (1 - abs(u) ** (u > 0 ? 2.4 : 3.6)) * W / 2, y = [-0.7, 0.05, H + sheer * u * u][j], w = [0.45, 0.88, 1][j]; return [u * L / 2 * [0.9, 0.96, 1][j], y, k * wx * w]; };
  for (const k of [1, -1]) for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const q = [f(i, j, k), f(i + 1, j, k), f(i + 1, j + 1, k), f(i, j + 1, k)]; if (k < 0) q.reverse(); s.quad(...q, j ? a : b); }
  const dk = C("#a98357"); for (let i = 0; i < N; i++) { const p = f(i, 2, 1), q = f(i + 1, 2, 1), r = f(i + 1, 2, -1), t = f(i, 2, -1); for (const v of [p, q, r, t]) v[1] -= 0.18; s.quad(p, q, r, t, dk); }
}

const NOISE = `float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}`;

const CLOUD = `float cloud(vec2 p){return 1.-.20*smoothstep(.50,.64,fb(p*.021+vec2(uT*.012,uT*.004)));}`;

export function makeScene(canvas, { reduced = false } = {}) {
  const rd = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFShadowMap; rd.outputColorSpace = THREE.LinearSRGBColorSpace;
  const small = min(innerWidth, innerHeight) < 560, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 420);
  const U = { uT: { value: 0 }, uTide: { value: 0.5 }, uNight: { value: 0 }, uSun: { value: new THREE.Vector3(0.4, 0.5, 0.3) }, uSunC: { value: C("#fff") }, uHaze: { value: C("#fff") }, uTop: { value: C("#fff") }, uWarm: { value: 0 }, uSnow: { value: 0 }, uShips: { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uLamps: { value: Array.from({ length: 10 }, () => new THREE.Vector3(0, 0, 0)) } };
  sc.fog = new THREE.Fog("#c9d3cf", 70, 260);
  const sun = new THREE.DirectionalLight("#fff", 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 52, bottom: -52, near: 10, far: 230 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sc.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight("#b8cfe0", "#8a7360", 1.3); sc.add(hemi);
  const ramp = new THREE.DataTexture(new Uint8Array([70, 150, 255, 255].flatMap((v) => [v, v, v, 255])), 4, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;

  const toon = (extra = {}) => { const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...extra });
    m.onBeforeCompile = (sh) => { sh.uniforms.uNight = U.uNight; sh.uniforms.uSnow = U.uSnow; sh.uniforms.uT = U.uT;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aGlow;varying float vGlow;varying float vUp;varying vec3 vW2;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=aGlow;vec4 wq=vec4(position,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;vUp=normalize(mat3(instanceMatrix)*normal).y;\n#else\nvUp=normalize(mat3(modelMatrix)*normal).y;\n#endif\nvW2=(modelMatrix*wq).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;varying float vUp;varying vec3 vW2;uniform float uNight,uSnow,uT;" + NOISE + CLOUD).replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=(.93+.14*ns(vW2.xz*2.3+vW2.y*3.1))*cloud(vW2.xz);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.92),uSnow*smoothstep(.45,.75,vUp));").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vGlow*vec3(1.,.62,.24)*(uNight*2.1)*step(.28,hs(floor(vW2.xz*1.7)));"); };
    return m; };
  const mat = toon(), matD = toon({ side: THREE.DoubleSide });

  // ----- 땅 -----
  const NX = 230, NZ = 170, tg = new THREE.PlaneGeometry(260, 190, NX, NZ); tg.rotateX(-PI / 2); tg.translate(0, 0, -18);
  const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) tp.setY(i, ground(tp.getX(i), tp.getZ(i))); tg.computeVertexNormals();
  const landMat = new THREE.MeshToonMaterial({ gradientMap: ramp }), G = { a: { value: C("#7d9a62") }, b: { value: C("#5f8159") } };
  landMat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, { gA: G.a, gB: G.b });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW2;varying float vUp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW2=position;vUp=normal.y;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW2;varying float vUp;uniform float uTide,uSnow,uT;uniform vec3 gA,gB,uSun,uSunC;" + NOISE + CLOUD).replace("#include <color_fragment>", `
      float sh0=5.*sin(vW2.x*.045+.6)+2.2*sin(vW2.x*.13+1.);float d=sh0-vW2.z;float n=fb(vW2.xz*.35);
      vec3 mud=mix(vec3(.30,.255,.225),vec3(.42,.355,.30),n);float rip=smoothstep(.42,.5,abs(fract(vW2.y*7.+n*1.6)-.5));mud*=1.-.13*rip;
      float wet=1.-smoothstep(.02,.55,vW2.y-uTide);mud=mix(mud,mud*vec3(.62,.72,.8),wet);
      float pool=wet*smoothstep(.56,.62,fb(vW2.xz*vec2(.22,.5)+3.));mud=mix(mud,vec3(.55,.62,.62)*mix(vec3(1.),uSunC,.5),pool*.75);
      vec3 dirt=mix(vec3(.62,.50,.36),vec3(.70,.58,.43),n);vec3 gr=mix(mix(gA,gB,.62),gA,smoothstep(.30,.66,n));
      gr=mix(gr,gB*.93,smoothstep(.50,.66,fb(vW2.xz*.13+9.)));gr*=1.-.09*smoothstep(.46,.5,abs(fract(vW2.y*.62+n*.5)-.5))*step(6.,vW2.y);
      float road=max(1.-smoothstep(.7,1.2,abs(d-4.6)),1.-smoothstep(.5,.95,abs(d-12.4)));for(int i=0;i<4;i++){float X=-34.+float(i)*20.;road=max(road,(1.-smoothstep(.4,.9,abs(vW2.x-X-sin(d*.2)*1.2)))*step(4.,d)*(1.-smoothstep(10.5,13.,d+n*2.)));}
      vec3 c=mix(dirt,gr,smoothstep(14.,19.,d+n*5.));c=mix(c,dirt*1.12,road);float rk=1.-smoothstep(.50,.53,vUp+(n-.5)*.2);c=mix(c,vec3(.50,.47,.44),rk*step(7.,vW2.y));
      if(vW2.z>sh0+20.&&vW2.y>1.2)c=mix(vec3(.45,.42,.38),gr,smoothstep(1.8,3.2,vW2.y+n));
      c=mix(c,vec3(.84,.87,.91),uSnow*smoothstep(.35,.6,n+.3)*step(1.6,vW2.y));
      c=mix(mud,c,smoothstep(1.35,1.6,vW2.y+n*.2));diffuseColor.rgb=c*cloud(vW2.xz);`); };
  const land = new THREE.Mesh(tg, landMat); land.receiveShadow = true; land.castShadow = true; sc.add(land);
  // 돌로 쌓은 호안
  { const s = new Shape(); for (let x = -96; x < 96; x += 1.5) { const z = shore(x + 0.75) + 0.5; s.box(x + 0.75, 0.2, z, 1.44, 1.75 + sin(x * 9) * 0.07, 0.9, C(stone).multiplyScalar(0.82 + 0.2 * abs(sin(x * 7.7)))); } const m = new THREE.Mesh(s.done(), mat); m.castShadow = m.receiveShadow = true; sc.add(m); }

  // ----- 바다: 등심선을 따라 붓결이 생긴다 -----
  const HN = 256, hd = new Uint16Array(HN * HN); for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) hd[j * HN + i] = THREE.DataUtils.toHalfFloat(ground(-130 + 260 * (i + 0.5) / HN, -60 + 190 * (j + 0.5) / HN));
  const ht = new THREE.DataTexture(hd, HN, HN, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true;
  const seaMat = new THREE.ShaderMaterial({ uniforms: { ...U, hT: { value: ht } }, vertexShader: "varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: `varying vec3 w;uniform sampler2D hT;uniform float uT,uTide,uNight,uWarm;uniform vec3 uSun,uSunC,uHaze,uTop;uniform vec4 uShips[9];uniform vec3 uLamps[10];${NOISE}${CLOUD}
    void main(){vec2 u=(w.xz-vec2(-130.,-60.))/vec2(260.,190.);float g=(u.x<0.||u.x>1.||u.y>1.)?-6.:texture2D(hT,u).r;float d=max(0.,uTide-g);
     vec3 deep=vec3(.055,.20,.255),mid=vec3(.15,.42,.42),low=vec3(.44,.56,.48);vec3 c=mix(low,mid,smoothstep(.05,1.1,d));c=mix(c,deep,smoothstep(1.,5.5,d));
     float dist=length(w-cameraPosition);vec3 v=normalize(cameraPosition-w);
     float n=fb(w.xz*.06+uT*.02);
     // 물결: 가로로 길게 끊어지는 선
     vec2 q=w.xz*vec2(.16,.95)+vec2(n*3.,sin(w.x*.12+uT*.25)*.9+uT*.16);float ln=ns(q)*.62+ns(q*2.3+5.)*.38;float wd=mix(.035,.09,smoothstep(40.,150.,dist));
     float st=1.-smoothstep(0.,wd,abs(ln-.60));st*=smoothstep(.42,.7,ns(w.xz*vec2(.05,.12)+uT*.03));c=mix(c,mix(deep,vec3(.09,.28,.33),.5),st*.55*(1.-smoothstep(120.,210.,dist)));
     float hi=smoothstep(.71,.76,ln)*smoothstep(.3,.7,ns(w.xz*.08-uT*.04));c=mix(c,vec3(.62,.78,.74),hi*.45);
     // 해안을 따라 겹겹이 물러나는 흰 결
     float f=fract(d*2.1-uT*.12+n*.8);float ring=smoothstep(.80,.88,f)*(1.-smoothstep(.94,1.,f))*(1.-smoothstep(.25,1.5,d))*smoothstep(.32,.5,ns(w.xz*.45+uT*.1));
     float edge=1.-smoothstep(.0,.10+.05*sin(uT*.8+w.x*.4),d);c=mix(c,vec3(.93,.94,.90),max(ring*.8,edge*.9));
     // 뱃전의 포말과 배 그림자
     for(int i=0;i<9;i++){vec4 S=uShips[i];if(S.w<.5)continue;vec2 r=w.xz-S.xy;float cs=cos(S.z),sn=sin(S.z);vec2 q2=vec2(r.x*cs-r.y*sn,r.x*sn+r.y*cs);vec2 e=q2/vec2(S.w*.54,S.w*.15);float L=length(e);float jag=ns(w.xz*1.3+uT*.5)*.35;c*=1.-.42*(1.-smoothstep(.9,1.75,L));c=mix(c,vec3(.9,.94,.92),(smoothstep(1.02,1.1,L+jag*.4)-smoothstep(1.16,1.34,L+jag))*.8);}
     float fr=pow(1.-max(0.,v.y),3.);c=mix(c,mix(uHaze,uTop,.35),fr*.62);
     vec3 h=normalize(v+uSun);vec3 nn=normalize(vec3((ns(w.xz*vec2(.5,2.2)+uT*.4)-.5)*.42,1.,(ns(w.xz*vec2(.6,2.6)-uT*.5+9.)-.5)*.42));float sp=smoothstep(.985,.993,dot(nn,h));c+=uSunC*sp*(.9+uWarm);
     c*=mix(vec3(1.),vec3(.34,.42,.62),uNight);c*=mix(vec3(1.),uSunC,.35);
     c*=mix(cloud(w.xz),1.,.35);
     // 밤: 등불이 물 위로 길게 부서진다
     if(uNight>.02){vec2 cp=cameraPosition.xz;for(int i=0;i<10;i++){vec3 L=uLamps[i];if(L.z<.01)continue;vec2 a=L.xy,ab=cp-a;float ln2=length(ab);vec2 dr=ab/ln2;float t=dot(w.xz-a,dr);if(t<0.)continue;float side=abs(dot(w.xz-a,vec2(-dr.y,dr.x)));float wd2=.35+t*.05;float br=smoothstep(.45,.75,ns(vec2(side*1.2+float(i),t*1.5-uT*1.6)));c+=vec3(1.,.55,.2)*L.z*uNight*br*exp(-side*side/(wd2*wd2))*exp(-t*.055)*1.15;}}
     c=mix(c,uHaze,smoothstep(85.,250.,dist));gl_FragColor=vec4(c,1.);}` });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 500).rotateX(-PI / 2), seaMat); sea.position.z = 160; sc.add(sea);

  // ----- 하늘과 먼 산 -----
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U, vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 d;uniform vec3 uTop,uHaze,uSun,uSunC;uniform float uT,uNight,uWarm;${NOISE} void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(uHaze,uTop,smoothstep(.0,.34,y));
     float a=atan(n.x,-n.z);float b=fb(vec2(a*5.+uT*.004,y*26.));float cl=smoothstep(.52,.56,b)*smoothstep(.03,.09,y)*(1.-smoothstep(.2,.42,y));c=mix(c,mix(vec3(.97,.95,.9),uSunC,.35)*mix(1.,.3,uNight),cl*.75);float cl2=smoothstep(.60,.63,b)*cl;c=mix(c,mix(uHaze,uTop,.5),cl2*.35);
     float s=dot(n,normalize(uSun*vec3(1.,.42,1.)));c=mix(c,mix(vec3(1.,.96,.86),vec3(.93,.33,.18),uWarm),smoothstep(.9982,.9985,s)*(1.-uNight));c+=uSunC*pow(max(0.,s),24.)*.22;
     c+=step(.9965,hs(floor(n.xz*190.)))*uNight*smoothstep(.1,.3,y)*.7;gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -10; sky.frustumCulled = false; sc.add(sky);
  const ridges = []; for (let k = 0; k < 4; k++) { const z = -118 - k * 34, s = new Shape(), R = seeded(k * 77 + 9), a = R() * 9, b = R() * 9; const h = (x) => 9 + k * 9 + 9 * sin(x * 0.021 + a) + 5 * sin(x * 0.053 + b) + 2.2 * abs(sin(x * 0.13 + a * 2)); for (let x = -430; x < 430; x += 5) s.quad([x, -4, 0], [x + 5, -4, 0], [x + 5, h(x + 5), 0], [x, h(x), 0], C("#fff")); const m = new THREE.Mesh(s.done(), new THREE.MeshBasicMaterial({ color: "#789", fog: false })); m.position.z = z; ridges.push(m); sc.add(m); }

  // ----- 건물: 자리표를 미리 정해 두고 형편에 따라 채운다 -----
  const D = new THREE.Object3D(), pools = {}, R = seeded(4242), taken = [];
  const free = (x, z, r) => taken.every(([a, b, c]) => hypot(a - x, b - z) > r + c);
  const slot = (x, dIn, r, rot = 0, sc0 = 1) => { const z = shore(x) - dIn; if (!free(x, z, r)) return null; taken.push([x, z, r]); return { x, y: ground(x, z) - 0.08, z, ry: rot, s: sc0 }; };
  const fixed = { customs: slot(-3, 8.6, 4.4), wh: slot(12, 8, 2.9), gran: slot(-19, 9, 3), guild: slot(-30, 8.6, 3.4), school: slot(-15.5, 17.8, 2.7, 0.15) };
  const wh2 = slot(18.6, 8.2, 2.6), light = { x: -62, y: ground(-62, 47) - 0.1, z: 47, ry: 0, s: 1.05 };
  const line = (n, f) => { const a = []; for (let i = 0; i < n * 6 && a.length < n; i++) { const v = f(i); if (v) a.push(v); } return a; };
  const S = {
    shop: line(26, () => slot(23 + R() * 24, [7.6, 11, 15.6, 19][floor(R() * 4)] + R() * 0.5, 1.5, (R() - 0.5) * 0.12, 0.95 + R() * 0.15)),
    china: line(9, () => slot(3 + R() * 18, [15.8, 19.6][floor(R() * 2)] + R() * 0.6, 1.5, (R() - 0.5) * 0.12)),
    villa: line(8, () => slot(2 + R() * 44, 23.5 + R() * 9, 2.6, (R() - 0.5) * 0.5)),
    giwa: line(12, () => slot(-48 + R() * 32, [7.4, 11.4, 16][floor(R() * 3)] + R() * 0.7, 2.1, (R() - 0.5) * 0.2)),
    thatch: line(58, () => slot(-88 + R() * 66, 8 + R() * 19, 1.5, (R() - 0.5) * 1.1, 0.85 + R() * 0.25)),
    stall: line(14, () => slot(-42 + R() * 26, 6.4 + R() * 1.2, 0.8, (R() - 0.5) * 0.4)),
    pine: line(520, () => { const x = -110 + R() * 220, z = -24 - R() * 62, y = ground(x, z); if (y < 5 || !free(x, z, 1)) return null; if (sin(x * 0.17) + sin(z * 0.23 + x * 0.05) < -0.5) return null; return { x, y: y - 0.1, z, ry: R() * 6, s: 0.8 + R() * 0.75 }; }),
  };
  S.jar = line(26, () => { const v = [...S.giwa, ...S.thatch][floor(R() * (S.giwa.length + S.thatch.length))]; const x = v.x + 1.9 + R() * 0.4, z = v.z - 0.6; return free(x, z, 0.35) ? { x, y: ground(x, z) - 0.03, z, ry: R() * 6, s: 0.9 } : null; });
  S.fence = line(34, () => { const v = S.thatch[floor(R() * S.thatch.length)]; const x = v.x + (R() - 0.5), z = v.z + 1.9; return free(x, z, 0.3) ? { x, y: ground(x, z) - 0.05, z, ry: v.ry * 0.4, s: 0.9 } : null; });
  S.wash = line(12, () => { const v = S.thatch[floor(R() * S.thatch.length)]; const x = v.x - 2.3, z = v.z + 0.4; return free(x, z, 0.5) ? { x, y: ground(x, z), z, ry: R() * 0.8, s: 1 } : null; });
  S.lamp = Array.from({ length: 13 }, (_, i) => { const x = -44 + i * 7.6, z = shore(x) - 2.5; return { x, y: ground(x, z), z, ry: 0, s: 1.05 }; });
  S.bush = line(420, () => { const x = -110 + R() * 220, z = -18 - R() * 66, y = ground(x, z); return y < 4.4 || !free(x, z, 0.4) ? null : { x, y: y - 0.05, z, ry: R() * 6, s: 0.7 + R() * 0.9 }; });
  for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = R() * 7.5, x = -64 + cos(a) * r, z = 51 + sin(a) * r, y = ground(x, z); if (y > 3 && hypot(x + 62, z - 47) > 2.6) S.pine.push({ x, y: y - 0.1, z, ry: a, s: 0.7 + R() * 0.5 }); }
  S.stake = Array.from({ length: 11 }, (_, i) => { const x = 1 + i * 4.6, z = shore(x) - 22 - 3 * sin(i); return { x, y: ground(x, z), z, ry: 0, s: 1 }; });
  S.pole = Array.from({ length: 13 }, (_, i) => { const x = -12 + 2.2 * i + 4 * sin(i * 0.8), z = shore(-4) - 11 - i * 5.2; return { x, y: ground(x, z) - 0.2, z, ry: 0.1, s: 1 }; });
  S.wh = [fixed.wh, wh2]; S.customs = [fixed.customs]; S.gran = [fixed.gran]; S.guild = [fixed.guild]; S.school = [fixed.school]; S.light = [light];
  S.sack = []; for (let k = 0; k < 9; k++) for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) for (let j = 0; j < 2; j++) S.sack.push({ x: 4.6 + (k % 5) * 2.5, z: shore(6) - 1.7 - floor(k / 5) * 1.6 - j * 0.7, y: 2.1 + y * 0.33, ox: i * 0.42 + y * 0.21, ry: PI / 2, s: 0.95 }); S.sack.forEach((v) => (v.x += v.ox)); S.sack.sort((a, b) => 0);
  for (const k of Object.keys(S)) { const sh = new Shape(); MODEL[k](sh); const m = new THREE.InstancedMesh(sh.done(), k === "stall" || k === "hanseon" ? matD : mat, S[k].length); m.castShadow = true; m.receiveShadow = k !== "pine"; m.frustumCulled = false; sc.add(m); pools[k] = { m, a: S[k].map((v) => ({ ...v, k: 0, to: 0 })) }; }
  // 잔교
  const pier = new THREE.Group(); { const s = new Shape(), z0 = shore(1), L = 25; for (let i = 0; i < L; i += 0.62) s.box(1, 1.75, z0 + i, 3.1, 0.13, 0.52, C(i % 1.24 < 0.6 ? "#a98357" : "#997449")); for (let i = 1; i < L; i += 3) for (const x of [-0.3, 2.3]) s.cyl(x, -4, z0 + i, 0.17, 0.15, 6.1, "#5a4334", 7); s.box(-0.35, 1.5, z0 + L / 2, 0.16, 0.24, L, wood).box(2.35, 1.5, z0 + L / 2, 0.16, 0.24, L, wood); for (const i of [6, 15, 24]) s.cyl(2.35, 1.8, z0 + i, 0.05, 0.05, 1.7, PIG.meok, 5).box(2.35, 3.4, z0 + i, 0.26, 0.32, 0.26, "#f3c766", 1); const m = new THREE.Mesh(s.done(), mat); m.castShadow = m.receiveShadow = true; pier.add(m); } sc.add(pier);
  const ramp0 = new Shape(); for (let i = 0; i < 9; i++) ramp0.box(1, 1.55 - i * 0.12, shore(1) + 0.7 + i * 0.95, 2.7, 0.35, 0.94, C(stone).multiplyScalar(0.86 + (i % 2) * 0.09)); { const m = new THREE.Mesh(ramp0.done(), mat); m.receiveShadow = true; sc.add(m); }
  // 전신줄
  const wire = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#2b2e34", transparent: true, opacity: 0.75 })); { const p = []; for (let i = 0; i < S.pole.length - 1; i++) for (const o of [-0.38, 0.38]) { const a = S.pole[i], b = S.pole[i + 1]; for (let t = 0; t < 8; t++) for (const u of [t / 8, (t + 1) / 8]) p.push(mix(a.x, b.x, u) + o, mix(a.y, b.y, u) + 3.6 - 0.9 * 4 * u * (1 - u) * 0.6, mix(a.z, b.z, u)); } wire.geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); wire.frustumCulled = false; } wire.visible = false; sc.add(wire);
  // 세관 깃발
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.15, 10, 4), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uC: { value: C(PIG.ho) }, uD: { value: C(PIG.sam) }, uE: { value: C(PIG.jang) }, k: { value: 0 } }, vertexShader: "varying vec2 v;uniform float uT;void main(){v=uv;vec3 p=position;p.z+=sin(p.x*3.-uT*4.)*.16*uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}", fragmentShader: "varying vec2 v;uniform vec3 uC,uD,uE;uniform float k,uNight;void main(){vec2 p=(v-.5)*vec2(1.65,1.);float r=length(p);vec3 c=uC;if(k<.5){float th=.588;for(int i=0;i<4;i++){vec2 sg=vec2((i==1||i==3)?-1.:1.,i<2?1.:-1.);vec2 q=p*sg;q=vec2(q.x*cos(th)+q.y*sin(th),-q.x*sin(th)+q.y*cos(th));float a=q.x-.52;float j=floor(a/.055+1.5);if(j>=0.&&j<3.&&abs(a-(j-1.)*.055)<.018&&abs(q.y)<.13){bool br=(i==2)||(i==0&&j!=1.)||(i==3&&j==1.);if(!br||abs(q.y)>.014)c=vec3(.13,.14,.17);}}if(r<.27){float s=p.y-.135*sin(p.x*11.6)*.9;c=s>0.?uE:uD;}}else{if(abs(p.y)<.16)c=uD;if(r<.2)c=uC;}gl_FragColor=vec4(c*mix(1.,.45,uNight),1.);}" })); flag.position.set(fixed.customs.x + 1, fixed.customs.y + 8.45, fixed.customs.z); sc.add(flag);
  // 등대 빛
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.6, 46, 24, 1, true).translate(0, -23, 0).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: "varying float a;void main(){a=1.-abs(position.z)/46.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying float a;uniform float uNight;void main(){gl_FragColor=vec4(vec3(1.,.8,.45)*a*a*.34*uNight,1.);}" })); beam.position.set(light.x, light.y + 6.4, light.z); beam.visible = false; sc.add(beam);

  // ----- 배 -----
  const mk = (n, arg) => { const s = new Shape(); MODEL[n](s, arg); const m = new THREE.Mesh(s.done(), n === "hanseon" ? matD : mat); m.castShadow = m.receiveShadow = true; m.visible = false; sc.add(m); return m; };
  const ships = [[-24, 33, 0.25, PIG.jang], [40, 31, -0.35, PIG.ho], [-52, 24, 0.5, PIG.hwang], [62, 20, 2.7, PIG.sam], [-34, 45, 3.3, PIG.jang], [80, 36, 0.2, PIG.noerok]].map(([x, z, ry, c], i) => ({ m: mk("steamer", c), x, z, ry, k: 0, to: 0, i }));
  const own = { m: mk("steamer", PIG.noerok), x: 13, z: 36, ry: 2.9, k: 0, to: 0, i: 9 };
  const junks = [[-23, 27, 0.7], [27, 24, 2.6], [-38, 18, 0.3], [52, 40, 2.9], [19, 45, 0.5]].map(([x, z, ry], i) => ({ m: mk("hanseon"), x, z, ry, i }));
  const boats = Array.from({ length: 9 }, (_, i) => ({ m: mk("boat"), i, t: i * 0.19 }));
  const wreck = mk("steamer", PIG.ho); wreck.position.set(REEF[0] - 1.5, 1.1, REEF[1] - 1); wreck.rotation.set(0.42, 0.7, 0.2);
  const fleet = [[-3, 0, 0.35], [25, 5, 0.1], [-33, 8, 0.6]].map(([x, z, ry], i) => { const m = mk("steamer", PIG.meok); m.scale.set(1.5, 1.2, 1.35); return { m, x, z, ry, i, d: 140 }; }), warship = fleet[0].m;
  // 항구의 등불 여섯: 막지 못할 때마다 하나씩 꺼진다
  const glowT = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, "rgba(255,214,140,.95)"); q.addColorStop(0.35, "rgba(255,150,70,.34)"); q.addColorStop(1, "rgba(255,120,40,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const lans = Array.from({ length: 6 }, (_, i) => { const x = -21 + i * 8.4 + (i > 2 ? 1.6 : 0), z = shore(x) - 1.1, y = ground(x, z), g = new THREE.Group(), a = new Shape(), b = new Shape(); a.cyl(0, 0, 0, 0.13, 0.09, 5.2, PIG.meok, 7).box(0.55, 5.1, 0, 1.5, 0.12, 0.12, PIG.meok); b.cyl(1.1, 3.55, 0, 0.5, 0.56, 0.72, "#e2552d", 10).cyl(1.1, 4.27, 0, 0.56, 0.46, 0.62, "#3f7fb0", 10).cyl(1.1, 4.86, 0, 0.3, 0.2, 0.14, "#22252b", 8).cyl(1.1, 3.1, 0, 0.05, 0.05, 0.46, "#dfa53c", 5); const pm = new THREE.Mesh(a.done(), mat), bm = new THREE.Mesh(b.done(), new THREE.MeshBasicMaterial({ vertexColors: true })), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); pm.castShadow = true; sp.position.set(1.1, 4.2, 0); g.add(pm, bm, sp); g.position.set(x, y, z); sc.add(g); return { g, bm, sp, k: 1, to: 1 }; });
  // 불꽃: 횃불, 큰불, 포격
  const NF = small ? 90 : 170, fp = new Float32Array(NF * 3), fa = new Float32Array(NF), fs = new Float32Array(NF), fl = Array.from({ length: NF }, () => ({ t: 9, l: 1 })), fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(fp, 3)); fg.setAttribute("a", new THREE.BufferAttribute(fa, 1)); fg.setAttribute("s", new THREE.BufferAttribute(fs, 1)); let fnN = 0;
  const flameP = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 800 } }, vertexShader: "attribute float a,s;varying float A;uniform float uH;void main(){A=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=s*uH/-p.z;}", fragmentShader: "varying float A;void main(){vec2 q=gl_PointCoord-.5;q.x*=1.25+max(0.,-q.y)*1.8;float r=length(q);if(r>.46||A<.02)discard;vec3 c=r<.18?vec3(1.,.86,.5):r<.32?vec3(1.,.52,.14):vec3(.86,.2,.06);gl_FragColor=vec4(c*A,1.);}" })); flameP.frustumCulled = false; sc.add(flameP);
  const spark = (x, y, z, s = 0.6, l = 0.7) => { fl[fnN++ % NF] = { t: 0, l, x, y, z, s }; };
  // 비바람
  const NR = small ? 260 : 520, rp = new Float32Array(NR * 6); for (let i = 0; i < NR; i++) { const x = Math.random() * 130 - 65, y = Math.random() * 46, z = Math.random() * 100 - 40; rp.set([x, y, z, x + 0.9, y + 2.2, z], i * 6); } const rainG = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(rp, 3)); const topA = new Float32Array(NR * 2); for (let i = 0; i < NR; i++) topA[i * 2 + 1] = 1; rainG.setAttribute("e", new THREE.BufferAttribute(topA, 1));
  const rain = new THREE.LineSegments(rainG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, k: { value: 0 } }, vertexShader: "attribute float e;uniform float uT;void main(){vec3 p=position;float b=p.y-e*2.2;float y=mod(b-uT*34.,46.);p.y=y+e*2.2;p.x-=(46.-y)*.0+mod(uT*8.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}", fragmentShader: "uniform float k;void main(){gl_FragColor=vec4(.86,.92,.95,.5*k);}" })); rain.frustumCulled = false; rain.visible = false; sc.add(rain);

  // ----- 사람 -----
  const NP = small ? 70 : 130, mans = {}; for (const k of ["man", "porter", "woman", "worker"]) { const s = new Shape(); MODEL[k](s); const m = new THREE.InstancedMesh(s.done(), mat, NP); m.castShadow = true; m.frustumCulled = false; sc.add(m); mans[k] = m; }
  const folk = Array.from({ length: NP }, (_, i) => { const r = seeded(i * 31 + 7), porter = i % 9 === 0; return { r, porter, x: porter ? 1 + (r() - 0.5) * 2 : -44 + r() * 86, d: porter ? 0 : [4.6, 12.4][i % 2] + (r() - 0.5) * 1.2, sp: (0.5 + r() * 0.6) * (r() < 0.5 ? 1 : -1), ph: r() * 9, k: r() }; });
  // 갈매기
  const NG = 16, gg = new Shape(); gg.tri([0, 0, 0.16], [0, 0, -0.2], [1, 0.12, -0.12], C("#f4f2ea")).tri([0, 0, -0.2], [0, 0, 0.16], [-1, 0.12, -0.12], C("#e6e4dc")); const gull = new THREE.InstancedMesh(gg.done(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), NG); gull.frustumCulled = false; sc.add(gull);
  // 연기와 눈
  const NS = small ? 160 : 320, sm = { p: new Float32Array(NS * 3), a: new Float32Array(NS), s: new Float32Array(NS), v: Array.from({ length: NS }, () => ({ l: 1, t: 9 })) }, sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sm.p, 3)); sg.setAttribute("a", new THREE.BufferAttribute(sm.a, 1)); sg.setAttribute("s", new THREE.BufferAttribute(sm.s, 1));
  const smoke = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uH: { value: 800 } }, vertexShader: "attribute float a,s;varying float A;uniform float uH;void main(){A=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=s*uH/-p.z;}", fragmentShader: "varying float A;uniform vec3 uHaze;uniform float uNight;void main(){float r=length(gl_PointCoord-.5);float q=1.-smoothstep(.40,.47,r);if(q*A<.02)discard;vec3 c=mix(vec3(.20,.20,.22),uHaze,.42);c=mix(c,uHaze,smoothstep(.1,-.25,gl_PointCoord.y-.55)*.4);gl_FragColor=vec4(c*mix(1.,.5,uNight),A*q);}" })); smoke.frustumCulled = false; sc.add(smoke); let sn = 0;
  const puff = (x, y, z, s = 1, dark = 0.6) => { const i = sn++ % NS; sm.v[i] = { t: 0, l: 5 + Math.random() * 3, x, y, z, s, d: dark }; };
  const sp = new Float32Array((small ? 500 : 1100) * 3); for (let i = 0; i < sp.length; i += 3) { sp[i] = Math.random() * 120 - 60; sp[i + 1] = Math.random() * 46; sp[i + 2] = Math.random() * 110 - 50; }
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(sp, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uH: smoke.material.uniforms.uH }, vertexShader: "uniform float uT,uH;void main(){vec3 p=position;p.y=mod(p.y-uT*2.6,46.);p.x+=sin(uT*.6+position.z)*1.5;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=.16*uH/-q.z;}", fragmentShader: "uniform float uSnow;void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(.95,.97,1.,uSnow*.85);}" })); snow.frustumCulled = false; sc.add(snow);

  // ----- 마무리: 먹선, 색 번짐, 종이 결 -----
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 }); rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType;
  const pm = new THREE.ShaderMaterial({ depthTest: false, uniforms: { ...U, tC: { value: rt.texture }, tD: { value: rt.depthTexture }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(1, 420) }, foc: { value: 0.5 }, uFade: { value: 0 } }, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 v;uniform sampler2D tC,tD;uniform vec2 px,nf;uniform float uNight,uWarm,uFade;uniform vec3 uHaze;${NOISE}
    float z(vec2 u){float d=texture2D(tD,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}
    void main(){vec2 wob=(vec2(ns(v/px*.045),ns(v/px*.045+40.))-.5)*px*1.5;vec2 u=v+wob;float c0=z(u);float w=1.1;vec2 a=vec2(px.x*w,0.),b=vec2(0.,px.y*w);
     float l=z(u-a),r=z(u+a),t=z(u+b),o=z(u-b);float lap=abs(l+r-2.*c0)+abs(t+o-2.*c0);float e=smoothstep(.010,.030,lap/c0);
     float jump=max(max(l-c0,r-c0),max(t-c0,o-c0))/c0;e=max(e*.6,smoothstep(.018,.05,jump));e*=1.-smoothstep(70.,165.,c0);e*=.72+.5*ns(v/px*.08);
     vec3 c=texture2D(tC,v).rgb;
     float ao=0.;float rr=mix(26.,7.,smoothstep(20.,140.,c0));float ph=hs(floor(v/px))*6.28;for(int i=0;i<8;i++){float a=ph+float(i)*.785;float k=(float(i)+1.)/8.;float zz=z(v+vec2(cos(a),sin(a))*px*rr*k);float df=c0-zz;ao+=smoothstep(.12,.7,df)*(1.-smoothstep(2.2,5.,df));}
     c*=1.-ao*.055;
     vec3 bl=(texture2D(tC,v+px*vec2(5.,3.)).rgb+texture2D(tC,v+px*vec2(-4.,6.)).rgb+texture2D(tC,v+px*vec2(-6.,-3.)).rgb+texture2D(tC,v+px*vec2(3.,-6.)).rgb)*.25;c+=max(bl-.92,0.)*(.35+uNight*.8);
     c=mix(c,mix(vec3(.10,.09,.13),uHaze*.35,smoothstep(20.,140.,c0)),clamp(e,0.,1.)*.86);
     c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.82)*.75);float L=dot(c,vec3(.3,.59,.11));c=mix(vec3(L),c,1.16);c=mix(c*vec3(.93,.98,1.07),c*vec3(1.05,1.,.94),smoothstep(.12,.75,L));
     c=pow(max(c,0.),vec3(1./2.2));float gr=hs(floor(v/px)+.5)*.6+ns(v/px*.55)*.4;c+=(gr-.5)*.040;vec2 q=v-.5;c*=1.-dot(q,q)*.42;c=mix(c,vec3(.09,.15,.17),uFade);gl_FragColor=vec4(c,1.);}` });
  const ps = new THREE.Scene(), pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); ps.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pm));

  const burn = [...pools.thatch.a, ...pools.giwa.a.slice(0, 5)].map((v) => [hypot(v.x + 29, v.z + 9), v]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((x) => x[1]);
  // ----- 카메라 -----
  const SPOT = { customs: [-2, 3, -4, 34], pier: [3, 1.6, 9, 36], market: [-30, 3, -8, 32], hill: [16, 7, -24, 44], sea: [10, 1, 24, 62], reef: [REEF[0] - 2, 2, REEF[1], 34], isle: [-60, 5, 47, 40], fleet: [1, 4.5, 30, 50], home: [2, 9.2, 0, 94] };
  const view = { x: 1, y: 3.2, z: 6, d: 82, yaw: 0.3, pit: 0.175 }, goal = { ...view }; let W = 1, H = 1, off = { x: 0, y: 0 }, dpr = 1;
  const wide = () => (W / H < 1 ? 1.42 : W / H < 1.4 ? 1.15 : 1);
  function focus(k) { const s = SPOT[k] ?? SPOT.home; Object.assign(goal, { x: s[0], y: s[1], z: s[2], d: s[3] }); if (k === "home") Object.assign(goal, { yaw: 0.3, pit: 0.175 }); else if (k === "fleet") Object.assign(goal, { yaw: 2.72, pit: 0.2 }); else { goal.pit = 0.25; if (goal.yaw > 1.1) goal.yaw = 0.3; } if (reduced) Object.assign(view, goal); }
  const pts = new Map(); let pin = 0, moved = 0;
  canvas.addEventListener("pointerdown", (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += abs(dx) + abs(dy); p[0] = e.clientX; p[1] = e.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()], n = hypot(a[0] - b[0], a[1] - b[1]); if (pin) goal.d = max(24, min(120, goal.d * pin / n)); pin = n; return; } goal.yaw = max(-0.95, min(1.05, goal.yaw - dx * 0.004)); goal.pit = max(0.1, min(0.95, goal.pit + dy * 0.003)); });
  for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, (e) => { pts.delete(e.pointerId); pin = 0; });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); goal.d = max(24, min(120, goal.d * exp(e.deltaY * 0.0011))); }, { passive: false });

  // ----- 빛: 계절과 하루 -----
  const SKY = [ // 위, 지평, 해빛, 그늘빛, 풀A, 풀B, 먼산
    ["#8fb7c4", "#efe3d2", "#fff0dc", "#a9c3cf", "#93a860", "#6f8f58", "#8fa9ac"], ["#5fa3bb", "#d8e6da", "#fff6e2", "#a3cad6", "#6f9a55", "#477a50", "#7ba09c"],
    ["#4f93b3", "#f0dcb8", "#ffe2b4", "#a5bccd", "#b89b50", "#94693f", "#90999f"], ["#8ea6b8", "#dfe4e6", "#f3efea", "#b0c0d2", "#a99b78", "#857b62", "#9fb0ba"]].map((r) => r.map(C));
  const cur = SKY[1].map((c) => c.clone()), dusk = { top: C("#3f5f86"), haze: C("#f0956a"), sun: C("#ff9a5a"), amb: C("#8f86ad") }, nite = { top: C("#13243f"), haze: C("#33507a"), sun: C("#7f9fd6"), amb: C("#4a6499") }, t0 = C("#000");
  const fire = new THREE.PointLight("#ff8a3a", 0, 34, 1.3); fire.position.set(-2, 5.2, 0.5); sc.add(fire);
  let season = 1, day = 0.34, T = 0, dataTo = { crowd: 0, trade: 18, strike: 0, war: 0 }, live = { crowd: 0, trade: 18, strike: 0, war: 0 }, dirty = true;
  const setPool = (k, n) => { const p = pools[k]; p.a.forEach((v, i) => { const to = i < n ? 1 : 0; if (v.to !== to) { v.to = to; dirty = true; } }); };
  /** 규칙 쪽 상태를 장면으로 옮긴다. 수치는 여기서만 형태가 된다. */
  function sync(s, w) {
    season = w.s; const has = (k) => s.b[k] !== undefined, tr = s.trade;
    setPool("thatch", 20 + (s.folk + tr) * 0.32 | 0); setPool("giwa", s.guild / 9 | 0); setPool("stall", s.m.strike_on !== undefined && s.q - s.m.strike_on < 2 ? 0 : 3 + s.guild / 10 | 0);
    setPool("shop", s.foreign * 0.36 | 0); setPool("china", 1 + s.foreign * 0.07 + (s.m.tele_qing !== undefined ? 3 : 0) + (s.m.hired !== undefined ? 2 : 0) | 0); setPool("villa", (s.foreign - 18) * 0.12 | 0);
    setPool("pine", s.m.land_wide !== undefined ? 380 : 999); setPool("stake", s.done.land1 !== undefined || s.pend === "land1" ? (s.m.land_low !== undefined ? 5 : 11) : 0);
    setPool("customs", 1); setPool("bush", 999); setPool("jar", 6 + s.folk / 5 | 0); setPool("fence", 34); setPool("wash", s.pop / 6 | 0); setPool("lamp", 4 + (s.done.lamp === 0 ? 9 : 0) + s.foreign / 22 | 0); setPool("wh", has("wh") ? (tr > 48 ? 2 : 1) : 0); for (const k of ["gran", "guild", "school", "light"]) setPool(k, has(k) ? 1 : 0); setPool("pole", has("tele") ? 13 : 0);
    setPool("sack", max(0, [6, 26, 74][s.rice] * min(1.6, tr / 34) * (s.m.ban_now !== undefined ? 2.2 : 1)) | 0);
    pier.userData.to = has("pier") ? 1 : 0; const n = min(6, max(1, tr / 11 | 0)); ships.forEach((h, i) => (h.to = i < n ? 1 : 0)); own.to = s.m.ownship !== undefined ? 1 : 0; dataTo.trade = tr;
    dataTo.crowd = s.pend === "riot" ? 1 : s.pend === "strike" ? 0.6 : s.pend === "ban" ? 0.8 : s.folk < 36 ? 0.35 : 0; wreck.visible = s.m.wrecked !== undefined && s.b.light === undefined && s.q - s.m.wrecked < 5; { let n = s.m.gunboat !== undefined || s.pend === "key" ? 1 : 0, eta = 0; const T3 = { ship: 1, b1: 1, b2: 2, b3: 3 }; siege = {}; for (const t of s.sg?.th ?? []) { const d = t.on - s.q; if (T3[t.id]) { if (d < 7 && T3[t.id] >= n) { n = T3[t.id]; eta = d; } } else siege[t.id] = d; } fleet.forEach((f, i) => { f.to = i < n ? 50 + eta * 13 : 150; }); lans.forEach((l, i) => { l.to = i < (s.sg?.L ?? 6) ? 1 : 0; }); }
    flag.material.uniforms.k.value = s.m.handed !== undefined ? 1 : 0; beam.visible = has("light") && rz.id !== "light"; torch0 = s.pend === "riot"; live.coup = s.pend === "coup"; live.dark = torch0 || live.coup;
  }
  let siege = {}, shake = 0, torch0 = false; const duel = { id: null, t: 0 }, boom = new THREE.PointLight("#ffb060", 0, 90, 1.4); sc.add(boom);
  /** 결판 장면: 위기마다 다른 일이 항구에서 벌어진다 */
  function clash(id, ok) { if (id === null) { duel.id = null; return; } duel.id = id; duel.t = 0; if (ok === undefined) return; duel.ok = ok; if (!ok && !reduced) shake = 1; if (!ok && ["ship", "b1", "b2", "b3"].includes(id)) { for (const f of fleet) if (f.to < 140) { const m = f.m.position; for (let i = 0; i < 9; i++) { puff(m.x + 5 + Math.random() * 4, 3 + Math.random() * 2, m.z - 3 - i * 0.7, 1.5, 0.9); spark(m.x + 4 + Math.random() * 3, 2.6 + Math.random(), m.z - 3 - i * 0.5, 1.9, 0.45); } boom.position.set(m.x + 5, 5, m.z - 4); } boom.intensity = 900; for (let i = 0; i < 14; i++) puff(-10 + Math.random() * 34, U.uTide.value + Math.random() * 3, 17 + Math.random() * 8, 1.1, 0.95); } }
  // ----- 짓는 장면: 카메라가 닿은 뒤에 비계 안에서 한 단씩 올라간다 -----
  const RP = { wh: "wh", light: "light", gran: "gran", school: "school", guild: "guild", tele: "pole" }, rz = { id: null, t: 0, st: -1, q: 0, fin: 0, scaf: null, day: null, on: {} }, WAIT = 1.2, DUR = 2.7;
  const box = (p) => { const g = pools[p].m.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };
  function scaffold(id) {
    if (rz.scaf) { sc.remove(rz.scaf); rz.scaf.geometry.dispose(); rz.scaf = null; } const p = RP[id]; if (!p || p === "pole") return;
    const v = pools[p].a[0], b = box(p), w = (b.max.x - b.min.x) * v.s / 2 + 0.5, d = (b.max.z - b.min.z) * v.s / 2 + 0.5, h = b.max.y * v.s + 0.5, s = new Shape(), n = max(2, Math.round(h / 1.5));
    for (const x of [-w, 0, w]) for (const z of [-d, d]) s.cyl(x, 0, z, 0.075, 0.06, h + 0.5, "#b98d58", 5);
    for (let i = 1; i <= n; i++) { const y = h * i / n; for (const z of [-d, d]) s.box(0, y, z, w * 2 + 0.7, 0.09, 0.09, "#a37844"); for (const x of [-w, w]) s.box(x, y, 0, 0.09, 0.09, d * 2 + 0.7, "#a37844"); if (i < n) s.box(0, y + 0.06, d + 0.2, w * 2, 0.07, 0.42, "#cda56c"); }
    rz.scaf = new THREE.Mesh(s.done(), mat); rz.scaf.position.set(v.x, v.y, v.z); rz.scaf.rotation.y = v.ry; rz.scaf.castShadow = true; sc.add(rz.scaf);
  }
  function lookAt(id) {
    if (id === "pier") Object.assign(goal, { x: 2, y: 1.2, z: shore(1) + 10, d: 34, yaw: 0.72, pit: 0.3 });
    else if (id === "tele") { const m = pools.pole.a[5]; Object.assign(goal, { x: m.x, y: m.y + 1, z: m.z, d: 38, yaw: 0.42, pit: 0.22 }); }
    else { const v = pools[RP[id]].a[0], b = box(RP[id]), h = b.max.y * v.s, w = (b.max.x - b.min.x) * v.s; Object.assign(goal, { x: v.x, y: v.y + h * 0.5, z: v.z, d: max(h * 2.7, w * 2.9) + 5, yaw: id === "light" ? 0.95 : 0.36, pit: id === "light" ? 0.26 : 0.3 }); }
    if (reduced) Object.assign(view, goal);
  }
  /** 짓기 전 자리 보기 */
  function ghost(id) { if (rz.id) return; scaffold(id); if (id) lookAt(id); }
  function raise(id, on) { Object.assign(rz, { id, t: 0, st: -1, q: 0, fin: 0, day: null, on }); if (id === "light") beam.visible = false; scaffold(id); lookAt(id); dirty = true; }
  function raised() { if (!rz.id) return; if (rz.day !== null) day = rz.day; if (rz.id === "light") beam.visible = true; rz.id = null; scaffold(null); dirty = true; }
  function raising(dt) {
    if (!rz.id) return; rz.t += dt; goal.yaw += dt * 0.05; dirty = true; rz.q = sat((rz.t - WAIT) / DUR); const v = RP[rz.id] ? pools[RP[rz.id]].a[0] : { x: 1, y: 0.4, z: shore(1) + 9 }, st = rz.t < WAIT ? -1 : min(5, floor(rz.q * 6));
    if (st !== rz.st && rz.q < 1) { rz.st = st; rz.on.step?.(st); const at = rz.id === "tele" ? pools.pole.a[min(12, st * 2)] : v; for (let i = 0; i < 6; i++) puff(at.x + (Math.random() - 0.5) * 5, at.y + 0.3, at.z + 1 + Math.random() * 2, 0.55, 0.55); }
    if (rz.q < 1) return;
    if (!rz.fin) { rz.on.done?.(); for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; puff(v.x + cos(a) * 3.8, v.y + 0.2, v.z + sin(a) * 3, 0.5, 0.4); } if (rz.id === "light") { rz.day = day; beam.visible = true; } }
    rz.fin += dt; if (rz.scaf) { rz.scaf.scale.y = max(0.001, 1 - rz.fin * 2.4); rz.scaf.visible = rz.scaf.scale.y > 0.01; } if (rz.day !== null) day += (0.86 - day) * lerpAngle(dt * 2.6);
  }
  /** 짓는 중인 건물의 높이(0~1). 망치질마다 한 단씩 */
  const course = (pk, i) => { if (!rz.id || RP[rz.id] !== pk) return null; if (pk === "pole") return ss(0, 1, (rz.t - WAIT - i * 0.17) / 0.45); const q = rz.q * 6, f = floor(q); return rz.q >= 1 ? 1 + 0.07 * exp(-rz.fin * 6) * sin(rz.fin * 22) : (f + ss(0, 0.5, q - f)) / 6; };
  const V = new THREE.Vector3(), tmp = C("#000");
  function resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = min(devicePixelRatio || 1, small ? 1.6 : 1.5) * quality; rd.setPixelRatio(dpr); rd.setSize(W, H, false); const w = max(2, W * dpr | 0), h = max(2, H * dpr | 0); rt.setSize(w, h); pm.uniforms.px.value.set(1 / w, 1 / h); smoke.material.uniforms.uH.value = h * 1.6; cam.aspect = W / H; }
  let quality = 1; new ResizeObserver(resize).observe(canvas);
  const lerpAngle = (t) => 1 - exp(-t);
  function update(dt, { daySpeed = 0.045, forceNight = null } = {}) {
    T += dt; U.uT.value = T; day = (day + dt * daySpeed) % 1; const dd = forceNight ?? day;
    if (live.dark) day += (0.85 - day) * lerpAngle(dt * 1.6); const e = 3 * dt, k = lerpAngle(e); for (const a of ["x", "y", "z", "d", "yaw", "pit"]) view[a] += (goal[a] - view[a]) * lerpAngle(dt * 2.4);
    // 낮 0.05~0.62, 노을 ~0.76, 밤 ~0.95
    const nt = ss(0.7, 0.8, dd) * (1 - ss(0.94, 1, dd)), dk = max(ss(0.52, 0.68, dd) * (1 - ss(0.72, 0.82, dd)), (1 - ss(0, 0.07, dd)) * 0.7 + ss(0.95, 1, dd) * 0.7);
    SKY[season].forEach((c, i) => cur[i].lerp(c, k * 0.4)); U.uNight.value = nt; U.uWarm.value = dk;
    U.uTop.value.copy(cur[0]).lerp(dusk.top, dk * 0.8).lerp(nite.top, nt); U.uHaze.value.copy(cur[1]).lerp(dusk.haze, dk * 0.62).lerp(nite.haze, nt); U.uSunC.value.copy(cur[2]).lerp(dusk.sun, dk * 0.8).lerp(nite.sun, nt);
    sc.fog.color.copy(U.uHaze.value); hemi.color.copy(cur[3]).lerp(dusk.amb, dk).lerp(nite.amb, nt); hemi.groundColor.set("#8d7663").lerp(t0.set("#2a3550"), nt); hemi.intensity = mix(1.55, 1.25, nt); G.a.value.lerp(cur[4], 1); G.b.value.lerp(cur[5], 1);
    U.uSnow.value += ((season === 3 ? 1 : 0) - U.uSnow.value) * k * 0.3; snow.visible = U.uSnow.value > 0.03;
    const ang = mix(-0.95, 1.05, ss(0, 0.76, dd)), el = nt > 0.5 ? 0.62 : mix(0.95, 0.3, dk); U.uSun.value.set(sin(ang) * 0.9, el, 0.62).normalize(); sun.position.copy(U.uSun.value).multiplyScalar(110).add(V.set(2, 0, 0)); sun.target.position.set(2, 0, 0); sun.color.copy(U.uSunC.value); sun.intensity = mix(mix(3.1, 2.7, dk), 1.05, nt);
    ridges.forEach((m, i) => m.material.color.copy(cur[6]).lerp(U.uTop.value, 0.25).lerp(U.uHaze.value, 0.34 + i * 0.17).multiplyScalar(mix(1, 0.55, nt)));
    const tide = 0.12 + 0.62 * sin(T * 0.11 + 0.6); U.uTide.value = tide; sea.position.y = tide;
    for (const q of ["crowd", "trade"]) live[q] += (dataTo[q] - live[q]) * k * 0.35;
    raising(dt);
    // 건물 자라기
    if (dirty) { dirty = false; for (const [pk, p] of Object.entries(pools)) { let ch = false; p.a.forEach((v, i) => { const co = v.to === 1 ? course(pk, i) : null; if (co !== null) { ch = true; v.k = min(1, co); D.position.set(v.x, v.y, v.z); D.rotation.set(0, v.ry, 0); D.scale.set(v.s, v.s * max(0.0001, co), v.s); D.updateMatrix(); p.m.setMatrixAt(i, D.matrix); } else if (v.k !== v.to || !p.init) { ch = true; v.k += Math.sign(v.to - v.k) * min(abs(v.to - v.k), dt * 1.5 + (p.init ? 0 : 1)); if (v.k !== v.to) dirty = true; const u = v.k, g = u <= 0 ? 0.0001 : u >= 1 ? 1 : 1 - (1 - u) ** 3 * cos(u * 7); D.position.set(v.x, v.y, v.z); D.rotation.set(0, v.ry, 0); D.scale.set(v.s * min(1, g * 1.1), v.s * g, v.s * min(1, g * 1.1)); D.updateMatrix(); p.m.setMatrixAt(i, D.matrix); } }); p.init = true; if (ch) p.m.instanceMatrix.needsUpdate = true; } wire.visible = pools.pole.a[12].k > 0.95; }
    pier.userData.k = (pier.userData.k ?? 0) + ((pier.userData.to ?? 0) - (pier.userData.k ?? 0)) * k * 0.6; if (rz.id === "pier") pier.userData.k = ss(0, 1, rz.q); pier.visible = pier.userData.k > 0.02; pier.position.y = (1 - pier.userData.k) * -7;
    // 배
    for (const h of [...ships, own]) { h.k += (h.to - h.k) * lerpAngle(dt * 0.55); const m = h.m, o = (1 - h.k) * 90; m.visible = h.k > 0.03; const yaw = h.ry + sin(T * 0.1 + h.i) * 0.05; m.position.set(h.x + cos(h.ry) * -o * 0.6, tide - 0.05 + sin(T * 0.9 + h.i * 2) * 0.07, h.z + o); m.rotation.set(sin(T * 0.7 + h.i) * 0.018, yaw, sin(T * 0.55 + h.i) * 0.01); if (m.visible && Math.random() < dt * 5) { V.set(-0.7, 5.7, 0).applyMatrix4(m.matrixWorld); puff(V.x, V.y, V.z, 1); } }
    junks.forEach((h) => { const n = 1.5 + live.trade / 16; h.m.visible = h.i < n; const f = ((T * 0.012 + h.i * 0.21) % 1) * 2 - 1; h.m.position.set(h.x + sin(f * 3) * 9, max(tide, ground(h.x, h.z) + 0.55) - 0.05 + sin(T + h.i) * 0.05, h.z + cos(f * 3 + h.i) * 4); h.m.rotation.set(sin(T * 0.8 + h.i) * 0.035, h.ry + cos(f * 3) * 0.5, 0); });
    boats.forEach((b, i) => { const n = 2 + live.trade / 9; b.m.visible = i < n; b.t = (b.t + dt * (0.018 + i * 0.0012)) % 1; const s = ships[i % max(1, ships.filter((h) => h.to).length)], u = b.t < 0.5 ? b.t * 2 : 2 - b.t * 2, w = ss(0.06, 0.94, u), px = pier.userData.k > 0.5 ? 3.8 : 2.6, pz = shore(1) + (pier.userData.k > 0.5 ? 21 : 9), x = mix(px, s.x - 3, w) + sin(u * PI) * (i % 3 - 1) * 5, z = mix(pz, s.z - 3.4, w); const px0 = b.m.position.x, pz0 = b.m.position.z; b.m.position.set(x, max(tide, ground(x, z) + 0.28) + sin(T * 1.6 + i) * 0.05, z); if (hypot(x - px0, z - pz0) > 1e-4) b.m.rotation.y = Math.atan2(-(z - pz0), x - px0); });
    for (const f of fleet) { f.d += ((f.to ?? 150) - f.d) * lerpAngle(dt * 0.9); f.m.visible = f.d < 138; if (!f.m.visible) continue; f.m.position.set(f.x + sin(T * 0.07 + f.i) * 1.2, tide - 0.05 + sin(T * 0.8 + f.i) * 0.08, f.d + f.z); f.m.rotation.set(sin(T * 0.6 + f.i) * 0.015, f.ry, 0); if (Math.random() < dt * 8) puff(f.m.position.x - 1, 7.6, f.m.position.z + 0.5, 1.7, 0.75); }
    // 위기의 기척과 결판
    duel.t += dt; const A = duel.id, near = (k) => siege[k] !== undefined && siege[k] <= 1; boom.intensity *= exp(-dt * 7); shake *= exp(-dt * 2.6);
    const storm = A === "storm" ? 1 : near("storm") ? 0.35 : 0; rain.material.uniforms.k.value += (storm - rain.material.uniforms.k.value) * k * 0.5; rain.visible = rain.material.uniforms.k.value > 0.03;
    if (A === "blaze" || near("blaze")) { const n = A === "blaze" ? (duel.ok ? 26 : 70) : 3; for (let i = 0; i < 3; i++) if (Math.random() < dt * n) { const a = burn[(i + floor(T * 5)) % burn.length]; if (A === "blaze") spark(a.x + Math.random() * 2 - 1, a.y + 1.4 + Math.random(), a.z + Math.random() - 0.5, 1.5, 0.8); if (Math.random() < 0.4) puff(a.x, a.y + 2.5, a.z, 1.4, 0.8); } }
    if ((A === "sick" || near("sick")) && Math.random() < dt * 7) { const a = pools.thatch.a[floor(Math.random() * 14)]; puff(a.x + 1, a.y + 0.6, a.z + 1, 0.8, 0.5); }
    live.torch = torch0 || A === "torch" || A === "hunger" || A === "b3"; if (A === "torch" || A === "hunger" || A === "b2" || A === "b3" || A === "coin" || A === "note") live.crowd += (1 - live.crowd) * k; else if (near("torch")) live.crowd += (0.45 - live.crowd) * k * 0.5; live.dark = live.torch || live.coup || (A !== null && ["smug", "hunt", "blaze"].includes(A));
    for (let i = 0; i < NF; i++) { const q = fl[i]; q.t += dt; const u = q.t / q.l; if (u >= 1) { fa[i] = fs[i] = 0; continue; } fp[i * 3] = q.x + sin(q.t * 9 + i) * 0.1; fp[i * 3 + 1] = q.y + q.t * 1.7 * q.s; fp[i * 3 + 2] = q.z; fs[i] = q.s * (1.3 - u * 0.8); fa[i] = (1 - u) ** 0.8; } fg.attributes.position.needsUpdate = fg.attributes.a.needsUpdate = fg.attributes.s.needsUpdate = true; flameP.material.uniforms.uH.value = smoke.material.uniforms.uH.value;
    lans.forEach((l, i) => { l.k += (l.to - l.k) * lerpAngle(dt * 2.2); const f = l.k * (0.93 + 0.07 * sin(T * 6 + i * 2)); l.bm.material.color.setScalar(0.2 + f * mix(0.95, 1.5, nt)); l.g.visible = !rz.id && !rz.scaf && !l.hide; l.sp.material.opacity = f * mix(0.42, 0.95, max(nt, dk)); l.sp.scale.setScalar(mix(3.4, 6.4, max(nt, dk))); l.g.rotation.z = sin(T * 1.1 + i) * 0.012 * (1 + storm * 4); });
    if (wreck.visible && Math.random() < dt * 4) puff(REEF[0] - 2, 5, REEF[1] - 1, 1.3);
    if (Math.random() < dt * 2.4) { const a = pools.thatch.a, v = a[floor(Math.random() * a.length)]; if (v.k > 0.9) puff(v.x + 0.8, v.y + 1.9, v.z, 0.34); }
    if (live.coup && Math.random() < dt * 16) puff(26 + Math.random() * 14, 20, -96, 3.2);
    gull.visible = nt < 0.5; if (gull.visible) { for (let i = 0; i < NG; i++) { const a = T * (0.16 + (i % 5) * 0.02) + i * 1.7, r = 9 + (i % 6) * 4; D.position.set(-4 + (i % 4) * 11 + cos(a) * r, 9 + (i % 5) * 1.7 + sin(T * 0.5 + i) * 1.2, 22 + (i % 3) * 8 + sin(a) * r * 0.7); const gs = D.position.distanceTo(cam.position) < 34 ? 0.0001 : 0.62; D.rotation.set(0, -a, 0.25); D.scale.set(gs, gs * (1 + 3.4 * sin(T * 6.5 + i * 2) * max(0, sin(T * 0.7 + i))), 0.9); D.updateMatrix(); gull.setMatrixAt(i, D.matrix); } gull.instanceMatrix.needsUpdate = true; }
    [...ships, own, ...junks.slice(0, 2)].forEach((h, i) => { const m = h.m; U.uShips.value[i]?.set(m.position.x, m.position.z, m.rotation.y, m.visible && ground(m.position.x, m.position.z) < tide - 0.4 ? (i < 7 ? 13 : 5.4) : 0); });
    { const Ls = U.uLamps.value; pools.lamp.a.slice(0, 7).forEach((v, i) => Ls[i].set(v.x, v.z + 3, v.k > 0.5 ? 0.55 : 0)); const pk = pier.userData.k > 0.5 ? 1 : 0; Ls[7].set(2.4, shore(1) + 24, pk); Ls[8].set(2.4, shore(1) + 15, pk * 0.7); Ls[9].set(light.x, light.z + 6, beam.visible ? 0.9 : 0); }
    // 사람
    const ct = { man: 0, porter: 0, woman: 0, worker: 0 }; const act = 0.3 + 0.7 * sat(live.trade / 55), cr = live.crowd;
    folk.forEach((f, i) => { let x, z, h, y; const gather = i < NP * cr * 0.85;
      if (gather) { const an = f.ph, r = 2 + f.k * 5.5; x = -3 + cos(an) * r * 1.3; z = shore(-3) - 3.2 + abs(sin(an)) * r * -0.12 + (i % 5) * 0.55 - 0.4; h = PI; y = ground(x, z) + abs(sin(T * 5 + f.ph)) * 0.1; }
      else if (f.k > act || (nt > 0.6 && i % 4)) { return; }
      else if (f.porter) { const L = pier.userData.k > 0.5 ? 24 : 7, u = ((T * abs(f.sp) * 0.05 + f.ph) % 2), v = u < 1 ? u : 2 - u; z = shore(1) - 3 + v * (L + 3); x = 1 + (u < 1 ? 0.75 : -0.75); h = u < 1 ? 0 : PI; const onP = z > shore(1) + 0.4; y = onP ? (pier.userData.k > 0.5 ? 1.88 : max(1.9 - (z - shore(1) - 0.7) * 0.126, 0.95)) : ground(x, z); }
      else { x = ((f.x + 46 + T * f.sp * 0.55) % 92 + 92) % 92 - 46; z = shore(x) - f.d; h = f.sp > 0 ? PI / 2 : -PI / 2; y = ground(x, z); }
      D.position.set(x, y + abs(sin(T * 7 * abs(f.sp) + f.ph)) * 0.04, z); D.rotation.set(0, h, 0); D.scale.setScalar(1.2); D.updateMatrix(); const kd = f.porter ? "porter" : ["man", "worker", "woman", "worker", "man"][i % 5]; mans[kd].setMatrixAt(ct[kd]++, D.matrix);
      if (gather && live.torch && i % 4 === 0) { if (Math.random() < dt * 16) spark(x + 0.25, y + 2.2, z, 0.62, 0.5); if (Math.random() < dt * 1.5) puff(x, y + 2.6, z, 0.3); } });
    for (const kd in ct) { mans[kd].count = ct[kd]; mans[kd].instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < NS; i++) { const q = sm.v[i]; q.t += dt; const u = q.t / q.l; if (u >= 1 || !q.s) { sm.a[i] = 0; sm.s[i] = 0; continue; } sm.p[i * 3] = q.x + q.t * 0.95 + sin(q.t + i) * 0.2; sm.p[i * 3 + 1] = q.y + q.t * 0.75 * (q.s < 0.5 ? 0.8 : 1); sm.p[i * 3 + 2] = q.z - q.t * 0.3; sm.s[i] = q.s * (0.75 + u * 2.3); sm.a[i] = q.d * (1 - u) ** 1.3 * min(1, u * 9); } sg.attributes.position.needsUpdate = sg.attributes.a.needsUpdate = sg.attributes.s.needsUpdate = true;
    fire.intensity += ((live.torch ? 15 + 3 * sin(T * 9) + 2 * sin(T * 23) : 0) - fire.intensity) * k; beam.rotation.y = T * 0.5;
    const D0 = view.d * wide(), sw = reduced ? 0 : sin(T * 0.08) * 0.02; cam.position.set(view.x + sin(view.yaw + sw) * cos(view.pit) * D0, view.y + sin(view.pit) * D0, view.z + cos(view.yaw + sw) * cos(view.pit) * D0); if (shake > 0.02) { cam.position.x += sin(T * 61) * shake * 0.55; cam.position.y += sin(T * 47 + 1) * shake * 0.42; } cam.lookAt(view.x, view.y, view.z); sky.position.copy(cam.position); if (off.x || off.y) cam.setViewOffset(W, H, off.x * W, off.y * H, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix();
  }
  /** 신문 그림: 항구 한 곳을 찍어 가로선 판화로 새긴다 */
  function shot(k, out) { const keep = { ...view }, g = { ...goal }, o = { ...off }, w = out.width, h = out.height; focus(k); goal.d *= k === "home" ? 0.8 : 1.3; goal.pit += 0.04; lans.forEach((l) => (l.hide = true)); Object.assign(view, goal); off.x = off.y = 0; update(0); render(); const x = out.getContext("2d", { willReadFrequently: true }), W0 = canvas.width, H0 = canvas.height, r = Math.min(W0 / w, H0 / h); x.drawImage(canvas, (W0 - w * r) / 2, (H0 - h * r) * 0.55, w * r, h * r, 0, 0, w, h); lans.forEach((l) => (l.hide = false)); Object.assign(view, keep); Object.assign(goal, g); Object.assign(off, o); update(0); render();
    const im = x.getImageData(0, 0, w, h), d = im.data, L = new Float32Array(w * h); let a = 1, b = 0; for (let i = 0; i < L.length; i++) { L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; a = min(a, L[i]); b = max(b, L[i]); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const n = y * w + i, v = (L[n] - a) / max(0.01, b - a), e = abs(L[n] - (L[n + 2] ?? L[n])) + abs(L[n] - (L[n + w * 2] ?? L[n])), wave = abs(((y + sin(i * 0.011) * 3) % 5 + 5) % 5 - 2.5) / 2.5, m = min(1, max(ss(0.1, 0.2, e), ss(-0.16, 0.16, wave - 0.1 - v * 1.15))); d[n * 4] = mix(238, 32, m); d[n * 4 + 1] = mix(232, 34, m); d[n * 4 + 2] = mix(216, 38, m); } x.putImageData(im, 0, 0); }
  function render() { rd.setRenderTarget(rt); rd.render(sc, cam); rd.setRenderTarget(null); rd.render(ps, pc); }
  // 눌러서 알아보기: 화면의 한 점에 무엇이 있는지
  const ray = new THREE.Raycaster(), P2 = new THREE.Vector2(), KIND = { customs: "customs", shop: "shop", china: "china", villa: "villa", giwa: "giwa", thatch: "thatch", stall: "stall", wh: "wh", gran: "gran", school: "school", guild: "guild", light: "light", sack: "sack", pole: "pole", stake: "stake" };
  function pick(px, py) {
    P2.set(px / W * 2 - 1, 1 - py / H * 2); ray.setFromCamera(P2, cam); const set = [];
    for (const k in KIND) { const m = pools[k].m; m.boundingSphere = null; m.userData.kind = k; set.push(m); }
    for (const k in mans) { mans[k].boundingSphere = null; mans[k].userData.kind = k === "porter" ? "porter" : "people"; set.push(mans[k]); }
    for (const h of ships) { h.m.userData.kind = "steamer"; if (h.m.visible) set.push(h.m); } own.m.userData.kind = "ownship"; if (own.m.visible) set.push(own.m); for (const h of junks) { h.m.userData.kind = "junk"; if (h.m.visible) set.push(h.m); }
    if (pier.visible) { pier.children[0].userData.kind = "pier"; set.push(pier.children[0]); } if (wreck.visible) { wreck.userData.kind = "wreck"; set.push(wreck); } if (warship.visible) { warship.userData.kind = "warship"; set.push(warship); }
    land.userData.kind = "land"; set.push(land); const hit = ray.intersectObjects(set, false)[0]; if (!hit) return "sea"; if (hit.object === land) return hit.point.y < U.uTide.value ? "sea" : hit.point.z > shore(hit.point.x) ? "mud" : null; return hit.object.userData.kind;
  }
  const TAG = { pier: [1, 3.4, shore(1) + 9], wh: [12, 5.2, fixed.wh.z], light: [-62, 13, 47], tele: [6, 15, -32], gran: [-19, 5.6, fixed.gran.z], school: [-15.5, 6.4, fixed.school.z], guild: [-30, 6.4, fixed.guild.z], customs: [-3, 11, fixed.customs.z], book: [-3, 8.6, fixed.customs.z], talk: [-30, 4.6, -4], lane: [22, 4.4, -5], hall: [-15, 5.6, -16] };
  const project = (k) => { V.set(...TAG[k]).project(cam); return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, on: V.z < 1 }; };
  resize(); focus("home"); Object.assign(view, goal, { d: 112, pit: 0.12 });
  return { pick, update, render, sync, clash, shot, ghost, raise, raised, focus, project, resize, setOffset: (x, y) => { off.x = x; off.y = y; }, setQuality: (q) => { quality = q; resize(); }, get quality() { return quality; }, set day(v) { day = v; }, get day() { return day; }, fade: (v) => (pm.uniforms.uFade.value = v), info: rd.info, dragged: () => moved > 6, jump: () => Object.assign(view, goal) };
}
