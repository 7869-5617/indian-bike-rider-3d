import * as THREE from 'three';
import { BikeSpec } from './types';

export interface RiderErgonomics {
  seatY: number;
  seatZ: number;
  gripX: number;
  gripY: number;
  gripZ: number;
  pegX: number;
  pegY: number;
  pegZ: number;
  torsoCrouchAngle: number;
}

export interface RiderRig {
  group: THREE.Group;
  headGroup: THREE.Group;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();

function addLimbSegment(
  parent: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusTop: number,
  radiusBottom: number,
  material: THREE.Material
): THREE.Mesh {
  _dir.subVectors(end, start);
  const length = Math.max(_dir.length(), 0.001);
  _dir.divideScalar(length);

  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 12);
  const mesh = new THREE.Mesh(geo, material);

  _mid.addVectors(start, end).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  mesh.quaternion.setFromUnitVectors(_up, _dir);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addJointSphere(
  parent: THREE.Object3D,
  pos: THREE.Vector3,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), material);
  mesh.position.copy(pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createSportbikeRider(
  spec: BikeSpec,
  ergo: RiderErgonomics
): RiderRig {
  const group = new THREE.Group();
  group.name = 'sportbike_rider';

  const isDucati = spec.id === 'ducati-sf-v4';
  const accentColor = new THREE.Color(spec.accentHex);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.56,
    metalness: 0.14,
  });
  const jacketAccentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.36,
    metalness: 0.22,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.72,
    metalness: 0.08,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x0f1117,
    roughness: 0.35,
    metalness: 0.42,
  });
  const gloveBootMat = new THREE.MeshStandardMaterial({
    color: 0x111319,
    roughness: 0.44,
    metalness: 0.2,
  });
  const helmetShellMat = new THREE.MeshPhysicalMaterial({
    color: isDucati ? 0xf8fafc : 0x181b24,
    roughness: 0.14,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x090f1c,
    roughness: 0.06,
    metalness: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  // --- PELVIS & SEAT CONTACT ---
  const hipCenterY = ergo.seatY + 0.072;
  const hipCenterZ = ergo.seatZ;

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), pantsMat);
  pelvis.scale.set(1.18, 0.74, 1.05);
  pelvis.position.set(0, hipCenterY, hipCenterZ);
  pelvis.castShadow = true;
  group.add(pelvis);

  // --- LEGS & RACING BOOTS (GRIPPING OUTSIDE TANK, FEET ON PEGS) ---
  for (const side of [-1, 1] as const) {
    const hip = new THREE.Vector3(side * 0.115, hipCenterY + 0.01, hipCenterZ - 0.02);
    const knee = new THREE.Vector3(side * 0.238, ergo.seatY - 0.19, hipCenterZ - 0.26);
    const ankle = new THREE.Vector3(side * ergo.pegX, ergo.pegY, ergo.pegZ);

    addJointSphere(group, hip, 0.074, pantsMat);
    addLimbSegment(group, hip, knee, 0.078, 0.062, pantsMat);

    // Knee joint + racing knee slider puck
    addJointSphere(group, knee, 0.062, pantsMat);
    const kneeSlider = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.085, 0.075), jacketAccentMat);
    kneeSlider.position.set(knee.x + side * 0.046, knee.y - 0.01, knee.z - 0.01);
    kneeSlider.rotation.y = side * -0.18;
    group.add(kneeSlider);

    addLimbSegment(group, knee, ankle, 0.06, 0.045, pantsMat);
    addJointSphere(group, ankle, 0.046, gloveBootMat);

    // Racing boot resting cleanly on rearset peg
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.072, 0.21), gloveBootMat);
    boot.position.set(ankle.x, ankle.y - 0.03, ankle.z - 0.045);
    boot.rotation.x = 0.24;
    boot.castShadow = true;
    group.add(boot);

    const toeSlider = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.032, 0.055), jacketAccentMat);
    toeSlider.position.set(ankle.x, ankle.y - 0.058, ankle.z - 0.135);
    group.add(toeSlider);
  }

  // --- TORSO / ARMORED RIDING JACKET ---
  const spineBase = new THREE.Vector3(0, hipCenterY + 0.03, hipCenterZ - 0.01);
  const torsoLen = 0.43;
  // Negative pitch angle tilts spine forward toward -Z handlebars
  const sinC = Math.sin(ergo.torsoCrouchAngle);
  const cosC = Math.cos(ergo.torsoCrouchAngle);

  const spineTop = new THREE.Vector3(
    0,
    spineBase.y + cosC * torsoLen,
    spineBase.z - sinC * torsoLen
  );
  const torsoMid = new THREE.Vector3().addVectors(spineBase, spineTop).multiplyScalar(0.5);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.copy(torsoMid);
  torsoGroup.rotation.x = -ergo.torsoCrouchAngle;
  group.add(torsoGroup);

  // Waist & sculpted chest torso
  const torsoCore = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.132, 0.24, 6, 14),
    jacketMat
  );
  torsoCore.scale.set(1.26, 1.0, 0.84);
  torsoCore.castShadow = true;
  torsoCore.receiveShadow = true;
  torsoGroup.add(torsoCore);

  // Chest/rib accent stripes (sport riding jacket paneling)
  for (const side of [-1, 1] as const) {
    const chestPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.22, 0.04),
      jacketAccentMat
    );
    chestPanel.position.set(side * 0.125, 0.04, -0.095);
    chestPanel.rotation.y = side * -0.35;
    torsoGroup.add(chestPanel);
  }

  // Aerodynamic back speed hump on racing jacket (distinctive rear chase-cam read)
  const speedHump = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.068, 0.17, 6, 12),
    jacketAccentMat
  );
  speedHump.scale.set(1.12, 1.0, 0.72);
  speedHump.position.set(0, 0.06, 0.115);
  speedHump.castShadow = true;
  torsoGroup.add(speedHump);

  const backSpineTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.025), armorMat);
  backSpineTrim.position.set(0, -0.02, 0.118);
  torsoGroup.add(backSpineTrim);

  // Collar ring
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.082, 0.06, 14),
    armorMat
  );
  collar.position.set(0, torsoLen * 0.5 + 0.015, 0);
  torsoGroup.add(collar);

  // --- ARMS & GLOVED HANDS LOCKED TO HANDLEBAR GRIPS ---
  for (const side of [-1, 1] as const) {
    const shoulder = new THREE.Vector3(
      side * 0.195,
      spineTop.y - 0.035,
      spineTop.z + 0.025
    );
    const grip = new THREE.Vector3(side * ergo.gripX, ergo.gripY, ergo.gripZ);

    // Natural outward + rearward sportbike elbow bend
    const elbow = new THREE.Vector3()
      .addVectors(shoulder, grip)
      .multiplyScalar(0.5);
    elbow.x += side * 0.088;
    elbow.y -= 0.055;
    elbow.z += 0.085;

    // Armored shoulder cup + stripe
    addJointSphere(group, shoulder, 0.062, armorMat);
    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 10, 10),
      jacketAccentMat
    );
    shoulderCap.position.set(shoulder.x + side * 0.014, shoulder.y + 0.01, shoulder.z);
    group.add(shoulderCap);

    // Upper arm
    addLimbSegment(group, shoulder, elbow, 0.052, 0.044, jacketMat);

    // Elbow & elbow armor pad
    addJointSphere(group, elbow, 0.044, armorMat);

    // Forearm (jacket sleeve into gauntlet glove)
    addLimbSegment(group, elbow, grip, 0.043, 0.035, jacketMat);

    // Racing glove gripping the handlebar grip cleanly
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), gloveBootMat);
    glove.scale.set(1.25, 0.84, 1.02);
    glove.position.set(grip.x, grip.y + 0.01, grip.z);
    glove.castShadow = true;
    group.add(glove);

    const knuckleGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.022, 0.04),
      jacketAccentMat
    );
    knuckleGuard.position.set(grip.x, grip.y + 0.036, grip.z - 0.008);
    group.add(knuckleGuard);
  }

  // --- FULL-FACE RACING HELMET ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, spineTop.y + 0.115, spineTop.z - 0.02);
  group.add(headGroup);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.056, 0.09, 12),
    armorMat
  );
  neck.position.set(0, -0.055, 0.01);
  headGroup.add(neck);

  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 20, 16),
    helmetShellMat
  );
  helmetShell.scale.set(0.92, 1.02, 1.14);
  helmetShell.position.set(0, 0.02, 0);
  helmetShell.castShadow = true;
  headGroup.add(helmetShell);

  // Chin guard extending toward -Z
  const chinGuard = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.072, 0.09),
    helmetShellMat
  );
  chinGuard.position.set(0, -0.032, -0.105);
  headGroup.add(chinGuard);

  // Racing center crown stripe (bike accent color)
  const crownStripe = new THREE.Mesh(
    new THREE.SphereGeometry(0.134, 16, 12, Math.PI * 0.42, Math.PI * 0.16, 0.12, Math.PI * 0.72),
    jacketAccentMat
  );
  crownStripe.scale.set(0.92, 1.02, 1.14);
  crownStripe.rotation.y = Math.PI / 2;
  crownStripe.position.set(0, 0.022, 0);
  headGroup.add(crownStripe);

  // Smoked tinted racing visor across the -Z front face
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.129, 0.129, 0.078, 20, 1, false, Math.PI * 0.62, Math.PI * 0.76),
    visorMat
  );
  visor.position.set(0, 0.024, -0.024);
  visor.rotation.x = 0.08;
  headGroup.add(visor);

  // Rear aerodynamic helmet spoiler (sharp silhouette from chase camera)
  const helmetSpoiler = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.035, 0.085),
    jacketAccentMat
  );
  helmetSpoiler.position.set(0, 0.068, 0.13);
  helmetSpoiler.rotation.x = -0.35;
  headGroup.add(helmetSpoiler);

  return { group, headGroup };
}
