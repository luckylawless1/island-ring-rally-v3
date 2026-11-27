// physics.js — the flight model for Island Ring Rally v3.
//
// A deliberately honest little model: throttle drives thrust, speed makes
// lift, lift dies in a stall and the nose drops, banked wings turn the plane
// in a coordinated arc, wind and gusts push the whole air mass around, and
// fuel burns faster the harder the engine works. Fixed-timestep friendly:
// step() takes dt and is called at a steady rate by the main loop.

import { PLANE, WORLD } from './config.js';
import { gustAt } from './random.js';
import { groundHeight, onRunway } from './world.js';

export function newPlane(sortie) {
  const rw = WORLD.runway;
  return {
    x: rw.x,
    z: rw.z + rw.length / 2 - 40, // near the south end, facing north
    y: rw.elevation,
    heading: 0, // radians, 0 = north (-Z)
    pitch: 0,
    bank: 0,
    speed: 0,
    vspeed: 0,
    throttle: 0,
    fuel: sortie.fuel,
    onGround: true,
    stalled: false,
    crashed: false,
    landed: false,
    touchdown: null, // {sink, speed, alignDeg, centre} judged at contact
    propSpin: 0,
  };
}

// wind: {base, dirDeg, gust} from the sortie; returns wind vector + gustiness.
export function windAt(sortie, seed, t, x, z) {
  const dir = (sortie.wind.dirDeg * Math.PI) / 180;
  const g = gustAt(seed, t, x, z) * sortie.wind.gust;
  const speed = Math.max(0, sortie.wind.base * (1 + g * 0.9));
  return {
    x: Math.sin(dir) * speed,
    z: -Math.cos(dir) * speed,
    speed,
    gust: g,
    dirDeg: sortie.wind.dirDeg,
  };
}

export function stepPlane(world, p, input, sortie, seed, t, dt) {
  if (p.crashed || p.landed) return;

  // Controls: throttle ramps, pitch and bank ease toward the stick.
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const targetPitch = input.pitch * PLANE.maxPitch;
  const targetBank = input.bank * PLANE.maxBank;
  const pitchRate = p.onGround ? 2.2 : 1.6;
  p.pitch += clamp(targetPitch - p.pitch, -pitchRate * dt * 30, pitchRate * dt * 30) * 0.12;
  p.bank += clamp(targetBank - p.bank, -3.2 * dt * 30, 3.2 * dt * 30) * 0.14;

  const wind = windAt(sortie, seed, t, p.x, p.z);

  // Thrust and drag along the flight path.
  const thrust = p.throttle * PLANE.accel;
  const drag = PLANE.dragK * p.speed * p.speed + (p.onGround ? 2.4 : 0.25);
  const slope = Math.sin(deg(p.pitch)) * 5.4; // gravity along the path
  p.speed += (thrust - drag - slope * (p.speed > 4 ? 1 : 0)) * dt;
  if (p.onGround && input.brake) p.speed -= 14 * dt;
  p.speed = clamp(p.speed, 0, PLANE.maxSpeed + 18);

  // Lift and stall.
  const liftFactor = clamp((p.speed - 8) / (PLANE.stallSpeed - 8), 0, 1.25);
  p.stalled = !p.onGround && p.speed < PLANE.stallSpeed;
  let climb = Math.sin(deg(p.pitch)) * p.speed * liftFactor;
  if (p.stalled) {
    climb -= (PLANE.stallSpeed - p.speed) * 0.55; // the wing gives up
    p.pitch -= dt * 9; // and the nose drops
  }
  const liftLossInBank = 1 - Math.abs(Math.sin(deg(p.bank))) * 0.45;
  climb *= liftLossInBank;
  if (!p.onGround) climb -= 1.1; // gentle sink of a small prop plane

  // Coordinated turn: bank turns the nose, faster when faster (to a point).
  const speedFactor = clamp(p.speed / 40, 0, 1.15);
  p.heading += deg(p.bank) * PLANE.turnRateAtBank * speedFactor * dt * (p.onGround ? 0.25 : 1);

  // Move: air velocity plus the wind's push.
  const fx = Math.sin(p.heading);
  const fz = -Math.cos(p.heading);
  p.x += (fx * p.speed * Math.cos(deg(p.pitch)) + wind.x * (p.onGround ? 0 : 0.85)) * dt;
  p.z += (fz * p.speed * Math.cos(deg(p.pitch)) + wind.z * (p.onGround ? 0 : 0.85)) * dt;
  p.vspeed = climb;
  p.y += climb * dt;

  // Fuel burns with throttle.
  p.fuel = Math.max(0, p.fuel - (PLANE.fuelBurnIdle + p.throttle * PLANE.fuelBurnFull) * dt);
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.8); // engine starves

  p.propSpin += dt * (2 + p.throttle * 42);

  // Ground contact.
  const ground = groundHeight(world, p.x, p.z);
  const onStrip = onRunway(p.x, p.z);
  if (p.y <= ground) {
    if (!p.onGround) {
      // Touchdown: judge it.
      const align = Math.abs(wrapDeg((p.heading * 180) / Math.PI));
      const centre = Math.abs(p.x - WORLD.runway.x);
      p.touchdown = { sink: -p.vspeed, speed: p.speed, alignDeg: align, centre, onStrip };
      if (!onStrip || p.vspeed < -11 || p.speed > 62 || align > 42) {
        p.crashed = true;
      } else {
        p.landed = p.speed < 20; // still rolling; judged when slow (see below)
        p.onGround = true;
        p.y = ground;
        if (p.speed >= 20) p.touchdown.pending = true;
      }
    }
    p.y = ground;
    p.onGround = true;
    if (p.speed < 2.2 && p.touchdown && (p.touchdown.pending || p.touchdown)) {
      p.landed = true;
    }
    if (p.pitch < 0) p.pitch = 0;
    if (p.speed > PLANE.stallSpeed && p.pitch > 9 && onStrip) {
      p.onGround = false; // rotate: climb away
      p.y = ground + 0.4;
    }
  } else if (p.y > ground + 1.2) {
    p.onGround = false;
  }

  // Terrain strike away from the strip.
  if (!p.onGround && p.y < ground + 1 && !onStrip && p.vspeed < 0) {
    p.crashed = true;
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function deg(r) {
  return (r * Math.PI) / 180;
}
function wrapDeg(d) {
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}
export { clamp, deg, wrapDeg };
