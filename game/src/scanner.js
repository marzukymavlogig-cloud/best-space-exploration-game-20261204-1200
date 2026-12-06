// scanner.js — the survey pulse: reveals worlds, signals and distant stars.
import { scanRange } from './ship.js';
import { PLANET_KINDS } from './names.js';
import { sfx } from './audio.js';

const SCAN_COST = 12;

export function createScanner() {
  return { pulses: [], cooldown: 0 };
}

export function fireScan(G) {
  const { ship, scanner } = G;
  if (scanner.cooldown > 0) return false;
  if (ship.energy < SCAN_COST) { sfx.deny(); G.toast('Not enough energy to scan'); return false; }
  ship.energy -= SCAN_COST;
  scanner.cooldown = 0.6;
  scanner.pulses.push({ x: ship.x, y: ship.y, r: 0, max: scanRange(ship), hit: new Set() });
  ship.stats.scans++;
  sfx.scan();
  return true;
}

export function updateScanner(G, dt) {
  const { scanner, galaxy, ship, log } = G;
  scanner.cooldown = Math.max(0, scanner.cooldown - dt);
  for (let i = scanner.pulses.length - 1; i >= 0; i--) {
    const p = scanner.pulses[i];
    p.r += 1500 * dt;
    for (const sys of galaxy.systems) {
      const ds = Math.hypot(sys.x - p.x, sys.y - p.y);
      if (!sys.known && ds < p.max * 4.2 && ds < p.r * 4.2) {
        sys.known = true;
        log.add(`Long-range echo: star ${sys.name} charted`, '#a8c8ff');
        sfx.chart();
      }
      for (const pl of sys.planets) {
        if (p.hit.has(pl.id)) continue;
        const d = Math.hypot(pl.x - p.x, pl.y - p.y);
        if (d < p.r && d < p.max + pl.r) {
          p.hit.add(pl.id);
          if (!pl.scanned) scanPlanet(G, pl);
        }
      }
    }
    if (p.r >= p.max) scanner.pulses.splice(i, 1);
  }
}

function scanPlanet(G, pl) {
  const { ship, log } = G;
  pl.scanned = true;
  const value = PLANET_KINDS[pl.kind].data;
  ship.data += value;
  const signals = pl.sites.length;
  let note = signals ? `, ${signals} surface signal${signals > 1 ? 's' : ''}` : ', fuel-rich clouds';
  if (pl.shard) note += ' — RESONANCE detected!';
  log.add(`Scanned ${pl.name}: ${pl.label}${note} (+${value} data)`, pl.shard ? '#ff7cf5' : '#9ff3ff');
  G.popup(pl.x, pl.y - pl.r - 20, `${pl.label.toUpperCase()}  +${value} DATA`, pl.shard ? '#ff7cf5' : '#9ff3ff');
  G.fx.burst(pl.x, pl.y, 30, '#9ff3ff', 120, 1.0, 2);
  sfx.ping();
}

export function drawScanner(g, scanner) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const p of scanner.pulses) {
    const t = p.r / p.max;
    // Sweep wedge rotating with the pulse.
    g.fillStyle = `rgba(120,240,255,${0.08 * (1 - t)})`;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.arc(p.x, p.y, p.r, t * 6, t * 6 + 0.7);
    g.closePath();
    g.fill();
    g.strokeStyle = `rgba(120,240,255,${0.8 * (1 - t)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = `rgba(120,240,255,${0.25 * (1 - t)})`;
    g.lineWidth = 14;
    g.beginPath();
    g.arc(p.x, p.y, Math.max(0, p.r - 10), 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
