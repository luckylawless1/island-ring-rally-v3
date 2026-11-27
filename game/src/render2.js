// render2.js — the built objects drawn by render.js: runway, lighthouse,
// trees, huts, boats, the plane model itself, the ring course, clouds and
// volcano smoke. Kept apart from render.js so each file stays readable.

import { WORLD } from './config.js';
import { groundHeight } from './world.js';

export function buildRunway(faces, lines, pal, sky, t) {
  const rw = WORLD.runway;
  const hw = rw.width / 2, hl = rw.length / 2, y = rw.elevation + 0.25;
  faces.push({
    pts: [[rw.x - hw, y, rw.z - hl], [rw.x + hw, y, rw.z - hl], [rw.x + hw, y, rw.z + hl], [rw.x - hw, y, rw.z + hl]],
    depth: 0, fill: sky === 'night' ? '#3a3f4a' : '#565b60',
  });
  // Centreline dashes and threshold bars.
  for (let i = 0; i < 9; i++) {
    const z = rw.z - hl + 30 + i * 48;
    faces.push({
      pts: [[rw.x - 1.1, y + 0.1, z], [rw.x + 1.1, y + 0.1, z], [rw.x + 1.1, y + 0.1, z + 20], [rw.x - 1.1, y + 0.1, z + 20]],
      depth: 0, fill: '#e8e8e2',
    });
  }
  // Edge lights: always drawn as short posts, glowing at night via lines.
  for (let i = 0; i <= 10; i++) {
    const z = rw.z - hl + i * (rw.length / 10);
    for (const side of [-1, 1]) {
      lines.push({
        a: [rw.x + side * (hw + 2), y, z], b: [rw.x + side * (hw + 2), y + 3.4, z],
        color: sky === 'night' ? '#ffd76a' : '#cfd4d8', width: sky === 'night' ? 3 : 1.5,
      });
    }
  }
}

export function buildLighthouse(faces, world, pal) {
  const lh = world.lighthouse;
  const base = groundHeight(world, lh.x, lh.z);
  const SEG = 8;
  const bands = 4;
  for (let b = 0; b < bands; b++) {
    const y0 = base + (lh.h / bands) * b;
    const y1 = base + (lh.h / bands) * (b + 1);
    const r0 = 7 - b * 0.9, r1 = 7 - (b + 1) * 0.9;
    for (let i = 0; i < SEG; i++) {
      const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
      faces.push({
        pts: [
          [lh.x + Math.cos(a0) * r0, y0, lh.z + Math.sin(a0) * r0],
          [lh.x + Math.cos(a1) * r0, y0, lh.z + Math.sin(a1) * r0],
          [lh.x + Math.cos(a1) * r1, y1, lh.z + Math.sin(a1) * r1],
          [lh.x + Math.cos(a0) * r1, y1, lh.z + Math.sin(a0) * r1],
        ],
        depth: 0, fill: b % 2 ? '#e8e2d4' : '#c33f2e',
      });
    }
  }
}

export function buildTree(lines, tree, world) {
  const y = groundHeight(world, tree.x, tree.z);
  if (y < 2) return;
  const h = 11 * tree.s;
  lines.push({ a: [tree.x, y, tree.z], b: [tree.x + tree.lean * 8, y + h, tree.z], color: '#6b4a2c', width: 2 });
  const tx = tree.x + tree.lean * 8, tz = tree.z;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    lines.push({
      a: [tx, y + h, tz],
      b: [tx + Math.cos(a) * 6.5 * tree.s, y + h - 2.4, tz + Math.sin(a) * 6.5 * tree.s],
      color: '#2f7a35', width: 2,
    });
  }
}

const HUT_COLORS = ['#c96f3f', '#3f7fbf', '#bfb23f', '#7ab35a', '#b3557a'];

export function buildHut(faces, hut, world) {
  const y = groundHeight(world, hut.x, hut.z);
  if (y < 2) return;
  const s = 7, c = Math.cos(hut.rot), sn = Math.sin(hut.rot);
  const corner = (dx, dz, dy) => [hut.x + dx * c - dz * sn, y + dy, hut.z + dx * sn + dz * c];
  const col = HUT_COLORS[hut.hue % HUT_COLORS.length];
  faces.push({ pts: [corner(-s, -s, 0), corner(s, -s, 0), corner(s, s, 0), corner(-s, s, 0)], depth: 0, fill: col });
  faces.push({ pts: [corner(-s, -s, 0), corner(-s, -s, 6), corner(s, -s, 6), corner(s, -s, 0)], depth: 0, fill: col });
  faces.push({ pts: [corner(s, s, 0), corner(s, s, 6), corner(-s, s, 6), corner(-s, s, 0)], depth: 0, fill: col });
  faces.push({ pts: [corner(-s, -s, 6), corner(0, 0, 10), corner(s, -s, 6)], depth: 0, fill: '#7a4a2c' });
  faces.push({ pts: [corner(s, s, 6), corner(0, 0, 10), corner(-s, s, 6)], depth: 0, fill: '#7a4a2c' });
}

export function buildBoat(faces, boat, pal) {
  const fx = Math.sin(boat.heading), fz = -Math.cos(boat.heading);
  const rx = fz, rz = -fx;
  const P = (f, r, y) => [boat.x + fx * f + rx * r, y, boat.z + fz * f + rz * r];
  faces.push({ pts: [P(-11, -3.4, 1.6), P(11, -3.4, 1.6), P(13, 0, 3.4), P(-9, 0, 3.4)], depth: 0, fill: '#8a4f2c' });
  faces.push({ pts: [P(-11, 3.4, 1.6), P(11, 3.4, 1.6), P(13, 0, 3.4), P(-9, 0, 3.4)], depth: 0, fill: '#a05f34' });
  faces.push({ pts: [P(0, 0, 3), P(0, 0, 17), P(7, 0, 4)], depth: 0, fill: '#f0ead8' });
}

// A low-poly prop plane built from flat faces in local space, then rotated
// by heading/pitch/bank. Local axes: +F forward (north at heading 0), +R right.
export function buildPlaneModel(faces, lines, p, bodyCol, trimCol, propSpin) {
  const ch = Math.cos(p.heading), sh = Math.sin(p.heading);
  const cp = Math.cos((p.pitch * Math.PI) / 180), sp = Math.sin((p.pitch * Math.PI) / 180);
  const cb = Math.cos((p.bank * Math.PI) / 180), sb = Math.sin((p.bank * Math.PI) / 180);
  function T(f, r, u) {
    // bank around forward axis, then pitch, then yaw
    const r1 = r * cb - u * sb;
    const u1 = r * sb + u * cb;
    const f2 = f * cp - u1 * sp;
    const u2 = f * sp + u1 * cp;
    return [p.x + f2 * sh + r1 * ch, p.y + u2, p.z - f2 * ch + r1 * sh];
  }
  const quad = (a, b, c, d, fill) => faces.push({ pts: [T(...a), T(...b), T(...c), T(...d)], depth: 0, fill });
  // Local points are [forward, right, up]. Fuselage box: tail f=-9, nose f=8,
  // sides r=±1.2, belly u=-1.2, deck u=1.5.
  quad([-9, -1.2, -1.2], [8, -1.2, -1.2], [8, -1.2, 1.5], [-9, -1.2, 1.5], bodyCol); // left side
  quad([8, 1.2, -1.2], [-9, 1.2, -1.2], [-9, 1.2, 1.5], [8, 1.2, 1.5], bodyCol); // right side
  quad([-9, -1.2, 1.5], [8, -1.2, 1.5], [8, 1.2, 1.5], [-9, 1.2, 1.5], trimCol); // deck
  quad([8, -1.2, -1.2], [-9, -1.2, -1.2], [-9, 1.2, -1.2], [8, 1.2, -1.2], bodyCol); // belly
  quad([8, -1.2, -1.2], [8, 1.2, -1.2], [8, 1.2, 1.5], [8, -1.2, 1.5], '#93331f'); // nose
  // Canopy glass on the deck, ahead of the wing.
  quad([0.5, -1.0, 1.5], [4.5, -1.0, 1.7], [4.5, 1.0, 1.7], [0.5, 1.0, 1.5], '#bfe3ef');
  // Main wing: spans the r axis.
  quad([-0.5, -13.5, 0.1], [3.5, -13.5, 0.1], [3.5, 13.5, 0.1], [-0.5, 13.5, 0.1], trimCol);
  // Tailplane + fin.
  quad([-9.5, -6, 0.6], [-7.5, -6, 0.6], [-7.5, 6, 0.6], [-9.5, 6, 0.6], trimCol);
  quad([-9.5, 0, 0.5], [-7.8, 0, 0.5], [-8.2, 0, 5.2], [-9.8, 0, 5.2], bodyCol);
  // Propeller: two blurred blades at the nose.
  const pa = propSpin || 0;
  for (const s of [0, Math.PI / 2]) {
    const a = pa + s;
    lines.push({
      a: T(8.6, Math.cos(a) * 4.6, Math.sin(a) * 4.6),
      b: T(8.6, -Math.cos(a) * 4.6, -Math.sin(a) * 4.6),
      color: 'rgba(30,30,30,0.55)', width: 2.5,
    });
  }
  // Wheels.
  lines.push({ a: T(2.5, -2.6, -2.6), b: T(2.5, 2.6, -2.6), color: '#222', width: 2 });
}

export function drawClouds(ctx, world, project, pal, sky) {
  for (const c of world.clouds) {
    const s = project(c.x, c.y, c.z);
    if (!s || s.z > 3200) continue;
    const scale = 900 / s.z;
    ctx.fillStyle = pal.cloud;
    for (let i = 0; i < c.puffs; i++) {
      const px = c.x + Math.cos(c.seed + i * 2.4) * c.r * 0.45;
      const py = c.y + Math.sin(c.seed * 2 + i) * 7;
      const pz = c.z + Math.sin(c.seed + i * 2.4) * c.r * 0.45;
      const ps = project(px, py, pz);
      if (!ps) continue;
      ctx.beginPath();
      ctx.ellipse(ps.x, ps.y, c.r * 0.34 * scale, c.r * 0.15 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawSmoke(ctx, world, project, sky) {
  for (const p of world.smoke) {
    const s = project(p.x, p.y, p.z);
    if (!s || s.z > 3600) continue;
    const scale = 900 / s.z;
    const fade = 1 - p.age / p.life;
    ctx.fillStyle = sky === 'night' ? `rgba(90,90,110,${0.34 * fade})` : `rgba(105,100,95,${0.4 * fade})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.r * scale * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawRunwayGlow(ctx, project, t) {
  // Extra bloom dots along the strip at night.
  const rw = WORLD.runway;
  const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
  ctx.fillStyle = `rgba(255,205,90,${0.5 * pulse})`;
  for (let i = 0; i <= 10; i++) {
    const z = rw.z - rw.length / 2 + i * (rw.length / 10);
    for (const side of [-1, 1]) {
      const s = project(rw.x + side * (rw.width / 2 + 2), rw.elevation + 3.4, z);
      if (!s) continue;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(1.6, 260 / s.z), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawRain(ctx, w, h, t) {
  ctx.strokeStyle = 'rgba(200,215,225,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 613 + t * 620) % (w + 80)) - 40;
    const y = ((i * 389 + t * 980) % (h + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 17);
  }
  ctx.stroke();
}
