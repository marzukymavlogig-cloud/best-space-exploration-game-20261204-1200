// game.js — the voyage: mode machine, rules, win/lose, and the per-frame flow.
import { generateGalaxy, nearestSystem, WORLD_W, WORLD_H } from './galaxy.js';
import { createShip, updateShip, maxFuel, maxHull } from './ship.js';
import { createLog } from './log.js';
import { createParticles } from './particles.js';
import { createStarfield } from './starfield.js';
import { createScanner, fireScan, updateScanner, drawScanner } from './scanner.js';
import { createSurface, updateSurface, drawSurface, drawSurfaceMap } from './surface.js';
import { updateStation, drawStation as drawStationPanel } from './station.js';
import { drawPlanet, drawStar, drawShip, drawStation, drawLantern } from './planetArt.js';
import { drawSpaceHud, drawBar, drawPrompt, drawMinimap, minimapRect, drawNavArrow } from './hud.js';
import { drawTitle, drawHelp, drawEnding } from './screens.js';
import { initAudio, setThrust, sfx, toggleMute } from './audio.js';
import { SITE_KINDS } from './names.js';

const LAND_SPEED = 150;
const LAND_FUEL = 6;
const LAUNCH_FUEL = 4;

export function createGame(view, seed = 20261204) {
  const G = {
    view,
    mode: 'title',
    help: false,
    paused: false,
    time: 0,
    seed,
    popups: [],
    toasts: [],
    fx: createParticles(),
    starfield: createStarfield(seed, WORLD_W, WORLD_H),
    cam: { x: 0, y: 0, zoom: 0.8, userZoom: 0.8, w: view.w, h: view.h },
    prompt: null,
    adrift: 0,
    endTimer: 0,
  };

  G.reset = () => {
    G.galaxy = generateGalaxy(seed);
    const home = G.galaxy.systems[0];
    const st = home.station;
    G.ship = createShip(st.x + 70, st.y);
    G.log = createLog();
    G.scanner = createScanner();
    G.surface = null;
    G.dockedAt = null;
    G.navTarget = null;
    G.popups = [];
    G.toasts = [];
    G.fx.clear();
    G.adrift = 0;
    G.endTimer = 0;
    G.cam.x = G.ship.x; G.cam.y = G.ship.y;
    G.log.add('Mothlight undocked from Hearth Dock. The Reach beyond is uncharted.', '#9fd8ff');
    const first = G.revealNextShard(true);
    G.log.add(`Old survey notes speak of a shard resonance near ${first}.`, '#ff7cf5');
  };

  G.maxFuel = () => maxFuel(G.ship);
  G.maxHull = () => maxHull(G.ship);
  G.toast = (text, color = '#ffd27a') => {
    if (G.toasts.some((t) => t.text === text)) return;
    G.toasts.push({ text, color, t: 3 });
  };
  G.popup = (x, y, text, color, surface = false) => G.popups.push({ x, y, text, color, t: 1.8, surface });

  G.setNav = (obj, name, color) => { G.navTarget = { x: obj.x, y: obj.y, name, color }; };

  // Marks the next unfound shard's star on the chart; returns its name.
  G.revealNextShard = (onlyMark = false) => {
    const L = G.galaxy.lantern;
    if (!onlyMark && G.ship.shards >= 3) {
      L.revealed = true;
      G.log.add('All three shards sing together: the Lantern lies at the eastern rim!', '#ff7cf5');
      G.setNav(L, 'The Lantern', '#ff7cf5');
      return 'the Lantern';
    }
    for (const pl of G.galaxy.shardWorlds) {
      if (pl.sites.some((s) => s.kind === 'shard' && s.done)) continue;
      const sys = G.galaxy.systems[pl.sys];
      if (!sys.marked) {
        sys.marked = true;
        sys.known = true;
        if (onlyMark || !G.navTarget || G.navTarget.name !== sys.name) G.setNav(sys, sys.name, '#ff7cf5');
        if (!onlyMark) G.log.add(`The shard hums toward the ${sys.name} system. Chart marked.`, '#ff7cf5');
        return sys.name;
      }
    }
    return null;
  };

  G.locationLabel = () => {
    const { sys, dist } = nearestSystem(G.galaxy, G.ship.x, G.ship.y);
    return dist < 1700 ? `${sys.name} system` : 'Deep space — between stars';
  };

  G.reset();
  return G;
}

// ---------- per-frame update ----------

export function updateGame(G, input, dt) {
  G.time += dt;
  if (input.wasPressed('m')) G.toast(toggleMute() ? 'Sound muted' : 'Sound on');
  if (G.mode === 'title') {
    if (input.wasPressed('h')) G.help = !G.help;
    else if (G.help && input.mouse.clicked) G.help = false;
    else if (!G.help && (input.wasPressed('Enter', ' ') || input.mouse.clicked)) { initAudio(); G.mode = 'space'; }
    G.cam.x += 20 * dt;
    return;
  }
  if (G.mode === 'won' || G.mode === 'lost') {
    setThrust(false);
    if (input.wasPressed('r') || input.mouse.clicked) { G.reset(); G.mode = 'space'; }
    G.fx.update(dt);
    return;
  }
  if (input.wasPressed('h')) G.help = !G.help;
  if (input.wasPressed('p')) G.paused = !G.paused;
  if (G.help && input.mouse.clicked) { G.help = false; return; }
  if (G.help || G.paused) { setThrust(false); return; }

  G.ship.stats.time += dt;
  G.log.update(dt);
  G.fx.update(dt);
  for (let i = G.popups.length - 1; i >= 0; i--) { G.popups[i].t -= dt; G.popups[i].y -= 22 * dt; if (G.popups[i].t <= 0) G.popups.splice(i, 1); }
  for (let i = G.toasts.length - 1; i >= 0; i--) { G.toasts[i].t -= dt; if (G.toasts[i].t <= 0) G.toasts.splice(i, 1); }

  if (G.mode === 'space') updateSpace(G, input, dt);
  else if (G.mode === 'surface') updateSurfaceMode(G, input, dt);
  else if (G.mode === 'docked') {
    setThrust(false);
    if (updateStation(G, input, G.view) === 'undock') {
      G.mode = 'space';
      sfx.launch();
    }
  }
}

function updateSpace(G, input, dt) {
  const { ship, galaxy } = G;
  const mm = minimapRect(G.view);
  const onMap = input.mouse.x > mm.x && input.mouse.x < mm.x + mm.w && input.mouse.y > mm.y && input.mouse.y < mm.y + mm.h;
  if (onMap && input.mouse.clicked) {
    plotFromMinimap(G, input.mouse, mm);
    input.mouse.left = false;
  }
  if (input.wasPressed('Tab')) cycleNav(G);
  if (input.mouse.wheel) G.cam.userZoom = Math.max(0.45, Math.min(1.4, G.cam.userZoom - input.mouse.wheel * 0.08));

  const speed = updateShip(ship, input, G.cam, galaxy, dt, G.fx);
  setThrust(ship.thrusting);
  if (input.wasPressed(' ')) fireScan(G);
  updateScanner(G, dt);

  // Entering systems.
  for (const sys of galaxy.systems) {
    if (!sys.visited && Math.hypot(sys.x - ship.x, sys.y - ship.y) < 1600) {
      sys.visited = true;
      sys.known = true;
      ship.stats.systems++;
      G.log.add(`Entered the ${sys.name} system — ${sys.planets.length} worlds${sys.station ? ', a waystation' : ''}${sys.belt ? ', an asteroid belt' : ''}.`, '#ffe9b8');
      G.toast(`${sys.name.toUpperCase()} SYSTEM`, sys.color);
    }
    if (sys.belt && Math.abs(Math.hypot(sys.x - ship.x, sys.y - ship.y) - sys.belt.r) < 80) {
      for (const rock of sys.belt.rocks) {
        const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
        if (d < rock.s + 10 && ship.invuln <= 0) {
          const impact = Math.max(6, speed * 0.04);
          ship.hull -= impact;
          ship.invuln = 0.6;
          ship.vx = -ship.vx * 0.5 + (ship.x - rock.x) * 2;
          ship.vy = -ship.vy * 0.5 + (ship.y - rock.y) * 2;
          G.fx.burst(ship.x, ship.y, 25, '#ffcc88', 160, 0.6, 3);
          G.shake = 0.4;
          sfx.hurt();
          G.toast(`Asteroid impact! -${Math.round(impact)} hull`, '#ff6a7a');
        }
      }
    }
  }

  // Context actions.
  G.prompt = null;
  const near = nearestBody(G);
  if (near) {
    const { body, kind, dist } = near;
    if (kind === 'station' && dist < 120) {
      G.prompt = speed < LAND_SPEED ? `[E] Dock at ${body.name}` : `Slow below ${LAND_SPEED} to dock`;
      if (speed < LAND_SPEED && input.wasPressed('e')) dock(G, body);
    } else if (kind === 'planet' && dist < body.r + 110) {
      if (body.kind === 'gas') {
        G.prompt = `[F] Skim fuel from ${body.name} (hull strain)`;
        if (input.isDown('f')) skim(G, body, dt);
        if (!body.scanned && input.wasPressed('e')) G.toast('Gas giants cannot be landed on — scan them or skim them');
      } else if (speed >= LAND_SPEED) {
        G.prompt = `Slow below ${LAND_SPEED} to land on ${body.scanned ? body.name : 'this world'}`;
      } else {
        const left = body.sites.filter((s) => !s.done).length;
        G.prompt = `[E] Land on ${body.name} (-${LAND_FUEL} fuel, ${left} signal${left === 1 ? '' : 's'})`;
        if (input.wasPressed('e')) land(G, body);
      }
    } else if (kind === 'lantern' && dist < 300) {
      G.prompt = ship.shards >= 3 ? '[E] Set the three shards in the Lantern' : 'The Lantern is cold. Find all three shards.';
      if (ship.shards >= 3 && input.wasPressed('e')) lightLantern(G);
    }
  }

  // Lantern ending cinematic.
  if (galaxy.lantern.lit) {
    G.prompt = null;
    G.toasts.length = 0;
    G.endTimer += dt;
    if (Math.random() < 0.6) G.fx.burst(galaxy.lantern.x, galaxy.lantern.y, 6, Math.random() < 0.5 ? '#ff7cf5' : '#fff6c0', 420, 1.6, 4);
    if (G.endTimer > 2.6) { G.mode = 'won'; sfx.win(); }
    return;
  }

  // Loss conditions.
  if (ship.hull <= 0) return lose(G, 'HULL BREACH', 'The Mothlight came apart. Its log drifts on, waiting to be found.');
  const skimmable = near && near.kind === 'planet' && near.body.kind === 'gas' && near.dist < near.body.r + 110;
  if (ship.fuel <= 0 && !skimmable && !(near && near.kind === 'station' && near.dist < 140)) {
    G.adrift += dt;
    if (G.adrift > 1 && G.adrift < 1.05) G.toast('Tanks dry! Reach a station or gas giant…', '#ff6a7a');
    if (speed < 25 && G.adrift > 4) return lose(G, 'ADRIFT', 'Fuel spent between the stars. The Reach keeps its secrets a while longer.');
  } else G.adrift = 0;
  if (G.shake) G.shake = Math.max(0, G.shake - dt);

  // Camera with velocity lead and speed zoom-out.
  const lead = 0.35;
  G.cam.x += (ship.x + ship.vx * lead - G.cam.x) * Math.min(1, dt * 3);
  G.cam.y += (ship.y + ship.vy * lead - G.cam.y) * Math.min(1, dt * 3);
  const targetZoom = G.cam.userZoom * (1 - Math.min(0.25, speed / 2400));
  G.cam.zoom += (targetZoom - G.cam.zoom) * Math.min(1, dt * 2);
}

function nearestBody(G) {
  const { ship, galaxy } = G;
  let best = null;
  const consider = (body, kind, dist) => { if (!best || dist - (body.r || 0) < best.dist - (best.body.r || 0)) best = { body, kind, dist }; };
  for (const sys of galaxy.systems) {
    if (Math.hypot(sys.x - ship.x, sys.y - ship.y) > 2600) continue;
    for (const pl of sys.planets) consider(pl, 'planet', Math.hypot(pl.x - ship.x, pl.y - ship.y));
    if (sys.station) consider(sys.station, 'station', Math.hypot(sys.station.x - ship.x, sys.station.y - ship.y));
  }
  const L = galaxy.lantern;
  if (L.revealed) consider(L, 'lantern', Math.hypot(L.x - ship.x, L.y - ship.y));
  return best;
}

function plotFromMinimap(G, mouse, mm) {
  const wx = ((mouse.x - mm.x) / mm.w) * WORLD_W, wy = ((mouse.y - mm.y) / mm.h) * WORLD_H;
  let best = null, bd = 900;
  for (const sys of G.galaxy.systems) {
    if (!sys.known) continue;
    const d = Math.hypot(sys.x - wx, sys.y - wy);
    if (d < bd) { bd = d; best = sys; }
  }
  const L = G.galaxy.lantern;
  if (L.revealed && Math.hypot(L.x - wx, L.y - wy) < bd) { G.setNav(L, 'The Lantern', '#ff7cf5'); sfx.ping(); return; }
  if (best) { G.setNav(best, best.name, best.marked ? '#ff7cf5' : '#ffd27a'); sfx.ping(); }
}

function cycleNav(G) {
  const list = [];
  for (const s of G.galaxy.systems) {
    if (s.marked && !G.galaxy.shardWorlds.find((p) => p.sys === s.id).sites[0].done) list.push({ o: s, n: s.name, c: '#ff7cf5' });
    if (s.station && s.known) list.push({ o: s.station, n: s.station.name, c: '#78ffaa' });
  }
  if (G.galaxy.lantern.revealed) list.push({ o: G.galaxy.lantern, n: 'The Lantern', c: '#ff7cf5' });
  if (!list.length) return;
  const idx = list.findIndex((t) => G.navTarget && t.n === G.navTarget.name);
  const nx = list[(idx + 1) % list.length];
  G.setNav(nx.o, nx.n, nx.c);
  sfx.ping();
}

function dock(G, st) {
  G.dockedAt = st;
  G.mode = 'docked';
  G.ship.vx = G.ship.vy = 0;
  sfx.dock();
  G.log.add(`Docked at ${st.name}.`, '#78ffaa');
}

function skim(G, pl, dt) {
  const s = G.ship;
  if (s.fuel >= maxFuel(s)) return;
  s.fuel = Math.min(maxFuel(s), s.fuel + 9 * dt);
  s.hull -= 2.2 * dt;
  if (Math.random() < 0.5) {
    const a = Math.atan2(s.y - pl.y, s.x - pl.x);
    G.fx.spawn(pl.x + Math.cos(a) * pl.r, pl.y + Math.sin(a) * pl.r, (s.x - pl.x) * 0.8, (s.y - pl.y) * 0.8, 0.8, '#e0b8ff', 3);
  }
  if (Math.random() < 0.15) sfx.skim();
  if (!pl.skimmedLogged) { pl.skimmedLogged = true; G.log.add(`Skimming fuel from the clouds of ${pl.name}.`, '#e0b8ff'); }
}

function land(G, pl) {
  const s = G.ship;
  if (s.fuel < LAND_FUEL) { sfx.deny(); G.toast('Not enough fuel to land safely'); return; }
  s.fuel -= LAND_FUEL;
  if (!pl.scanned) {
    pl.scanned = true;
    G.log.add(`Landing blind on ${pl.name}: ${pl.label}.`, '#9ff3ff');
  }
  s.vx = s.vy = 0;
  s.stats.landings++;
  pl.landed = true;
  G.fx.clear();
  G.surface = createSurface(pl, s);
  G.mode = 'surface';
  G.landedOn = pl;
  sfx.land();
  const left = pl.sites.filter((x) => !x.done).length;
  G.log.add(`Touched down on ${pl.name}. Rover deployed — ${left} signal${left === 1 ? '' : 's'} to survey.`, '#ffe9b8');
}

function updateSurfaceMode(G, input, dt) {
  const S = G.surface;
  setThrust(false);
  updateSurface(G, S, input, dt, G.view);
  const atLander = Math.hypot(S.rover.x - S.lander.x, S.rover.y - S.lander.y) < 46;
  G.prompt = null;
  if (S.stranded) {
    G.prompt = '[E] Call tow drone (-15 hull)';
    if (input.wasPressed('e')) {
      G.ship.hull -= 15;
      S.rover.x = S.lander.x + 30; S.rover.y = S.lander.y; S.rover.battery = S.rover.max * 0.3; S.rover.target = null;
      S.stranded = false;
      G.log.add('Tow drone hauled the rover home. The winch scraped the hull.', '#ff9a7a');
      sfx.hurt();
      if (G.ship.hull <= 0) return lose(G, 'HULL BREACH', 'The tow cable tore the last plates away.');
    }
  } else if (atLander) {
    const left = S.planet.sites.filter((s) => !s.done).length;
    G.prompt = `[E] Launch to orbit (-${LAUNCH_FUEL} fuel)${left ? ` · ${left} signal${left === 1 ? '' : 's'} left` : ' · all signals surveyed'}`;
    if (input.wasPressed('e')) launch(G);
  } else if (S.survey) {
    G.prompt = `Surveying ${SITE_KINDS[S.survey.site.kind].label}…`;
  }
}

function launch(G) {
  const s = G.ship;
  const pl = G.landedOn;
  s.fuel = Math.max(0, s.fuel - LAUNCH_FUEL);
  const sys = G.galaxy.systems[pl.sys];
  const a = Math.atan2(pl.y - sys.y, pl.x - sys.x);
  s.x = pl.x + Math.cos(a) * (pl.r + 50);
  s.y = pl.y + Math.sin(a) * (pl.r + 50);
  s.vx = Math.cos(a) * 60; s.vy = Math.sin(a) * 60;
  s.angle = a;
  G.cam.x = s.x; G.cam.y = s.y;
  G.fx.clear();
  G.surface = null;
  G.mode = 'space';
  sfx.launch();
  G.toast(`Orbit of ${pl.name}`, '#9fd8ff');
}

function lightLantern(G) {
  G.galaxy.lantern.lit = true;
  G.ship.vx *= 0.2; G.ship.vy *= 0.2;
  G.log.add('Three shards set. The Lantern of the Hollow Reach ignites!', '#ff7cf5');
  sfx.shard();
}

function lose(G, title, text) {
  G.loseReason = { title, text };
  G.mode = 'lost';
  sfx.alarm();
  G.fx.burst(G.ship.x, G.ship.y, 80, '#ff8a6a', 220, 1.4, 3);
}

// ---------- rendering ----------

export function renderGame(g, G, input) {
  const { view } = G;
  if (G.mode === 'surface') return renderSurface(g, G, input);
  const cam = G.cam;
  G.starfield.draw(g, cam, view.w, view.h, G.time);
  g.save();
  const shake = G.shake ? (Math.random() - 0.5) * 10 * G.shake : 0;
  g.translate(view.w / 2 + shake, view.h / 2 + shake);
  g.scale(cam.zoom, cam.zoom);
  g.translate(-cam.x, -cam.y);
  const halfW = view.w / 2 / cam.zoom + 400, halfH = view.h / 2 / cam.zoom + 400;
  for (const sys of G.galaxy.systems) {
    if (Math.abs(sys.x - cam.x) > halfW + 2200 || Math.abs(sys.y - cam.y) > halfH + 2200) continue;
    drawSystem(g, G, sys);
  }
  if (G.galaxy.lantern.revealed) drawLantern(g, G.galaxy.lantern, G.time, G.ship.shards);
  drawScanner(g, G.scanner);
  G.fx.draw(g);
  if (G.mode !== 'title') drawShip(g, G.ship.x, G.ship.y, G.ship.angle, G.ship.thrusting, 2, G.time);
  drawPopups(g, G, false);
  g.restore();

  if (G.mode === 'title') {
    drawTitle(g, view, G.time);
    if (G.help) drawHelp(g, view);
    return;
  }
  drawSpaceHud(g, G, view);
  G.log.draw(g, view.w - 326, 16, 310, 340);
  drawMinimap(g, G, view, G.time);
  drawNavArrow(g, G, view, cam);
  if (G.mode === 'space') drawPrompt(g, view, G.prompt);
  drawToasts(g, G);
  if (G.mode === 'docked') drawStationPanel(g, G, view, input);
  if (G.mode === 'won' || G.mode === 'lost') drawEnding(g, view, G, G.mode === 'won', G.time);
  if (G.paused) drawPrompt(g, { w: view.w, h: view.h / 2 + 110 }, 'PAUSED — press P', '#9fd8ff');
  if (G.help) drawHelp(g, view);
}

function drawSystem(g, G, sys) {
  g.save();
  g.strokeStyle = 'rgba(160,190,255,0.08)';
  g.lineWidth = 1.5;
  for (const pl of sys.planets) {
    g.beginPath();
    g.arc(sys.x, sys.y, pl.orbit, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
  if (sys.belt) {
    g.fillStyle = '#6b6058';
    for (const r of sys.belt.rocks) {
      g.save();
      g.translate(r.x, r.y);
      g.rotate(G.time * r.spin);
      g.beginPath();
      g.moveTo(r.s, 0);
      for (let k = 1; k < 6; k++) g.lineTo(Math.cos(k * 1.05) * r.s * (0.7 + (k % 2) * 0.3), Math.sin(k * 1.05) * r.s * (0.7 + (k % 2) * 0.3));
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  drawStar(g, sys, G.time);
  for (const pl of sys.planets) {
    drawPlanet(g, pl, sys, G.time);
    g.textAlign = 'center';
    g.font = 'bold 13px "Trebuchet MS", sans-serif';
    g.fillStyle = pl.shard && pl.scanned ? '#ff7cf5' : pl.scanned ? '#e6eeff' : '#7f93b8';
    g.fillText(pl.scanned ? pl.name : 'Unknown world', pl.x, pl.y + pl.r + 22);
    g.font = '11px "Trebuchet MS", sans-serif';
    g.fillStyle = '#9fb0d0';
    if (pl.scanned) {
      const left = pl.sites.filter((s) => !s.done).length;
      g.fillText(pl.kind === 'gas' ? `${pl.label} · skim fuel` : `${pl.label} · ${left} signal${left === 1 ? '' : 's'}`, pl.x, pl.y + pl.r + 37);
    } else g.fillText('scan to identify', pl.x, pl.y + pl.r + 37);
    g.textAlign = 'left';
  }
  if (sys.station) {
    drawStation(g, sys.station, G.time);
    g.textAlign = 'center';
    g.fillStyle = '#78ffaa';
    g.font = 'bold 12px "Trebuchet MS", sans-serif';
    g.fillText(sys.station.name, sys.station.x, sys.station.y + 58);
    g.textAlign = 'left';
  }
  g.textAlign = 'center';
  g.fillStyle = sys.color;
  g.font = 'bold 15px "Trebuchet MS", sans-serif';
  g.fillText(sys.name.toUpperCase(), sys.x, sys.y - sys.starR - 26);
  g.textAlign = 'left';
}

function drawPopups(g, G, surface) {
  g.save();
  g.textAlign = 'center';
  g.font = 'bold 14px "Trebuchet MS", sans-serif';
  for (const p of G.popups) {
    if (p.surface !== surface) continue;
    g.globalAlpha = Math.min(1, p.t);
    g.fillStyle = p.color;
    g.fillText(p.text, p.x, p.y);
  }
  g.restore();
}

function drawToasts(g, G) {
  g.save();
  g.textAlign = 'center';
  G.toasts.forEach((t, i) => {
    g.globalAlpha = Math.min(1, t.t);
    g.font = 'bold 20px "Trebuchet MS", sans-serif';
    g.fillStyle = t.color;
    g.fillText(t.text, G.view.w / 2, 60 + i * 28);
  });
  g.restore();
}

function renderSurface(g, G, input) {
  const { view } = G;
  const S = G.surface;
  const { ox, oy } = drawSurface(g, S, view, G.time);
  g.save();
  g.translate(ox, oy);
  G.fx.draw(g);
  drawPopups(g, G, true);
  g.restore();
  // Surface HUD.
  const s = G.ship;
  drawBar(g, 16, 16, 250, 'ROVER BATTERY', S.rover.battery, S.rover.max, '#b8ff6a', true);
  drawBar(g, 16, 42, 250, 'SHIP FUEL', s.fuel, maxFuel(s), '#ffb347', true);
  drawBar(g, 16, 68, 250, 'HULL', s.hull, maxHull(s), '#ff6a7a', true);
  g.fillStyle = 'rgba(8,14,30,0.75)';
  g.fillRect(16, 96, 250, 52);
  g.fillStyle = '#ffe9b8';
  g.font = 'bold 15px "Trebuchet MS", sans-serif';
  g.fillText(`SURFACE · ${S.planet.name.toUpperCase()}`, 26, 117);
  g.fillStyle = '#9fd8ff';
  g.font = '12px "Trebuchet MS", sans-serif';
  const left = S.planet.sites.filter((x) => !x.done).length;
  g.fillText(`${S.planet.label} · ${left} signal${left === 1 ? '' : 's'} left · ${Math.floor(s.data)} data`, 26, 137);
  G.log.draw(g, view.w - 326, 16, 310, 340);
  drawSurfaceMap(g, S, view.w - 286, view.h - 196, 270, 180);
  drawPrompt(g, view, G.prompt);
  drawToasts(g, G);
  if (G.mode === 'lost') drawEnding(g, view, G, false, G.time);
  if (G.paused) drawPrompt(g, { w: view.w, h: view.h / 2 + 110 }, 'PAUSED — press P', '#9fd8ff');
  if (G.help) drawHelp(g, view);
}
