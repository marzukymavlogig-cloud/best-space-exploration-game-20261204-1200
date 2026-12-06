// station.js — waystation services: sell survey data, refuel, repair, upgrade.
import { UPGRADES, maxFuel, maxHull } from './ship.js';
import { sfx } from './audio.js';
import { roundRect } from './log.js';

const FUEL_PRICE = 1.2;
const REPAIR_PRICE = 1;

function actions(G) {
  const s = G.ship;
  const list = [
    { key: '1', label: `Sell survey data (${Math.floor(s.data)} → ${Math.floor(s.data)} cr)`, run: () => {
      if (s.data < 1) return false;
      s.credits += Math.floor(s.data);
      G.log.add(`Sold ${Math.floor(s.data)} data at ${G.dockedAt.name}`, '#ffe066');
      s.data = 0; return true;
    } },
    { key: '2', label: `Refuel (${Math.ceil((maxFuel(s) - s.fuel) * FUEL_PRICE)} cr)`, run: () => {
      const need = maxFuel(s) - s.fuel;
      if (need < 0.5) return false;
      const afford = Math.min(need, s.credits / FUEL_PRICE);
      if (afford < 0.5) return false;
      s.fuel += afford; s.credits -= Math.ceil(afford * FUEL_PRICE); s.credits = Math.max(0, s.credits); return true;
    } },
    { key: '3', label: `Repair hull (${Math.ceil((maxHull(s) - s.hull) * REPAIR_PRICE)} cr)`, run: () => {
      const need = maxHull(s) - s.hull;
      if (need < 0.5) return false;
      const afford = Math.min(need, s.credits / REPAIR_PRICE);
      if (afford < 0.5) return false;
      s.hull += afford; s.credits -= Math.ceil(afford * REPAIR_PRICE); s.credits = Math.max(0, s.credits); return true;
    } },
  ];
  let k = 4;
  for (const [id, up] of Object.entries(UPGRADES)) {
    const lv = s.lv[id];
    const cost = up.cost[lv];
    list.push({
      key: String(k++), id, upgrade: true, lv,
      label: cost ? `${up.name} Mk${lv + 1} — ${up.desc} (${cost} cr)` : `${up.name} — fully upgraded`,
      run: () => {
        if (!cost || s.credits < cost) return false;
        s.credits -= cost; s.lv[id]++;
        if (id === 'hull') s.hull += 35;
        G.log.add(`Installed ${up.name} Mk${lv + 1}`, '#ffd27a');
        return true;
      },
    });
  }
  return list;
}

export function updateStation(G, input, view) {
  const list = actions(G);
  const rects = layout(view, list.length);
  let used = null;
  list.forEach((a, i) => {
    if (input.wasPressed(a.key)) used = a;
    const r = rects[i];
    if (input.mouse.clicked && input.mouse.x > r.x && input.mouse.x < r.x + r.w && input.mouse.y > r.y && input.mouse.y < r.y + r.h) used = a;
  });
  if (used) {
    if (used.run()) { sfx.coin(); } else sfx.deny();
  }
  const undock = rects.undock;
  if (input.wasPressed('e', 'Escape') || (input.mouse.clicked && input.mouse.x > undock.x && input.mouse.x < undock.x + undock.w && input.mouse.y > undock.y && input.mouse.y < undock.y + undock.h)) {
    return 'undock';
  }
  return null;
}

function layout(view, n) {
  const w = 600, x = view.w / 2 - w / 2, y0 = 170;
  const rects = [];
  for (let i = 0; i < n; i++) rects.push({ x, y: y0 + i * 44, w, h: 38 });
  rects.undock = { x: view.w / 2 - 110, y: y0 + n * 44 + 14, w: 220, h: 38 };
  return rects;
}

export function drawStation(g, G, view, input) {
  const list = actions(G);
  const rects = layout(view, list.length);
  g.save();
  g.fillStyle = 'rgba(2,6,16,0.72)';
  g.fillRect(0, 0, view.w, view.h);
  g.fillStyle = 'rgba(10,20,40,0.95)';
  g.strokeStyle = '#9fd8ff';
  g.lineWidth = 2;
  roundRect(g, view.w / 2 - 340, 70, 680, rects.undock.y + 70 - 70, 12);
  g.fill();
  g.stroke();
  g.fillStyle = '#9fd8ff';
  g.font = 'bold 26px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.fillText(G.dockedAt.name.toUpperCase(), view.w / 2, 112);
  g.fillStyle = '#7f93b8';
  g.font = 'italic 12px "Trebuchet MS", sans-serif';
  g.fillText('"Data in, fuel out. Mind the drift on your way back out."  — dockmaster', view.w / 2, 128);
  g.fillStyle = '#ffe066';
  g.font = '15px "Trebuchet MS", sans-serif';
  const s = G.ship;
  g.fillText(`Credits ${Math.floor(s.credits)}   ·   Data ${Math.floor(s.data)}   ·   Fuel ${Math.floor(s.fuel)}/${maxFuel(s)}   ·   Hull ${Math.floor(s.hull)}/${maxHull(s)}`, view.w / 2, 152);
  g.textAlign = 'left';
  list.forEach((a, i) => {
    const r = rects[i];
    const hover = input.mouse.x > r.x && input.mouse.x < r.x + r.w && input.mouse.y > r.y && input.mouse.y < r.y + r.h;
    g.fillStyle = hover ? 'rgba(80,130,200,0.45)' : 'rgba(40,60,100,0.45)';
    roundRect(g, r.x, r.y, r.w, r.h, 6);
    g.fill();
    g.fillStyle = '#ffd27a';
    g.font = 'bold 14px "Trebuchet MS", sans-serif';
    g.fillText(`[${a.key}]`, r.x + 12, r.y + 24);
    g.fillStyle = '#e6eeff';
    g.font = '14px "Trebuchet MS", sans-serif';
    g.fillText(a.label, r.x + 52, r.y + 24);
    if (a.upgrade) {
      for (let k = 0; k < 3; k++) {
        g.fillStyle = k < a.lv ? '#ffd27a' : '#334';
        g.fillRect(r.x + r.w - 56 + k * 16, r.y + 14, 12, 10);
      }
    }
  });
  const u = rects.undock;
  g.fillStyle = 'rgba(120,255,170,0.25)';
  roundRect(g, u.x, u.y, u.w, u.h, 6);
  g.fill();
  g.fillStyle = '#b8ffd0';
  g.font = 'bold 15px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.fillText('[E] UNDOCK', u.x + u.w / 2, u.y + 25);
  g.restore();
}
