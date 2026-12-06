// screens.js — title, flight manual, victory and loss cards.
import { drawShip } from './planetArt.js';
import { roundRect } from './log.js';

export function drawTitle(g, view, time) {
  g.save();
  g.textAlign = 'center';
  const cx = view.w / 2;
  drawShip(g, cx + Math.sin(time * 0.7) * 30, 250 + Math.cos(time) * 6, -0.15 + Math.sin(time * 0.5) * 0.08, true, 4, time);
  g.shadowColor = '#ffcf6a';
  g.shadowBlur = 24;
  g.fillStyle = '#ffe9b8';
  g.font = 'bold 84px "Trebuchet MS", sans-serif';
  g.fillText('MOTHLIGHT', cx, 420);
  g.shadowBlur = 0;
  g.fillStyle = '#9fd8ff';
  g.font = '22px "Trebuchet MS", sans-serif';
  g.fillText('A Survey of the Hollow Reach', cx, 458);
  g.fillStyle = '#cfe0ff';
  g.font = '16px "Trebuchet MS", sans-serif';
  g.fillText('Chart dead stars. Land the rover. Recover three Resonance Shards and relight the Lantern.', cx, 505);
  const a = 0.55 + 0.45 * Math.sin(time * 3);
  g.fillStyle = `rgba(255,210,122,${a})`;
  g.font = 'bold 22px "Trebuchet MS", sans-serif';
  g.fillText('Press ENTER or click to launch', cx, 570);
  g.fillStyle = '#7f93b8';
  g.font = '14px "Trebuchet MS", sans-serif';
  g.fillText('H — flight manual    M — mute', cx, 604);
  // Quick-start strip so a new pilot can fly at once.
  g.fillStyle = '#9fb0d0';
  g.font = '13px "Trebuchet MS", sans-serif';
  g.fillText('W/A/D or mouse: fly   ·   S: brake   ·   SPACE: scan   ·   E: land / dock   ·   F: skim gas giants', cx, 660);
  g.restore();
}

const MANUAL = [
  ['W / ↑  or hold Left Mouse', 'Thrust (mouse steers toward the cursor)'],
  ['A D / ← →', 'Rotate the Mothlight'],
  ['S / ↓  or hold Right Mouse', 'Retro-burn to kill drift'],
  ['SPACE', 'Survey pulse: scan worlds, chart distant stars (12 energy)'],
  ['E', 'Land on a world / dock at a station / launch / activate'],
  ['F  (near a gas giant)', 'Skim fuel from the clouds — strains the hull'],
  ['Click minimap  /  TAB', 'Plot a course to a star  /  cycle marked targets'],
  ['Surface: WASD or click', 'Drive the rover; park beside a signal to survey it'],
  ['H  /  M  /  P', 'Manual  /  mute  /  pause'],
];

export function drawHelp(g, view) {
  g.save();
  g.fillStyle = 'rgba(2,6,16,0.82)';
  g.fillRect(0, 0, view.w, view.h);
  const w = 760, h = 470, x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  g.fillStyle = 'rgba(10,20,40,0.96)';
  g.strokeStyle = '#ffd27a';
  g.lineWidth = 2;
  roundRect(g, x, y, w, h, 12);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffd27a';
  g.font = 'bold 24px "Trebuchet MS", sans-serif';
  g.fillText('FLIGHT MANUAL', x + 30, y + 44);
  g.font = '14px "Trebuchet MS", sans-serif';
  MANUAL.forEach(([k, v], i) => {
    g.fillStyle = '#9fd8ff';
    g.fillText(k, x + 30, y + 86 + i * 30);
    g.fillStyle = '#e6eeff';
    g.fillText(v, x + 290, y + 86 + i * 30);
  });
  g.fillStyle = '#cfe0ff';
  g.fillText('Fuel only refills at waystations, fuel caches and gas giants. Plan every burn.', x + 30, y + h - 52);
  g.fillStyle = '#7f93b8';
  g.fillText('Press H or click to close', x + 30, y + h - 24);
  g.restore();
}

export function drawEnding(g, view, G, won, time) {
  g.save();
  g.fillStyle = won ? 'rgba(30,6,30,0.6)' : 'rgba(20,0,0,0.7)';
  g.fillRect(0, 0, view.w, view.h);
  g.textAlign = 'center';
  const cx = view.w / 2;
  g.shadowColor = won ? '#ff7cf5' : '#ff4a4a';
  g.shadowBlur = 30;
  g.fillStyle = won ? '#ffe0fb' : '#ffb0b0';
  g.font = 'bold 62px "Trebuchet MS", sans-serif';
  g.fillText(won ? 'THE LANTERN BURNS' : G.loseReason.title, cx, 190);
  g.shadowBlur = 0;
  g.fillStyle = '#e6eeff';
  g.font = '18px "Trebuchet MS", sans-serif';
  g.fillText(won ? 'Its light runs back along every lane you charted. The Hollow Reach is no longer dark.' : G.loseReason.text, cx, 236);
  const st = G.ship.stats;
  const rows = [
    ['Flight time', `${Math.floor(st.time / 60)}m ${Math.floor(st.time % 60)}s`],
    ['Distance flown', `${(st.distance / 100).toFixed(1)} ly`],
    ['Stars visited', `${st.systems} / ${G.galaxy.systems.length}`],
    ['Survey pulses', `${st.scans}`],
    ['Landings', `${st.landings}`],
    ['Sites surveyed', `${st.finds}`],
    ['Log entries', `${G.log.entries.length}`],
    ['Shards recovered', `${G.ship.shards} / 3`],
  ];
  g.font = '17px "Trebuchet MS", sans-serif';
  rows.forEach(([k, v], i) => {
    g.textAlign = 'right';
    g.fillStyle = '#9fd8ff';
    g.fillText(k, cx - 20, 300 + i * 30);
    g.textAlign = 'left';
    g.fillStyle = '#ffe9b8';
    g.fillText(v, cx + 20, 300 + i * 30);
  });
  g.textAlign = 'center';
  g.fillStyle = `rgba(255,210,122,${0.55 + 0.45 * Math.sin(time * 3)})`;
  g.font = 'bold 20px "Trebuchet MS", sans-serif';
  g.fillText('Press R or click to fly again', cx, 580);
  g.restore();
}
