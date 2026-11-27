// Canyon Dawn Run — the bush plane, built from primitives.
// A high-wing taildragger in dawn orange and cream: it should read as a
// working mail plane, not a toy — struts, prop, gear, and a lit panel glow.

import * as THREE from '../vendor/three.module.min.js';
import { COLOURS } from './config.js';

export function buildPlane() {
  const g = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: COLOURS.planeBody, roughness: 0.55, metalness: 0.25 });
  const cream = new THREE.MeshStandardMaterial({ color: COLOURS.planeCream, roughness: 0.6, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: 0.7, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4e0, roughness: 0.15, metalness: 0.6 });

  // Fuselage: a tapered body, nose forward (-z is forward in our rig).
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 4.6, 12), orange);
  body.rotation.x = Math.PI / 2; body.position.z = 0.2; g.add(body);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.9, 12), cream);
  nose.rotation.x = Math.PI / 2; nose.position.z = -2.35; g.add(nose);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.1, 1.6, 10), orange);
  tail.rotation.x = Math.PI / 2; tail.position.z = 3.2; g.add(tail);

  // Cabin glass + roof.
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 1.5), glass);
  cabin.position.set(0, 0.55, -0.5); g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 1.6), cream);
  roof.position.set(0, 0.92, -0.5); g.add(roof);

  // High wing with slight dihedral, cream tips, orange centre.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 1.5), orange);
  wing.position.set(0, 1.0, -0.4); wing.rotation.z = 0.04; g.add(wing);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 1.5), cream);
    tip.position.set(s * 3.9, 1.0 + s * 0.14, -0.4); tip.rotation.z = 0.04; g.add(tip);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), dark);
    strut.position.set(s * 1.9, 0.35, -0.4); strut.rotation.z = s * 0.5; g.add(strut);
  }

  // Tail feathers.
  const hstab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.1, 0.9), cream);
  hstab.position.set(0, 0.35, 3.8); g.add(hstab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 1.0), orange);
  fin.position.set(0, 0.8, 3.8); g.add(fin);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 1.02), cream);
  stripe.position.set(0, 1.0, 3.8); g.add(stripe);

  // Prop: spinner + two blades, spun in the loop.
  const prop = new THREE.Group();
  prop.position.z = -2.95;
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 10), cream);
  spinner.rotation.x = -Math.PI / 2; prop.add(spinner);
  for (const a of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.06), dark);
    blade.rotation.z = a; prop.add(blade);
  }
  g.add(prop);

  // Taildragger gear: two mains + tail wheel, with a little bounce spring look.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), dark);
    leg.position.set(s * 0.7, -0.75, -0.9); leg.rotation.z = s * 0.35; g.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14), dark);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(s * 0.95, -1.25, -0.9); g.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10), cream);
    hub.rotation.z = Math.PI / 2; hub.position.set(s * 0.95, -1.25, -0.9); g.add(hub);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), dark);
  tailWheel.rotation.z = Math.PI / 2; tailWheel.position.set(0, -0.55, 3.6); g.add(tailWheel);

  // Navigation lights: red left, green right, white tail.
  const navMat = (c) => new THREE.MeshBasicMaterial({ color: c });
  const nl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), navMat(0xff2222));
  nl.position.set(-4.6, 1.0, -0.4); g.add(nl);
  const nr = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), navMat(0x22ff66));
  nr.position.set(4.6, 1.0, -0.4); g.add(nr);

  g.userData.prop = prop;
  return g;
}

export function posePlane(group, st) {
  group.position.set(st.x, st.y, st.z);
  group.rotation.set(0, 0, 0);
  group.rotateY(st.heading + Math.PI); // model nose faces -z; heading 0 = +z
  group.rotateX(-st.pitch);
  group.rotateZ(st.roll);
  const prop = group.userData.prop;
  if (prop) prop.rotation.z += 0.35 + st.throttle * 1.4;
}
