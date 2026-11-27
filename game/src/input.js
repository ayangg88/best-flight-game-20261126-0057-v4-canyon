// Canyon Dawn Run — keyboard + touch input, one small job: turn keys into
// a plain input object the flight model can step, with no DOM knowledge
// beyond the key names.

export function buildInput() {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, throttleUp: false, throttleDown: false, brake: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  function poll() {
    input.pitch = 0; input.roll = 0;
    if (keys.has('arrowup') || keys.has('w')) input.pitch = -1;   // nose down
    if (keys.has('arrowdown') || keys.has('s')) input.pitch = 1;  // nose up
    if (keys.has('arrowleft') || keys.has('a')) input.roll = -1;
    if (keys.has('arrowright') || keys.has('d')) input.roll = 1;
    input.throttleUp = keys.has('shift');
    input.throttleDown = keys.has('control');
    input.brake = keys.has('b');
    return input;
  }

  function pressed(key) { return keys.has(key); }
  return { poll, pressed, keys };
}
