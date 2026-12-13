// input.js — mouse and keyboard, translated into named actions for main.js.
// Gameplay code never reads raw events; it receives tile intents and action names.
import { TILE_PX, BOARD_W, BOARD_H } from './board.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = Math.floor(((event.clientX - rect.left) * scaleX) / TILE_PX);
  const y = Math.floor(((event.clientY - rect.top) * scaleY) / TILE_PX);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

const KEY_ACTIONS = {
  ArrowUp: 'cursor-up', KeyW: 'cursor-up',
  ArrowDown: 'cursor-down', KeyS: 'cursor-down',
  ArrowLeft: 'cursor-left', KeyA: 'ability-or-left',
  ArrowRight: 'cursor-right', KeyD: 'cursor-right',
  Enter: 'confirm', Space: 'wait', Escape: 'cancel',
  KeyH: 'help', KeyM: 'mute', KeyR: 'restart', Tab: 'inspect-next',
};

export function attachInput(canvas, handlers) {
  // Pointer events cover mouse and touch with one path; hover only fires for
  // a real mouse so a tap does not leave a stale forecast behind.
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const tile = tileFromEvent(canvas, event);
    if (tile) handlers.onHover(tile);
  });
  canvas.addEventListener('mousemove', (event) => {
    const tile = tileFromEvent(canvas, event);
    if (tile) handlers.onHover(tile);
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', (event) => {
    const tile = tileFromEvent(canvas, event);
    if (tile) handlers.onTile(tile);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onAction('cancel');
  });
  window.addEventListener('keydown', (event) => {
    // A is both WASD-left and the ability key: plain A arms the ability,
    // Shift+A (or the arrow key) moves the cursor left.
    if (event.code === 'KeyA' && !event.shiftKey) {
      handlers.onAction('ability');
      return;
    }
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    handlers.onAction(action === 'ability-or-left' ? 'cursor-left' : action);
  });
}

export function moveCursor(cursor, action) {
  const next = { ...cursor };
  if (action === 'cursor-up') next.y -= 1;
  if (action === 'cursor-down') next.y += 1;
  if (action === 'cursor-left') next.x -= 1;
  if (action === 'cursor-right') next.x += 1;
  next.x = Math.max(0, Math.min(BOARD_W - 1, next.x));
  next.y = Math.max(0, Math.min(BOARD_H - 1, next.y));
  return next;
}
