// Keyboard and pointer input, buffered. Held keys steer and aim; one-shot presses (E, the number
// keys, the build key, pause, confirm) are queued as bit flags that the loop takes once per frame,
// so a press between two frames is never lost and never counted twice. The pointer's position is
// kept in the fixed 1280x720 playfield's coordinates, so aiming does not depend on the window size.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_ATTACK = 8;
export const ACTION_BUILD = 16;
export const ACTION_CRAFT = 32;
export const ACTION_EAT = 64;
export const ACTION_SLOT_1 = 128;
export const ACTION_SLOT_2 = 256;
export const ACTION_SLOT_3 = 512;
export const ACTION_SLOT_4 = 1024;
export const ACTION_SLOT_5 = 2048;
export const ACTION_BUILD_1 = 4096;
export const ACTION_BUILD_2 = 8192;
export const ACTION_BUILD_3 = 16384;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SLOT_KEYS = {
  Digit1: ACTION_SLOT_1,
  Digit2: ACTION_SLOT_2,
  Digit3: ACTION_SLOT_3,
  Digit4: ACTION_SLOT_4,
  Digit5: ACTION_SLOT_5,
};
const BUILD_KEYS = {
  KeyB: ACTION_BUILD,
  Digit7: ACTION_BUILD_1,
  Digit8: ACTION_BUILD_2,
  Digit9: ACTION_BUILD_3,
};

export function createInput(canvas) {
  const keys = { up: false, down: false, left: false, right: false };
  let actions = 0;
  const pointer = { x: 640, y: 360, down: false };

  const setKey = (code, pressed, event) => {
    if (UP.has(code)) keys.up = pressed;
    else if (DOWN.has(code)) keys.down = pressed;
    else if (LEFT.has(code)) keys.left = pressed;
    else if (RIGHT.has(code)) keys.right = pressed;
    else if (pressed && !event.repeat) {
      if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
      else if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
      else if (code === 'KeyE') actions |= ACTION_GATHER;
      else if (code === 'KeyF') actions |= ACTION_ATTACK;
      else if (code === 'KeyQ') actions |= ACTION_CRAFT;
      else if (code === 'KeyR') actions |= ACTION_EAT;
      else if (SLOT_KEYS[code]) actions |= SLOT_KEYS[code];
      else if (BUILD_KEYS[code]) actions |= BUILD_KEYS[code];
      else if (code === 'Tab') actions |= ACTION_CRAFT;
      else return;
    } else return;
    event.preventDefault();
  };

  window.addEventListener('keydown', (event) => setKey(event.code, true, event));
  window.addEventListener('keyup', (event) => setKey(event.code, false, event));
  window.addEventListener('blur', () => {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
    pointer.down = false;
  });

  const toField = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    pointer.x = (event.clientX - rect.left - offsetX) / scale;
    pointer.y = (event.clientY - rect.top - offsetY) / scale;
  };

  canvas.addEventListener('pointermove', toField);
  canvas.addEventListener('pointerdown', (event) => {
    toField(event);
    pointer.down = true;
    actions |= ACTION_ATTACK; // click/tap is also the primary action
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', () => {
    pointer.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** -1, 0 or 1 for each axis, so diagonals are not faster than straight lines. */
    move() {
      const mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (mx !== 0 && my !== 0) {
        const k = Math.SQRT1_2;
        return { x: mx * k, y: my * k };
      }
      return { x: mx, y: my };
    },
    pointer() {
      return pointer;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
