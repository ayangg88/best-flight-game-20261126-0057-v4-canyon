// Canyon Dawn Run — game loop, missions, cameras, menus.
// Wires the pure flight model to the Three.js scene: one frame = poll
// input, step the model, move the plane and camera, refresh the HUD.

import * as THREE from '../vendor/three.module.min.js';
import { WORLD, STRIPS, MISSIONS, COLOURS } from './config.js';
import { freshState, stepPlane, ringHit, heightAt, windAt, riverX } from './flight.js';
import { buildPlane, posePlane } from './plane.js';
import { buildWorld, buildRings } from './world.js';
import { buildHud, updateHud } from './hud.js';
import { buildAudio } from './audio.js';
import { buildInput } from './input.js';
import { applyShot, shotReady } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcf8a5e);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 6000);

const world = buildWorld(scene);
const plane = buildPlane();
scene.add(plane);
const audio = buildAudio();
const input = buildInput();
const hud = buildHud();

const game = {
  state: freshState('mail'),
  mission: MISSIONS.mail,
  rings: [],
  ringGroup: null,
  cameraMode: 'chase',
  paused: false,
  shotMode: false,
  over: false,
  setCamera(mode) { this.cameraMode = mode; },
  loadMission,
};

function loadMission(id) {
  if (game.ringGroup) { scene.remove(game.ringGroup); game.ringGroup = null; }
  game.mission = MISSIONS[id];
  game.state = freshState(id);
  const built = buildRings(scene, game.mission, id === 'mail' ? 0 : id === 'rescue' ? 1 : 2);
  game.ringGroup = built.group;
  game.rings = built.rings;
  game.over = false;
  game.paused = false;
  game.cameraMode = 'chase';
  document.getElementById('menu').style.display = 'none';
  document.getElementById('pause').style.display = 'none';
  document.getElementById('end').style.display = 'none';
  try {
    const best = localStorage.getItem('canyon-best-' + id);
    if (best) game.state.bestTime = parseFloat(best);
  } catch (e) { /* private mode: no best time, no problem */ }
}

// --- menus ---------------------------------------------------------------
const menuEl = document.getElementById('menu');
menuEl.innerHTML = `
  <h1>CANYON DAWN RUN</h1>
  <p class="sub">Dawn over the red-rock canyon. Fly the mail, save the hiker, beat the clock.</p>
  <div class="cards">
    ${Object.values(MISSIONS).map((m) => `
      <button class="card" data-mission="${m.id}">
        <b>${m.name}</b><span>${m.blurb}</span>
        <i>${m.rings ? m.rings + ' rings' : 'Precision landing'} · ${Math.floor(m.timeLimit / 60)}:${String(m.timeLimit % 60).padStart(2, '0')} limit</i>
      </button>`).join('')}
  </div>
  <p class="keys">↑ ↓ pitch &nbsp;·&nbsp; ← → bank &nbsp;·&nbsp; SHIFT throttle up &nbsp;·&nbsp; CTRL throttle down &nbsp;·&nbsp; B brake &nbsp;·&nbsp; C camera &nbsp;·&nbsp; P pause &nbsp;·&nbsp; R restart</p>
  <p class="keys dim">Land gently on a strip to refuel. Fly through amber rings. Mind the dust devils — they shove.</p>`;
menuEl.querySelectorAll('.card').forEach((b) => b.addEventListener('click', () => {
  audio.ensure(); audio.click(); loadMission(b.dataset.mission);
}));

function showEnd(title, body) {
  game.over = true;
  const end = document.getElementById('end');
  end.innerHTML = `<h2>${title}</h2><p>${body}</p>
    <p class="keys">Score ${game.state.score} · Time ${Math.floor(game.state.time)}s · Rings ${game.state.ringsHit}/${game.mission.rings}</p>
    <button id="again">Fly again</button> <button id="menu-btn">Missions</button>`;
  end.style.display = 'block';
  document.getElementById('again').addEventListener('click', () => loadMission(game.mission.id));
  document.getElementById('menu-btn').addEventListener('click', () => {
    end.style.display = 'none'; menuEl.style.display = 'block';
  });
}

function finishMission() {
  const st = game.state;
  const bestKey = 'canyon-best-' + game.mission.id;
  let bestLine = '';
  try {
    const prev = parseFloat(localStorage.getItem(bestKey) || 'Infinity');
    if (st.time < prev) { localStorage.setItem(bestKey, String(st.time)); bestLine = ' New best time!'; }
    else bestLine = ` Best: ${Math.floor(prev)}s.`;
  } catch (e) { /* ignore */ }
  showEnd('Mission complete', `You finished ${game.mission.name} in ${Math.floor(st.time)} seconds.${bestLine}`);
}

// --- camera ----------------------------------------------------------------
const camPos = new THREE.Vector3();
function updateCamera(dt) {
  const st = game.state;
  const fwd = new THREE.Vector3(Math.sin(st.heading), 0, Math.cos(st.heading));
  const up = new THREE.Vector3(0, 1, 0);
  if (game.cameraMode === 'cockpit') {
    // Just ahead of the wing's leading edge and a hair above the cowling:
    // the wing and roof sit behind the lens, the nose and prop read at the
    // bottom of the frame, canyon ahead.
    const eye = new THREE.Vector3(st.x, st.y + 0.65, st.z).addScaledVector(fwd, 1.2);
    camera.position.copy(eye);
    const look = new THREE.Vector3(st.x, st.y + Math.sin(st.pitch) * 8, st.z).addScaledVector(fwd, 60);
    camera.up.set(Math.sin(st.roll) * -0.4, 1, 0);
    camera.lookAt(look);
    camera.fov = 72;
  } else {
    const back = 13 + st.speed * 0.05;
    const target = new THREE.Vector3(st.x, st.y + 1.5, st.z)
      .addScaledVector(fwd, -back).add(new THREE.Vector3(0, 4.5 + st.speed * 0.02, 0));
    camPos.lerp(target, 1 - Math.pow(0.0001, dt));
    camera.position.copy(camPos);
    const look = new THREE.Vector3(st.x, st.y + 1, st.z).addScaledVector(fwd, 18);
    camera.up.copy(up);
    camera.lookAt(look);
    camera.fov = 62;
  }
  camera.updateProjectionMatrix();
}

// --- main loop ---------------------------------------------------------------
let last = performance.now();
let shotFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const st = game.state;

  if (!game.paused && !game.over && menuEl.style.display !== 'block') {
    const inp = input.poll();
    const wasFlying = !st.onGround;
    stepPlane(st, inp, dt);
    if (!st.onGround) { st._finishChecked = false; st.landed = false; }
    // Ring collection.
    for (const r of game.rings) {
      if (!r.done && ringHit(st, r)) {
        r.done = true; st.ringsHit++; st.score += 250;
        st.message = `Ring ${st.ringsHit} of ${game.mission.rings} — nice line!`;
        r.mesh.material = r.mesh.material.clone();
        r.mesh.material.emissive.setHex(0x22cc66);
        r.mesh.material.color.setHex(0x66ff99);
        audio.ring();
      }
    }
    // Landing / crash sounds and mission completion.
    if (st.landed && wasFlying) { audio.land(); }
    if (st.crashed && !st._crashPlayed) { st._crashPlayed = true; audio.crash(); showEnd('Crashed', st.message + ' The canyon keeps what it catches.'); }
    if (st.landed && !st._finishChecked) {
      st._finishChecked = true;
      const done = game.mission.rings === 0
        ? Math.hypot(st.x - STRIPS.mesa.x, st.z - STRIPS.mesa.z) < STRIPS.mesa.len
        : st.ringsHit >= game.mission.rings;
      if (done) { st.score += 1000; finishMission(); }
      else { st.message = game.mission.rings > 0 ? 'Landed — but rings remain. Take off and finish the run.' : 'Wrong strip! The rescue is on the mesa top.'; }
    }
    if (st.time > game.mission.timeLimit && !game.over) {
      showEnd('Out of time', `The dawn window closed at ${Math.floor(game.mission.timeLimit)}s. The canyon is still there tomorrow.`);
    }
    if (st.fuel <= 0 && st.onGround && st.speed < 1 && !game.over) {
      st.message = 'Out of fuel — refuelling on the strip…';
    }
    audio.update(st);
  }

  // Keys that work even when paused.
  if (input.pressed('c') && !game._cToggle) { game._cToggle = true; game.cameraMode = game.cameraMode === 'chase' ? 'cockpit' : 'chase'; }
  if (!input.pressed('c')) game._cToggle = false;
  if (input.pressed('p') && !game._pToggle) { game._pToggle = true; game.paused = !game.paused; document.getElementById('pause').style.display = game.paused ? 'block' : 'none'; }
  if (!input.pressed('p')) game._pToggle = false;
  if (input.pressed('r') && !game._rToggle) { game._rToggle = true; loadMission(game.mission.id); }
  if (!input.pressed('r')) game._rToggle = false;

  world.update(st.time);
  posePlane(plane, st);
  updateCamera(dt);
  const wind = windAt(st.x, st.z, st.time);
  const ringsLeft = game.rings.filter((r) => !r.done).length;
  updateHud(hud, st, game.mission, wind, ringsLeft);
  renderer.render(scene, camera);

  if (game.shotMode && ++shotFrames === 3) shotReady();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
addEventListener('pointerdown', () => audio.ensure(), { once: true });
addEventListener('keydown', () => audio.ensure(), { once: true });

// Boot: menu up, mail mission staged behind it; screenshot mode skips the menu.
loadMission('mail');
menuEl.style.display = 'block';
if (applyShot(game, params)) {
  menuEl.style.display = 'none';
}
requestAnimationFrame(frame);
void seed; void riverX; void heightAt; void WORLD; void COLOURS;
