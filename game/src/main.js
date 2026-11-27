// main.js — Island Ring Rally v3: game state, the fixed-timestep loop,
// ring/combo scoring, landing judgement, medals and best scores.
//
// Screens: title (sortie select + persistent bests) → flying → results
// (medal + score breakdown) or a crash report. Everything is drawn on one
// canvas; the menus are DOM overlays styled in index.html.

import { SORTIES, SCORING, STORAGE_KEY, WORLD } from './config.js';
import { buildWorld, updateWorld, groundHeight } from './world.js';
import { newPlane, stepPlane, windAt } from './physics.js';
import { renderWorld } from './render.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { shotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');

const world = buildWorld(seed);
const input = createInput();
const audio = createAudio();

let W = 0, H = 0;
function resize() {
  W = canvas.width = innerWidth;
  H = canvas.height = innerHeight;
}
addEventListener('resize', resize);
resize();

const game = {
  mode: 'title', // title | fly | done
  sortieIndex: 0,
  sortie: SORTIES[0],
  plane: null,
  rings: [],
  score: 0,
  combo: 0,
  comboTimer: 0,
  elapsed: 0,
  banner: null,
  result: null,
  prevAlong: 0,
  t: 0,
  cloudFade: 0,
};

function loadBests() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}
function saveBest(id, entry) {
  const bests = loadBests();
  if (!bests[id] || entry.score > bests[id].score) bests[id] = entry;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(bests)); } catch { /* private mode */ }
  return bests[id];
}
function medalFor(sortie, score) {
  if (score >= sortie.medals.gold) return 'GOLD';
  if (score >= sortie.medals.silver) return 'SILVER';
  if (score >= sortie.medals.bronze) return 'BRONZE';
  return '—';
}

function showTitle() {
  game.mode = 'title';
  const bests = loadBests();
  const rows = SORTIES.map((s, i) => {
    const b = bests[s.id];
    return `<tr><td>${s.name}</td><td>${b ? b.score : '—'}</td><td>${b ? b.medal : '—'}</td></tr>`;
  }).join('');
  overlay.innerHTML = `
    <div class="panel">
      <h1>ISLAND RING RALLY <span>v3</span></h1>
      <p class="tag">Thread the glowing rings over a tropical archipelago, dodge the traffic,
      mind the volcano, and grease the landing. Four sorties: calm, hop, storm — and a lit night run.</p>
      <div class="sorties">
        ${SORTIES.map((s, i) => `
          <button class="sortie" data-sortie="${i}">
            <strong>${s.name}</strong>
            <span>${s.blurb}</span>
          </button>`).join('')}
      </div>
      <table class="bests"><thead><tr><th>Best scores</th><th>Score</th><th>Medal</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p class="keys">W/S throttle · Arrows or mouse-drag to fly · B/Space brakes · P pause · M mute · R retry</p>
    </div>`;
  overlay.style.display = 'flex';
  overlay.querySelectorAll('[data-sortie]').forEach((btn) => {
    btn.addEventListener('click', () => startSortie(Number(btn.dataset.sortie)));
  });
  status.textContent = 'Island Ring Rally v3 — choose a sortie.';
}

function startSortie(index) {
  game.sortieIndex = index;
  game.sortie = SORTIES[index];
  game.plane = newPlane(game.sortie);
  game.rings = world.courses[index].map((r) => ({ ...r, state: 'todo' }));
  if (game.rings[0]) game.rings[0].state = 'next';
  game.score = 0;
  game.combo = 0;
  game.comboTimer = 0;
  game.elapsed = 0;
  game.result = null;
  game.banner = { text: game.sortie.name, sub: 'Full throttle when ready — W to spool up', color: '#ffffff', until: performance.now() + 2600 };
  game.prevAlong = alongOf(game.rings[0]);
  game.mode = 'fly';
  overlay.style.display = 'none';
  audio.unlock();
  status.textContent = game.sortie.name + ' started.';
}

function alongOf(ring) {
  if (!ring || !game.plane) return 0;
  const fx = Math.sin(ring.heading), fz = -Math.cos(ring.heading);
  return (game.plane.x - ring.x) * fx + (game.plane.z - ring.z) * fz;
}

function banner(text, sub, color, ms = 1700) {
  game.banner = { text, sub, color, until: performance.now() + ms };
}

function checkRing() {
  const ring = game.rings.find((r) => r.state === 'next');
  if (!ring) return;
  const p = game.plane;
  const fx = Math.sin(ring.heading), fz = -Math.cos(ring.heading);
  const dx = p.x - ring.x, dy = p.y - ring.y, dz = p.z - ring.z;
  const along = dx * fx + dz * fz;
  const radial = Math.hypot(dx - fx * along, dy, dz - fz * along);
  if (game.prevAlong < 0 && along >= 0) {
    if (radial < ring.radius) {
      const centred = radial < ring.radius * 0.45;
      game.combo = game.comboTimer > 0 ? game.combo + 1 : 1;
      game.comboTimer = SCORING.comboWindow;
      let pts = SCORING.ringBase + (centred ? SCORING.centreBonus : 0) + (game.combo - 1) * SCORING.comboStep;
      game.score += pts;
      ring.state = 'done';
      const next = game.rings.find((r) => r.state === 'todo');
      if (next) next.state = 'next';
      game.prevAlong = alongOf(next);
      banner(
        centred ? 'DEAD CENTRE!' : 'RING THREADED',
        `+${pts}${game.combo >= 2 ? `  ·  COMBO ×${game.combo}` : ''}${next ? '' : '  ·  All rings — head home and land!'}`,
        centred ? '#ffd76a' : '#aee8ff',
      );
      audio.ring(game.combo);
      status.textContent = `Ring threaded. Score ${game.score}.`;
      return;
    }
    if (radial < ring.radius + 16) {
      game.combo = 0;
      game.comboTimer = 0;
      banner('WING CLIPPED THE RING', 'Combo lost — line up and try again', '#ffb35c', 1300);
      audio.miss();
    }
  }
  game.prevAlong = along;
}

function finishSortie() {
  const p = game.plane;
  const s = game.sortie;
  let landingPts = 0;
  let verdict = '';
  if (p.crashed) {
    verdict = p.touchdown && !p.touchdown.onStrip
      ? ' down off the strip. The archipelago keeps the plane.'
      : 'A heavy arrival — the plane is written off.';
    game.result = { crashed: true, verdict, landingPts: 0, fuelPts: 0, timePts: 0, total: game.score, medal: '—' };
  } else {
    const td = p.touchdown || { sink: 9, speed: 50, alignDeg: 30, centre: 20 };
    if (td.sink < 2.6 && td.speed < 36 && td.alignDeg < 11 && td.centre < 8) {
      landingPts = SCORING.landingPerfect; verdict = 'A greaser! The strip crew applauds.';
    } else if (td.sink < 5 && td.speed < 46 && td.alignDeg < 22) {
      landingPts = SCORING.landingGood; verdict = 'A firm, honest landing.';
    } else {
      landingPts = SCORING.landingRough; verdict = 'Down in one piece — just. The engineers wince.';
    }
    const fuelPts = Math.round(p.fuel) * SCORING.fuelBonusPerUnit;
    const timePts = Math.max(0, Math.round((s.parTime - game.elapsed)) * SCORING.timeParBonus);
    game.score += landingPts + fuelPts + timePts;
    game.result = {
      crashed: false, verdict, landingPts, fuelPts, timePts,
      total: game.score, medal: medalFor(s, game.score),
      sink: td.sink, speed: td.speed, align: td.alignDeg,
    };
    audio.touchdown();
    if (game.result.medal !== '—') audio.fanfare();
  }
  const best = saveBest(s.id, { score: game.result.total, medal: game.result.medal });
  game.mode = 'done';
  const r = game.result;
  overlay.innerHTML = `
    <div class="panel">
      <h1>${r.crashed ? 'CRASHED' : 'SORTIE COMPLETE'}</h1>
      <p class="tag">${s.name}${r.crashed ? '' : ` — touchdown sink ${r.sink.toFixed(1)} m/s at ${Math.round(r.speed * 1.94)} kt, ${Math.round(r.align)}° off line.`}</p>
      <p class="tag">${r.verdict}</p>
      <table class="bests"><tbody>
        <tr><td>Rings &amp; combos</td><td>${r.crashed ? game.score : r.total - r.landingPts - r.fuelPts - r.timePts}</td><td></td></tr>
        <tr><td>Landing</td><td>${r.landingPts}</td><td></td></tr>
        <tr><td>Fuel saved</td><td>${r.fuelPts}</td><td></td></tr>
        <tr><td>Under par time</td><td>${r.timePts}</td><td></td></tr>
        <tr><td><strong>Total</strong></td><td><strong>${r.total}</strong></td><td><strong>${r.medal}</strong></td></tr>
        <tr><td>Best on this sortie</td><td>${best.score}</td><td>${best.medal}</td></tr>
      </tbody></table>
      <div class="sorties">
        <button class="sortie" id="again"><strong>Fly it again (R)</strong><span>Same sortie, fresh fuel.</span></button>
        <button class="sortie" id="menu"><strong>Back to title</strong><span>Pick another sortie.</span></button>
      </div>
    </div>`;
  overlay.style.display = 'flex';
  overlay.querySelector('#again').addEventListener('click', () => startSortie(game.sortieIndex));
  overlay.querySelector('#menu').addEventListener('click', showTitle);
  status.textContent = `Sortie over. Total ${r.total}, medal ${r.medal}.`;
}

// --- Staged screenshot scenes -------------------------------------------
function applyShot(name) {
  const scene = shotScene(name);
  if (!scene) return false;
  game.sortieIndex = scene.sortie;
  game.sortie = SORTIES[scene.sortie];
  game.plane = newPlane(game.sortie);
  Object.assign(game.plane, scene.plane);
  game.plane.fuel = game.sortie.fuel;
  game.rings = world.courses[scene.sortie].map((r, i) => ({
    ...r,
    state: i < scene.ringsDone ? 'done' : i === scene.ringsDone ? 'next' : 'todo',
  }));
  game.score = scene.ringsDone * 130;
  game.combo = scene.ringsDone > 1 ? 2 : 0;
  game.comboTimer = 6;
  game.elapsed = 42;
  if (scene.banner) banner(scene.banner.text, scene.banner.sub, scene.banner.color, 60000);
  game.mode = 'fly';
  overlay.style.display = 'none';
  return true;
}

// --- Main loop ------------------------------------------------------------
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
let frames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.t += dt;
  const st = input.poll();
  audio.setMuted(st.muted);

  if (game.mode === 'title') {
    // A slow cinematic orbit behind a parked plane on the strip.
    if (!game.plane) {
      game.sortie = SORTIES[0];
      game.plane = newPlane(game.sortie);
      game.rings = world.courses[0].map((r, i) => ({ ...r, state: i === 0 ? 'next' : 'todo' }));
    }
    game.plane.heading = Math.sin(game.t * 0.07) * 0.4;
    game.plane.propSpin += dt * 3;
    updateWorld(world, dt, game.t);
  } else if (game.mode === 'fly' && !st.paused) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      stepPlane(world, game.plane, st, game.sortie, seed, game.t, STEP);
      acc -= STEP;
      n++;
      game.elapsed += shot ? 0 : STEP;
    }
    updateWorld(world, dt, game.t);
    if (!shot) {
      checkRing();
      if (game.comboTimer > 0) {
        game.comboTimer -= dt;
        if (game.comboTimer <= 0) game.combo = 0;
      }
      if (game.plane.landed || game.plane.crashed) finishSortie();
    }
    if (input.consumeRestart()) startSortie(game.sortieIndex);
  } else if (game.mode === 'done') {
    updateWorld(world, dt, game.t);
    if (input.consumeRestart()) startSortie(game.sortieIndex);
  }

  const wind = game.plane ? windAt(game.sortie, seed, game.t, game.plane.x, game.plane.z) : { speed: 0, dirDeg: 0 };
  const view = {
    w: W, h: H, world, plane: game.plane, sortie: game.sortie, rings: game.rings, t: game.t,
  };
  renderWorld(ctx, view);
  if (game.mode !== 'title') {
    drawHud(ctx, {
      ...view,
      wind,
      score: game.score,
      combo: game.combo,
      comboTimer: game.comboTimer,
      ringsDone: game.rings.filter((r) => r.state === 'done').length,
      ringsTotal: game.rings.length,
      timeLeft: game.sortie.parTime - game.elapsed,
      banner: game.banner,
      trafficPos: view.trafficPos,
    });
    // Cloud white-out when threading a cloud layer.
    let fade = 0;
    for (const c of world.clouds) {
      const d = Math.hypot(game.plane.x - c.x, game.plane.z - c.z);
      if (d < c.r * 0.8 && Math.abs(game.plane.y - c.y) < 34) fade = Math.max(fade, 0.82);
    }
    game.cloudFade += (fade - game.cloudFade) * 0.12;
    if (game.cloudFade > 0.02) {
      ctx.fillStyle = `rgba(240,244,248,${game.cloudFade})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (st.paused) {
      ctx.fillStyle = 'rgba(5,10,16,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2);
      ctx.textAlign = 'left';
    }
  }
  if (game.plane && game.mode === 'fly') {
    audio.update(game.plane.throttle, game.plane.speed, !game.plane.onGround);
  }
  frames++;
  if (shot && frames === 14) window.__shotReady = true;
}

// Exposed for the headless playtest: honest state, no cheats.
window.__rally = { game, world, startSortie };

if (shot) {
  if (!applyShot(shot)) showTitle();
} else {
  showTitle();
}
requestAnimationFrame(frame);
void groundHeight; void WORLD;
