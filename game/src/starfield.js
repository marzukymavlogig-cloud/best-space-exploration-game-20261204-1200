// starfield.js — parallax star layers and painted nebula clouds behind the Reach.
import { makeRng } from './rng.js';

const TILE = 2048;

function makeLayer(rng, count, minS, maxS, alpha) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng.range(0, TILE),
      y: rng.range(0, TILE),
      s: rng.range(minS, maxS),
      a: alpha * rng.range(0.4, 1),
      tw: rng.range(0, Math.PI * 2),
      hue: rng.pick(['#ffffff', '#cfe0ff', '#ffe8c8', '#d8d0ff']),
    });
  }
  return stars;
}

function paintNebula(rng, size, hues) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const x = size / 2 + rng.range(-size * 0.32, size * 0.32);
    const y = size / 2 + rng.range(-size * 0.32, size * 0.32);
    const r = rng.range(size * 0.08, size * 0.3);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const hue = rng.pick(hues);
    grad.addColorStop(0, `hsla(${hue}, 70%, 55%, 0.10)`);
    grad.addColorStop(0.5, `hsla(${hue}, 70%, 40%, 0.05)`);
    grad.addColorStop(1, `hsla(${hue}, 70%, 30%, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

export function createStarfield(seed, worldW, worldH) {
  const rng = makeRng(seed ^ 0x5eed);
  const layers = [
    { f: 0.08, stars: makeLayer(rng, 360, 0.6, 1.4, 0.55) },
    { f: 0.2, stars: makeLayer(rng, 220, 0.9, 1.9, 0.75) },
    { f: 0.45, stars: makeLayer(rng, 90, 1.4, 2.6, 0.95) },
  ];
  // A handful of bright foreground stars with cross flares.
  const flares = makeLayer(rng, 14, 1.5, 3, 1);
  const flareF = 0.3;
  const palettes = [[200, 260, 290], [320, 280, 20], [170, 200, 140], [30, 350, 300]];
  const nebulae = [];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rng.range(0, worldW),
      y: rng.range(0, worldH),
      img: paintNebula(rng, 900, rng.pick(palettes)),
      scale: rng.range(2.2, 3.4),
    });
  }

  function draw(g, cam, w, h, time) {
    g.fillStyle = '#04050c';
    g.fillRect(0, 0, w, h);
    // Nebulae drift at half parallax.
    const nf = 0.5;
    for (const n of nebulae) {
      const sx = (n.x - cam.x) * nf + w / 2;
      const sy = (n.y - cam.y) * nf + h / 2;
      const size = n.img.width * n.scale;
      if (sx + size / 2 < 0 || sx - size / 2 > w || sy + size / 2 < 0 || sy - size / 2 > h) continue;
      g.drawImage(n.img, sx - size / 2, sy - size / 2, size, size);
    }
    for (const L of layers) {
      const ox = ((-cam.x * L.f) % TILE + TILE) % TILE;
      const oy = ((-cam.y * L.f) % TILE + TILE) % TILE;
      for (const s of L.stars) {
        let x = s.x + ox, y = s.y + oy;
        if (x > TILE) x -= TILE;
        if (y > TILE) y -= TILE;
        for (let tx = x - TILE; tx < w; tx += TILE) {
          if (tx < -4) continue;
          for (let ty = y - TILE; ty < h; ty += TILE) {
            if (ty < -4) continue;
            g.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(time * 2 + s.tw));
            g.fillStyle = s.hue;
            g.fillRect(tx, ty, s.s, s.s);
          }
        }
      }
    }
    g.globalAlpha = 1;
    const fx = ((-cam.x * flareF) % TILE + TILE) % TILE;
    const fy = ((-cam.y * flareF) % TILE + TILE) % TILE;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const s of flares) {
      const x = (s.x + fx) % TILE, y = (s.y + fy) % TILE;
      if (x > w + 20 || y > h + 20) continue;
      const k = 0.7 + 0.3 * Math.sin(time * 1.5 + s.tw);
      g.strokeStyle = s.hue;
      g.globalAlpha = 0.5 * k;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x - 9 * s.s, y); g.lineTo(x + 9 * s.s, y);
      g.moveTo(x, y - 9 * s.s); g.lineTo(x, y + 9 * s.s);
      g.stroke();
      g.globalAlpha = k;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, y, s.s, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  }

  return { draw };
}
