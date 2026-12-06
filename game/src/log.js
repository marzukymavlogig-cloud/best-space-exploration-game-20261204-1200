// log.js — the survey journal: every find, scan and milestone, newest first.

export function createLog() {
  const entries = [];
  let flash = 0;

  function add(text, color = '#cfe0ff', tag = '*') {
    entries.unshift({ text, color, tag, age: 0 });
    if (entries.length > 60) entries.pop();
    flash = 1;
  }

  function update(dt) {
    flash = Math.max(0, flash - dt * 1.5);
    for (const e of entries) e.age += dt;
  }

  function wrap(g, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  function draw(g, x, y, w, h, title = 'SURVEY LOG') {
    g.save();
    g.fillStyle = 'rgba(6,10,24,0.86)';
    g.strokeStyle = flash > 0 ? `rgba(255,210,122,${0.4 + flash * 0.6})` : 'rgba(120,180,255,0.35)';
    g.lineWidth = 1.5;
    roundRect(g, x, y, w, h, 8);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffd27a';
    g.font = 'bold 13px "Trebuchet MS", sans-serif';
    g.fillText(title, x + 12, y + 20);
    g.fillStyle = '#7f93b8';
    g.font = '11px "Trebuchet MS", sans-serif';
    g.textAlign = 'right';
    g.fillText(`${entries.length} entries`, x + w - 12, y + 20);
    g.textAlign = 'left';
    g.font = '12px "Trebuchet MS", sans-serif';
    let cy = y + 40;
    for (const e of entries) {
      const lines = wrap(g, e.text, w - 40);
      if (cy + lines.length * 15 > y + h - 6) break;
      const fresh = Math.max(0, 1 - e.age / 3);
      g.fillStyle = e.color;
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(x + 16, cy - 4, 3 + fresh * 2, 0, Math.PI * 2);
      g.fill();
      if (fresh > 0) {
        // New entries slide in with a highlight bar.
        g.globalAlpha = fresh * 0.25;
        g.fillRect(x + 6, cy - 13, w - 12, lines.length * 15 + 3);
        g.globalAlpha = 1;
      }
      g.fillStyle = fresh > 0 ? '#ffffff' : '#c8d6f0';
      for (const ln of lines) {
        g.fillText(ln, x + 28, cy);
        cy += 15;
      }
      cy += 5;
    }
    g.restore();
  }

  return { add, update, draw, entries };
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
