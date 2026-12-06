// surface.js — landing mode: a rover crossing a procedural world to survey signal sites.
import { makeNoise, makeRng, angleDiff, clamp } from './rng.js';
import { PLANET_KINDS, SITE_KINDS, siteFlavor } from './names.js';
import { roverMax } from './ship.js';
import { sfx } from './audio.js';
import { roundRect } from './log.js';

export const SURF_W = 1920;
export const SURF_H = 1280;
const CELL = 16;
const GW = SURF_W / CELL, GH = SURF_H / CELL;

const TERRAIN = {
  rock:   { low: '#3b3f4a', mid: '#7a6f64', high: '#b9ad9c', liquid: '#1d2028', liquidName: 'tar pits' },
  ocean:  { low: '#13406e', mid: '#5f8f4a', high: '#c9c39a', liquid: '#1d5f9e', liquidName: 'sea' },
  desert: { low: '#8a5527', mid: '#d39a55', high: '#f2d49a', liquid: '#5a3015', liquidName: 'sinkholes' },
  ice:    { low: '#5c8fbf', mid: '#bfe0f2', high: '#ffffff', liquid: '#2b5a8a', liquidName: 'meltwater' },
  lava:   { low: '#2a1410', mid: '#5a3328', high: '#8f6a5a', liquid: '#ff5a1a', liquidName: 'lava' },
  jungle: { low: '#1e4d2a', mid: '#3f8a3a', high: '#9fd36a', liquid: '#1f5a6e', liquidName: 'swamp' },
};

function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

function heightAt(noise, x, y) {
  return noise.fbm(x * 0.0032 + 7.1, y * 0.0032 + 3.3, 5);
}

export function createSurface(planet, ship) {
  const noise = makeNoise(planet.seed);
  const rng = makeRng(planet.seed ^ 0xa11);
  const T = TERRAIN[planet.kind] || TERRAIN.rock;
  const LIQ = 0.38, RIDGE = 0.7;

  // Coarse walkability grid.
  const grid = new Uint8Array(GW * GH); // 0 walk, 1 blocked
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const h = heightAt(noise, gx * CELL + CELL / 2, gy * CELL + CELL / 2);
      grid[gy * GW + gx] = h < LIQ || h > RIDGE ? 1 : 0;
    }
  }
  // Lander: nearest walkable cell to the centre.
  let lx = GW >> 1, ly = GH >> 1;
  outer: for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const gx = (GW >> 1) + dx, gy = (GH >> 1) + dy;
      if (gx > 1 && gy > 1 && gx < GW - 2 && gy < GH - 2 && !grid[gy * GW + gx]) { lx = gx; ly = gy; break outer; }
    }
  }
  // Flood fill from the lander so every site is reachable.
  const reach = new Uint8Array(GW * GH);
  const q = [ly * GW + lx];
  reach[q[0]] = 1;
  while (q.length) {
    const c = q.pop();
    const cx = c % GW, cy = (c / GW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 1 || ny < 1 || nx >= GW - 1 || ny >= GH - 1) continue;
      const n = ny * GW + nx;
      if (!reach[n] && !grid[n]) { reach[n] = 1; q.push(n); }
    }
  }
  const cells = [];
  for (let i = 0; i < reach.length; i++) if (reach[i]) cells.push(i);
  const landerX = lx * CELL + CELL / 2, landerY = ly * CELL + CELL / 2;
  for (const site of planet.sites) {
    if (site.x) continue;
    let best = null;
    for (let tries = 0; tries < 80; tries++) {
      const c = cells[Math.floor(rng.next() * cells.length)];
      const x = (c % GW) * CELL + CELL / 2, y = ((c / GW) | 0) * CELL + CELL / 2;
      const d = Math.hypot(x - landerX, y - landerY);
      if (d > 260 && planet.sites.every((s) => !s.x || Math.hypot(s.x - x, s.y - y) > 220)) { best = { x, y }; break; }
      if (!best) best = { x, y };
    }
    site.x = best.x;
    site.y = best.y;
  }

  // Bake terrain at half resolution, drawn at 2x.
  const bake = document.createElement('canvas');
  bake.width = SURF_W / 2;
  bake.height = SURF_H / 2;
  const bg = bake.getContext('2d');
  const img = bg.createImageData(bake.width, bake.height);
  const cl = hex(T.low), cm = hex(T.mid), ch = hex(T.high), cq = hex(T.liquid);
  for (let y = 0; y < bake.height; y++) {
    for (let x = 0; x < bake.width; x++) {
      const h = heightAt(noise, x * 2, y * 2);
      const detail = noise.noise2(x * 0.15, y * 0.15) * 0.06;
      let c;
      if (h < LIQ) c = lerp3(cq, [0, 0, 0], (LIQ - h) * 1.5);
      else if (h > RIDGE) c = lerp3(ch, [255, 255, 255], Math.min(1, (h - RIDGE) * 3));
      else {
        const t = (h - LIQ) / (RIDGE - LIQ) + detail;
        c = t < 0.5 ? lerp3(cl, cm, t * 2) : lerp3(cm, ch, Math.min(1, (t - 0.5) * 2));
        // Fake relief lighting from the north-west.
        const sh = heightAt(noise, x * 2 - 6, y * 2 - 6) - h;
        c = lerp3(c, sh > 0 ? [0, 0, 0] : [255, 255, 255], Math.min(0.35, Math.abs(sh) * 9));
      }
      const i = (y * bake.width + x) * 4;
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
  }
  bg.putImageData(img, 0, 0);

  const battery = roverMax(ship);
  const spawnX = blockedAt({ grid }, landerX + 30, landerY) ? landerX : landerX + 30;
  return {
    planet, grid, bake, T,
    lander: { x: landerX, y: landerY },
    rover: { x: spawnX, y: landerY, angle: 0, battery, max: battery, target: null },
    tracks: [],
    survey: null,
    time: 0,
    cam: { x: clamp(landerX, 640, SURF_W - 640), y: clamp(landerY, 360, SURF_H - 360) },
  };
}

export function blockedAt(S, x, y) {
  const gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
  if (gx < 1 || gy < 1 || gx >= GW - 1 || gy >= GH - 1) return true;
  return S.grid[gy * GW + gx] === 1;
}

export function updateSurface(G, S, input, dt, view) {
  const R = S.rover;
  S.time += dt;
  let mx = 0, my = 0;
  if (input.isDown('w', 'ArrowUp')) my -= 1;
  if (input.isDown('s', 'ArrowDown')) my += 1;
  if (input.isDown('a', 'ArrowLeft')) mx -= 1;
  if (input.isDown('d', 'ArrowRight')) mx += 1;
  if (input.mouse.clicked) {
    R.target = { x: S.cam.x + input.mouse.x - view.w / 2, y: S.cam.y + input.mouse.y - view.h / 2 };
  }
  if (mx || my) R.target = null;
  if (R.target) {
    const dx = R.target.x - R.x, dy = R.target.y - R.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) R.target = null; else { mx = dx / d; my = dy / d; }
  }
  const len = Math.hypot(mx, my);
  let moving = false;
  if (len > 0 && R.battery > 0) {
    mx /= len; my /= len;
    const speed = 150;
    const nx = R.x + mx * speed * dt, ny = R.y + my * speed * dt;
    if (!blockedAt(S, nx, R.y)) R.x = nx;
    if (!blockedAt(S, R.x, ny)) R.y = ny;
    const want = Math.atan2(my, mx);
    R.angle += angleDiff(R.angle, want) * Math.min(1, dt * 10);
    R.battery = Math.max(0, R.battery - 5.5 * dt);
    moving = true;
    if (Math.random() < 0.5) G.fx.spawn(R.x - Math.cos(R.angle) * 10, R.y - Math.sin(R.angle) * 10, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, 0.6, S.T.high, 3, 0.9);
  }
  if (moving && (!S.tracks.length || Math.hypot(S.tracks[0].x - R.x, S.tracks[0].y - R.y) > 8)) {
    S.tracks.unshift({ x: R.x, y: R.y, a: R.angle });
    if (S.tracks.length > 260) S.tracks.pop();
  }
  S.cam.x += (R.x - S.cam.x) * Math.min(1, dt * 5);
  S.cam.y += (R.y - S.cam.y) * Math.min(1, dt * 5);
  S.cam.x = clamp(S.cam.x, view.w / 2, SURF_W - view.w / 2);
  S.cam.y = clamp(S.cam.y, view.h / 2, SURF_H - view.h / 2);
  if (moving && Math.random() < 0.1) sfx.rover();

  // Surveying a site happens by parking beside it.
  let near = null;
  for (const site of S.planet.sites) {
    if (!site.done && Math.hypot(site.x - R.x, site.y - R.y) < 34) near = site;
  }
  if (near) {
    if (!S.survey || S.survey.site !== near) S.survey = { site: near, t: 0 };
    S.survey.t += dt;
    if (S.survey.t >= 1.2) { completeSite(G, S, near); S.survey = null; }
  } else S.survey = null;

  if (R.battery <= 0 && !S.stranded) {
    S.stranded = true;
    G.toast('Rover battery flat — press E to call the tow drone (-15 hull)');
  }
}

function completeSite(G, S, site) {
  const { ship, log, galaxy } = G;
  const pl = S.planet;
  site.done = true;
  ship.stats.finds++;
  const info = SITE_KINDS[site.kind];
  const value = info.data + (pl.kind === 'jungle' && site.kind === 'fossil' ? 8 : 0);
  ship.data += value;
  const rng = makeRng(pl.seed + site.x);
  let extra = '';
  if (site.kind === 'shard') {
    ship.shards++;
    sfx.shard();
    G.fx.burst(site.x, site.y, 120, '#ff7cf5', 260, 1.6, 4);
    extra = ` — shard ${ship.shards} of 3 is aboard!`;
    G.revealNextShard();
  } else if (site.kind === 'ruin') {
    const target = G.revealNextShard(true);
    extra = target ? `: ${siteFlavor(rng, 'ruin', target)}. Chart marked.` : ': the glyphs repeat what you already know.';
    sfx.discover();
  } else if (site.kind === 'cache') {
    const f = 35;
    G.ship.fuel = Math.min(G.maxFuel(), G.ship.fuel + f);
    extra = `: +${f} fuel recovered`;
    sfx.coin();
  } else if (site.kind === 'wreck') {
    G.ship.hull = Math.min(G.maxHull(), G.ship.hull + 20);
    G.ship.credits += 15;
    extra = ': salvaged plating (+20 hull, +15 cr)';
    sfx.coin();
  } else if (site.kind === 'crystal') {
    S.rover.battery = S.rover.max;
    G.ship.energy = 100;
    extra = ': they recharge the rover and ship cells';
    sfx.discover();
  } else {
    const hint = galaxy.systems[rng.int(0, galaxy.systems.length - 1)].name;
    extra = `: ${siteFlavor(rng, site.kind, hint)}`;
    sfx.discover();
  }
  log.add(`${info.label} on ${pl.name}${extra} (+${value} data)`, info.color);
  G.popup(site.x, site.y - 30, `${info.label.toUpperCase()} +${value}`, info.color, true);
  G.fx.burst(site.x, site.y, 50, info.color, 180, 1.1, 3);
}

export function drawSurface(g, S, view, time) {
  const ox = Math.round(view.w / 2 - S.cam.x), oy = Math.round(view.h / 2 - S.cam.y);
  g.fillStyle = '#000';
  g.fillRect(0, 0, view.w, view.h);
  g.save();
  g.translate(ox, oy);
  g.imageSmoothingEnabled = true;
  g.drawImage(S.bake, 0, 0, SURF_W, SURF_H);
  // Tracks.
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (const t of S.tracks) {
    g.save();
    g.translate(t.x, t.y);
    g.rotate(t.a);
    g.fillRect(-2, -8, 4, 3);
    g.fillRect(-2, 5, 4, 3);
    g.restore();
  }
  // Lander.
  drawLander(g, S.lander.x, S.lander.y, time);
  // Sites.
  for (const site of S.planet.sites) drawSite(g, site, time);
  if (S.rover.target) {
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(S.rover.x, S.rover.y);
    g.lineTo(S.rover.target.x, S.rover.target.y);
    g.stroke();
    g.setLineDash([]);
  }
  drawRover(g, S.rover, time);
  if (S.survey) {
    g.strokeStyle = '#ffd27a';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(S.survey.site.x, S.survey.site.y, 30, -Math.PI / 2, -Math.PI / 2 + (S.survey.t / 1.2) * Math.PI * 2);
    g.stroke();
  }
  g.restore();
  // Atmospheric vignette tinted by the world.
  const vg = g.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.35, view.w / 2, view.h / 2, view.h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,10,0.55)');
  g.fillStyle = vg;
  g.fillRect(0, 0, view.w, view.h);
  return { ox, oy };
}

function drawLander(g, x, y, time) {
  g.save();
  g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(4, 6, 30, 16, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#9fd8ff';
  g.lineWidth = 2;
  for (const a of [0.6, 2.5, 4.1, 5.5]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * 26, Math.sin(a) * 22);
    g.stroke();
  }
  g.fillStyle = '#d9e4f2';
  g.beginPath();
  g.arc(0, 0, 15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = `rgba(120,240,255,${0.6 + 0.4 * Math.sin(time * 4)})`;
  g.beginPath();
  g.arc(0, -3, 5, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = '#9fd8ff';
  g.font = 'bold 11px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.fillText('LANDER', x, y + 34);
  g.textAlign = 'left';
}

function drawSite(g, site, time) {
  const info = SITE_KINDS[site.kind];
  g.save();
  g.translate(site.x, site.y);
  if (!site.done) {
    const p = (time * 0.8) % 1;
    g.strokeStyle = info.color;
    g.globalAlpha = 1 - p;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 10 + p * 40, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 34);
    grad.addColorStop(0, info.color + 'aa');
    grad.addColorStop(1, info.color + '00');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, 34, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.fillStyle = site.done ? '#445' : info.color;
  g.strokeStyle = '#000';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -14); g.lineTo(11, 0); g.lineTo(0, 14); g.lineTo(-11, 0);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#000';
  g.font = 'bold 12px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.fillText(info.icon, 0, 4);
  g.fillStyle = site.done ? '#889' : '#fff';
  g.font = '11px "Trebuchet MS", sans-serif';
  g.fillText(site.done ? `${info.label} (surveyed)` : info.label, 0, 30);
  g.restore();
}

function drawRover(g, R, time) {
  g.save();
  g.translate(R.x, R.y);
  g.rotate(R.angle);
  g.scale(1.5, 1.5);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(-11, -8, 24, 18);
  g.fillStyle = '#222a38';
  for (const wx of [-8, 0, 8]) { g.fillRect(wx - 3, -11, 6, 4); g.fillRect(wx - 3, 7, 6, 4); }
  g.fillStyle = '#f0b44a';
  g.fillRect(-11, -8, 22, 16);
  g.fillStyle = '#2a3550';
  g.fillRect(-4, -5, 9, 10);
  g.fillStyle = `rgba(120,240,255,${0.6 + 0.4 * Math.sin(time * 6)})`;
  g.fillRect(8, -3, 4, 6);
  g.strokeStyle = '#fff';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(-6, 0);
  g.lineTo(-6, -14);
  g.stroke();
  g.restore();
}

export function drawSurfaceMap(g, S, x, y, w, h) {
  g.save();
  g.fillStyle = 'rgba(8,14,30,0.8)';
  roundRect(g, x - 4, y - 4, w + 8, h + 8, 6);
  g.fill();
  g.globalAlpha = 0.85;
  g.drawImage(S.bake, x, y, w, h);
  g.globalAlpha = 1;
  const sx = w / SURF_W, sy = h / SURF_H;
  for (const site of S.planet.sites) {
    g.fillStyle = site.done ? '#556' : SITE_KINDS[site.kind].color;
    g.fillRect(x + site.x * sx - 3, y + site.y * sy - 3, 6, 6);
  }
  g.fillStyle = '#9fd8ff';
  g.fillRect(x + S.lander.x * sx - 3, y + S.lander.y * sy - 3, 6, 6);
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x + S.rover.x * sx, y + S.rover.y * sy, 3.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.strokeRect(x + (S.cam.x - 640) * sx, y + (S.cam.y - 360) * sy, 1280 * sx, 720 * sy);
  g.restore();
}

export const surfaceKindLabel = (pl) => PLANET_KINDS[pl.kind].label;
