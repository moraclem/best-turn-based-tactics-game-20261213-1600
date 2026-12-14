// Input layer: raw mouse/keyboard events become named actions, so the
// controller in main.js never touches DOM event shapes. Keyboard and
// mouse drive the exact same tile-confirm path.

export const KEY_ACTIONS = {
  ArrowUp: 'cursor-up', KeyW: 'cursor-up',
  ArrowDown: 'cursor-down', KeyS: 'cursor-down',
  ArrowLeft: 'cursor-left', KeyA: 'cursor-left',
  ArrowRight: 'cursor-right', KeyD: 'cursor-right',
  Enter: 'confirm', Space: 'confirm',
  KeyE: 'end-turn', Escape: 'cancel',
  Digit1: 'ability-0', Digit2: 'ability-1', Digit3: 'ability-2',
  KeyM: 'missions', KeyH: 'help', KeyR: 'restart', KeyN: 'sound',
};

// Bind canvas + keyboard to a controller exposing onTileHover(px,py),
// onTileClick(px,py) and onAction(name).
export function bindInput(canvas, controller) {
  canvas.addEventListener('mousemove', event => {
    const rect = canvas.getBoundingClientRect();
    controller.onTileHover(event.clientX - rect.left, event.clientY - rect.top);
  });
  canvas.addEventListener('mouseleave', () => controller.onTileHover(-1, -1));
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    controller.onTileClick(event.clientX - rect.left, event.clientY - rect.top);
  });
  // Touch taps confirm the tapped tile, same path as a mouse click.
  canvas.addEventListener('touchend', event => {
    const touch = event.changedTouches[0];
    const rect = canvas.getBoundingClientRect();
    controller.onTileHover(touch.clientX - rect.left, touch.clientY - rect.top);
    controller.onTileClick(touch.clientX - rect.left, touch.clientY - rect.top);
    event.preventDefault();
  }, { passive: false });
  window.addEventListener('keydown', event => {
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    if (action.startsWith('cursor') || action === 'confirm') event.preventDefault();
    controller.onAction(action);
  });
}
