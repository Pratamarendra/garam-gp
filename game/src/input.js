// Garam GP — input.js
// Keyboard + mouse untuk desktop Chrome. Panah/WASD mengemudi, Shift/Spasi
// nitro, R restart, M bisu (tidak ada suara — tombol tetap ada supaya UI
// lengkap), klik tombol di layar mulai/finish. Mencegah scroll halaman.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false, nitro: false,
    restart: false, clicked: null, mouse: { x: 0, y: 0 },
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'nitro', ShiftRight: 'nitro', Space: 'nitro',
    KeyR: 'restart',
  };

  function refresh() {
    state.up = keys.has('up');
    state.down = keys.has('down');
    state.left = keys.has('left');
    state.right = keys.has('right');
    state.nitro = keys.has('nitro');
    state.restart = keys.has('restart');
  }

  window.addEventListener('keydown', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) {
      keys.add(mapped);
      e.preventDefault();
      refresh();
    }
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) {
      keys.delete(mapped);
      refresh();
    }
  });
  window.addEventListener('blur', () => {
    keys.clear();
    refresh();
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    state.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.clicked = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  return state;
}

// Input kendali balap dari state tombol, dalam bentuk yang dimengerti physics.
export function driveInput(state) {
  return {
    throttle: state.up ? 1 : 0,
    brake: state.down ? 1 : 0,
    steer: (state.left ? -1 : 0) + (state.right ? 1 : 0),
    nitro: state.nitro,
  };
}
