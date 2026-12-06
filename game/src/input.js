// input.js — keyboard and mouse state, mapped into canvas coordinates.

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, left: false, right: false, clicked: false, rclicked: false, wheel: 0 };

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!down.has(k)) pressed.add(k);
    down.add(k);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    down.delete(k);
  });
  window.addEventListener('blur', () => down.clear());
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    canvas.focus();
    if (e.button === 0) { mouse.left = true; mouse.clicked = true; }
    if (e.button === 2) { mouse.right = true; mouse.rclicked = true; }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.left = false;
    if (e.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });

  return {
    mouse,
    isDown: (...keys) => keys.some((k) => down.has(k)),
    wasPressed: (...keys) => keys.some((k) => pressed.has(k)),
    anyPressed: () => pressed.size > 0,
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
      mouse.rclicked = false;
      mouse.wheel = 0;
    },
  };
}
