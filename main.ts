// Canyon Dawn Run — deterministic flight model, runnable in Node.
// This is the same canyon the browser game flies: a seeded desert, a river
// slot canyon, a mesa with a strip on top, and a bush plane that stalls,
// sinks, burns fuel and lands — or doesn't. Run it with:
//   node --experimental-strip-types main.ts        (Node 22+)
// or compile-free via: node main.ts  (plain JS-compatible syntax below)
//
// The demo at the bottom flies the Canyon Mail Run hands-off: full throttle
// down the floor strip, a climb through the first gates, then a circuit
// back to the mesa strip, printing every milestone it passes.

const SEED = 20261127;
const WORLD = { size: 4200, plateau: 96, plateauVar: 26, floor: 2, wallHalf: 70, wallOuter: 300, mesaX: 520, mesaZ: 640, mesaR: 300, mesaCliff: 90, mesaTop: 152 };
const STRIPS = {
  canyon: { x: 0, z: -260, y: 3.2, heading: 0, len: 300, wid: 20 },
  mesa: { x: 520, z: 640, y: 152.6, heading: 0.35, len: 260, wid: 18 },
};
const PLANE = { stall: 26, maxSpeed: 92, accel: 14, drag: 0.16, climb: 9, sink: 6.5, rollRate: 1.9, pitchRate: 1.1, turnRate: 0.55, burn: 1.15 };

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { return t * t * (3 - 2 * t); }

function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263 + SEED * 974634) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  return lerp(
    lerp(hash2(ix, iz), hash2(ix + 1, iz), smooth(fx)),
    lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), smooth(fx)), smooth(fz));
}
function riverX(z) { return 120 * Math.sin(z * 0.0016) + 60 * Math.sin(z * 0.0007 + 2.0); }

function stripBlend(x, z, s) {
  const dx = x - s.x, dz = z - s.z;
  const c = Math.cos(-s.heading), sn = Math.sin(-s.heading);
  const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
  // lx is across-track (width), lz is along-track (length).
  const d = Math.max(Math.abs(lx) / (s.wid / 2), Math.abs(lz) / (s.len / 2));
  return d >= 1.35 ? 0 : 1 - smooth(clamp((d - 0.8) / 0.55, 0, 1));
}

export function heightAt(x, z) {
  const d = Math.abs(x - riverX(z));
  const wall = smooth(clamp((d - WORLD.wallHalf) / (WORLD.wallOuter - WORLD.wallHalf), 0, 1));
  const rough = vnoise(x * 0.012, z * 0.012) * 0.65 + vnoise(x * 0.045, z * 0.045) * 0.35;
  let h = lerp(WORLD.floor + rough * 3, WORLD.plateau + rough * WORLD.plateauVar, wall);
  const r = Math.hypot(x - WORLD.mesaX, z - WORLD.mesaZ);
  const mesaMask = 1 - smooth(clamp((r - WORLD.mesaR) / WORLD.mesaCliff, 0, 1));
  h = lerp(h, WORLD.mesaTop + vnoise(x * 0.02, z * 0.02) * 1.5, mesaMask);
  for (const s of Object.values(STRIPS)) {
    const b = stripBlend(x, z, s);
    if (b > 0) h = lerp(h, s.y, b);
  }
  return h;
}

export function freshState() {
  const s = STRIPS.canyon;
  return { x: s.x, y: s.y + 1.4, z: s.z, heading: s.heading, pitch: 0, roll: 0,
    speed: 0, throttle: 0, fuel: 100, vspeed: 0, damage: 0, score: 0,
    time: 0, onGround: true, landed: false, crashed: false, ringsHit: 0 };
}

export function stepPlane(st, input, dt) {
  st.time += dt;
  if (input.throttleUp) st.throttle = clamp(st.throttle + dt * 0.7, 0, 1);
  if (input.throttleDown) st.throttle = clamp(st.throttle - dt * 0.7, 0, 1);
  if (input.brake) st.speed = Math.max(0, st.speed - dt * 22);
  const authority = clamp(st.speed / PLANE.stall, 0.25, 1);
  st.roll = clamp(st.roll + input.roll * PLANE.rollRate * dt, -1.1, 1.1);
  st.roll *= Math.pow(0.35, dt);
  st.heading += -st.roll * PLANE.turnRate * dt * (st.onGround ? 0.15 : 1);
  st.pitch = clamp(st.pitch + input.pitch * PLANE.pitchRate * authority * dt, -0.45, 0.5);
  st.pitch *= Math.pow(0.5, dt);
  const thrust = st.throttle * PLANE.accel;
  const drag = PLANE.drag * st.speed * st.speed / PLANE.maxSpeed;
  st.speed = Math.max(0, st.speed + (thrust - drag) * dt);
  if (st.speed > PLANE.stall) {
    st.vspeed = Math.sin(st.pitch) * st.speed * 0.9 + (st.throttle - 0.45) * PLANE.climb * 0.35;
  } else if (!st.onGround) {
    st.vspeed = -PLANE.sink * (1 - st.speed / PLANE.stall) - 1.5;
  } else st.vspeed = 0;
  st.x += Math.sin(st.heading) * st.speed * dt;
  st.z += Math.cos(st.heading) * st.speed * dt;
  st.y += st.vspeed * dt;
  st.fuel -= st.throttle * PLANE.burn * dt * (st.onGround ? 0.25 : 1);
  if (st.fuel <= 0) { st.fuel = 0; st.throttle = 0; }
  const ground = heightAt(st.x, st.z);
  const nearStrip = Object.values(STRIPS).some((s) => stripBlend(st.x, st.z, s) > 0.55);
  if (st.y <= ground + 1.35) {
    st.y = ground + 1.35;
    if (!st.onGround) {
      const gentle = Math.abs(st.vspeed) < 6 && st.speed < 46 && Math.abs(st.pitch) < 0.25;
      if (nearStrip && gentle) { st.onGround = true; st.landed = true; st.score += 500; }
      else if (nearStrip && st.speed < 60) { st.damage += 55; st.onGround = true; if (st.damage >= 100) st.crashed = true; }
      else { st.crashed = true; st.damage = 100; }
    } else st.onGround = true;
    st.vspeed = 0;
  } else if (st.y > ground + 2.2) st.onGround = false;
  return st;
}

// ---- demo: autopilot the mail run -----------------------------------------
if (import.meta.url === `file://${process.argv[1]}`) {
  const st = freshState();
  const dt = 1 / 60;
  const log = [];
  let tookOff = false, climbed = false, turned = false, homing = false;
  const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  // Proportional helpers: ask for a pitch / heading, get a key input back.
  // Pitch gain 5: the model's pitch decay (~0.69/s) would otherwise leave
  // the nose at only a third of the commanded pitch.
  const pitchTo = (want) => clamp((want - st.pitch) * 5, -1, 1);
  const headTo = (want) => clamp(-angDiff(want, st.heading) * 1.2, -1, 1); // roll +1 decreases heading
  let phase = 'roll';
  for (let i = 0; i < 60 * 240 && !st.crashed; i++) {
    const t = st.time;
    const input = { pitch: 0, roll: 0, throttleUp: false, throttleDown: false, brake: false };
    if (phase === 'roll') {
      input.throttleUp = true;
      if (st.speed > 40) input.pitch = pitchTo(0.18);
      if (!st.onGround) { phase = 'climb'; tookOff = true; log.push(`airborne at t=${t.toFixed(1)}s, ${(st.speed * 1.94).toFixed(0)} kt`); }
    } else if (phase === 'climb') {
      input.throttleUp = true;
      input.pitch = pitchTo(st.y < 160 ? 0.22 : 0.02); // climb above plateau + mesa before turning
      input.roll = headTo(Math.atan2(riverX(st.z + 150) - st.x, 150));
      if (st.z > 420 && st.y > 158) { phase = 'turn'; climbed = true; log.push(`climbed to ${st.y.toFixed(0)} m, turning at z=${st.z.toFixed(0)}`); }
    } else if (phase === 'turn') {
      // Slow down first: a tight turn at 75 m/s would swing into the walls.
      input.throttleDown = st.speed > 46;
      input.pitch = pitchTo(0.0);
      // Hold full left bank until past -2.9 rad: the wrap in angDiff would
      // otherwise flip the turn east, straight onto the mesa.
      input.roll = st.heading > -2.9 ? 1 : headTo(-Math.PI);
      if (Math.abs(angDiff(-Math.PI, st.heading)) < 0.08) { phase = 'home'; turned = true; log.push(`heading home at t=${t.toFixed(0)}s, ${st.y.toFixed(0)} m`); }
    } else if (phase === 'home') {
      const distStrip = Math.abs(st.z - STRIPS.canyon.z);
      input.throttleDown = st.speed > 42;
      input.throttleUp = st.speed < 36;
      // Line up on the strip centreline for the last 400 m — the strip is
      // only 20 m wide and the river bends away from it.
      input.roll = distStrip < 400
        ? headTo(Math.atan2(-st.x, -150))
        : headTo(Math.atan2(riverX(st.z - 150) - st.x, -150));
      const wantY = clamp(distStrip * 0.15, 6, 120) + 3;
      const wantPitch = clamp((wantY - st.y) * 0.015, -0.18, 0.2); // -0.18 pitch sinks ~-7 m/s, tracks the slope
      input.pitch = pitchTo(distStrip < 200 && st.y < 15 ? -0.06 : wantPitch); // steady -5 m/s sink on final, only once low
      if (st.y < 12 && distStrip < 200) input.throttleDown = true;
      if (!st.onGround && st.y < 6) homing = true;
      if (st.onGround && homing) input.brake = true;
    }
    stepPlane(st, input, dt);
    if (st.landed && st.score > 0) { log.push(`landed at t=${t.toFixed(1)}s, score ${st.score}, fuel ${st.fuel.toFixed(0)}%`); break; }
  }
  console.log('Canyon Dawn Run — deterministic demo');
  console.log(`terrain: floor ${heightAt(0, 0).toFixed(1)} m, plateau ${heightAt(800, 800).toFixed(1)} m, mesa top ${heightAt(520, 640).toFixed(1)} m`);
  for (const l of log) console.log(' -', l);
  console.log(`final: crashed=${st.crashed} landed=${st.landed} y=${st.y.toFixed(1)} speed=${st.speed.toFixed(1)} fuel=${st.fuel.toFixed(1)} score=${st.score}`);
}
