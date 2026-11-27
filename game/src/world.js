// world.js — the deterministic tropical archipelago of Island Ring Rally v3.
//
// One seeded build produces: nine islands (including a smoking volcano), a
// home runway, palm trees and harbour huts, a lighthouse, four ring courses
// (one per sortie), cloud layers, boat lanes and an air-traffic circuit.
// The same seed always builds the same world.

import { makeRng, rngRange } from './random.js';
import { WORLD } from './config.js';

const ISLAND_DEFS = [
  { name: 'Home Island', x: 0, z: 0, r: 560, peak: 64, kind: 'home' },
  { name: 'Palm Cay', x: 980, z: -760, r: 390, peak: 44, kind: 'green' },
  { name: 'Lighthouse Isle', x: -1120, z: -520, r: 270, peak: 30, kind: 'light' },
  { name: 'Mount Ember', x: 1560, z: 980, r: 640, peak: 215, kind: 'volcano' },
  { name: 'Harbour Island', x: -760, z: 1080, r: 430, peak: 40, kind: 'harbour' },
  { name: 'Turtle Cay', x: 420, z: 1560, r: 300, peak: 26, kind: 'green' },
  { name: 'Gull Rock', x: -1680, z: 260, r: 210, peak: 34, kind: 'rock' },
  { name: 'East Cay', x: 1980, z: -420, r: 330, peak: 30, kind: 'green' },
  { name: 'South Sandbar', x: -240, z: -1620, r: 300, peak: 14, kind: 'sand' },
];

// Ring courses, one per sortie. Each ring: position, altitude, and the
// heading (degrees) the plane should be flying when it threads it.
const COURSES = [
  // 1 — Calm Circuit: a friendly lap of Home Island.
  [
    [240, 90, -420, 350], [560, 110, -180, 300], [430, 95, 320, 230],
    [-60, 105, 560, 170], [-480, 90, 260, 110], [-380, 100, -360, 40],
  ],
  // 2 — Two-Island Hop: out to Palm Cay, past the lighthouse, home.
  [
    [330, 100, -480, 20], [820, 120, -700, 80], [1080, 95, -420, 150],
    [620, 110, 60, 210], [-60, 100, -240, 285], [-980, 110, -480, 320],
    [-620, 95, 120, 60], [-160, 90, 430, 130],
  ],
  // 3 — Storm Run: a wide loop skirting Mount Ember in bad weather.
  [
    [420, 130, -560, 40], [1080, 150, -300, 95], [1620, 190, 320, 150],
    [1420, 160, 900, 205], [760, 130, 1180, 250], [60, 120, 820, 300],
    [-420, 140, 260, 340], [-240, 110, -320, 20],
  ],
  // 4 — Night Run: the hop course flown the other way, on the lights.
  [
    [-300, 100, -430, 300], [-980, 115, -500, 265], [-560, 95, 60, 190],
    [40, 105, -260, 120], [640, 110, 40, 75], [1060, 100, -430, 130],
    [800, 95, -720, 200], [240, 90, -380, 300],
  ],
];

export function buildWorld(seed) {
  const rng = makeRng(seed * 7919 + 17);
  const islands = ISLAND_DEFS.map((d) => ({ ...d, trees: [], huts: [] }));

  for (const isl of islands) {
    const treeCount = isl.kind === 'sand' ? 4 : isl.kind === 'rock' || isl.kind === 'volcano' ? 6 : 26;
    for (let i = 0; i < treeCount; i++) {
      const a = rng() * Math.PI * 2;
      const rr = isl.r * (0.25 + rng() * 0.62);
      const x = isl.x + Math.cos(a) * rr;
      const z = isl.z + Math.sin(a) * rr;
      if (isl.kind === 'home' && Math.abs(x - WORLD.runway.x) < 46 && Math.abs(z - WORLD.runway.z) < WORLD.runway.length / 2 + 30) continue;
      isl.trees.push({ x, z, s: rngRange(rng, 0.8, 1.5), lean: rngRange(rng, -0.14, 0.14) });
    }
    if (isl.kind === 'harbour' || isl.kind === 'home') {
      const n = isl.kind === 'home' ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2;
        const rr = isl.r * (0.55 + rng() * 0.25);
        const x = isl.x + Math.cos(a) * rr;
        const z = isl.z + Math.sin(a) * rr;
        if (isl.kind === 'home' && Math.abs(x) < 60 && Math.abs(z - WORLD.runway.z) < WORLD.runway.length / 2 + 40) continue;
        isl.huts.push({ x, z, rot: rng() * Math.PI, hue: rngPick(rng) });
      }
    }
  }

  // Cloud layer: soft clusters scattered over the whole map.
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: rngRange(rng, -2400, 2400),
      z: rngRange(rng, -2400, 2400),
      y: rngRange(rng, 150, 300),
      r: rngRange(rng, 90, 240),
      puffs: 4 + Math.floor(rng() * 4),
      seed: rng() * 100,
    });
  }

  // Boats on slow sea lanes.
  const boats = [];
  const lanes = [
    { x0: -1500, z0: 700, x1: 1500, z1: 420, speed: 6 },
    { x0: 900, z0: -1500, x1: 300, z1: 1500, speed: 5 },
    { x0: -1900, z0: -900, x1: 1900, z1: -1250, speed: 7 },
  ];
  lanes.forEach((lane, i) => {
    boats.push({ ...lane, t: rng(), phase: i * 2.1, x: 0, z: 0, heading: 0 });
  });

  return {
    seed,
    islands,
    clouds,
    boats,
    courses: COURSES.map((list) =>
      list.map(([x, y, z, hdg], i) => ({
        x, y, z,
        heading: (hdg * Math.PI) / 180,
        radius: 26,
        index: i,
      })),
    ),
    volcano: islands.find((i) => i.kind === 'volcano'),
    lighthouse: { x: -1120, z: -520, h: 52 },
    smoke: [], // volcano plume particles, filled at runtime
    smokeTimer: 0,
  };
}

function rngPick(rng) {
  return Math.floor(rng() * 5);
}

// Terrain height at a point: smooth island mounds, flattened at the runway.
export function groundHeight(world, x, z) {
  const rw = WORLD.runway;
  if (Math.abs(x - rw.x) < rw.width / 2 + 26 && Math.abs(z - rw.z) < rw.length / 2 + 60) {
    return rw.elevation;
  }
  let h = 0;
  for (const isl of world.islands) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      const hh = isl.peak * Math.pow(t, 1.6) + 2.5;
      if (hh > h) h = hh;
    }
  }
  return h;
}

export function onRunway(x, z) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) < rw.width / 2 && Math.abs(z - rw.z) < rw.length / 2;
}

// Update the moving scenery: boats, the traffic plane and the smoke plume.
export function updateWorld(world, dt, t) {
  for (const b of world.boats) {
    b.t += (dt * b.speed) / Math.hypot(b.x1 - b.x0, b.z1 - b.z0);
    if (b.t > 1) b.t -= 1;
    const s = b.t < 0.5 ? b.t * 2 : 2 - b.t * 2; // sail out and back
    b.x = b.x0 + (b.x1 - b.x0) * s;
    b.z = b.z0 + (b.z1 - b.z0) * s + Math.sin(t * 0.5 + b.phase) * 4;
    const dir = b.t < 0.5 ? 1 : -1;
    b.heading = Math.atan2((b.x1 - b.x0) * dir, -(b.z1 - b.z0) * dir);
  }
  // Volcano smoke: spawn at the crater, rise, expand, drift with the wind.
  world.smokeTimer -= dt;
  if (world.smokeTimer <= 0 && world.smoke.length < 60) {
    world.smokeTimer = 0.24;
    world.smoke.push({
      x: world.volcano.x + (Math.random() - 0.5) * 22,
      z: world.volcano.z + (Math.random() - 0.5) * 22,
      y: world.volcano.peak + 8,
      r: 14,
      age: 0,
      life: 9,
    });
  }
  for (let i = world.smoke.length - 1; i >= 0; i--) {
    const p = world.smoke[i];
    p.age += dt;
    p.y += dt * 16;
    p.x += dt * 7;
    p.r += dt * 9;
    if (p.age > p.life) world.smoke.splice(i, 1);
  }
}

// The other aircraft: a friendly trainer flying a wide circuit of Home Island.
export function trafficState(t) {
  const a = t * 0.055;
  const r = 760;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r - 100;
  const heading = Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI; // tangent
  return { x, z, y: 165 + Math.sin(t * 0.3) * 8, heading, bank: -0.32, pitch: 0 };
}
