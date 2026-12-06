// ship.js — the Mothlight's state, upgrades and drift physics.
import { WORLD_W, WORLD_H } from './galaxy.js';
import { angleDiff } from './rng.js';
import { sfx } from './audio.js';

export const UPGRADES = {
  tank:    { name: 'Deep Tank',        desc: 'Fuel capacity +40',        cost: [60, 120, 220] },
  engine:  { name: 'Ember Thrusters',  desc: 'Thrust +20%, burn -15%',   cost: [80, 160, 260] },
  scanner: { name: 'Wide Lens',        desc: 'Scan range +45%',          cost: [50, 110, 200] },
  hull:    { name: 'Layered Plating',  desc: 'Max hull +35',             cost: [70, 140, 240] },
  rover:   { name: 'Rover Cells',      desc: 'Rover battery +40%',       cost: [40, 90, 170] },
};

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: 0,
    thrusting: false,
    fuel: 100, hull: 100, energy: 100,
    data: 0, credits: 40,
    lv: { tank: 0, engine: 0, scanner: 0, hull: 0, rover: 0 },
    shards: 0,
    invuln: 0,
    stats: { distance: 0, scans: 0, landings: 0, finds: 0, systems: 1, time: 0 },
  };
}

export const maxFuel = (s) => 100 + s.lv.tank * 40;
export const maxHull = (s) => 100 + s.lv.hull * 35;
export const scanRange = (s) => 650 * (1 + s.lv.scanner * 0.45);
export const thrustPower = (s) => 260 * (1 + s.lv.engine * 0.2);
export const burnRate = (s) => 3.2 * (1 - s.lv.engine * 0.15);
export const roverMax = (s) => 100 * (1 + s.lv.rover * 0.4);

const MAX_SPEED = 720;

export function updateShip(ship, input, cam, galaxy, dt, fx) {
  const turn = 3.4;
  let thrust = 0;
  if (input.isDown('a', 'ArrowLeft')) ship.angle -= turn * dt;
  if (input.isDown('d', 'ArrowRight')) ship.angle += turn * dt;
  if (input.isDown('w', 'ArrowUp')) thrust = 1;
  if (input.mouse.left) {
    // Mouse steering: turn toward the cursor and burn.
    const wx = cam.x + (input.mouse.x - cam.w / 2) / cam.zoom;
    const wy = cam.y + (input.mouse.y - cam.h / 2) / cam.zoom;
    const target = Math.atan2(wy - ship.y, wx - ship.x);
    const diff = angleDiff(ship.angle, target);
    ship.angle += Math.max(-turn * dt, Math.min(turn * dt, diff));
    if (Math.abs(diff) < 0.6) thrust = 1;
  }
  const braking = input.isDown('s', 'ArrowDown') || input.mouse.right;
  ship.thrusting = false;
  const fuelBefore = ship.fuel;
  if (ship.fuel > 0) {
    if (thrust) {
      ship.vx += Math.cos(ship.angle) * thrustPower(ship) * dt;
      ship.vy += Math.sin(ship.angle) * thrustPower(ship) * dt;
      ship.fuel -= burnRate(ship) * dt;
      ship.thrusting = true;
      for (let i = 0; i < 2; i++) {
        const a = ship.angle + Math.PI + (Math.random() - 0.5) * 0.5;
        fx.spawn(ship.x - Math.cos(ship.angle) * 12, ship.y - Math.sin(ship.angle) * 12,
          ship.vx * 0.4 + Math.cos(a) * 220, ship.vy * 0.4 + Math.sin(a) * 220, 0.5,
          Math.random() < 0.5 ? '#ffb347' : '#ff6a2a', 3, 0.95);
      }
    } else if (braking) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 2) {
        const dec = Math.min(sp, thrustPower(ship) * 0.9 * dt);
        ship.vx -= (ship.vx / sp) * dec;
        ship.vy -= (ship.vy / sp) * dec;
        ship.fuel -= burnRate(ship) * 0.7 * dt;
        ship.thrusting = true;
        fx.spawn(ship.x + Math.cos(ship.angle) * 14, ship.y + Math.sin(ship.angle) * 14,
          ship.vx * 0.5 + (Math.random() - 0.5) * 80, ship.vy * 0.5 + (Math.random() - 0.5) * 80, 0.3, '#9fd8ff', 2);
      } else { ship.vx = 0; ship.vy = 0; }
    }
  }
  ship.fuel = Math.max(0, ship.fuel);
  // Reserve warning the moment the tank crosses a quarter.
  const quarter = maxFuel(ship) * 0.25;
  if (fuelBefore >= quarter && ship.fuel < quarter) sfx.alarm();

  // Stellar gravity and heat.
  for (const s of galaxy.systems) {
    const dx = s.x - ship.x, dy = s.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 1500 && d > 1) {
      const a = Math.min(160, 9e6 / (d * d));
      ship.vx += (dx / d) * a * dt;
      ship.vy += (dy / d) * a * dt;
      if (d < s.starR * 1.9) {
        ship.hull -= 22 * dt;
        if (Math.random() < 0.3) fx.spawn(ship.x, ship.y, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, 0.4, '#ffdd88', 3);
      }
    }
  }

  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > MAX_SPEED) { ship.vx *= MAX_SPEED / sp; ship.vy *= MAX_SPEED / sp; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.stats.distance += sp * dt;

  // Soft edge of the charted Reach.
  const m = 200;
  if (ship.x < m) ship.vx += 300 * dt;
  if (ship.y < m) ship.vy += 300 * dt;
  if (ship.x > WORLD_W - m) ship.vx -= 300 * dt;
  if (ship.y > WORLD_H - m) ship.vy -= 300 * dt;

  ship.energy = Math.min(100, ship.energy + 6 * dt);
  ship.invuln = Math.max(0, ship.invuln - dt);
  return sp;
}
