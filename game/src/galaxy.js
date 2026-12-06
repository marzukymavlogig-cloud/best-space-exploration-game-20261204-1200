// galaxy.js — builds the Hollow Reach: star systems, worlds, stations and the Lantern.
import { makeRng } from './rng.js';
import { starName, planetName, PLANET_KINDS } from './names.js';

export const WORLD_W = 15000;
export const WORLD_H = 10000;

const STAR_COLORS = ['#ffd9a0', '#ffb070', '#a8c8ff', '#fff2d0', '#ff8a6a', '#c9b0ff'];

function placeSystems(rng, count) {
  const pts = [{ x: 1800, y: WORLD_H / 2 }];
  let guard = 0;
  while (pts.length < count && guard++ < 5000) {
    const p = { x: rng.range(1500, WORLD_W - 2600), y: rng.range(1300, WORLD_H - 1300) };
    if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 2700)) pts.push(p);
  }
  // Sort by distance from home so the Reach "opens up" eastwards.
  return [pts[0], ...pts.slice(1).sort((a, b) => a.x - b.x)];
}

function makePlanet(rng, sys, i, kindsLeft) {
  const kind = i === 0 && sys.id === 0 ? 'rock' : rng.pick(kindsLeft);
  const orbit = 420 + i * 300 + rng.range(-40, 40);
  const ang = rng.range(0, Math.PI * 2);
  const r = kind === 'gas' ? rng.range(88, 118) : rng.range(42, 66);
  return {
    id: `${sys.id}-${i}`,
    name: planetName(sys.name, i),
    kind,
    label: PLANET_KINDS[kind].label,
    sys: sys.id,
    orbit,
    ang,
    x: sys.x + Math.cos(ang) * orbit,
    y: sys.y + Math.sin(ang) * orbit,
    r,
    rings: kind === 'gas' ? rng.chance(0.7) : rng.chance(0.12),
    seed: Math.floor(rng.next() * 1e9),
    scanned: false,
    landed: false,
    shard: false,
    sites: [],
  };
}

function makeSites(rng, planet) {
  if (planet.kind === 'gas') return [];
  const n = rng.int(2, 4);
  const pool = ['ruin', 'crystal', 'fossil', 'wreck', 'cache'];
  if (planet.kind === 'lava' || planet.kind === 'rock') pool.push('cache', 'wreck');
  if (planet.kind === 'jungle' || planet.kind === 'ocean') pool.push('fossil', 'fossil');
  const sites = [];
  for (let k = 0; k < n; k++) {
    sites.push({ kind: rng.pick(pool), x: 0, y: 0, done: false });
  }
  return sites;
}

export function generateGalaxy(seed) {
  const rng = makeRng(seed);
  const pos = placeSystems(rng, 9);
  const systems = pos.map((p, id) => {
    const name = id === 0 ? 'Hearthlight' : starName(rng);
    const sys = {
      id,
      name,
      x: p.x,
      y: p.y,
      color: id === 0 ? '#ffd9a0' : rng.pick(STAR_COLORS),
      starR: rng.range(70, 120),
      planets: [],
      station: null,
      belt: null,
      known: id === 0,
      visited: id === 0,
      marked: false,
    };
    const count = id === 0 ? 3 : rng.int(2, 4);
    const kinds = Object.keys(PLANET_KINDS);
    for (let i = 0; i < count; i++) {
      const pl = makePlanet(rng, sys, i, kinds);
      pl.sites = makeSites(rng, pl);
      sys.planets.push(pl);
    }
    if (rng.chance(0.45) && id !== 0) {
      const r = 420 + count * 300 + 120;
      sys.belt = { r, width: 90, rocks: [] };
      for (let k = 0; k < 70; k++) {
        const a = rng.range(0, Math.PI * 2);
        const rr = r + rng.range(-45, 45);
        sys.belt.rocks.push({ x: sys.x + Math.cos(a) * rr, y: sys.y + Math.sin(a) * rr, s: rng.range(6, 16), spin: rng.range(-1, 1) });
      }
    }
    return sys;
  });

  // Waystations: home, a mid-reach outpost, and a far one.
  const stationIds = [0, 3, 6];
  const stationNames = ['Hearth Dock', 'Cinder Waystation', 'Far Lamp Outpost'];
  stationIds.forEach((sid, k) => {
    const sys = systems[sid];
    const a = rng.range(0, Math.PI * 2);
    const d = 420 + sys.planets.length * 300 + 300;
    sys.station = { name: stationNames[k], x: sys.x + Math.cos(a) * d, y: sys.y + Math.sin(a) * d, spin: 0 };
  });

  // Three shards sit on landable worlds in three escalating systems.
  const shardSystems = [2, 5, 8];
  const shardWorlds = shardSystems.map((sid) => {
    const sys = systems[sid];
    const land = sys.planets.filter((p) => p.kind !== 'gas');
    const pl = land.length ? rng.pick(land) : sys.planets[0];
    if (pl.kind === 'gas') pl.kind = 'ice';
    if (!pl.sites.length) pl.sites = makeSites(rng, pl);
    pl.shard = true;
    pl.sites[0] = { kind: 'shard', x: 0, y: 0, done: false };
    return pl;
  });

  const lantern = {
    x: WORLD_W - 900,
    y: rng.range(2500, WORLD_H - 2500),
    revealed: false,
    lit: false,
  };

  return { seed, systems, shardWorlds, lantern };
}

export function nearestSystem(galaxy, x, y) {
  let best = null, bd = Infinity;
  for (const s of galaxy.systems) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bd) { bd = d; best = s; }
  }
  return { sys: best, dist: bd };
}

export function allPlanets(galaxy) {
  return galaxy.systems.flatMap((s) => s.planets);
}
