// Input layer: mouse and keyboard translated into named game actions.
// main.js supplies the handlers; this file knows pixels and key names only.

import { TILE } from './render.js';
import { COLS, ROWS } from './data.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = Math.floor((event.clientX - rect.left) * scaleX / TILE);
  const y = Math.floor((event.clientY - rect.top) * scaleY / TILE);
  return { x, y, inBoard: x >= 0 && y >= 0 && x < COLS && y < ROWS };
}

const KEY_ACTIONS = {
  ArrowUp: 'cursor-up', KeyW: 'cursor-up',
  ArrowDown: 'cursor-down', KeyS: 'cursor-down',
  ArrowLeft: 'cursor-left', KeyA: 'cursor-left',
  ArrowRight: 'cursor-right', KeyD: 'cursor-right',
  Enter: 'confirm', NumpadEnter: 'confirm',
  Space: 'end-turn',
  Escape: 'cancel',
  Digit1: 'action-0', Digit2: 'action-1', Digit3: 'action-2', Digit4: 'action-3',
  Tab: 'inspect-next',
  KeyQ: 'cycle-mode',
  KeyH: 'help', KeyM: 'mute', KeyR: 'restart',
};

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (e) => handlers.hover(tileFromEvent(canvas, e)));
  canvas.addEventListener('mouseleave', () => handlers.hover({ x: -1, y: -1, inBoard: false }));
  canvas.addEventListener('click', (e) => handlers.click(tileFromEvent(canvas, e)));
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); handlers.action('cancel'); });
  window.addEventListener('keydown', (e) => {
    const action = KEY_ACTIONS[e.code];
    if (!action) return;
    if (action === 'end-turn' || action === 'inspect-next' || action.startsWith('cursor')) {
      e.preventDefault();
    }
    handlers.action(action);
  });
}
