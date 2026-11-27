// config.js — tuning constants and the four sortie definitions for
// Island Ring Rally v3. Everything a designer would tweak lives here.

export const WORLD = {
  seaLevel: 0,
  worldRadius: 4200, // soft edge: beyond this the sea just goes on
  homeIsland: { x: 0, z: 0 },
  runway: {
    // A flat strip on the home island, running north (heading 0 = -Z).
    x: 0,
    z: 60,
    length: 460,
    width: 34,
    heading: 0, // degrees, direction of take-off travel
    elevation: 6,
  },
};

export const PLANE = {
  maxSpeed: 78, // m/s at full throttle, level
  minThrottleSpeed: 14,
  stallSpeed: 23,
  accel: 9.5, // m/s^2 at full throttle
  dragK: 0.0016,
  turnRateAtBank: 0.85, // heading rad/s per radian of bank, scaled by speed factor
  maxBank: 62, // degrees
  maxPitch: 34, // degrees
  fuelCapacity: 100,
  fuelBurnFull: 0.55, // units per second at full throttle
  fuelBurnIdle: 0.06,
  groundRoll: 0.9, // friction factor on the strip
};

export const SCORING = {
  ringBase: 100,
  centreBonus: 60, // extra for threading the middle third of a ring
  comboStep: 25, // added per combo level, times the multiplier
  comboWindow: 14, // seconds to keep a streak alive
  landingPerfect: 300,
  landingGood: 180,
  landingRough: 60,
  fuelBonusPerUnit: 4,
  timeParBonus: 2, // per second under par
};

// Each sortie: weather, wind, the ring course is built in world.js from the
// ring anchor list, start fuel, par time and medal thresholds.
export const SORTIES = [
  {
    id: 'calm',
    name: 'Sortie 1 — Calm Circuit',
    blurb: 'A gentle morning lap of the home island. Learn the rings, grease the landing.',
    sky: 'day',
    wind: { base: 2.2, dirDeg: 80, gust: 0.25 },
    fuel: 70,
    parTime: 150,
    rings: 6,
    medals: { bronze: 500, silver: 850, gold: 1200 },
    traffic: true,
  },
  {
    id: 'hop',
    name: 'Sortie 2 — Two-Island Hop',
    blurb: 'Out past Palm Cay and the lighthouse, back over the harbour. A sea breeze picks up.',
    sky: 'day',
    wind: { base: 4.5, dirDeg: 130, gust: 0.45 },
    fuel: 85,
    parTime: 240,
    rings: 8,
    medals: { bronze: 700, silver: 1150, gold: 1650 },
    traffic: true,
  },
  {
    id: 'storm',
    name: 'Sortie 3 — Storm Run',
    blurb: 'A front is rolling over the volcano. Gusts, rain squalls and low cloud — thread it anyway.',
    sky: 'storm',
    wind: { base: 8.5, dirDeg: 200, gust: 1.0 },
    fuel: 90,
    parTime: 260,
    rings: 8,
    medals: { bronze: 750, silver: 1250, gold: 1800 },
    traffic: false,
  },
  {
    id: 'night',
    name: 'Sortie 4 — Night Run',
    blurb: 'Dusk over the archipelago. The rings and the runway are lit — follow the lights home.',
    sky: 'night',
    wind: { base: 3.4, dirDeg: 60, gust: 0.4 },
    fuel: 85,
    parTime: 240,
    rings: 8,
    medals: { bronze: 700, silver: 1200, gold: 1750 },
    traffic: true,
  },
];

export const STORAGE_KEY = 'island-ring-rally-v3-bests';
