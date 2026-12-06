// main.js — boots the canvas, the input layer and the frame loop.
import { createInput } from './input.js';
import { createGame, updateGame, renderGame } from './game.js';

const canvas = document.getElementById('screen');
const g = canvas.getContext('2d');
const view = { w: canvas.width, h: canvas.height };
const input = createInput(canvas);
const game = createGame(view);
window.__mothlight = game;

function fit() {
  const scale = Math.min(window.innerWidth / view.w, window.innerHeight / view.h);
  canvas.style.width = `${Math.floor(view.w * scale)}px`;
  canvas.style.height = `${Math.floor(view.h * scale)}px`;
}
window.addEventListener('resize', fit);
fit();
canvas.focus();
// Pause automatically when the tab is hidden.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (game.mode === 'space' || game.mode === 'surface')) game.paused = true;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateGame(game, input, dt);
  renderGame(g, game, input);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
