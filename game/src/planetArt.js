// planetArt.js — procedural sprites: worlds, stars, rings, the Mothlight, stations, the Lantern.
import { makeNoise } from './rng.js';
import { PLANET_KINDS } from './names.js';

const cache = new Map();

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function bakePlanet(p) {
  if (cache.has(p.id)) return cache.get(p.id);
  const size = Math.ceil(p.r * 2);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const noise = makeNoise(p.seed);
  const cols = PLANET_KINDS[p.kind].colors.map(hexToRgb);
  const banded = p.kind === 'gas';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - p.r) / p.r, dy = (y - p.r) / p.r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      let v;
      if (banded) {
        v = 0.5 + 0.5 * Math.sin(dy * 9 + noise.fbm(x * 0.03, y * 0.12, 3) * 4);
      } else {
        v = noise.fbm(x * 0.045, y * 0.045, 5);
      }
      let col = v < 0.5 ? mix(cols[0], cols[1], v * 2) : mix(cols[1], cols[2], (v - 0.5) * 2);
      if (p.kind === 'ocean' && v > 0.62) col = mix([70, 120, 60], [200, 190, 140], (v - 0.62) * 3);
      if (p.kind === 'lava' && v > 0.6) col = mix(col, [255, 220, 120], (v - 0.6) * 2);
      if (p.kind === 'ice' && v < 0.35) col = mix(col, [120, 170, 220], 0.4);
      const i = (y * size + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  cache.set(p.id, c);
  return c;
}

export function drawPlanet(g, p, star, time) {
  const tex = bakePlanet(p);
  const ang = Math.atan2(star.y - p.y, star.x - p.x);
  const atmo = { ocean: '#6fc8ff', jungle: '#9cff9c', ice: '#d8f4ff', gas: '#e0b8ff', desert: '#ffcf8a', lava: '#ff6a2a', rock: '#9a9a9a' }[p.kind];
  // Atmosphere halo.
  const halo = g.createRadialGradient(p.x, p.y, p.r * 0.9, p.x, p.y, p.r * 1.35);
  halo.addColorStop(0, atmo + '66');
  halo.addColorStop(1, atmo + '00');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(p.x, p.y, p.r * 1.35, 0, Math.PI * 2);
  g.fill();
  if (p.rings) drawRing(g, p, true);
  g.drawImage(tex, p.x - p.r, p.y - p.r);
  // Night side shading, offset away from the star.
  const sx = p.x - Math.cos(ang) * p.r * 0.7;
  const sy = p.y - Math.sin(ang) * p.r * 0.7;
  const sh = g.createRadialGradient(sx, sy, p.r * 0.1, sx, sy, p.r * 1.5);
  sh.addColorStop(0, 'rgba(0,0,8,0.92)');
  sh.addColorStop(0.55, 'rgba(0,0,8,0.55)');
  sh.addColorStop(1, 'rgba(0,0,8,0)');
  g.save();
  g.beginPath();
  g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = sh;
  g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  g.restore();
  // Lit-side rim: a thin crescent of starlight.
  g.save();
  g.strokeStyle = atmo + 'aa';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(p.x, p.y, p.r - 1, ang - 1.1, ang + 1.1);
  g.stroke();
  g.restore();
  if (p.rings) drawRing(g, p, false);
  if (p.shard && p.scanned) {
    // Resonance shimmer marks a shard world once it has been scanned.
    g.save();
    g.strokeStyle = `rgba(255,124,245,${0.4 + 0.3 * Math.sin(time * 3)})`;
    g.lineWidth = 2;
    g.setLineDash([8, 10]);
    g.lineDashOffset = -time * 20;
    g.beginPath();
    g.arc(p.x, p.y, p.r * 1.55, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
}

function drawRing(g, p, back) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(-0.35);
  g.scale(1, 0.32);
  g.lineWidth = p.r * 0.22;
  g.strokeStyle = 'rgba(230,210,255,0.45)';
  g.beginPath();
  g.arc(0, 0, p.r * 1.7, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
  g.stroke();
  g.lineWidth = p.r * 0.07;
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.arc(0, 0, p.r * 1.98, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
  g.stroke();
  g.restore();
}

export function drawStar(g, s, time) {
  const pulse = 1 + Math.sin(time * 1.3 + s.id) * 0.03;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const R = s.starR * 3.3 * pulse;
  const grad = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.12, s.color);
  grad.addColorStop(0.3, s.color + '55');
  grad.addColorStop(1, s.color + '00');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(s.x, s.y, R, 0, Math.PI * 2);
  g.fill();
  // Corona spikes, faint and slow.
  g.strokeStyle = s.color + '22';
  g.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4 + time * 0.05;
    g.beginPath();
    g.moveTo(s.x - Math.cos(a) * R * 0.55, s.y - Math.sin(a) * R * 0.55);
    g.lineTo(s.x + Math.cos(a) * R * 0.55, s.y + Math.sin(a) * R * 0.55);
    g.stroke();
  }
  g.restore();
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.arc(s.x, s.y, s.starR * 0.55, 0, Math.PI * 2);
  g.fill();
}

// The Mothlight: a survey skiff with swept moth wings and a lamp-eye cockpit.
export function drawShip(g, x, y, angle, thrusting, scale = 1, time = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(scale, scale);
  if (thrusting) {
    const fl = 18 + Math.random() * 10;
    const grad = g.createLinearGradient(-10, 0, -10 - fl, 0);
    grad.addColorStop(0, '#fff6c0');
    grad.addColorStop(0.4, '#ffae3a');
    grad.addColorStop(1, 'rgba(255,80,20,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-9, -5);
    g.lineTo(-10 - fl, 0);
    g.lineTo(-9, 5);
    g.fill();
  }
  // Wings.
  g.fillStyle = '#2a3550';
  g.strokeStyle = '#9fd8ff';
  g.lineWidth = 1.4;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(4, side * 4);
    g.quadraticCurveTo(-2, side * 22, -16, side * 20);
    g.quadraticCurveTo(-10, side * 10, -8, side * 4);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#ffcf6a';
    g.beginPath();
    g.arc(-9, side * 14, 2.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a3550';
  }
  // Hull.
  g.fillStyle = '#d9e4f2';
  g.beginPath();
  g.moveTo(18, 0);
  g.quadraticCurveTo(8, -7, -10, -5);
  g.lineTo(-10, 5);
  g.quadraticCurveTo(8, 7, 18, 0);
  g.fill();
  g.fillStyle = '#7d8aa3';
  g.fillRect(-12, -4, 4, 8);
  // Lamp-eye cockpit.
  const glow = 0.6 + 0.4 * Math.sin(time * 4);
  g.fillStyle = `rgba(120,240,255,${0.5 + glow * 0.5})`;
  g.beginPath();
  g.ellipse(8, 0, 4.5, 2.6, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawStation(g, st, time) {
  g.save();
  g.translate(st.x, st.y);
  g.rotate(time * 0.15);
  g.strokeStyle = '#9fd8ff';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, 34, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#3b4a66';
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.fillRect(-3, 10, 6, 22);
    g.fillRect(-10, 30, 20, 9);
  }
  g.fillStyle = '#d9e4f2';
  g.beginPath();
  g.arc(0, 0, 12, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.save();
  g.globalCompositeOperation = 'lighter';
  const blink = (Math.sin(time * 3) + 1) / 2;
  g.fillStyle = `rgba(120,255,170,${0.3 + blink * 0.7})`;
  g.beginPath();
  g.arc(st.x, st.y, 5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawLantern(g, L, time, shards) {
  g.save();
  g.translate(L.x, L.y);
  g.globalCompositeOperation = 'lighter';
  const R = L.lit ? 640 : 240;
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, R);
  grad.addColorStop(0, L.lit ? '#ffffff' : '#ff7cf588');
  grad.addColorStop(L.lit ? 0.12 : 0.3, L.lit ? '#ffd0fbcc' : '#ff7cf544');
  grad.addColorStop(L.lit ? 0.4 : 0.6, '#ff7cf533');
  grad.addColorStop(1, '#ff7cf500');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.fill();
  if (L.lit) {
    // Beams of light thrown back across the Reach.
    g.strokeStyle = 'rgba(255,200,250,0.25)';
    g.lineWidth = 6;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + time * 0.1;
      g.beginPath();
      g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
      g.lineTo(Math.cos(a) * 900, Math.sin(a) * 900);
      g.stroke();
    }
  }
  g.globalCompositeOperation = 'source-over';
  g.rotate(time * 0.2);
  g.strokeStyle = '#ffc6fb';
  g.lineWidth = 3;
  for (let k = 0; k < 3; k++) {
    g.rotate((Math.PI * 2) / 3);
    g.fillStyle = k < shards ? '#ff7cf5' : '#3a2440';
    g.beginPath();
    g.moveTo(0, -90);
    g.lineTo(18, -52);
    g.lineTo(0, -38);
    g.lineTo(-18, -52);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, 30, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}
