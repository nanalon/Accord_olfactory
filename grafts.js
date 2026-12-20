// ACCORD — grafts. A drop does not make an organism bigger: the oil GROWS NEW PARTS on whatever it touches,
// in its own morphology (the references: orchid veils, fringed trumpets on curling stems, porcelain fingers out of a
// crusted pod, dark vessels with tendrils, beaded glass, budding cells, needled cages).
//   orange      limonene, one ring        → clusters of glass vesicles on stalks (beaded orbs that glow)
//   peppermint  menthol, one ring         → glass cells that bud new cells, generation after generation
//   rosemary    cineole/camphor, cages    → needled lattice cages on thin stems
//   lavender    linalool, open chain      → long frilled veils that rise and let themselves down, bead flowers on threads
//   rose        citronellol, open chain   → thorned stems curling into an arc, fringed trumpets along it
//   bay         1,8-cineole, caged ether  → a crusted seed pod splits, a porcelain collar and fingers rise out of it
//   frankincense α-pinene, two rings      → a dark resin vessel, curling tendrils, amber tears
// Every graft is generated from a seed (no two alike), grows from its root to its tips with a glowing front, sways
// with the water, and can itself receive drops: a new oil grows from its tips (hybrids), the same oil extends it.
import * as THREE from 'three';
import { OILS } from './data.js';
import { U } from './shaders.js';

const rngOf = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);

/* ---------------- a geometry builder: everything carries aS (the pivot it grows from), aT (when it appears), aW (sway) */
class B {
  constructor(q = 1) { this.k = {}; this.tips = []; this.q = q; }
  buf(kind) { return this.k[kind] || (this.k[kind] = { p: [], n: [], c: [], s: [], t: [], w: [], i: [] }); }
  // a tube along points; r(t) radius; col(t) colour; t0..t1 reveal
  tube(kind, pts, r, col, t0, t1, { radial = 7, seg = null } = {}) {
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = curve.getLength();
    radial = Math.max(3, Math.round(radial * this.q)); const S = Math.max(1, Math.round((seg ?? Math.max(3, Math.min(48, Math.ceil(L / 0.03)))) * (seg ? 1 : this.q)));
    const fr = curve.computeFrenetFrames(S, false), P = curve.getSpacedPoints(S), b = this.buf(kind), o = b.p.length / 3;
    const cc = new THREE.Color();
    for (let i = 0; i <= S; i++) {
      const u = i / S, rr = r(u), N = fr.normals[i], Bn = fr.binormals[i], tt = t0 + (t1 - t0) * u; col(u, cc);
      for (let j = 0; j < radial; j++) {
        const a = j / radial * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const nx = N.x * ca + Bn.x * sa, ny = N.y * ca + Bn.y * sa, nz = N.z * ca + Bn.z * sa;
        b.p.push(P[i].x + nx * rr, P[i].y + ny * rr, P[i].z + nz * rr); b.n.push(nx, ny, nz); b.c.push(cc.r, cc.g, cc.b);
        b.s.push(P[i].x, P[i].y, P[i].z); b.t.push(tt); b.w.push(tt * tt);
      }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < radial; j++) { const a = o + i * radial + j, bb = o + i * radial + (j + 1) % radial, c = a + radial, d = bb + radial; b.i.push(a, c, bb, bb, c, d); }
    return curve;
  }
  // any geometry, placed by a matrix, growing out of a pivot at time t
  geo(kind, g0, m, col, pivot, t, { colFn = null } = {}) {
    const g = g0.index ? g0 : g0; const p = g.attributes.position, n = g.attributes.normal, b = this.buf(kind), o = b.p.length / 3;
    const v = V3(), nn = V3(), nm = new THREE.Matrix3().getNormalMatrix(m), cc = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const lv = v.clone(); v.applyMatrix4(m); nn.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      if (colFn) colFn(lv, cc); else cc.copy(col);
      b.p.push(v.x, v.y, v.z); b.n.push(nn.x, nn.y, nn.z); b.c.push(cc.r, cc.g, cc.b); b.s.push(pivot.x, pivot.y, pivot.z); b.t.push(t); b.w.push(t * t);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) b.i.push(o + i);
  }
  // a double-sided ribbon along points (width w(t), frilled), facing 'side'
  ribbon(kind, pts, w, col, t0, t1, twist = 0) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), S = Math.max(8, Math.min(60, Math.ceil(curve.getLength() / 0.025)));
    const fr = curve.computeFrenetFrames(S, false), P = curve.getSpacedPoints(S), b = this.buf(kind), cc = new THREE.Color();
    for (const side of [1, -1]) {
      const o = b.p.length / 3;
      for (let i = 0; i <= S; i++) {
        const u = i / S, a = twist * u, N = fr.normals[i], Bn = fr.binormals[i];
        const wd = V3().copy(N).multiplyScalar(Math.cos(a)).addScaledVector(Bn, Math.sin(a)), nrm = V3().copy(Bn).multiplyScalar(Math.cos(a)).addScaledVector(N, -Math.sin(a)).multiplyScalar(side);
        const ww = w(u), tt = t0 + (t1 - t0) * u; col(u, cc);
        for (const e of [-1, 1]) {
          const frill = Math.sin(u * 70 + e * 2) * 0.18 * ww;   // the torn, frilled edge
          const q = V3().copy(P[i]).addScaledVector(wd, e * ww).addScaledVector(nrm, Math.abs(e) * frill * 0.6);
          b.p.push(q.x, q.y, q.z); b.n.push(nrm.x, nrm.y, nrm.z); b.c.push(cc.r, cc.g, cc.b); b.s.push(P[i].x, P[i].y, P[i].z); b.t.push(tt); b.w.push(tt * tt);
        }
      }
      for (let i = 0; i < S; i++) { const a = o + i * 2; if (side > 0) b.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else b.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    return curve;
  }
  lathe(kind, prof, m, colFn, pivot, t, segs = 24) {
    const g = new THREE.LatheGeometry(prof, segs); this.geo(kind, g, m, null, pivot, t, { colFn }); g.dispose();
  }
}
const M4 = (p, q, s) => new THREE.Matrix4().compose(p, q, typeof s === 'number' ? V3(s, s, s) : s);
const qFrom = (a, b) => new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
const ico = [0, 1, 2].map((d) => { const g = new THREE.IcosahedronGeometry(1, d); return g; });
const sph = new THREE.SphereGeometry(1, 14, 10);
const UPV = V3(0, 1, 0);
const randDir = (r, up = 0.4) => V3(r() * 2 - 1, r() * 2 - 1 + up, r() * 2 - 1).normalize();

/* ---------------- the seven morphologies (unit size: about 1 tall) ---------------- */
const GEN = {
  orange(b, r, col) {
    const glass = col.clone().lerp(C('#ffe2b0'), 0.25), stem = C('#efe3cf');
    const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = r() * 6.28, d = 0.04 + r() * 0.12, h = 0.45 + r() * 0.6, lean = 0.15 + r() * 0.3;
      const p0 = V3(Math.cos(a) * d, 0, Math.sin(a) * d), top = V3(Math.cos(a) * (d + lean), h, Math.sin(a) * (d + lean));
      const mid = p0.clone().lerp(top, 0.5).add(V3(Math.cos(a + 1.3) * 0.06, 0.05, Math.sin(a + 1.3) * 0.06));
      b.tube('porc', [p0, mid, top], (u) => 0.022 * (1 - u) + 0.008, (u, c) => c.copy(stem).lerp(glass, u * 0.5), 0, 0.55);
      // beads along the stalk
      for (let j = 0; j < 3; j++) { const u = 0.3 + 0.2 * j, q = p0.clone().lerp(top, u); b.geo('glass', ico[1], M4(q, new THREE.Quaternion(), 0.018 + r() * 0.012), glass, q, 0.2 + u * 0.4); }
      // the vesicle cluster
      const m = 4 + Math.floor(r() * 6);
      for (let j = 0; j < m; j++) {
        const rad = 0.05 + r() * 0.09, c = top.clone().add(randDir(r, 0.6).multiplyScalar(0.06 + r() * 0.09)), t = 0.55 + r() * 0.35;
        b.geo('glass', ico[2], M4(c, new THREE.Quaternion(), rad), glass, top, t);
        b.geo('glow', ico[1], M4(c.clone().add(V3(rad * 0.2, rad * 0.15, 0)), new THREE.Quaternion(), rad * 0.38), col.clone().lerp(C('#fff2c0'), 0.4), c, t + 0.05);
        if (j === 0) b.tips.push(c.clone());
      }
    }
  },
  peppermint(b, r, col) {
    const glass = col.clone().lerp(C('#e8fff8'), 0.3), cells = [{ c: V3(0, 0.14, 0), r: 0.15, t: 0.1, g: 0 }];
    for (let i = 0; i < cells.length && cells.length < 34; i++) {
      const p = cells[i]; if (p.g >= 4) continue;
      const kids = 1 + Math.floor(r() * (p.g < 2 ? 3 : 2));
      for (let k = 0; k < kids; k++) {
        const d = randDir(r, 1.8), rc = p.r * (0.62 + r() * 0.18), c = p.c.clone().addScaledVector(d, p.r + rc * 0.75);
        if (c.y < rc * 0.6) continue;
        cells.push({ c, r: rc, t: p.t + 0.18 + r() * 0.06, g: p.g + 1, from: p, d });
      }
    }
    for (const cl of cells) {
      b.geo('glass', ico[1], M4(cl.c, new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0)), V3(cl.r, cl.r * (0.85 + r() * 0.3), cl.r)), glass, cl.from ? cl.from.c.clone().addScaledVector(cl.d, cl.from.r) : cl.c, Math.min(0.95, cl.t));
      b.geo('glow', ico[0], M4(cl.c.clone().add(V3(cl.r * 0.25, cl.r * 0.1, 0)), new THREE.Quaternion(), cl.r * 0.28), C('#f4fffb'), cl.c, Math.min(0.98, cl.t + 0.05));
      if (cl.from) b.tube('glass', [cl.from.c.clone().addScaledVector(cl.d, cl.from.r * 0.8), cl.c.clone().addScaledVector(cl.d, -cl.r * 0.8)], () => cl.r * 0.35, (u, c) => c.copy(glass), cl.t - 0.08, cl.t, { radial: 6, seg: 2 });
      if (cl.g >= 3) b.tips.push(cl.c.clone());
    }
  },
  rosemary(b, r, col) {
    const sage = col.clone().lerp(C('#f2f6ea'), 0.4), n = 1 + Math.floor(r() * 3), ed = new THREE.EdgesGeometry(ico[1]), ep = ed.attributes.position;
    for (let k = 0; k < n; k++) {
      const a = r() * 6.28, h = 0.45 + r() * 0.55, R = 0.13 + r() * 0.12;
      const p0 = V3(Math.cos(a) * 0.05 * k, 0, Math.sin(a) * 0.05 * k), top = V3(Math.cos(a) * 0.25 * r(), h, Math.sin(a) * 0.25 * r());
      b.tube('porc', [p0, p0.clone().lerp(top, 0.5).add(V3(0.05, 0, -0.04)), top.clone().add(V3(0, -R, 0))], (u) => 0.016 - 0.008 * u, (u, c) => c.copy(sage).multiplyScalar(0.9), 0, 0.4, { radial: 6 });
      // the lattice cage: every edge of a geodesic sphere, as a thin rod
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
      for (let i = 0; i < ep.count; i += 2) {
        const A = V3().fromBufferAttribute(ep, i).applyQuaternion(q).multiplyScalar(R).add(top), Bp = V3().fromBufferAttribute(ep, i + 1).applyQuaternion(q).multiplyScalar(R).add(top);
        b.tube('porc', [A, Bp], () => 0.0045, (u, c) => c.copy(sage).lerp(C('#ffffff'), 0.5), 0.45 + 0.25 * (A.y - top.y + R) / (2 * R), 0.5 + 0.25 * (Bp.y - top.y + R) / (2 * R), { radial: 4, seg: 1 });
      }
      // needles radiating out of the cage
      const vp = ico[0].attributes.position;
      for (let i = 0; i < vp.count; i += 1) {
        if (i % 2 && r() < 0.5) continue;
        const d = V3().fromBufferAttribute(vp, i).normalize().applyQuaternion(q), A = top.clone().addScaledVector(d, R), L = 0.08 + r() * 0.22;
        b.tube('porc', [A, A.clone().addScaledVector(d, L)], (u) => 0.007 * (1 - u) + 0.0008, (u, c) => c.copy(sage).lerp(C('#ffffff'), 0.3 + 0.6 * u), 0.7, 0.95, { radial: 4, seg: 2 });
      }
      b.geo('glow', ico[1], M4(top, new THREE.Quaternion(), R * 0.35), col.clone().lerp(C('#ffffff'), 0.5), top, 0.75);
      b.tips.push(top.clone());
    }
  },
  lavender(b, r, col) {
    const lilac = col.clone().lerp(C('#ffffff'), 0.35), n = 7 + Math.floor(r() * 6);
    // a short stem and a small throat, then the long veils: they rise, arch over and let themselves down, twisting
    b.tube('porc', [V3(0, 0, 0), V3(0.02, 0.35, 0), V3(0, 0.62, 0.02)], (u) => 0.03 - 0.012 * u, (u, c) => c.copy(C('#efe6ea')).lerp(lilac, u * 0.4), 0, 0.25);
    const th = V3(0, 0.62, 0.02); b.geo('glow', ico[1], M4(th, new THREE.Quaternion(), 0.045), C('#f2b8c8'), th, 0.25);
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.28 + r() * 0.4, rise = 0.15 + r() * 0.35, drop = 0.6 + r() * 0.7, out = 0.3 + r() * 0.45, tw = (r() - 0.5) * 0.5;
      const d = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-d.z, 0, d.x), pts = [th.clone()];
      for (let i = 1; i <= 9; i++) { const s = i / 9, hor = out * Math.sin(Math.min(1, s * 1.35) * Math.PI / 2), up = rise * Math.sin(Math.PI * Math.min(1, s * 1.8)) - drop * Math.pow(Math.max(0, s - 0.35) / 0.65, 1.6); pts.push(th.clone().addScaledVector(d, hor).addScaledVector(side, tw * s * s + 0.04 * Math.sin(s * 9 + k)).add(V3(0, up, 0))); }
      b.ribbon('petal', pts, (u) => (0.012 + 0.032 * Math.sin(Math.PI * Math.min(1, u * 1.25))) * (1 - Math.pow(u, 4)) + 0.002, (u, c) => c.copy(C('#fbf3f5')).lerp(C('#e07c9c'), Math.max(0, 0.3 - u) * 2.2).lerp(lilac, Math.pow(u, 1.5) * 0.7), 0.2, 1, (r() - 0.5) * 5);
      if (k % 3 === 0) b.tips.push(pts[3].clone());
    }
    // threads with small bead flowers, falling straight
    for (let k = 0; k < 3; k++) {
      const a = r() * 6.28, top = V3(Math.cos(a) * 0.05, 0.6, Math.sin(a) * 0.05), L = 0.5 + r() * 0.4;
      b.tube('porc', [top, top.clone().add(V3(0.02, -L * 0.5, 0)), top.clone().add(V3(0, -L, 0.02))], () => 0.0035, (u, c) => c.copy(lilac), 0.3, 1, { radial: 4 });
      for (let j = 1; j < 7; j++) { const q = top.clone().add(V3(0.01, -L * j / 7, 0.01)); b.geo('glow', ico[1], M4(q, new THREE.Quaternion(), 0.018 + 0.01 * r()), lilac.clone().lerp(C('#ffffff'), 0.4), q, 0.3 + 0.7 * j / 7); }
    }
  },
  rose(b, r, col) {
    const stemC = C('#5a3a3c'), deep = col.clone().multiplyScalar(0.7), pale = C('#f7dde4'), n = 1 + Math.floor(r() * 2);
    for (let k = 0; k < n; k++) {
      // a stem that rises and curls into an arc (the reference's fringed trumpets on a thorned spiral)
      const yaw = r() * 6.28 + k * 2.5, R0 = 0.28 + r() * 0.14, h = 0.45 + r() * 0.35, turn = Math.PI * (1.2 + 0.4 * r()), pts = [V3(0, 0, 0), V3(0.01, h * 0.5, 0)];
      for (let i = 0; i <= 14; i++) { const s = i / 14, th = s * turn, rr = R0 * (1 - 0.4 * s); pts.push(V3(-R0 + Math.cos(th) * rr, h + Math.sin(th) * rr, 0.04 * Math.sin(s * 3))); }
      pts.forEach((p) => p.applyAxisAngle(UPV, yaw));
      const ctr = V3(-R0, h, 0).applyAxisAngle(UPV, yaw);
      const curve = b.tube('porc', pts, (u) => 0.02 * (1 - u) + 0.008, (u, c) => c.copy(stemC).lerp(C('#8a6a5a'), u), 0, 0.6, { radial: 7 });
      // thorns
      for (let j = 0; j < 12; j++) { const u = 0.08 + j / 13, p = curve.getPointAt(u), tg = curve.getTangentAt(u), sd = randDir(r, 0).cross(tg).normalize(); b.tube('porc', [p, p.clone().addScaledVector(sd, 0.035).addScaledVector(tg, 0.012)], (v) => 0.008 * (1 - v) + 0.0005, (v, c) => c.copy(stemC).lerp(C('#c9a090'), v), u * 0.6, u * 0.6 + 0.05, { radial: 4, seg: 2 }); }
      // the trumpets
      const m = 5 + Math.floor(r() * 4);
      for (let j = 0; j < m; j++) {
        const u = 0.4 + 0.58 * j / (m - 1), p = curve.getPointAt(Math.min(0.999, u)), tg = curve.getTangentAt(Math.min(0.999, u));
        const outward = p.clone().sub(ctr).normalize();
        const dir = outward.clone().multiplyScalar(0.85).add(V3(0, 0.25, 0)).normalize(), tb = 0.32 + u * 0.55;
        const base = p.clone().addScaledVector(dir, 0.04);
        b.tube('porc', [p, base], () => 0.007, (v, c) => c.copy(stemC), tb - 0.05, tb, { radial: 5, seg: 2 });
        const q = qFrom(UPV, dir), L = 0.1 + r() * 0.06, rim = 0.05 + r() * 0.03, prof = [];
        for (let i = 0; i <= 10; i++) { const s = i / 10; prof.push(new THREE.Vector2(0.012 + Math.pow(s, 2.2) * rim, s * L)); }
        b.lathe('petal', prof, M4(base, q, 1), (lv, c) => c.copy(deep).lerp(pale, Math.pow(lv.y / L, 1.5)), base, tb + 0.04, 16);
        // the fringe: fine petals radiating from the rim and curling back
        const nf = 14 + Math.floor(r() * 10);
        for (let f = 0; f < nf; f++) {
          const a = f / nf * 6.28, rimP = V3(Math.cos(a) * rim, L, Math.sin(a) * rim), outD = V3(Math.cos(a), 0.25 + r() * 0.3, Math.sin(a)).normalize(), len = 0.05 + r() * 0.05;
          const a0 = rimP.clone().applyQuaternion(q).add(base), a1 = rimP.clone().addScaledVector(outD, len * 0.6).applyQuaternion(q).add(base), a2 = rimP.clone().addScaledVector(outD, len).add(V3(0, -len * 0.5, 0)).applyQuaternion(q).add(base);
          b.tube('petal', [a0, a1, a2], (v) => 0.004 * (1 - v) + 0.0006, (v, c) => c.copy(pale).lerp(col, v * 0.6), tb + 0.1, tb + 0.18, { radial: 3, seg: 3 });
        }
        const cpos = V3(0, L * 0.8, 0).applyQuaternion(q).add(base); b.geo('glow', ico[0], M4(cpos, new THREE.Quaternion(), 0.012), C('#ffd27a'), base, tb + 0.15);
        if (j === m - 1) b.tips.push(cpos.clone());
      }
    }
  },
  bay(b, r, col) {
    const crust = new THREE.Color(0.05, 0.03, 0.018), porc = C('#fbf8f2'), H = 0.55 + r() * 0.25, Rw = 0.26 + r() * 0.08;
    // the split pod: an ovoid of crust, open at the top, with a dark inside
    const prof = []; for (let i = 0; i <= 16; i++) { const s = i / 16; prof.push(new THREE.Vector2(Math.max(0.01, Math.sin(Math.PI * (0.06 + 0.8 * s)) * Rw * (1 - 0.3 * s)), s * H)); }
    const g = new THREE.LatheGeometry(prof, 28), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.08 * Math.sin(x * 40 + y * 31) * Math.sin(z * 37 - y * 23) + 0.05 * Math.sin(y * 60); p.setXYZ(i, x * n, y, z * n); }
    g.computeVertexNormals();
    b.geo('crust', g, M4(V3(), new THREE.Quaternion(), 1), null, V3(), 0.12, { colFn: (lv, c) => c.copy(crust).lerp(col, 0.04).multiplyScalar(0.6 + 0.7 * Math.abs(Math.sin(lv.x * 30 + lv.z * 22)) * Math.abs(Math.sin(lv.y * 25))) });
    // the porcelain collar, ruffled, at the opening
    const top = H * 0.98, rc = Rw * 0.72, ring = new THREE.RingGeometry(rc * 0.6, rc * 1.9, 48, 3), rp = ring.attributes.position;
    for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), a = Math.atan2(y, x), d = Math.hypot(x, y), w = (d - rc * 0.6) / (rc * 1.3); rp.setXYZ(i, x, y, Math.sin(a * 9) * 0.05 * w + w * w * 0.06); }
    ring.computeVertexNormals();
    b.geo('porc', ring, M4(V3(0, top, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), 1), porc, V3(0, top, 0), 0.4);
    // the fingers rising out of it
    const n = 6 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.28 + r() * 0.4, L = 0.45 + r() * 0.5, out = 0.1 + r() * 0.35;
      const pts = [V3(Math.cos(a) * rc * 0.4, top - 0.12, Math.sin(a) * rc * 0.4), V3(Math.cos(a) * rc * 0.6, top + L * 0.4, Math.sin(a) * rc * 0.6), V3(Math.cos(a) * (rc + out * 0.6), top + L * 0.8, Math.sin(a) * (rc + out * 0.6)), V3(Math.cos(a) * (rc + out), top + L * (0.85 + 0.2 * r()), Math.sin(a) * (rc + out))];
      b.tube('porc', pts, (u) => 0.035 * Math.pow(1 - u, 0.8) + 0.003, (u, c) => c.copy(porc), 0.45 + 0.1 * r(), 1, { radial: 8 });
      if (k % 3 === 0) b.tips.push(pts[3].clone());
    }
  },
  frank(b, r, col) {
    const dark = new THREE.Color(0.012, 0.009, 0.008), amber = C('#f0a24a'), H = 0.7 + r() * 0.4;
    // the vessel: a bulb, a waist, a second bulb, an open lip (the dark sculpture in the references)
    const prof = []; for (let i = 0; i <= 24; i++) { const s = i / 24, rr = 0.06 + 0.16 * Math.pow(Math.sin(Math.PI * s * 1.0), 1.2) * (1 - 0.55 * Math.exp(-Math.pow((s - 0.55) / 0.12, 2))) + (s > 0.9 ? (s - 0.9) * 1.2 : 0); prof.push(new THREE.Vector2(rr, s * H)); }
    b.lathe('resin', prof, M4(V3(), new THREE.Quaternion(), 1), (lv, c) => c.copy(dark).lerp(col, 0.035).multiplyScalar(0.8 + 0.5 * Math.abs(Math.sin(lv.y * 30))), V3(), 0.3, 28);
    // tendrils curling out of the lip
    const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.28 + r(), pts = [], R0 = 0.12 + r() * 0.06;
      for (let i = 0; i <= 12; i++) { const s = i / 12, th = a + s * (1.5 + r() * 0.6) * (k % 2 ? 1 : -1), rr = R0 + s * 0.25 + 0.08 * Math.sin(s * 5); pts.push(V3(Math.cos(th) * rr, H + Math.sin(s * Math.PI) * (0.15 + 0.15 * r()) - s * s * 0.45, Math.sin(th) * rr)); }
      b.tube('resin', pts, (u) => 0.022 * Math.pow(1 - u, 1.1) + 0.002, (u, c) => c.copy(dark).lerp(col, 0.04 + 0.1 * u * u), 0.55, 0.95, { radial: 6 });
      // amber tears hanging from the tendrils
      for (let j = 0; j < 2; j++) { const q = pts[4 + j * 4].clone().add(V3(0, -0.04, 0)); const tear = new THREE.SphereGeometry(1, 10, 8); const tp = tear.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setY(i, y < 0 ? y * 1.8 : y); } tear.computeVertexNormals(); b.geo('glow', tear, M4(q, new THREE.Quaternion(), 0.022 + 0.01 * r()), amber, pts[4 + j * 4], 0.85 + 0.05 * j); }
      b.tips.push(pts[12].clone());
    }
  },
};
GEN.orange.key = 'orange';

/* ---------------- the materials: grow from aS at time aT, glowing front, sway ---------------- */
function growMat(kind, uGrow, uPulse, glowCol) {
  const base = {
    porc: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.5, sheenColor: 0xffffff }),
    petal: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, sheen: 1, sheenColor: 0xffe6ee, sheenRoughness: 0.4, side: THREE.DoubleSide }),
    glass: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false }),
    glow: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }),
    crust: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    resin: () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.75, clearcoat: 0.15, clearcoatRoughness: 0.6 }),
  }[kind]();
  base.userData.g = { uGrow, uPulse, uGlowCol: { value: glowCol }, uSway: { value: kind === 'petal' ? 0.05 : 0.025 } };
  base.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, base.userData.g, { uT: U.uTime });
    sh.vertexShader = 'attribute vec3 aS; attribute float aT; attribute float aW; uniform float uGrow, uT, uSway; varying float vFront;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float kk = smoothstep(aT, aT + 0.09, uGrow);
      transformed = aS + (transformed - aS)*kk;
      vFront = exp(-pow((uGrow - aT)*9.0, 2.0))*step(uGrow, 1.15);
      transformed.x += sin(uT*0.6 + aS.y*2.0 + aS.z)*uSway*aW;
      transformed.z += cos(uT*0.47 + aS.y*1.7 + aS.x)*uSway*aW*0.8;`);
    sh.fragmentShader = 'uniform vec3 uGlowCol; uniform float uPulse; varying float vFront;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += uGlowCol*(vFront*1.6 + uPulse*0.5)${kind === 'glass' ? ' + diffuseColor.rgb*0.35' : kind === 'petal' ? ' + diffuseColor.rgb*0.12' : kind === 'glow' ? ' + diffuseColor.rgb*1.3' : ''};`);
  };
  base.customProgramCacheKey = () => 'graft-' + kind;
  return base;
}
function toGeo(bf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(bf.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(bf.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(bf.c, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(bf.s, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(bf.t, 1)); g.setAttribute('aW', new THREE.Float32BufferAttribute(bf.w, 1));
  g.setIndex(bf.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(bf.i, 1) : new THREE.Uint16BufferAttribute(bf.i, 1));
  g.computeBoundingSphere(); return g;
}

/* ---------------- the manager ---------------- */
export function makeGrafts(group, { quality = 'desk' } = {}) {
  const QUEST = quality === 'quest', XR = quality === 'xr' || QUEST;
  const live = [], MAXLIVE = QUEST ? 18 : XR ? 28 : 48;
  const KINDS = ['porc', 'petal', 'glass', 'glow', 'crust', 'resin'];
  // static grafts (grown at the start): baked into chunks, few draw calls
  const staticGrow = { value: 1.0 }, staticPulse = { value: 0 }, CH = 160, chunks = new Map();
  const staticMats = Object.fromEntries(KINDS.map((k) => [k, growMat(k, staticGrow, staticPulse, new THREE.Color(0, 0, 0))]));
  let seedN = 7;
  function build(oi, seed) { const b = new B(QUEST ? 0.55 : XR ? 0.75 : 1), r = rngOf(seed), col = new THREE.Color(OILS[oi].color); GEN[OILS[oi].id](b, r, col); return b; }
  function frame(pos, normal, s, r) {
    const n = normal ? normal.clone().normalize() : V3(0, 1, 0); const want = n.clone().lerp(UPV, OILS ? 0.45 : 0).normalize();
    const q = qFrom(UPV, want).multiply(new THREE.Quaternion().setFromAxisAngle(UPV, r() * 6.28));
    return { q, m: M4(pos, q, s) };
  }
  // grown at once, baked
  function addStatic(oi, pos, normal, s) {
    const seed = seedN++ * 7919 + oi * 104729, b = build(oi, seed), { m } = frame(pos, normal, s, rngOf(seed + 3));
    const key = Math.floor(pos.x / CH) + ',' + Math.floor(pos.z / CH);
    let ch = chunks.get(key); if (!ch) { ch = { cx: (Math.floor(pos.x / CH) + 0.5) * CH, cz: (Math.floor(pos.z / CH) + 0.5) * CH, k: {}, meshes: [] }; chunks.set(key, ch); }
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = V3();
    for (const kind in b.k) {
      const src = b.k[kind], dst = ch.k[kind] || (ch.k[kind] = { p: [], n: [], c: [], s: [], t: [], w: [], i: [] }), o = dst.p.length / 3;
      for (let i = 0; i < src.p.length; i += 3) {
        v.set(src.p[i], src.p[i + 1], src.p[i + 2]).applyMatrix4(m); dst.p.push(v.x, v.y, v.z);
        v.set(src.n[i], src.n[i + 1], src.n[i + 2]).applyMatrix3(nm).normalize(); dst.n.push(v.x, v.y, v.z);
        v.set(src.s[i], src.s[i + 1], src.s[i + 2]).applyMatrix4(m); dst.s.push(v.x, v.y, v.z);
      }
      for (let i = 0; i < src.c.length; i++) dst.c.push(src.c[i]);
      for (let i = 0; i < src.t.length; i++) { dst.t.push(src.t[i]); dst.w.push(src.w[i] * s); }
      for (let i = 0; i < src.i.length; i++) dst.i.push(src.i[i] + o);
    }
  }
  function finalize() {
    for (const ch of chunks.values()) for (const kind in ch.k) {
      const mesh = new THREE.Mesh(toGeo(ch.k[kind]), staticMats[kind]); mesh.frustumCulled = true; mesh.renderOrder = kind === 'glass' ? 5 : 0;
      mesh.castShadow = !XR && kind !== 'glass'; group.add(mesh); ch.meshes.push(mesh); delete ch.k[kind];
    }
  }
  // grown live, by a drop
  function grow(oi, pos, normal, s, { from = null, delay = 0 } = {}) {
    const seed = (Math.random() * 1e9) | 0, b = build(oi, seed), { q } = frame(pos, normal, s, rngOf(seed + 3));
    const g = new THREE.Group(); g.position.copy(pos); g.quaternion.copy(q); g.scale.setScalar(s);
    const uGrow = { value: -0.05 }, uPulse = { value: 0 }, col = new THREE.Color(OILS[oi].color).lerp(new THREE.Color(1, 1, 1), 0.25);
    const graft = { oi, g, uGrow, uPulse, born: U.uTime.value + delay, dur: 9 + Math.random() * 4, s, tips: b.tips.map((t) => t.clone()), parent: from, meshes: [] };
    for (const kind in b.k) {
      const mesh = new THREE.Mesh(toGeo(b.k[kind]), growMat(kind, uGrow, uPulse, col)); mesh.renderOrder = kind === 'glass' ? 5 : 0; mesh.castShadow = !XR && kind !== 'glass';
      mesh.userData.graft = graft; g.add(mesh); graft.meshes.push(mesh); api.pickables.push(mesh);
    }
    group.add(g); live.push(graft);
    if (live.length > MAXLIVE) { const old = live.shift(); group.remove(old.g); old.meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); const i = api.pickables.indexOf(m); if (i >= 0) api.pickables.splice(i, 1); }); }
    return graft;
  }
  // a drop on a graft: the same oil extends it from its tips, another oil grows a hybrid out of it
  function onGraft(graft, oi, point) {
    graft.uPulse.value = 1.5;
    const tipsW = graft.tips.map((t) => t.clone().applyMatrix4(graft.g.matrix));
    tipsW.sort((a, b) => a.distanceTo(point) - b.distanceTo(point));
    const n = oi === graft.oi ? 2 : 1;
    for (let k = 0; k < Math.min(n, tipsW.length); k++) {
      const tip = tipsW[k], nrm = tip.clone().sub(graft.g.position).normalize();
      grow(oi, tip, nrm, graft.s * (oi === graft.oi ? 0.55 : 0.7), { from: graft, delay: k * 0.8 });
    }
    if (!tipsW.length) grow(oi, point, null, graft.s * 0.6, { from: graft });
  }
  function update(dt, t, camL, q = 1) {
    for (const g of live) {
      const a = (t - g.born) / g.dur; g.uGrow.value = a < 0 ? -0.05 : Math.min(1.2, a * 1.2);
      g.uPulse.value *= Math.exp(-dt * 1.2);
    }
    const far = (QUEST ? 170 : XR ? 240 : 380) * Math.max(0.35, q);
    for (const ch of chunks.values()) { const d = Math.hypot(camL.x - ch.cx, camL.z - ch.cz); const vis = d < far; for (const m of ch.meshes) m.visible = vis; }
  }
  function fade(f) { staticGrow.value = Math.max(0, f); for (const g of live) g.uGrow.value = Math.min(g.uGrow.value, f * 1.2); }
  const api = { addStatic, finalize, grow, onGraft, update, pickables: [], live, fade, lookup: (o) => o.userData && o.userData.graft };
  return api;
}
