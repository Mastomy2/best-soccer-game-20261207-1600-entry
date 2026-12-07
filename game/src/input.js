// Keyboard and mouse state for the game. Keys are tracked by `code` so WASD
// and the arrow keys both work; mouse clicks report canvas coordinates and
// which button was pressed. `pressed` edges fire once per key-down.

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, leftPressed: false, rightPressed: false, inside: false };
    this.onFirstGesture = null;
    this.onKey = null;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.down.add(event.code);
        this.pressed.add(event.code);
        if (this.onKey) this.onKey(event.code);
      }
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (this.onFirstGesture) this.onFirstGesture();
      if (event.button === 0) this.mouse.leftPressed = true;
      if (event.button === 2) this.mouse.rightPressed = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** The normalised movement vector from the held movement keys. */
  moveVector() {
    let x = 0;
    let y = 0;
    for (const code of this.down) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  isDown(code) {
    return this.down.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Clear the one-frame edge flags. Call once per frame, after the update. */
  endFrame() {
    this.pressed.clear();
    this.mouse.leftPressed = false;
    this.mouse.rightPressed = false;
  }
}
