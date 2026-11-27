// Canyon Dawn Run — the dawn canyon itself.
// Terrain is displaced from the same heightAt() the flight model uses, so
// what you see is exactly what you can hit. Red-rock walls, a ribbon
// river, two dirt strips, drifting dust devils and a low dawn sun.

import * as THREE from '../vendor/three.module.min.js';
import { WORLD, STRIPS, COLOURS } from './config.js';
import { heightAt, riverX, dustDevilAt } from './flight.js';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildWorld(scene) {
  // --- dawn light ------------------------------------------------------
  scene.fog = new THREE.Fog(COLOURS.fog, 260, 2600);
  const sun = new THREE.DirectionalLight(0xffc27d, 2.4);
  sun.position.set(900, 260, -1400); // low eastern sun, long shadows
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x8fa8d8, 0x8a4a28, 0.9));
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(90, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false })
  );
  sunDisc.position.set(1500, 190, -2400);
  sunDisc.lookAt(0, 60, 0);
  scene.add(sunDisc);

  // --- terrain ---------------------------------------------------------
  const SEG = 150, SIZE = WORLD.size;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  const cRock = new THREE.Color(COLOURS.rock);
  const cDark = new THREE.Color(COLOURS.rockDark);
  const cSand = new THREE.Color(COLOURS.sand);
  const cTop = new THREE.Color(0xc98a4e);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    // Band the rock by height: sand floor, red walls, dusty plateau.
    if (h < 8) tmp.copy(cSand);
    else if (h < 60) tmp.copy(cRock).lerp(cDark, (h / 60) * 0.5);
    else if (h < 130) tmp.copy(cRock).lerp(cTop, (h - 60) / 70);
    else tmp.copy(cTop);
    // Stripe the walls faintly, like sedimentary layers.
    const band = 0.92 + 0.08 * Math.sin(h * 0.55);
    colours[i * 3] = tmp.r * band; colours[i * 3 + 1] = tmp.g * band; colours[i * 3 + 2] = tmp.b * band;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  scene.add(terrain);

  // --- river ribbon ------------------------------------------------------
  const riverPts = [];
  for (let z = -2100; z <= 2100; z += 60) riverPts.push(new THREE.Vector3(riverX(z), WORLD.riverY, z));
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverGeo = new THREE.PlaneGeometry(30, 4200, 1, 120);
  riverGeo.rotateX(-Math.PI / 2);
  const rp = riverGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const z = rp.getZ(i);
    rp.setX(i, rp.getX(i) + riverX(z));
    rp.setY(i, WORLD.riverY);
  }
  riverGeo.computeVertexNormals();
  const river = new THREE.Mesh(riverGeo, new THREE.MeshStandardMaterial({
    color: COLOURS.river, roughness: 0.25, metalness: 0.35,
    emissive: 0x1d4a55, emissiveIntensity: 0.5, transparent: true, opacity: 0.92,
  }));
  scene.add(river);
  void riverCurve;

  // --- airstrips ---------------------------------------------------------
  const stripGroup = new THREE.Group();
  for (const s of Object.values(STRIPS)) {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(s.wid, s.len),
      new THREE.MeshStandardMaterial({ color: COLOURS.strip, roughness: 1 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = s.heading;
    pad.position.set(s.x, s.y + 0.15, s.z);
    stripGroup.add(pad);
    // Centreline dashes + edge lines.
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2ead8 });
    for (let d = -s.len / 2 + 18; d < s.len / 2 - 10; d += 36) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 14), lineMat);
      dash.rotation.x = -Math.PI / 2; dash.rotation.z = s.heading;
      const lx = s.x + Math.sin(s.heading) * d, lz = s.z + Math.cos(s.heading) * d;
      dash.position.set(lx, s.y + 0.3, lz);
      stripGroup.add(dash);
    }
    // Windsock on a pole at the strip threshold.
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 6),
      new THREE.MeshStandardMaterial({ color: 0xd8d2c4 }));
    const px = s.x + Math.cos(s.heading) * (s.wid / 2 + 8);
    const pz = s.z - Math.sin(s.heading) * (s.wid / 2 + 8);
    pole.position.set(px, s.y + 4.5, pz);
    stripGroup.add(pole);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xff5a2a, emissive: 0x881100, emissiveIntensity: 0.4 }));
    sock.rotation.z = Math.PI / 2;
    sock.position.set(px + 1.6, s.y + 8.6, pz);
    stripGroup.add(sock);
    stripGroup.userData.sock = sock;
  }
  scene.add(stripGroup);

  // --- scattered boulders ----------------------------------------------
  const rand = seededRand(777);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a4a26, roughness: 1 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 320);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let placed = 0, guard = 0;
  while (placed < 320 && guard++ < 4000) {
    const x = (rand() - 0.5) * (SIZE - 200), z = (rand() - 0.5) * (SIZE - 200);
    const nearStrip = Object.values(STRIPS).some((s) => Math.hypot(x - s.x, z - s.z) < s.len * 0.75);
    const inRiver = Math.abs(x - riverX(z)) < 26;
    if (nearStrip || inRiver) continue;
    const s = 2 + rand() * 9;
    e.set(rand() * 3, rand() * 3, rand() * 3); q.setFromEuler(e);
    v.set(x, heightAt(x, z) + s * 0.25, z); sc.set(s, s * 0.7, s);
    m4.compose(v, q, sc);
    rocks.setMatrixAt(placed++, m4);
  }
  rocks.count = placed;
  scene.add(rocks);

  // --- dust devils ---------------------------------------------------------
  const devils = [];
  for (let i = 0; i < 2; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(14, 70, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xd9a86c, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
    );
    scene.add(cone);
    devils.push(cone);
  }

  // --- dawn clouds: flat warm slabs high up -------------------------------
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffd9b0, transparent: true, opacity: 0.55, fog: false });
  const clouds = [];
  const crand = seededRand(4242);
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(60 + crand() * 90, 10, 8), cloudMat);
    c.scale.y = 0.22;
    c.position.set((crand() - 0.5) * 3600, 320 + crand() * 120, (crand() - 0.5) * 3600);
    scene.add(c); clouds.push(c);
  }

  return {
    update(t) {
      const dvs = dustDevilAt(t);
      dvs.forEach((d, i) => {
        devils[i].position.set(d.x, heightAt(d.x, d.z) + 35, d.z);
        devils[i].rotation.y += 0.06;
        devils[i].scale.set(1 + 0.15 * Math.sin(t + i * 2), 1, 1 + 0.15 * Math.cos(t + i * 2));
      });
      const sock = stripGroup.userData.sock;
      if (sock) sock.rotation.y = 0.6 + 0.2 * Math.sin(t * 0.5);
    },
  };
}

// Rings for a mission: a chain of glowing gates down the canyon.
export function buildRings(scene, mission, seedOff) {
  const group = new THREE.Group();
  const rings = [];
  const rand = seededRand(900 + seedOff);
  if (mission.rings > 0) {
    for (let i = 0; i < mission.rings; i++) {
      const z = -900 + i * (1800 / Math.max(1, mission.rings - 1));
      const x = riverX(z) + (rand() - 0.5) * 90;
      const y = 34 + rand() * 42;
      const r = 16;
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(r, 1.6, 10, 28),
        new THREE.MeshStandardMaterial({ color: COLOURS.ring, emissive: 0xaa7700, emissiveIntensity: 0.9, roughness: 0.4 })
      );
      torus.position.set(x, y, z);
      torus.rotation.y = 0; // gate faces along the canyon (z)
      group.add(torus);
      // A small beacon light on top so the next gate reads from far away.
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe08a }));
      beacon.position.set(x, y + r + 3, z);
      group.add(beacon);
      rings.push({ x, y, z, r, mesh: torus, done: false });
    }
  }
  scene.add(group);
  return { group, rings };
}
