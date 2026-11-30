// Keyboard + mouse with buffered edges; pause (P).
export const ACTION_PAUSE = 1;
export const ACTION_INTERACT = 2;
export const ACTION_CLICK = 4;
export const ACTION_CRAFT_TOGGLE = 8;

const KEYS_LEFT = new Set(['ArrowLeft', 'KeyA']);
const KEYS_RIGHT = new Set(['ArrowRight', 'KeyD']);
const KEYS_UP = new Set(['ArrowUp', 'KeyW']);
const KEYS_DOWN = new Set(['ArrowDown', 'KeyS']);

export function createInput(canvas) {
  const state = {
    left: false, right: false, up: false, down: false,
    actions: 0,
    mouseX: 640, mouseY: 360,
    mouseDown: false,
    mouseClicked: false,
    eatPressed: false,
    buildModeToggle: false,
    craftCycle: 0,
    selectSlot: -1,
  };

  window.addEventListener('keydown', (e) => {
    if (KEYS_LEFT.has(e.code)) { state.left = true; e.preventDefault(); return; }
    if (KEYS_RIGHT.has(e.code)) { state.right = true; e.preventDefault(); return; }
    if (KEYS_UP.has(e.code)) { state.up = true; e.preventDefault(); return; }
    if (KEYS_DOWN.has(e.code)) { state.down = true; e.preventDefault(); return; }
    if (e.code === 'KeyP' && !e.repeat) { state.actions |= ACTION_PAUSE; e.preventDefault(); return; }
    if (e.code === 'KeyE' && !e.repeat) { state.actions |= ACTION_INTERACT; e.preventDefault(); return; }
    if (e.code === 'KeyF' && !e.repeat) { state.eatPressed = true; e.preventDefault(); return; }
    if ((e.code === 'KeyB' || e.code === 'KeyC') && !e.repeat) { state.buildModeToggle = true; state.actions |= ACTION_CRAFT_TOGGLE; e.preventDefault(); return; }
    if (e.code === 'KeyQ' && !e.repeat) { state.craftCycle = -1; e.preventDefault(); return; }
    if (e.code === 'KeyR' && !e.repeat) { state.craftCycle = 1; e.preventDefault(); return; }
    if (e.code >= 'Digit1' && e.code <= 'Digit5' && !e.repeat) {
      state.selectSlot = parseInt(e.code.slice(5), 10) - 1;
      e.preventDefault();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (KEYS_LEFT.has(e.code)) state.left = false;
    if (KEYS_RIGHT.has(e.code)) state.right = false;
    if (KEYS_UP.has(e.code)) state.up = false;
    if (KEYS_DOWN.has(e.code)) state.down = false;
  });

  window.addEventListener('blur', () => {
    state.left = state.right = state.up = state.down = false;
    state.mouseDown = false;
  });

  function updateMouse(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = 1280 / rect.width;
    const sy = 720 / rect.height;
    state.mouseX = (e.clientX - rect.left) * sx;
    state.mouseY = (e.clientY - rect.top) * sy;
  }

  canvas.addEventListener('mousemove', updateMouse);
  canvas.addEventListener('mousedown', (e) => {
    updateMouse(e);
    state.mouseDown = true;
    state.mouseClicked = true;
    state.actions |= ACTION_CLICK;
  });
  window.addEventListener('mouseup', () => { state.mouseDown = false; });

  return {
    state,
    takeActions() {
      const a = state.actions;
      state.actions = 0;
      const eat = state.eatPressed; state.eatPressed = false;
      const toggleBuild = state.buildModeToggle; state.buildModeToggle = false;
      const cycle = state.craftCycle; state.craftCycle = 0;
      const slot = state.selectSlot; state.selectSlot = -1;
      const clicked = state.mouseClicked; state.mouseClicked = false;
      return { actions: a, eat, toggleBuild, cycle, slot, clicked };
    },
    dir() {
      return {
        x: (state.right ? 1 : 0) - (state.left ? 1 : 0),
        y: (state.down ? 1 : 0) - (state.up ? 1 : 0),
      };
    },
  };
}