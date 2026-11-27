// render.js — a hand-rolled software 3D renderer on a 2D canvas.
//
// No engine, no WebGL: every frame the world is turned into flat-shaded
// polygons in camera space, sorted far-to-near (painter's algorithm) and
// filled. The sky, sea shimmer, rain and cloud white-out are 2D passes
// around that 3D core. Palettes switch by sortie sky: day, storm, night.

import { WORLD } from './config.js';
import { groundHeight, trafficState } from './world.js';
import {
  buildRunway, buildLighthouse, buildTree, buildHut, buildBoat,
  buildPlaneModel, drawClouds, drawSmoke, drawRunwayGlow, drawRain,
} from './render2.js';

const PALETTES = {
  day: {
    skyTop: '#2e6fc2', skyMid: '#7db6e8', skyBot: '#cfe9f5',
    sea: '#1d6f8e', seaFar: '#2b86a8', sun: '#fff3b0',
    sand: '#e8d193', grass: '#4d9b4f', grassHi: '#6db364', rock: '#8a7f72',
    cloud: 'rgba(255,255,255,0.85)', fog: '207,233,245',
  },
  storm: {
    skyTop: '#3c4654', skyMid: '#5d6b7a', skyBot: '#93a3ae',
    sea: '#274b57', seaFar: '#33565f', sun: '#cfd6da',
    sand: '#bfae7e', grass: '#3d7a40', grassHi: '#548550', rock: '#6f665c',
    cloud: 'rgba(120,128,138,0.9)', fog: '147,163,174',
  },
  night: {
    skyTop: '#060a24', skyMid: '#14204d', skyBot: '#3a3f6e',
    sea: '#0d2c44', seaFar: '#123a56', sun: '#f4f1de',
    sand: '#8f8262', grass: '#26512e', grassHi: '#2f6338', rock: '#4c463f',
    cloud: 'rgba(70,80,120,0.75)', fog: '58,63,110',
  },
};

export function paletteFor(sky) {
  return PALETTES[sky] || PALETTES.day;
}

// Camera basis from the plane: chase view behind and above.
function cameraFor(p) {
  const fx = Math.sin(p.heading);
  const fz = -Math.cos(p.heading);
  const back = 40;
  const pos = {
    x: p.x - fx * back,
    y: p.y + 14 - Math.sin(p.pitch * Math.PI / 180) * 8,
    z: p.z - fz * back,
  };
  const ground = 2;
  if (pos.y < ground) pos.y = ground;
  const look = { x: p.x + fx * 70, y: p.y + 2, z: p.z + fz * 70 };
  return makeCamera(pos, look, p.bank);
}

function makeCamera(pos, look, bankDeg) {
  let fx = look.x - pos.x, fy = look.y - pos.y, fz = look.z - pos.z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  // world up crossed with forward gives right; bank rolls the camera a bit
  let rx = -fz, ry = 0, rz = fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  // up = right × forward (the order matters: the other way flips the world)
  let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  const bank = (bankDeg * Math.PI) / 180 * 0.45;
  const cb = Math.cos(bank), sb = Math.sin(bank);
  const rx2 = rx * cb + ux * sb, ry2 = ry * cb + uy * sb, rz2 = rz * cb + uz * sb;
  const ux2 = ux * cb - rx * sb, uy2 = uy * cb - ry * sb, uz2 = uz * cb - rz * sb;
  return { pos, f: [fx, fy, fz], r: [rx2, ry2, rz2], u: [ux2, uy2, uz2] };
}

function projector(cam, w, h) {
  const focal = h * 1.05;
  const cx = w / 2, cy = h / 2;
  return function project(x, y, z) {
    const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
    const cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
    if (cz < 2) return null;
    const px = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2];
    const py = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
    return { x: cx + (px / cz) * focal, y: cy - (py / cz) * focal, z: cz };
  };
}

export function renderWorld(ctx, view) {
  const { w, h, world, plane, sortie, rings, t } = view;
  const pal = paletteFor(sortie.sky);
  const cam = cameraFor(plane);
  const project = projector(cam, w, h);

  drawSky(ctx, w, h, pal, sortie.sky, t);
  const faces = [];
  const lines = [];

  buildSea(faces, cam, pal);
  for (const isl of world.islands) buildIsland(faces, world, isl, pal, cam);
  buildRunway(faces, lines, pal, sortie.sky, t);
  buildLighthouse(faces, world, pal);
  for (const isl of world.islands) {
    for (const tree of isl.trees) buildTree(lines, tree, world);
    for (const hut of isl.huts) buildHut(faces, hut, world);
  }
  for (const boat of world.boats) buildBoat(faces, boat, pal);
  buildPlaneModel(faces, lines, plane, '#d84f35', '#f2e3c9', plane.propSpin);
  if (sortie.traffic) {
    const tr = trafficState(t);
    buildPlaneModel(faces, lines, { ...tr, propSpin: t * 40 }, '#3f7fbf', '#e8eef4', tr.propSpin);
    view.trafficPos = tr;
  }
  // Painter's sort and fill. Faces that did not set their own depth get the
  // distance of their centroid from the camera.
  for (const f of faces) if (!f.depth) f.depth = distTo(cam, f.pts);
  faces.sort((a, b) => b.depth - a.depth);
  for (const f of faces) {
    const pts = [];
    let ok = true;
    for (const v of f.pts) {
      const s = project(v[0], v[1], v[2]);
      if (!s) { ok = false; break; }
      pts.push(s);
    }
    if (!ok) continue;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = f.fill;
    ctx.fill();
    if (f.stroke) { ctx.strokeStyle = f.stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }
  for (const ln of lines) {
    const a = project(ln.a[0], ln.a[1], ln.a[2]);
    const b = project(ln.b[0], ln.b[1], ln.b[2]);
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = ln.color;
    ctx.lineWidth = ln.width || Math.max(1, 130 / a.z);
    ctx.stroke();
  }

  drawRings(ctx, rings, project, sortie.sky, t);
  drawClouds(ctx, world, project, pal, sortie.sky);
  drawSmoke(ctx, world, project, sortie.sky);
  if (sortie.sky === 'night') drawRunwayGlow(ctx, project, t);
  if (sortie.sky === 'storm') drawRain(ctx, w, h, t);
}

function drawSky(ctx, w, h, pal, sky, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(1, pal.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (sky === 'night') {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 110; i++) {
      const x = ((i * 733) % 1000) / 1000 * w;
      const y = ((i * 389) % 500) / 1000 * h;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Moon.
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.14, 22, 0, Math.PI * 2);
    ctx.fillStyle = pal.sun;
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(w * 0.78, h * (sky === 'storm' ? 0.2 : 0.13), sky === 'storm' ? 30 : 26, 0, Math.PI * 2);
    ctx.fillStyle = pal.sun;
    ctx.globalAlpha = sky === 'storm' ? 0.35 : 0.9;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Sea base below the horizon line.
  ctx.fillStyle = pal.seaFar;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);
}

function buildSea(faces, cam, pal) {
  const R = 5200;
  const cx = cam.pos.x, cz = cam.pos.z;
  faces.push({
    pts: [[cx - R, 0, cz - R], [cx + R, 0, cz - R], [cx + R, 0, cz + R], [cx - R, 0, cz + R]],
    depth: 1e9,
    fill: pal.sea,
  });
}

function islandHeightAt(isl, frac) {
  // frac: 0 at centre, 1 at shoreline
  return isl.peak * Math.pow(1 - frac, 1.6) + 2.2;
}

function buildIsland(faces, world, isl, pal, cam) {
  const dx = isl.x - cam.pos.x, dz = isl.z - cam.pos.z;
  if (dx * dx + dz * dz > 3400 * 3400) return;
  const SEG = 12;
  const bands = [0, 0.34, 0.62, 0.85, 1.0];
  const ringPts = bands.map((frac) => {
    const pts = [];
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const wobble = 1 + 0.1 * Math.sin(a * 3 + isl.x * 0.01);
      const x = isl.x + Math.cos(a) * isl.r * frac * wobble;
      const z = isl.z + Math.sin(a) * isl.r * frac * wobble;
      let y = islandHeightAt(isl, frac);
      if (isl.kind === 'home') {
        // Keep the runway bench flat.
        const rw = WORLD.runway;
        if (Math.abs(x - rw.x) < rw.width / 2 + 30 && Math.abs(z - rw.z) < rw.length / 2 + 70) y = rw.elevation;
      }
      if (frac === 1) y = 0.4;
      pts.push([x, y, z]);
    }
    return pts;
  });
  for (let b = 0; b < bands.length - 1; b++) {
    const midFrac = (bands[b] + bands[b + 1]) / 2;
    let fill;
    if (isl.kind === 'volcano') fill = midFrac < 0.3 ? '#4a3a34' : midFrac < 0.62 ? '#5d4a3c' : pal.grass;
    else if (midFrac > 0.86) fill = pal.sand;
    else if (midFrac < 0.3 && isl.kind === 'rock') fill = pal.rock;
    else fill = midFrac < 0.45 ? pal.grassHi : pal.grass;
    for (let i = 0; i < SEG; i++) {
      const j = (i + 1) % SEG;
      const quad = [ringPts[b][i], ringPts[b][j], ringPts[b + 1][j], ringPts[b + 1][i]];
      faces.push({ pts: quad, depth: distTo(cam, quad), fill });
    }
  }
  if (isl.kind === 'volcano') {
    // Crater: a dark disc near the summit plus a lava glow at night handled by smoke.
    const top = [];
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      top.push([isl.x + Math.cos(a) * isl.r * 0.1, isl.peak + 3, isl.z + Math.sin(a) * isl.r * 0.1]);
    }
    faces.push({ pts: top, depth: distTo(cam, top), fill: '#2c2320' });
  }
}

function distTo(cam, pts) {
  let d = 0;
  for (const p of pts) {
    const dx = p[0] - cam.pos.x, dy = p[1] - cam.pos.y, dz = p[2] - cam.pos.z;
    d += Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  return d / pts.length;
}

// The ring course: circles in world space, projected segment by segment so
// the next ring can pulse gold and, at night, glow.
function drawRings(ctx, rings, project, sky, t) {
  const SEG = 22;
  for (const ring of rings) {
    const fx = Math.sin(ring.heading), fz = -Math.cos(ring.heading);
    const rx = fz, rz = -fx;
    let color, width, glow = false;
    if (ring.state === 'done') { color = 'rgba(90,220,120,0.55)'; width = 3; }
    else if (ring.state === 'next') {
      const pulse = 0.75 + 0.25 * Math.sin(t * 5);
      color = sky === 'night' ? `rgba(255,205,80,${pulse})` : `rgba(255,170,30,${pulse})`;
      width = 6; glow = sky === 'night';
    } else {
      color = sky === 'night' ? 'rgba(120,200,255,0.9)' : 'rgba(40,170,220,0.75)';
      width = 4; glow = sky === 'night';
    }
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const ca = Math.cos(a) * ring.radius, sa = Math.sin(a) * ring.radius;
      const s = project(ring.x + rx * ca, ring.y + sa, ring.z + rz * ca);
      if (!s) { started = false; continue; }
      if (!started) { ctx.moveTo(s.x, s.y); started = true; } else ctx.lineTo(s.x, s.y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 16; }
    ctx.stroke();
    ctx.shadowBlur = 0;
    // A floating marker above the next ring so it can be found at distance.
    if (ring.state === 'next') {
      const s = project(ring.x, ring.y + ring.radius + 16 + Math.sin(t * 3) * 3, ring.z);
      if (s) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - 8, s.y - 13);
        ctx.lineTo(s.x + 8, s.y - 13);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}
