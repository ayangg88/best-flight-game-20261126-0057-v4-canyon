// Canyon Dawn Run — screenshot mode.
// ?shot=takeoff|cruise|mesa|cockpit&seed=1 puts the plane in a staged,
// deterministic pose with the menu hidden, so headless renders capture a
// real frame of the game: aircraft in shot, lit dials, a ring or strip ahead.

import { STRIPS } from './config.js';
import { heightAt, riverX } from './flight.js';

// Mark the first n rings as already flown so the HUD counts agree.
function markFlown(game, n) {
  for (let i = 0; i < n && i < game.rings.length; i++) {
    const r = game.rings[i];
    r.done = true;
    r.mesh.material = r.mesh.material.clone();
    r.mesh.material.emissive.setHex(0x22cc66);
    r.mesh.material.color.setHex(0x66ff99);
  }
}

export function applyShot(game, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  let st = game.state;
  document.getElementById('menu').style.display = 'none';
  document.getElementById('pause').style.display = 'none';

  if (shot === 'takeoff') {
    // Rolling down the canyon strip, throttle open, dawn ahead.
    st.x = STRIPS.canyon.x; st.z = STRIPS.canyon.z + 60; st.y = STRIPS.canyon.y + 1.4;
    st.heading = STRIPS.canyon.heading; st.speed = 34; st.throttle = 1; st.onGround = true;
    st.fuel = 92; st.time = 14; st.score = 0;
    st.message = 'Rolling down the canyon strip — full throttle.';
    game.setCamera('chase');
  } else if (shot === 'cruise') {
    // Threading the slot canyon, next mail ring dead ahead.
    const ring = game.rings.find((r) => !r.done) || game.rings[0];
    const z = ring.z + 260;
    st.x = riverX(z); st.z = z; st.y = ring.y + 6;
    st.heading = 0; st.pitch = 0.02; st.speed = 58; st.throttle = 0.72;
    st.fuel = 71; st.time = 96; st.score = 1200; st.ringsHit = 3; st.onGround = false;
    markFlown(game, 3);
    st.message = 'Ring 4 of 8 — thread the amber gates.';
    game.setCamera('chase');
  } else if (shot === 'mesa') {
    // Final approach to the mesa-top strip, crosswind sock visible.
    game.loadMission('rescue');
    const s2 = game.state;
    s2.x = STRIPS.mesa.x - Math.sin(STRIPS.mesa.heading) * 220;
    s2.z = STRIPS.mesa.z - Math.cos(STRIPS.mesa.heading) * 220;
    s2.y = STRIPS.mesa.y + 42;
    s2.heading = STRIPS.mesa.heading; s2.pitch = -0.06; s2.speed = 46; s2.throttle = 0.45;
    s2.fuel = 52; s2.time = 205; s2.score = 0; s2.onGround = false;
    s2.message = 'Mesa strip ahead — crosswind from the right. Flare late.';
    game.setCamera('chase');
    st = s2;
  } else if (shot === 'cockpit') {
    // From the pilot's seat: nose, prop blur, canyon walls, lit dials.
    const z = -100;
    st.x = riverX(z); st.z = z; st.y = 52;
    st.heading = 0; st.pitch = 0.01; st.speed = 62; st.throttle = 0.78;
    st.fuel = 66; st.time = 121; st.score = 1800; st.ringsHit = 4; st.onGround = false;
    markFlown(game, 4);
    st.message = 'In the slot canyon — follow the river bend.';
    game.setCamera('cockpit');
  } else {
    return false;
  }
  game.state = st;
  game.paused = false;
  game.shotMode = true;
  return true;
}

export function shotReady() {
  window.__shotReady = true;
}
