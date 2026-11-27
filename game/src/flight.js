// Canyon Dawn Run — deterministic flight model + terrain height.
// Pure math, no rendering imports, so the same code can be graded in Node
// and flown in the browser. Seeded value noise keeps the canyon identical
// every run: same walls, same river bend, same mesa.

import { WORLD, STRIPS, PLANE } from './config.js';

// ---- seeded hashing -------------------------------------------------
function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263 + WORLD.seed * 974634) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}
function smooth(t) { return t * t * (3 - 2 * t); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }

export function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, smooth(fx)), lerp(c, d, smooth(fx)), smooth(fz));
}

// River centreline wanders down the canyon along z.
export function riverX(z) {
  return 120 * Math.sin(z * 0.0016) + 60 * Math.sin(z * 0.0007 + 2.0);
}

function stripBlend(x, z, s) {
  // Distance inside a rotated strip rectangle; 0 outside, 1 deep inside.
  const dx = x - s.x, dz = z - s.z;
  const c = Math.cos(-s.heading), sn = Math.sin(-s.heading);
  const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
  // lx is across-track (width), lz is along-track (length).
  const ax = Math.abs(lx) / (s.wid / 2), az = Math.abs(lz) / (s.len / 2);
  const d = Math.max(ax, az);
  return d >= 1.35 ? 0 : 1 - smooth(clamp((d - 0.8) / 0.55, 0, 1));
}

export function heightAt(x, z) {
  const d = Math.abs(x - riverX(z));
  const wall = smooth(clamp((d - WORLD.wallHalf) / (WORLD.wallOuter - WORLD.wallHalf), 0, 1));
  const rough = vnoise(x * 0.012, z * 0.012) * 0.65 + vnoise(x * 0.045, z * 0.045) * 0.35;
  let h = lerp(WORLD.canyonFloor + rough * 3, WORLD.plateau + rough * WORLD.plateauVar, wall);
  // Mesa: a flat disc with a cliff ring, standing proud of the plateau.
  const m = WORLD.mesa;
  const r = Math.hypot(x - m.x, z - m.z);
  const mesaMask = 1 - smooth(clamp((r - m.r) / m.cliff, 0, 1));
  h = lerp(h, m.top + vnoise(x * 0.02, z * 0.02) * 1.5, mesaMask);
  // Flatten the ground under both airstrips so landings are fair.
  for (const s of Object.values(STRIPS)) {
    const b = stripBlend(x, z, s);
    if (b > 0) h = lerp(h, s.y, b);
  }
  return h;
}

// Gusts: slow deterministic swell + a sharper band near dust devils.
export function windAt(x, z, t) {
  const base = 6 + 4 * Math.sin(t * 0.11) + 2.5 * Math.sin(t * 0.031 + 1.7);
  const gust = 5 * (vnoise(x * 0.004 + t * 0.05, z * 0.004) - 0.5) * 2;
  return { speed: Math.max(0, base + gust), dir: 0.6 + 0.25 * Math.sin(t * 0.05) };
}

export function dustDevilAt(t) {
  // Two devils wander the canyon floor; they shove the plane sideways.
  const out = [];
  for (let i = 0; i < 2; i++) {
    const z = -500 + ((t * (14 + i * 6) + i * 900) % 1600);
    out.push({ x: riverX(z) + (i === 0 ? 40 : -55), z, r: 26 + 8 * Math.sin(t * 0.4 + i), push: 16 });
  }
  return out;
}

// ---- plane state -----------------------------------------------------
export function freshState(missionId) {
  const s = STRIPS.canyon;
  return {
    mission: missionId,
    x: s.x, y: s.y + 1.4, z: s.z,
    heading: s.heading, pitch: 0, roll: 0,
    speed: 0, throttle: 0, fuel: 100,
    vspeed: 0, damage: 0, score: 0,
    ringsHit: 0, time: 0, bestTime: null,
    onGround: true, landed: false, crashed: false,
    message: 'Hold brakes, throttle up, and roll down the canyon strip.',
  };
}

// input: { pitch:-1..1, roll:-1..1, throttleUp, throttleDown, brake }
// Returns the mutated state (also the same object, for the loop).
export function stepPlane(st, input, dt) {
  if (st.crashed || st.landed) return st;
  st.time += dt;
  const w = windAt(st.x, st.z, st.time);

  if (input.throttleUp) st.throttle = clamp(st.throttle + dt * 0.7, 0, 1);
  if (input.throttleDown) st.throttle = clamp(st.throttle - dt * 0.7, 0, 1);
  if (input.brake) st.speed = Math.max(0, st.speed - dt * 22);

  // Bank -> turn. Pitch authority grows with airspeed.
  const authority = clamp(st.speed / PLANE.stallSpeed, 0.25, 1);
  st.roll = clamp(st.roll + input.roll * PLANE.rollRate * dt, -1.1, 1.1);
  st.roll *= Math.pow(0.35, dt); // wings level themselves when you let go
  st.heading += -st.roll * PLANE.turnRate * dt * (st.onGround ? 0.15 : 1);
  st.pitch = clamp(st.pitch + input.pitch * PLANE.pitchRate * authority * dt, -0.45, 0.5);
  st.pitch *= Math.pow(0.5, dt);

  // Thrust vs drag, then lift decides climb or sink.
  const thrust = st.throttle * PLANE.accel;
  const drag = PLANE.drag * st.speed * st.speed / PLANE.maxSpeed;
  st.speed = Math.max(0, st.speed + (thrust - drag) * dt);
  const flying = st.speed > PLANE.stallSpeed;
  if (flying) {
    st.vspeed = Math.sin(st.pitch) * st.speed * 0.9 + (st.throttle - 0.45) * PLANE.climbRate * 0.35;
  } else if (!st.onGround) {
    st.vspeed = -PLANE.sinkRate * (1 - st.speed / PLANE.stallSpeed) - 1.5;
  } else {
    st.vspeed = 0;
  }

  // Wind pushes the nose sideways; devils shove harder up close.
  const wx = Math.sin(w.dir) * w.speed, wz = Math.cos(w.dir) * w.speed;
  let px = Math.sin(st.heading), pz = Math.cos(st.heading);
  st.x += (px * st.speed + wx * 0.35) * dt;
  st.z += (pz * st.speed + wz * 0.35) * dt;
  st.y += st.vspeed * dt;
  for (const dv of dustDevilAt(st.time)) {
    const dd = Math.hypot(st.x - dv.x, st.z - dv.z);
    if (dd < dv.r * 2.2 && st.y < 90) {
      const f = (1 - dd / (dv.r * 2.2)) * dv.push * dt;
      st.x += ((st.x - dv.x) / (dd || 1)) * f;
      st.y += f * 0.35;
    }
  }

  // Fuel: burn with throttle, refuel parked on a strip.
  st.fuel -= st.throttle * PLANE.burnRate * dt * (st.onGround ? 0.25 : 1);
  if (st.fuel <= 0) { st.fuel = 0; st.throttle = 0; }
  const ground = heightAt(st.x, st.z);
  const nearStrip = Object.values(STRIPS).some((s) => stripBlend(st.x, st.z, s) > 0.55);
  if (st.onGround && nearStrip && st.speed < 2) st.fuel = Math.min(100, st.fuel + dt * 12);

  // Ground contact: landing, hard landing, or crash.
  if (st.y <= ground + 1.35) {
    st.y = ground + 1.35;
    const gentle = Math.abs(st.vspeed) < 6 && st.speed < 46 && Math.abs(st.pitch) < 0.25;
    if (!st.onGround) {
      if (nearStrip && gentle) {
        st.onGround = true; st.landed = true;
        st.score += 500;
        st.message = 'Wheels down — clean landing.';
      } else if (nearStrip && st.speed < 60) {
        st.damage += PLANE.damageOnHardLanding;
        st.onGround = true;
        st.message = st.damage >= 100 ? 'Airframe bent beyond repair.' : 'Hard landing! The gear took a beating.';
        if (st.damage >= 100) st.crashed = true;
      } else {
        st.crashed = true;
        st.damage = 100;
        st.message = 'Crashed into the canyon.';
      }
    } else {
      st.onGround = true;
    }
    st.vspeed = 0;
  } else if (st.y > ground + 2.2) {
    st.onGround = false;
  }

  // World edge: turn back, don't fall off the map.
  const lim = WORLD.size / 2 - 60;
  if (Math.abs(st.x) > lim || Math.abs(st.z) > lim) {
    st.heading += Math.PI * dt * 0.8;
    st.message = 'Turn back — you are leaving the canyon country.';
  }
  if (st.y > 420) { st.y = 420; st.vspeed = Math.min(0, st.vspeed); }
  return st;
}

export function ringHit(st, ring) {
  const dx = st.x - ring.x, dy = st.y - ring.y, dz = st.z - ring.z;
  return Math.hypot(dx, dy, dz) < ring.r + 2;
}
