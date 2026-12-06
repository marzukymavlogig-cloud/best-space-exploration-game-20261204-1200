// particles.js — engine exhaust, sparks, scan motes and discovery bursts.

export function createParticles(max = 1500) {
  const list = [];

  function spawn(x, y, vx, vy, life, color, size = 2, drag = 0.98) {
    if (list.length >= max) list.shift();
    list.push({ x, y, vx, vy, life, max: life, color, size, drag });
  }

  function burst(x, y, count, color, speed = 160, life = 0.9, size = 2.5) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), color, size * (0.5 + Math.random()));
    }
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
    }
  }

  function draw(g) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const p of list) {
      const t = p.life / p.max;
      g.globalAlpha = Math.min(1, t * 1.4);
      g.fillStyle = p.color;
      const s = p.size * (0.4 + t * 0.8);
      if (s > 3.2) {
        // Big motes get a soft round halo.
        g.globalAlpha *= 0.35;
        g.beginPath();
        g.arc(p.x, p.y, s * 1.6, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = Math.min(1, t * 1.4);
      }
      g.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    g.restore();
  }

  return { spawn, burst, update, draw, clear: () => (list.length = 0), get count() { return list.length; } };
}
