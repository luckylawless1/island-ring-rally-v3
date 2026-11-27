// hud.js — cockpit instruments and in-flight overlays, drawn on the same
// canvas over the 3D view: airspeed / altitude / vertical speed readouts, a
// heading tape, an artificial horizon, throttle and fuel gauges, a wind
// readout, a live minimap, the score and combo streak, and centre-screen
// event banners (ring threaded, combo up, stall warning, touchdown verdict).

import { WORLD } from './config.js';

function box(ctx, x, y, w, h, label, value, warn) {
  ctx.fillStyle = 'rgba(8,16,24,0.62)';
  ctx.strokeStyle = 'rgba(160,210,240,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(170,215,245,0.85)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(label, x + 9, y + 15);
  ctx.fillStyle = warn ? '#ff7a5c' : '#eaf6ff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(value, x + 9, y + 38);
}

export function drawHud(ctx, view) {
  const { w, h, plane, sortie, wind, score, combo, comboTimer, ringsDone, ringsTotal, timeLeft, banner, world, rings, trafficPos } = view;
  const kt = Math.round(plane.speed * 1.94);
  const alt = Math.max(0, Math.round((plane.y - WORLD.runway.elevation) * 3.28));
  const vs = Math.round(plane.vspeed * 196.85);

  box(ctx, 16, h - 118, 104, 48, 'AIRSPEED KT', String(kt), plane.stalled);
  box(ctx, 16, h - 62, 104, 48, 'ALTITUDE FT', String(alt));
  box(ctx, 128, h - 62, 104, 48, 'VERT SPD FPM', (vs > 0 ? '+' : '') + vs, vs < -700 && !plane.onGround);

  drawHorizon(ctx, w - 308, h - 118, plane);
  drawHeadingTape(ctx, w, plane);
  drawGauges(ctx, w, h, plane);
  drawMinimap(ctx, w, view);
  drawWind(ctx, w, h, wind);

  // Score block, top-left.
  ctx.fillStyle = 'rgba(8,16,24,0.62)';
  ctx.beginPath();
  ctx.roundRect(16, 14, 218, 74, 7);
  ctx.fill();
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('SCORE ' + score, 26, 40);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,225,250,0.9)';
  ctx.fillText(sortie.name, 26, 60);
  ctx.fillText(`Rings ${ringsDone}/${ringsTotal}   Time ${fmtTime(timeLeft)}`, 26, 78);

  if (combo >= 2) {
    const frac = Math.max(0, comboTimer / 14);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO ×${combo}`, w / 2, 92);
    ctx.fillRect(w / 2 - 60, 100, 120 * frac, 4);
    ctx.textAlign = 'left';
  }

  if (plane.stalled) {
    ctx.fillStyle = '#ff5c47';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL', w / 2, h * 0.3);
    ctx.textAlign = 'left';
  }
  if (plane.fuel <= 12 && !plane.landed) {
    ctx.fillStyle = '#ffb35c';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL', w / 2, h * 0.3 + 30);
    ctx.textAlign = 'left';
  }

  if (banner && banner.until > performance.now()) {
    const a = Math.min(1, (banner.until - performance.now()) / 300);
    ctx.globalAlpha = a;
    ctx.fillStyle = banner.color || '#ffffff';
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(banner.text, w / 2, h * 0.36);
    if (banner.sub) {
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.fillText(banner.sub, w / 2, h * 0.36 + 28);
    }
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Next-ring guide arrow at the screen edge when the ring is off-view.
  const next = rings.find((r) => r.state === 'next');
  if (next && !plane.onGround) {
    const dx = next.x - plane.x, dz = next.z - plane.z;
    const dist = Math.round(Math.hypot(dx, dz));
    ctx.fillStyle = 'rgba(255,215,106,0.95)';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`NEXT RING ${dist} m`, w / 2, h - 18);
    ctx.textAlign = 'left';
  }
  void world; void trafficPos;
}

function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawHorizon(ctx, cx, cy, plane) {
  const r = 44;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx + r, cy + r, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx + r, cy + r);
  ctx.rotate((-plane.bank * Math.PI) / 180);
  const pitchPx = (plane.pitch * Math.PI / 180) * 90;
  ctx.fillStyle = '#3a7bd0';
  ctx.fillRect(-r - 4, -r - 4 + pitchPx, (r + 4) * 2, r + 4);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-r - 4, pitchPx, (r + 4) * 2, r + 4);
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-r - 4, pitchPx);
  ctx.lineTo(r + 4, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,230,250,0.8)';
  ctx.beginPath();
  ctx.arc(cx + r, cy + r, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx + r - 15, cy + r);
  ctx.lineTo(cx + r - 5, cy + r);
  ctx.lineTo(cx + r, cy + r + 5);
  ctx.lineTo(cx + r + 5, cy + r);
  ctx.lineTo(cx + r + 15, cy + r);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawHeadingTape(ctx, w, plane) {
  const cx = w / 2;
  const hdg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.fillStyle = 'rgba(8,16,24,0.55)';
  ctx.fillRect(cx - 130, 12, 260, 26);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = -6; i <= 6; i++) {
    const d = Math.round(hdg / 10) * 10 + i * 10;
    const label = ((d % 360) + 360) % 360;
    const x = cx + (d - hdg) * 4.4;
    ctx.fillText(String(label).padStart(3, '0'), x, 29);
  }
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(cx, 38);
  ctx.lineTo(cx - 6, 46);
  ctx.lineTo(cx + 6, 46);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'left';
}

function drawGauges(ctx, w, h, plane) {
  const x = w - 150;
  bar(ctx, x, h - 118, 134, 'THROTTLE', plane.throttle, '#ffb35c');
  bar(ctx, x, h - 88, 134, 'FUEL', plane.fuel / 100, plane.fuel < 15 ? '#ff7a5c' : '#7ad37a');
}

function bar(ctx, x, y, wdt, label, frac, color) {
  ctx.fillStyle = 'rgba(170,215,245,0.85)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(8,16,24,0.62)';
  ctx.fillRect(x, y + 4, wdt, 10);
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 4, wdt * Math.max(0, Math.min(1, frac)), 10);
}

function drawWind(ctx, w, h, wind) {
  ctx.fillStyle = 'rgba(8,16,24,0.55)';
  ctx.beginPath();
  ctx.roundRect(w - 150, h - 52, 134, 38, 7);
  ctx.fill();
  ctx.fillStyle = '#cfe8fa';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`WIND ${wind.dirDeg}°  ${Math.round(wind.speed * 1.94)} KT`, w - 140, h - 28);
}

function drawMinimap(ctx, w, view) {
  const { world, plane, rings, trafficPos } = view;
  const S = 148, x0 = w - S - 16, y0 = 52;
  const scale = S / 5600;
  const px = (x) => x0 + S / 2 + x * scale;
  const pz = (z) => y0 + S / 2 + z * scale;
  ctx.fillStyle = 'rgba(10,40,60,0.72)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, S, S, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,240,0.5)';
  ctx.stroke();
  ctx.fillStyle = '#3f8f57';
  for (const isl of world.islands) {
    ctx.beginPath();
    ctx.arc(px(isl.x), pz(isl.z), Math.max(2.5, isl.r * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of rings) {
    ctx.fillStyle = r.state === 'done' ? '#57d977' : r.state === 'next' ? '#ffd76a' : '#59b7e8';
    ctx.beginPath();
    ctx.arc(px(r.x), pz(r.z), r.state === 'next' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (trafficPos) {
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(px(trafficPos.x) - 2, pz(trafficPos.z) - 2, 4, 4);
  }
  // Player arrow.
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ff5c47';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(4.6, 5);
  ctx.lineTo(-4.6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(190,225,250,0.9)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText('MAP', x0 + 7, y0 + 13);
}
