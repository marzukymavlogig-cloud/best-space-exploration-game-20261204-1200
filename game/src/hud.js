// hud.js — resource gauges, cargo, nav marker, prompts and the sector minimap.
import { WORLD_W, WORLD_H } from './galaxy.js';
import { maxFuel, maxHull } from './ship.js';
import { roundRect } from './log.js';

export function drawBar(g, x, y, w, label, value, max, color, warn) {
  const t = Math.max(0, Math.min(1, value / max));
  g.fillStyle = 'rgba(8,14,30,0.75)';
  roundRect(g, x, y, w, 22, 5);
  g.fill();
  const low = t < 0.25;
  const blink = low && warn ? 0.5 + 0.5 * Math.sin(performance.now() / 120) : 1;
  g.fillStyle = color;
  g.globalAlpha = blink;
  roundRect(g, x + 2, y + 2, Math.max(0, (w - 4) * t), 18, 4);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = '#fff';
  g.font = 'bold 12px "Trebuchet MS", sans-serif';
  g.fillText(label, x + 8, y + 15);
  g.textAlign = 'right';
  g.fillText(`${Math.floor(value)} / ${Math.floor(max)}`, x + w - 8, y + 15);
  g.textAlign = 'left';
}

export function drawSpaceHud(g, G, view) {
  const s = G.ship;
  drawBar(g, 16, 16, 250, 'FUEL', s.fuel, maxFuel(s), '#ffb347', true);
  drawBar(g, 16, 42, 250, 'HULL', s.hull, maxHull(s), '#ff6a7a', true);
  drawBar(g, 16, 68, 250, 'ENERGY', s.energy, 100, '#6fe3ff', false);
  g.fillStyle = 'rgba(8,14,30,0.75)';
  roundRect(g, 16, 96, 250, 30, 5);
  g.fill();
  g.font = 'bold 13px "Trebuchet MS", sans-serif';
  g.fillStyle = '#ffe066';
  g.fillText(`${Math.floor(s.credits)} cr`, 26, 116);
  g.fillStyle = '#9ff3ff';
  g.fillText(`${Math.floor(s.data)} data`, 96, 116);
  for (let i = 0; i < 3; i++) {
    const x = 196 + i * 22, y = 111;
    g.fillStyle = i < s.shards ? '#ff7cf5' : '#3a2440';
    g.beginPath();
    g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y);
    g.closePath();
    g.fill();
  }
  // Speed + heading.
  const sp = Math.hypot(s.vx, s.vy);
  g.fillStyle = 'rgba(8,14,30,0.75)';
  roundRect(g, 16, view.h - 64, 250, 48, 6);
  g.fill();
  g.fillStyle = '#cfe0ff';
  g.font = 'bold 13px "Trebuchet MS", sans-serif';
  g.fillText(`VELOCITY ${Math.round(sp)} m/s`, 26, view.h - 44);
  g.font = '11px "Trebuchet MS", sans-serif';
  g.fillStyle = '#7f93b8';
  g.fillText(G.locationLabel(), 26, view.h - 26);
}

export function drawPrompt(g, view, text, color = '#ffd27a') {
  if (!text) return;
  g.save();
  g.font = 'bold 16px "Trebuchet MS", sans-serif';
  const w = g.measureText(text).width + 36;
  g.fillStyle = 'rgba(8,14,30,0.85)';
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  roundRect(g, view.w / 2 - w / 2, view.h - 110, w, 34, 8);
  g.fill();
  g.stroke();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.fillText(text, view.w / 2, view.h - 87);
  g.restore();
}

export function minimapRect(view) {
  const w = 270, h = Math.round(w * WORLD_H / WORLD_W);
  return { x: view.w - w - 16, y: view.h - h - 16, w, h };
}

export function drawMinimap(g, G, view, time) {
  const r = minimapRect(view);
  const sx = r.w / WORLD_W, sy = r.h / WORLD_H;
  g.save();
  g.fillStyle = 'rgba(6,10,24,0.95)';
  g.strokeStyle = 'rgba(120,180,255,0.4)';
  roundRect(g, r.x - 6, r.y - 22, r.w + 12, r.h + 28, 8);
  g.fill();
  g.stroke();
  // Faint chart grid.
  g.strokeStyle = 'rgba(120,180,255,0.08)';
  g.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    g.beginPath(); g.moveTo(r.x + (r.w * i) / 6, r.y); g.lineTo(r.x + (r.w * i) / 6, r.y + r.h); g.stroke();
  }
  for (let i = 1; i < 4; i++) {
    g.beginPath(); g.moveTo(r.x, r.y + (r.h * i) / 4); g.lineTo(r.x + r.w, r.y + (r.h * i) / 4); g.stroke();
  }
  g.fillStyle = '#9fd8ff';
  g.font = 'bold 11px "Trebuchet MS", sans-serif';
  g.fillText('HOLLOW REACH — click a star to plot course', r.x, r.y - 8);
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.clip();
  for (const sys of G.galaxy.systems) {
    if (!sys.known) continue;
    const x = r.x + sys.x * sx, y = r.y + sys.y * sy;
    g.fillStyle = sys.color;
    g.globalAlpha = sys.visited ? 1 : 0.55;
    g.beginPath();
    g.arc(x, y, sys.visited ? 4 : 3, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    if (sys.station) { g.strokeStyle = '#78ffaa'; g.strokeRect(x - 6, y - 6, 12, 12); }
    g.fillStyle = sys.visited ? '#b8c8e8' : '#6f7fa0';
    g.font = '9px "Trebuchet MS", sans-serif';
    g.fillText(sys.name, x + 7, y - 5);
    if (sys.marked) {
      g.strokeStyle = '#ff7cf5';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, y, 8 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      g.stroke();
    }
  }
  if (G.galaxy.lantern.revealed) {
    const L = G.galaxy.lantern;
    const lx = r.x + L.x * sx, ly = r.y + L.y * sy;
    g.fillStyle = '#ff7cf5';
    g.beginPath();
    g.moveTo(lx, ly - 7); g.lineTo(lx + 5, ly); g.lineTo(lx, ly + 7); g.lineTo(lx - 5, ly);
    g.closePath();
    g.fill();
  }
  if (G.navTarget) {
    g.strokeStyle = 'rgba(255,210,122,0.7)';
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(r.x + G.ship.x * sx, r.y + G.ship.y * sy);
    g.lineTo(r.x + G.navTarget.x * sx, r.y + G.navTarget.y * sy);
    g.stroke();
    g.setLineDash([]);
  }
  const s = G.ship;
  g.save();
  g.translate(r.x + s.x * sx, r.y + s.y * sy);
  g.rotate(s.angle);
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(6, 0); g.lineTo(-4, -4); g.lineTo(-4, 4);
  g.closePath();
  g.fill();
  g.restore();
  g.restore();
}

// Edge-of-screen arrow toward the plotted course.
export function drawNavArrow(g, G, view, cam) {
  const t = G.navTarget;
  if (!t) return;
  const dx = t.x - G.ship.x, dy = t.y - G.ship.y;
  const d = Math.hypot(dx, dy);
  const a = Math.atan2(dy, dx);
  const sx = (t.x - cam.x) * cam.zoom + view.w / 2, sy = (t.y - cam.y) * cam.zoom + view.h / 2;
  if (sx > 40 && sx < view.w - 40 && sy > 40 && sy < view.h - 40) return;
  const R = Math.min(view.w, view.h) / 2 - 60;
  const ax = view.w / 2 + Math.cos(a) * R, ay = view.h / 2 + Math.sin(a) * R;
  g.save();
  g.translate(ax, ay);
  g.rotate(a);
  g.fillStyle = t.color || '#ffd27a';
  g.beginPath();
  g.moveTo(16, 0); g.lineTo(-8, -10); g.lineTo(-3, 0); g.lineTo(-8, 10);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = t.color || '#ffd27a';
  g.font = 'bold 12px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.fillText(`${t.name} · ${(d / 100).toFixed(1)} ly`, ax, ay + 26);
  g.textAlign = 'left';
}
