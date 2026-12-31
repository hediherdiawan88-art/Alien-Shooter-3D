import * as THREE from 'three';
import { getWeapon } from './data';
import { readyVehicle, upgradeVehicleWhenReady } from './vehicleAssets';
import { readyEnvironment, upgradeEnvironmentWhenReady, upgradeWarehouseWalls } from './environmentAssets';
import { upgradeWeaponVisual, disposeWeaponVisual } from './weaponAssets';
import type { BreakableKind, EnemyKind, OperativeDef, WeaponId } from './types';

export interface OperativeRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  flashlightMount: THREE.Object3D;
  shieldShell: THREE.Mesh;
  currentWeaponId: WeaponId;
  gunMesh: THREE.Group;
  recoilOffset: number;
  setWeapon: (weaponId: WeaponId) => void;
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  legs: THREE.Group[];
  coreMesh: THREE.Mesh | null;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
  hitScale: number;
}

export function buildWeaponMesh(weaponId: WeaponId): {
  group: THREE.Group;
  muzzleOffset: THREE.Vector3;
} {
  const group = new THREE.Group();
  const def = getWeapon(weaponId);
  const finish = (muzzleOffset: THREE.Vector3) => {
    upgradeWeaponVisual(group, weaponId, muzzleOffset);
    return { group, muzzleOffset };
  };

  const gunMetal = new THREE.MeshStandardMaterial({
    color: '#2c3138',
    roughness: 0.35,
    metalness: 0.85,
  });
  const darkPolymer = new THREE.MeshStandardMaterial({
    color: '#191d22',
    roughness: 0.78,
    metalness: 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    roughness: 0.35,
    metalness: 0.65,
    emissive: new THREE.Color(def.accentColor),
    emissiveIntensity: weaponId === 'plasma' ? 1.8 : 0.25,
  });

  if (weaponId === 'rifle') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.75), darkPolymer);
    body.position.set(0, 0, 0.2);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.65), gunMetal);
    upper.position.set(0, 0.11, 0.22);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.55, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.8);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.14), darkPolymer);
    mag.position.set(0, -0.16, 0.34);
    mag.rotation.x = 0.22;
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.22), accentMat);
    scope.position.set(0, 0.18, 0.16);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.28), darkPolymer);
    stock.position.set(0, -0.02, -0.26);
    group.add(body, upper, barrel, mag, scope, stock);
    return finish(new THREE.Vector3(0, 0.05, 1.12));
  }

  if (weaponId === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.62), darkPolymer);
    body.position.set(0, 0, 0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.66);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.6, 8), gunMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.04, 0.6);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.26), accentMat);
    pump.position.set(0, -0.04, 0.56);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.5), gunMetal);
    shield.position.set(0, 0.12, 0.62);
    group.add(body, barrel, tube, pump, shield);
    return finish(new THREE.Vector3(0, 0.06, 1.06));
  }

  if (weaponId === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.48), darkPolymer);
    body.position.set(0, 0, 0.16);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.28, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.5);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.1), gunMetal);
    mag.position.set(0, -0.18, 0.22);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.32), accentMat);
    rail.position.set(0, 0.11, 0.2);
    // Secondary offhand compact SMG visual offset
    const offBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.42), darkPolymer);
    offBody.position.set(-0.66, -0.02, 0.12);
    const offBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.24, 8), gunMetal);
    offBarrel.rotation.x = Math.PI / 2;
    offBarrel.position.set(-0.66, 0.0, 0.42);
    group.add(body, barrel, mag, rail, offBody, offBarrel);
    return finish(new THREE.Vector3(0, 0.03, 0.68));
  }

  if (weaponId === 'plasma') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.72), gunMetal);
    body.position.set(0, 0.02, 0.24);
    const cowling = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.56), darkPolymer);
    cowling.position.set(0, 0.14, 0.44);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.68, 12),
      new THREE.MeshStandardMaterial({
        color: '#7dd3fc',
        emissive: '#38bdf8',
        emissiveIntensity: 2.6,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.04, 0.62);
    const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 16), gunMetal);
    coil1.position.set(0, 0.04, 0.54);
    const coil2 = coil1.clone();
    coil2.position.set(0, 0.04, 0.74);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.18, 10), gunMetal);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.04, 0.96);
    group.add(body, cowling, core, coil1, coil2, nozzle);
    return finish(new THREE.Vector3(0, 0.04, 1.08));
  }

  // Minigun Vulcan
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.58), darkPolymer);
  housing.position.set(0, -0.02, 0.2);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 12), accentMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(-0.22, -0.14, 0.22);
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, 0.02, 0.78);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.88, 6), gunMetal);
    b.rotation.x = Math.PI / 2;
    b.position.set(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0);
    barrelGroup.add(b);
  }
  const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), darkPolymer);
  clamp.rotation.x = Math.PI / 2;
  clamp.position.set(0, 0.02, 1.05);
  group.add(housing, drum, barrelGroup, clamp);
  group.userData.rotaryBarrels = barrelGroup;
  return finish(new THREE.Vector3(0, 0.02, 1.25));
}

export function buildOperativeModel(op: OperativeDef, initialWeapon: WeaponId): OperativeRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: op.colors.primary,
    roughness: 0.48,
    metalness: 0.35,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: op.colors.secondary,
    roughness: 0.75,
    metalness: 0.2,
  });
  const armorMetalMat = new THREE.MeshStandardMaterial({
    color: '#323840',
    roughness: 0.32,
    metalness: 0.82,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: op.colors.visor,
    emissive: new THREE.Color(op.colors.visor),
    emissiveIntensity: 2.2,
    roughness: 0.12,
    metalness: 0.9,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: op.colors.accent,
    roughness: 0.4,
    metalness: 0.55,
  });

  const scaleBulk = op.id === 'juggernaut' ? 1.18 : op.id === 'specter' ? 0.92 : 1.0;

  // Legs (pivot at hip height y = 0.88)
  const makeLeg = (xSign: number) => {
    const leg = new THREE.Group();
    leg.position.set(xSign * 0.22 * scaleBulk, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scaleBulk, 0.44, 0.26 * scaleBulk), secondaryMat);
    thigh.position.set(0, -0.22, 0);
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.26 * scaleBulk, 0.14, 0.16), armorMetalMat);
    knee.position.set(0, -0.44, 0.1);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.22 * scaleBulk, 0.38, 0.25 * scaleBulk), primaryMat);
    shin.position.set(0, -0.62, -0.01);
    shin.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scaleBulk, 0.16, 0.38), secondaryMat);
    boot.position.set(0, -0.8, 0.06);
    boot.castShadow = true;
    leg.add(thigh, knee, shin, boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Pelvis & torso
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scaleBulk, 0.22, 0.38 * scaleBulk), secondaryMat);
  pelvis.position.set(0, 0.95, 0);
  pelvis.castShadow = true;
  body.add(pelvis);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76 * scaleBulk, 0.68, 0.46 * scaleBulk), primaryMat);
  torso.position.set(0, 1.38, 0);
  torso.castShadow = true;
  body.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.66 * scaleBulk, 0.46, 0.14), armorMetalMat);
  chestPlate.position.set(0, 1.44, 0.22 * scaleBulk);
  chestPlate.castShadow = true;
  body.add(chestPlate);

  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.42 * scaleBulk, 0.08, 0.06), accentMat);
  chestTrim.position.set(0, 1.56, 0.3 * scaleBulk);
  body.add(chestTrim);

  // Tactical backpack + glowing battery strip
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5 * scaleBulk, 0.52, 0.28), armorMetalMat);
  pack.position.set(0, 1.42, -0.32 * scaleBulk);
  pack.castShadow = true;
  const packLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.08, 0.05),
    new THREE.MeshStandardMaterial({
      color: op.colors.visor,
      emissive: new THREE.Color(op.colors.visor),
      emissiveIntensity: 1.9,
      roughness: 0.2,
    })
  );
  packLight.position.set(0, 1.52, -0.47 * scaleBulk);
  body.add(pack, packLight);

  // Pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.28 * scaleBulk, 0.28, 0.42 * scaleBulk);
  const leftPauldron = new THREE.Mesh(pauldronGeo, armorMetalMat);
  leftPauldron.position.set(-0.5 * scaleBulk, 1.62, 0);
  leftPauldron.rotation.z = 0.28;
  leftPauldron.castShadow = true;
  const rightPauldron = new THREE.Mesh(pauldronGeo, armorMetalMat);
  rightPauldron.position.set(0.5 * scaleBulk, 1.62, 0);
  rightPauldron.rotation.z = -0.28;
  rightPauldron.castShadow = true;
  body.add(leftPauldron, rightPauldron);

  // Arms aiming forward
  const armGeo = new THREE.BoxGeometry(0.19 * scaleBulk, 0.2, 0.52);
  const leftArm = new THREE.Mesh(armGeo, primaryMat);
  leftArm.position.set(-0.34 * scaleBulk, 1.32, 0.28);
  leftArm.rotation.y = 0.48;
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(armGeo, primaryMat);
  rightArm.position.set(0.42 * scaleBulk, 1.32, 0.26);
  rightArm.castShadow = true;
  body.add(leftArm, rightArm);

  // Helmet & glowing visor
  const head = new THREE.Group();
  head.position.set(0, 1.92, 0.02);
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.44), primaryMat);
  helm.castShadow = true;
  const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.48), armorMetalMat);
  helmCrest.position.set(0, 0.2, -0.02);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.12), visorMat);
  visor.position.set(0, 0.02, 0.2);
  head.add(helm, helmCrest, visor);
  body.add(head);

  // Shoulder flashlight housing
  const flashlightMount = new THREE.Object3D();
  flashlightMount.position.set(-0.42 * scaleBulk, 1.72, 0.26);
  const lampMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 8), armorMetalMat);
  lampMesh.rotation.x = Math.PI / 2;
  const lampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.05, 8),
    new THREE.MeshBasicMaterial({ color: '#fff3cc' })
  );
  lampLens.position.set(0, 0, 0.075);
  flashlightMount.add(lampMesh, lampLens);
  body.add(flashlightMount);

  // Weapon mount
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.34 * scaleBulk, 1.28, 0.32);
  body.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  weaponMount.add(muzzlePoint);

  let built = buildWeaponMesh(initialWeapon);
  weaponMount.add(built.group);
  muzzlePoint.position.copy(built.muzzleOffset);

  // Translucent energy shield shell (visible when hit or regenerating)
  const shieldShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.38 * scaleBulk, 20, 14),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      wireframe: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  shieldShell.position.set(0, 1.2, 0);
  root.add(shieldShell);

  const rig: OperativeRig = {
    root,
    body,
    leftLeg,
    rightLeg,
    weaponMount,
    muzzlePoint,
    flashlightMount,
    shieldShell,
    currentWeaponId: initialWeapon,
    gunMesh: built.group,
    recoilOffset: 0,
    setWeapon(weaponId: WeaponId) {
      if (rig.currentWeaponId === weaponId) return;
      weaponMount.remove(rig.gunMesh);
      disposeWeaponVisual(rig.gunMesh);
      built = buildWeaponMesh(weaponId);
      rig.gunMesh = built.group;
      rig.currentWeaponId = weaponId;
      weaponMount.add(built.group);
      muzzlePoint.position.copy(built.muzzleOffset);
    },
  };

  return rig;
}

export function buildEnemyModel(kind: EnemyKind): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const legs: THREE.Group[] = [];
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const baseEmissive: number[] = [];
  let coreMesh: THREE.Mesh | null = null;

  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    flashMaterials.push(mat);
    baseEmissive.push(mat.emissiveIntensity);
    return mat;
  };

  if (kind === 'crawler') {
    const chitin = trackMat(
      new THREE.MeshStandardMaterial({ color: '#2b332a', roughness: 0.42, metalness: 0.35 })
    );
    const belly = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#65a30d',
        emissive: '#84cc16',
        emissiveIntensity: 1.5,
        roughness: 0.3,
      })
    );
    const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.88), chitin);
    thorax.position.set(0, 0.42, 0);
    thorax.castShadow = true;
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), chitin);
    abdomen.scale.set(0.95, 0.72, 1.25);
    abdomen.position.set(0, 0.46, -0.56);
    abdomen.castShadow = true;
    const eyeSac = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.18), belly);
    eyeSac.position.set(0, 0.48, 0.44);
    coreMesh = eyeSac;
    const mandL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 6), belly);
    mandL.rotation.x = Math.PI / 2;
    mandL.rotation.z = -0.25;
    mandL.position.set(-0.2, 0.36, 0.62);
    const mandR = mandL.clone();
    mandR.rotation.z = 0.25;
    mandR.position.set(0.2, 0.36, 0.62);
    body.add(thorax, abdomen, eyeSac, mandL, mandR);

    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const zOff = i % 2 === 0 ? 0.26 : -0.22;
      const leg = new THREE.Group();
      leg.position.set(side * 0.32, 0.42, zOff);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.1), chitin);
      seg.position.set(side * 0.26, -0.1, 0);
      seg.rotation.z = side * -0.48;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 6), chitin);
      tip.position.set(side * 0.48, -0.32, 0);
      tip.rotation.z = side * 0.18;
      leg.add(seg, tip);
      body.add(leg);
      legs.push(leg);
    }
  } else if (kind === 'stalker') {
    const carapace = trackMat(
      new THREE.MeshStandardMaterial({ color: '#3b242c', roughness: 0.32, metalness: 0.45 })
    );
    const glow = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fb7185',
        emissive: '#f43f5e',
        emissiveIntensity: 2.0,
        roughness: 0.2,
      })
    );
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.05, 0.56), carapace);
    torso.position.set(0, 1.32, 0);
    torso.rotation.x = 0.22;
    torso.castShadow = true;
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.9, 6), carapace);
    crest.rotation.x = -0.8;
    crest.position.set(0, 1.98, -0.16);
    crest.castShadow = true;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.16), glow);
    eyes.position.set(0, 1.88, 0.24);
    coreMesh = eyes;
    const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 1.1), glow);
    bladeL.position.set(-0.46, 1.34, 0.45);
    const bladeR = bladeL.clone();
    bladeR.position.set(0.46, 1.34, 0.45);
    body.add(torso, crest, eyes, bladeL, bladeR);

    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.26, 0.92, 0);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.54, 0.24), carapace);
      upper.position.set(0, -0.26, 0);
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.18), carapace);
      lower.position.set(0, -0.68, -0.06);
      leg.add(upper, lower);
      body.add(leg);
      legs.push(leg);
    }
  } else if (kind === 'spitter') {
    const hide = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1f362d', roughness: 0.58, metalness: 0.18 })
    );
    const acidSac = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#4ade80',
        emissive: '#22c55e',
        emissiveIntensity: 2.3,
        roughness: 0.18,
      })
    );
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.92), hide);
    base.position.set(0, 0.96, 0);
    base.castShadow = true;
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), acidSac);
    sac.scale.set(1.0, 0.92, 1.18);
    sac.position.set(0, 1.52, -0.3);
    coreMesh = sac;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.52), hide);
    head.position.set(0, 1.24, 0.52);
    const maw = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.26, 8), acidSac);
    maw.rotation.x = Math.PI / 2;
    maw.position.set(0, 1.18, 0.76);
    body.add(base, sac, head, maw);

    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.42, 0.7, 0);
      const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.7, 0.3), hide);
      lMesh.position.set(0, -0.35, 0);
      leg.add(lMesh);
      body.add(leg);
      legs.push(leg);
    }
  } else if (kind === 'brute') {
    const plate = trackMat(
      new THREE.MeshStandardMaterial({ color: '#332626', roughness: 0.35, metalness: 0.55 })
    );
    const magma = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: '#f97316',
        emissiveIntensity: 2.2,
        roughness: 0.25,
      })
    );
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.28, 1.05), plate);
    chest.position.set(0, 1.56, 0);
    chest.castShadow = true;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.48, 0.16), magma);
    core.position.set(0, 1.62, 0.54);
    coreMesh = core;
    const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.66, 0), plate);
    hump.position.set(0, 2.22, -0.18);
    hump.castShadow = true;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.88, 7), magma);
    hornL.rotation.x = Math.PI / 2 - 0.3;
    hornL.rotation.z = 0.26;
    hornL.position.set(-0.56, 2.18, 0.46);
    const hornR = hornL.clone();
    hornR.rotation.z = -0.26;
    hornR.position.set(0.56, 2.18, 0.46);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.12, 0.48), plate);
    armL.position.set(-1.02, 1.38, 0.26);
    armL.castShadow = true;
    const armR = armL.clone();
    armR.position.set(1.02, 1.38, 0.26);
    body.add(chest, core, hump, hornL, hornR, armL, armR);

    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.48, 0.96, 0);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.96, 0.48), plate);
      pillar.position.set(0, -0.48, 0);
      pillar.castShadow = true;
      leg.add(pillar);
      body.add(leg);
      legs.push(leg);
    }
  } else {
    // BOSS: Matriarch Leviathan
    const armor = trackMat(
      new THREE.MeshStandardMaterial({ color: '#241a29', roughness: 0.28, metalness: 0.65 })
    );
    const biolum = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ff477e',
        emissive: '#ff1f5a',
        emissiveIntensity: 2.8,
        roughness: 0.15,
      })
    );
    const bone = trackMat(
      new THREE.MeshStandardMaterial({ color: '#4d3b4f', roughness: 0.48, metalness: 0.3 })
    );

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 4.2), armor);
    lowerBody.position.set(0, 2.2, -0.2);
    lowerBody.castShadow = true;
    body.add(lowerBody);

    const upperChest = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 2.3), armor);
    upperChest.position.set(0, 3.85, 0.65);
    upperChest.castShadow = true;
    body.add(upperChest);

    // Massive glowing weak-spot core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), biolum);
    core.position.set(0, 3.7, 1.85);
    coreMesh = core;
    body.add(core);

    // Crown head crest
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.1, 6), bone);
    crown.position.set(0, 5.2, 0.55);
    crown.rotation.x = -0.35;
    crown.castShadow = true;
    body.add(crown);

    // Glowing eyes cluster
    for (let e = -1; e <= 1; e++) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), biolum);
      eye.position.set(e * 0.46, 4.65, 1.72);
      body.add(eye);
    }

    // Dorsal plasma spires
    for (let i = -1; i <= 1; i++) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.3, 6), biolum);
      spire.position.set(i * 1.15, 4.3, -1.65);
      spire.rotation.x = -0.45;
      body.add(spire);
    }

    // Giant scythe arms
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.78, 3.2), armor);
      arm.position.set(side * 2.1, 3.4, 1.3);
      arm.rotation.y = side * -0.2;
      arm.castShadow = true;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.8, 5), biolum);
      blade.rotation.x = Math.PI / 2;
      blade.position.set(side * 2.3, 2.95, 3.15);
      body.add(arm, blade);
    }

    // 6 heavy leg struts
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1;
      const zOff = (i % 3 - 1) * 1.55;
      const leg = new THREE.Group();
      leg.position.set(side * 1.75, 1.9, zOff);
      const femur = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.48, 0.56), armor);
      femur.position.set(side * 0.55, -0.2, 0);
      femur.rotation.z = side * -0.45;
      femur.castShadow = true;
      const tibia = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.3, 6), bone);
      tibia.position.set(side * 1.25, -1.1, 0);
      tibia.rotation.z = side * 0.14;
      tibia.castShadow = true;
      leg.add(femur, tibia);
      body.add(leg);
      legs.push(leg);
    }
  }

  return {
    root,
    body,
    legs,
    coreMesh,
    flashMaterials,
    baseEmissive,
    hitScale: 1,
  };
}

export function buildAlienNestModel(): THREE.Group {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: '#2b2029',
    roughness: 0.55,
    metalness: 0.25,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#a3e635',
    emissive: '#84cc16',
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 1.1, 8), shellMat);
  base.position.set(0, 0.55, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.6, 7), shellMat);
  spire.position.set(0, 2.3, 0);
  spire.castShadow = true;
  group.add(spire);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 10), glowMat);
  core.position.set(0, 1.55, 0);
  core.name = 'nestCore';
  group.add(core);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), glowMat);
    pod.scale.set(0.8, 1.25, 0.8);
    pod.position.set(Math.cos(a) * 1.45, 0.6, Math.sin(a) * 1.45);
    group.add(pod);
  }
  return group;
}

export function buildBarricadeProp(metalTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: metalTex,
    roughness: 0.58,
    metalness: 0.45,
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.45, 0.85), mat);
  slab.position.set(0, 0.725, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;
  const footL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 1.4), mat);
  footL.position.set(-1.3, 0.125, 0);
  const footR = footL.clone();
  footR.position.set(1.3, 0.125, 0);
  group.add(slab, footL, footR);
  return group;
}

export function buildCrateProp(metalTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    map: metalTex,
    roughness: 0.5,
    metalness: 0.55,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#20242a',
    roughness: 0.4,
    metalness: 0.75,
  });
  const main = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 2.1), boxMat);
  main.position.set(0, 0.825, 0);
  main.castShadow = true;
  main.receiveShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.2, 2.22), trimMat);
  lid.position.set(0, 1.65, 0);
  lid.castShadow = true;
  group.add(main, lid);
  return group;
}

export function buildLightTowerProp(beaconColor: string): {
  group: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  lampPos: THREE.Vector3;
} {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({
    color: '#2d333b',
    roughness: 0.45,
    metalness: 0.78,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.6, 8), steel);
  base.position.set(0, 0.3, 0);
  base.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 6.2, 8), steel);
  pole.position.set(0, 3.4, 0);
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.35), steel);
  arm.position.set(0.35, 6.4, 0);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: beaconColor,
    emissive: new THREE.Color(beaconColor),
    emissiveIntensity: 3.0,
    roughness: 0.15,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), beaconMat);
  beacon.position.set(0.75, 6.55, 0);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.55), steel);
  hood.position.set(0.75, 6.25, 0);
  group.add(base, pole, arm, beacon, hood);
  return { group, beaconMat, lampPos: new THREE.Vector3(0.75, 6.4, 0) };
}

export function buildFuelBarrelProp(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 1.32, 12),
    new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      roughness: 0.42,
      metalness: 0.55,
      emissive: '#450a0a',
      emissiveIntensity: 0.25,
    })
  );
  body.position.set(0, 0.66, 0);
  body.castShadow = true;
  const ringMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5, metalness: 0.3 });
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.035, 6, 14), ringMat);
  r1.rotation.x = Math.PI / 2;
  r1.position.set(0, 0.96, 0);
  const r2 = r1.clone();
  r2.position.set(0, 0.36, 0);
  group.add(body, r1, r2);
  return group;
}

export function buildRockOutcrop(color: string, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 * scale, 1), mat);
  main.scale.set(1.2, 0.88, 1.05);
  main.position.set(0, 0.72 * scale, 0);
  main.castShadow = true;
  main.receiveShadow = true;
  const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 * scale, 0), mat);
  sub.position.set(1.0 * scale, 0.42 * scale, 0.45 * scale);
  sub.castShadow = true;
  sub.receiveShadow = true;
  group.add(main, sub);
  return group;
}

export function buildTreeProp(isDead: boolean, variant: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const kind = isDead ? 'dead' : 'pine';
  const artist = readyEnvironment(kind, variant, scale);
  if (artist) {group.add(artist);return group;}
  upgradeEnvironmentWhenReady(group, kind, variant, scale);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: isDead ? '#382f29' : '#4a3525',
    roughness: 0.92,
    metalness: 0.05,
  });
  const trunkH = (isDead ? 3.8 : 2.6 + (variant % 2) * 0.6) * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.34 * scale, trunkH, 7),
    trunkMat
  );
  trunk.position.set(0, trunkH * 0.5, 0);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  if (isDead) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + variant;
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05 * scale, 0.12 * scale, 1.8 * scale, 5),
        trunkMat
      );
      b.position.set(Math.cos(a) * 0.55 * scale, trunkH * (0.68 + i * 0.08), Math.sin(a) * 0.55 * scale);
      b.rotation.z = Math.cos(a) * -0.7;
      b.rotation.x = Math.sin(a) * 0.7;
      b.castShadow = true;
      group.add(b);
    }
    return group;
  }

  const foliageColors = ['#264229', '#1f3a2a', '#2d4728'];
  const leafMat = new THREE.MeshStandardMaterial({
    color: foliageColors[variant % foliageColors.length],
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
  });
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const r = (2.1 - i * 0.45) * scale;
    const h = (2.3 - i * 0.25) * scale;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), leafMat);
    cone.position.set(0, (2.4 + i * 1.35) * scale, 0);
    cone.rotation.y = i * 0.7 + variant;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
  }
  return group;
}

export function buildBuildingProp(
  variant: number,
  scale: number,
  wallTex: THREE.CanvasTexture
): THREE.Group {
  const group = new THREE.Group();
  const artist = readyEnvironment('building', variant, scale);
  if (artist) {group.add(artist);return group;}
  upgradeEnvironmentWhenReady(group, 'building', variant, scale);
  const widths = [6.2, 5.4, 7.0, 5.8];
  const depths = [5.6, 6.2, 5.4, 5.8];
  const heights = [9.5, 13.0, 7.8, 11.4];
  const w = widths[variant % widths.length] * scale;
  const d = depths[variant % depths.length] * scale;
  const h = heights[variant % heights.length] * scale;

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.72,
    metalness: 0.16,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#252930',
    roughness: 0.52,
    metalness: 0.55,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.set(0, h * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Roof parapet & AC unit
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.55, d + 0.35), trimMat);
  parapet.position.set(0, h + 0.275, 0);
  parapet.castShadow = true;
  group.add(parapet);

  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 1.2), trimMat);
  acUnit.position.set(w * 0.18, h + 0.95, -d * 0.15);
  group.add(acUnit);

  // Ground-floor awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.22, 1.25), trimMat);
  awning.position.set(0, 2.8, d * 0.5 + 0.6);
  group.add(awning);

  // Scattered lit office windows (subtle glow)
  const winMat = new THREE.MeshBasicMaterial({
    color: variant % 2 === 0 ? '#ffd89b' : '#7dd3fc',
  });
  const darkWinMat = new THREE.MeshStandardMaterial({
    color: '#11161d',
    roughness: 0.18,
    metalness: 0.85,
  });
  const rows = Math.max(2, Math.floor(h / 2.6));
  const cols = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 3 + variant) % 4 === 0;
      const wx = ((c - 1) * (w * 0.28));
      const wy = 2.6 + r * 2.2;
      if (wy > h - 1.2) continue;
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 0.12), lit ? winMat : darkWinMat);
      wf.position.set(wx, wy, d * 0.5 + 0.04);
      const wb = wf.clone();
      wb.position.set(wx, wy, -d * 0.5 - 0.04);
      group.add(wf, wb);
    }
  }
  return group;
}

export function buildWarehouseProp(metalTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: metalTex,
    color: '#6b7280',
    roughness: 0.58,
    metalness: 0.52,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#2d333b',
    roughness: 0.38,
    metalness: 0.78,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#374151',
    roughness: 0.62,
    metalness: 0.45,
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });

  // Solid side & back walls with wide front bay
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.8, 5.2, 0.5), wallMat);
  backWall.position.set(0, 2.6, -3.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 7.2), wallMat);
  sideL.position.set(-4.2, 2.6, 0);
  sideL.castShadow = true;
  sideL.receiveShadow = true;
  const sideR = sideL.clone();
  sideR.position.set(4.2, 2.6, 0);

  // Slanted industrial roof panels
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.32, 7.8), roofMat);
  roofL.position.set(-2.25, 5.85, 0);
  roofL.rotation.z = 0.28;
  roofL.castShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.32, 7.8), roofMat);
  roofR.position.set(2.25, 5.85, 0);
  roofR.rotation.z = -0.28;
  roofR.castShadow = true;

  // Front steel gantry beam & door pillars
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.55, 0.55), steelMat);
  beam.position.set(0, 4.95, 3.5);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.35), lampMat);
  lamp.position.set(0, 4.65, 3.5);

  group.add(backWall, sideL, sideR, roofL, roofR, beam, lamp);
  upgradeWarehouseWalls(group, [backWall, sideL, sideR]);
  return group;
}

export function buildWreckedVehicleProp(
  kind: 'car_sedan' | 'car_truck' | 'car_bus',
  variant: number
): THREE.Group {
  const group = new THREE.Group();
  group.rotation.z = ((variant % 3) - 1) * 0.08;
  group.rotation.x = (variant % 2 === 0 ? 1 : -1) * 0.04;
  const artist = readyVehicle(kind, variant);
  if (artist) {
    group.add(artist);
    return group;
  }
  // Only a loading/error fallback: actual artist GLB is swapped in after decoding.
  const paintPalette = ['#7c2d12', '#3f3f46', '#1e3a5f', '#4a4e3b'];
  const paintMat = new THREE.MeshStandardMaterial({
    color: paintPalette[variant % paintPalette.length],
    roughness: 0.68,
    metalness: 0.42,
  });
  const rustMat = new THREE.MeshStandardMaterial({
    color: '#3b2419',
    roughness: 0.9,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.2,
    metalness: 0.85,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.92,
    metalness: 0.08,
  });

  if (kind === 'car_sedan') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 4.1), paintMat);
    chassis.position.set(0, 0.68, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.64, 2.05), glassMat);
    cabin.position.set(0, 1.32, -0.2);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 1.9), rustMat);
    roof.position.set(0, 1.66, -0.2);
    group.add(chassis, cabin, roof);

    for (const [wx, wz] of [[-0.95, 1.25], [0.95, 1.25], [-0.95, -1.25], [0.95, -1.25]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 10), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.38, wz);
      group.add(w);
    }
    // Broken amber hazard light on some cars
    if (variant % 2 === 0) {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.16, 0.1),
        new THREE.MeshBasicMaterial({ color: '#f59e0b' })
      );
      hl.position.set(-0.56, 0.74, 2.06);
      group.add(hl);
    }
  } else if (kind === 'car_truck') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.75, 2.1), paintMat);
    cab.position.set(0, 1.4, 1.45);
    cab.castShadow = true;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.95, 3.6), rustMat);
    bed.position.set(0, 1.02, -1.35);
    bed.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 0.12), glassMat);
    windshield.position.set(0, 1.75, 2.52);
    group.add(cab, bed, windshield);
    for (const [wx, wz] of [[-1.18, 1.5], [1.18, 1.5], [-1.18, -0.6], [1.18, -0.6], [-1.18, -2.3], [1.18, -2.3]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 10), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.48, wz);
      group.add(w);
    }
  } else {
    // Ruined bus hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.35, 6.8), paintMat);
    hull.position.set(0, 1.65, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    const windows = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.82, 5.8), glassMat);
    windows.position.set(0, 2.02, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 6.5), rustMat);
    roof.position.set(0, 2.86, 0);
    group.add(hull, windows, roof);
    for (const [wx, wz] of [[-1.28, 2.0], [1.28, 2.0], [-1.28, -2.0], [1.28, -2.0]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 10), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.5, wz);
      group.add(w);
    }
  }

  upgradeVehicleWhenReady(group, kind, variant);
  return group;
}

export function buildStreetLampProp(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.45, metalness: 0.78 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 6), poleMat);
  pole.position.set(0, 2.7, 0);
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.14), poleMat);
  arm.position.set(0.6, 5.35, 0);
  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.12, 0.28),
    new THREE.MeshBasicMaterial({ color: '#fde68a' })
  );
  bulb.position.set(1.1, 5.25, 0);
  group.add(pole, arm, bulb);
  return group;
}

export function buildBreakableProp(kind: BreakableKind): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'wood_crate') {
    const wood = new THREE.MeshStandardMaterial({ color: '#8a5a36', roughness: 0.88, metalness: 0.05 });
    const trim = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9, metalness: 0.05 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.1, 1.25), wood);
    box.position.set(0, 0.55, 0);
    box.castShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 1.3), trim);
    strap.position.set(0, 0.55, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.3), trim);
    lid.position.set(0, 1.06, 0);
    group.add(box, strap, lid);
    return group;
  }

  if (kind === 'supply_crate') {
    const caseMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.6 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.92, 0.98), caseMat);
    box.position.set(0, 0.46, 0);
    box.castShadow = true;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 1.02), glowMat);
    strip.position.set(0, 0.66, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.16), caseMat);
    handle.position.set(0, 0.98, 0);
    group.add(box, strip, handle);
    return group;
  }

  if (kind === 'bio_pod') {
    const podMat = new THREE.MeshStandardMaterial({
      color: '#3f6212',
      emissive: '#84cc16',
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    const baseMat = new THREE.MeshStandardMaterial({ color: '#1f2920', roughness: 0.72, metalness: 0.15 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.35, 8), baseMat);
    base.position.set(0, 0.175, 0);
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 10), podMat);
    egg.scale.set(0.85, 1.32, 0.85);
    egg.position.set(0, 0.76, 0);
    egg.castShadow = true;
    group.add(base, egg);
    return group;
  }

  // scrap_box (generator / battery box)
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#27303a', roughness: 0.5, metalness: 0.72 });
  const cellMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.98, 0.88), bodyMat);
  body.position.set(0, 0.49, 0);
  body.castShadow = true;
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.72, 8), cellMat);
  cell.position.set(0, 0.96, 0);
  group.add(body, cell);
  return group;
}

export function buildPathChevron(): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.95);
  shape.lineTo(0.85, -0.35);
  shape.lineTo(0.45, -0.35);
  shape.lineTo(0, 0.32);
  shape.lineTo(-0.45, -0.35);
  shape.lineTo(-0.85, -0.35);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: '#f59e0b',
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const arrow = new THREE.Mesh(geo, mat);
  group.add(arrow);
  return group;
}

export function buildCheckpointBeacon(color: string): {
  group: THREE.Group;
  ring: THREE.Mesh;
  pillar: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const base = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.2, 32),
    mat
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.08;

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 28), mat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.4;

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 1.35, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  pillar.position.y = 8;

  group.add(base, ring, pillar);
  return { group, ring, pillar, mat };
}

