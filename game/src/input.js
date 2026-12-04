// input.js — keyboard and mouse, one place: the keys the game reads and the
// clicks the menus answer. Keys: W/Up accelerate, S/Down brake, A,D / arrows
// steer, Space handbrake drift, Shift slipstream boost, P pause, M mute,
// Enter confirm, Esc back to the menu.

export const KEY_UP = ['ArrowUp', 'KeyW'];
export const KEY_DOWN = ['ArrowDown', 'KeyS'];
export const KEY_LEFT = ['ArrowLeft', 'KeyA'];
export const KEY_RIGHT = ['ArrowRight', 'KeyD'];

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
    /** True while any of the given codes is held. */
    down(codes) {
      for (const c of codes) if (keys.has(c)) return true;
      return false;
    },
    /** True once when a click lands inside the rectangle; consumes the click. */
    clickedIn(rect) {
      if (!input.clicked) return false;
      const inside = input.clickX >= rect.x && input.clickX <= rect.x + rect.w
        && input.clickY >= rect.y && input.clickY <= rect.y + rect.h;
      if (inside) input.clicked = false;
      return inside;
    },
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    input.clicked = true;
  });
  return input;
}

/** The player's driving inputs from the keyboard, read once per frame. */
export function readDriveInput(input) {
  return {
    throttle: input.down(KEY_UP),
    brake: input.down(KEY_DOWN),
    steer: (input.down(KEY_LEFT) ? -1 : 0) + (input.down(KEY_RIGHT) ? 1 : 0),
    drift: input.keys.has('Space'),
    boost: input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'),
  };
}

/** True once when Enter or Space is freshly pressed (edge-triggered). */
export function confirmPressed(input) {
  const pressed = input.keys.has('Enter') || input.keys.has('NumpadEnter');
  if (pressed && !input._confirmHeld) {
    input._confirmHeld = true;
    return true;
  }
  if (!pressed) input._confirmHeld = false;
  return false;
}
