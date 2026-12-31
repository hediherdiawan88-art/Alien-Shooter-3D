import type { BreakableKind, WorldRoadSummary, WorldZoneSummary, ZoneId } from './types';

export interface ZoneLayout {
  id: ZoneId;
  name: string;
  x: number;
  z: number;
  radius: number;
  color: string;
}

export interface RoadSegment {
  from: ZoneId;
  to: ZoneId;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  isMainRoute: boolean;
}

export interface PropPlacement {
  x: number;
  z: number;
  rotY: number;
  scale: number;
  kind:
    | 'tree_pine'
    | 'tree_dead'
    | 'building'
    | 'warehouse'
    | 'car_sedan'
    | 'car_truck'
    | 'car_bus'
    | 'rock'
    | 'crate'
    | 'barricade'
    | 'streetlamp';
  variant: number;
  colliderRadius: number;
}

export interface BreakablePlacement {
  x: number;
  z: number;
  rotY: number;
  kind: BreakableKind | 'fuel_barrel';
}

export interface WaypointNode {
  index: number;
  zoneId: ZoneId;
  name: string;
  x: number;
  z: number;
}

export interface GeneratedWorld {
  seed: number;
  arenaRadius: number;
  zones: ZoneLayout[];
  roads: RoadSegment[];
  routeOrder: ZoneId[];
  waypoints: WaypointNode[];
  props: PropPlacement[];
  breakables: BreakablePlacement[];
  spawnX: number;
  spawnZ: number;
  zoneSummaries: WorldZoneSummary[];
  roadSummaries: WorldRoadSummary[];
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ZONE_META: Record<ZoneId, { name: string; color: string; radius: number }> = {
  field: { name: 'Lapangan Utama', color: '#84cc16', radius: 18 },
  warehouse: { name: 'Gudang Logistik', color: '#f59e0b', radius: 20 },
  forest: { name: 'Hutan Gelap', color: '#22c55e', radius: 22 },
  city: { name: 'Distrik Gedung', color: '#38bdf8', radius: 22 },
  vehicles: { name: 'Lautan Kendaraan', color: '#fb7185', radius: 22 },
};

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

export function generateInterconnectedWorld(
  seed: number,
  arenaRadius: number,
  isFreeRoam: boolean
): GeneratedWorld {
  const rng = createRng(seed);

  // Shuffle the 4 outer zones around the central Lapangan ring so every run is fresh!
  const outerIds: ZoneId[] = ['warehouse', 'forest', 'city', 'vehicles'];
  for (let i = outerIds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [outerIds[i], outerIds[j]] = [outerIds[j], outerIds[i]];
  }

  const ringDist = isFreeRoam ? arenaRadius * 0.56 : arenaRadius * 0.54;
  const baseAngle = rng() * Math.PI * 2;

  const zones: ZoneLayout[] = [
    {
      id: 'field',
      name: ZONE_META.field.name,
      x: 0,
      z: 0,
      radius: ZONE_META.field.radius,
      color: ZONE_META.field.color,
    },
  ];

  outerIds.forEach((id, idx) => {
    const angle = baseAngle + (idx / 4) * Math.PI * 2 + (rng() - 0.5) * 0.28;
    const dist = ringDist * (0.9 + rng() * 0.14);
    zones.push({
      id,
      name: ZONE_META[id].name,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      radius: ZONE_META[id].radius,
      color: ZONE_META[id].color,
    });
  });

  const getZone = (id: ZoneId) => zones.find((z) => z.id === id)!;

  // Ordered main mission route: Lapangan -> outer[0] -> outer[1] -> outer[2] -> outer[3]
  const routeOrder: ZoneId[] = ['field', outerIds[0], outerIds[1], outerIds[2], outerIds[3]];

  const roads: RoadSegment[] = [];
  const edgeSet = new Set<string>();
  const addRoad = (aId: ZoneId, bId: ZoneId, isMainRoute: boolean) => {
    const key = [aId, bId].sort().join('-');
    if (edgeSet.has(key)) return;
    edgeSet.add(key);
    const a = getZone(aId);
    const b = getZone(bId);
    roads.push({
      from: aId,
      to: bId,
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      isMainRoute,
    });
  };

  // Main illuminated route edges
  for (let i = 0; i < routeOrder.length - 1; i++) {
    addRoad(routeOrder[i], routeOrder[i + 1], true);
  }

  // Secondary connecting roads so ALL locations feel naturally interconnected in a loop + spokes
  for (let i = 0; i < 4; i++) {
    addRoad('field', outerIds[i], false);
    addRoad(outerIds[i], outerIds[(i + 1) % 4], false);
  }

  // Ordered objective waypoints (skip starting spawn at field center)
  const waypoints: WaypointNode[] = outerIds.map((id, idx) => {
    const z = getZone(id);
    return {
      index: idx,
      zoneId: id,
      name: z.name,
      x: z.x,
      z: z.z,
    };
  });

  const props: PropPlacement[] = [];
  const breakables: BreakablePlacement[] = [];

  const isOnRoad = (x: number, z: number, minClearance: number): boolean => {
    for (const r of roads) {
      if (pointToSegmentDist(x, z, r.ax, r.az, r.bx, r.bz) < minClearance) return true;
    }
    return false;
  };

  const overlapsProp = (x: number, z: number, radius: number): boolean => {
    for (const p of props) {
      if (Math.hypot(x - p.x, z - p.z) < p.colliderRadius + radius + 1.2) return true;
    }
    return false;
  };

  const nearWaypointOrSpawn = (x: number, z: number, minDist = 6.0): boolean => {
    if (Math.hypot(x, z) < 7.5) return true;
    for (const wp of waypoints) {
      if (Math.hypot(x - wp.x, z - wp.z) < minDist) return true;
    }
    return false;
  };

  const placeProp = (p: PropPlacement, roadClear = 4.4, wpClear = 5.6): boolean => {
    if (Math.hypot(p.x, p.z) > arenaRadius - 4.5) return false;
    if (nearWaypointOrSpawn(p.x, p.z, wpClear)) return false;
    if (isOnRoad(p.x, p.z, roadClear)) return false;
    if (overlapsProp(p.x, p.z, p.colliderRadius)) return false;
    props.push(p);
    return true;
  };

  const placeBreakable = (b: BreakablePlacement): boolean => {
    if (Math.hypot(b.x, b.z) > arenaRadius - 4.0) return false;
    if (Math.hypot(b.x, b.z) < 5.0) return false;
    if (isOnRoad(b.x, b.z, 2.2)) return false;
    if (overlapsProp(b.x, b.z, 0.9)) return false;
    for (const other of breakables) {
      if (Math.hypot(b.x - other.x, b.z - other.z) < 2.2) return false;
    }
    breakables.push(b);
    return true;
  };

  // --- ZONE 1: LAPANGAN UTAMA (field) ---
  const fieldZone = getZone('field');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.25;
    const d = 10 + rng() * 5;
    placeProp({
      x: fieldZone.x + Math.cos(a) * d,
      z: fieldZone.z + Math.sin(a) * d,
      rotY: a + Math.PI / 2,
      scale: 1,
      kind: i % 2 === 0 ? 'barricade' : 'crate',
      variant: i % 3,
      colliderRadius: 1.5,
    }, 3.6, 5.5);
  }
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    const d = 7 + rng() * 10;
    placeBreakable({
      x: fieldZone.x + Math.cos(a) * d,
      z: fieldZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      kind: i % 3 === 0 ? 'fuel_barrel' : i % 2 === 0 ? 'supply_crate' : 'wood_crate',
    });
  }

  // --- ZONE 2: GUDANG LOGISTIK (warehouse) ---
  const whZone = getZone('warehouse');
  for (let attempt = 0; attempt < 26; attempt++) {
    const a = (attempt / 6) * Math.PI * 2 + rng() * 0.5;
    const d = 8.5 + rng() * 10;
    const wx = whZone.x + Math.cos(a) * d;
    const wz = whZone.z + Math.sin(a) * d;
    const placedCount = props.filter((p) => p.kind === 'warehouse').length;
    if (placedCount < 2) {
      placeProp({
        x: wx,
        z: wz,
        rotY: Math.round(rng() * 3) * (Math.PI / 2),
        scale: 1.0,
        kind: 'warehouse',
        variant: placedCount,
        colliderRadius: 4.8,
      }, 5.4, 7.2);
    } else if (attempt < 18) {
      placeProp({
        x: wx,
        z: wz,
        rotY: rng() * Math.PI,
        scale: 1.0,
        kind: attempt % 2 === 0 ? 'crate' : 'barricade',
        variant: attempt % 2,
        colliderRadius: 1.5,
      }, 3.8, 5.2);
    }
  }
  // Plenty of breakable supply crates & explosive barrels around warehouses
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const d = 4 + rng() * 16;
    placeBreakable({
      x: whZone.x + Math.cos(a) * d,
      z: whZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      kind: i % 4 === 0 ? 'fuel_barrel' : i % 2 === 0 ? 'supply_crate' : 'wood_crate',
    });
  }

  // --- ZONE 3: HUTAN GELAP (forest) ---
  const frZone = getZone('forest');
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2;
    const d = 5 + rng() * (frZone.radius + 5);
    const isDead = rng() < 0.34;
    placeProp({
      x: frZone.x + Math.cos(a) * d,
      z: frZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      scale: 0.85 + rng() * 0.7,
      kind: isDead ? 'tree_dead' : 'tree_pine',
      variant: Math.floor(rng() * 3),
      colliderRadius: 1.1,
    }, 3.8, 5.2);
  }
  for (let i = 0; i < 10; i++) {
    const a = rng() * Math.PI * 2;
    const d = 5 + rng() * 16;
    placeProp({
      x: frZone.x + Math.cos(a) * d,
      z: frZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      scale: 0.8 + rng() * 0.65,
      kind: 'rock',
      variant: i % 2,
      colliderRadius: 1.35,
    }, 3.6, 5.0);
  }
  // Alien bio pods & supply crates hidden in forest
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const d = 5 + rng() * 17;
    placeBreakable({
      x: frZone.x + Math.cos(a) * d,
      z: frZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      kind: i % 2 === 0 ? 'bio_pod' : 'wood_crate',
    });
  }

  // --- ZONE 4: DISTRIK GEDUNG (city) ---
  const ctZone = getZone('city');
  let bCount = 0;
  for (let i = 0; i < 28 && bCount < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const d = 8.5 + rng() * 12;
    if (
      placeProp({
        x: ctZone.x + Math.cos(a) * d,
        z: ctZone.z + Math.sin(a) * d,
        rotY: Math.round(rng() * 3) * (Math.PI / 2),
        scale: 0.9 + rng() * 0.45,
        kind: 'building',
        variant: Math.floor(rng() * 4),
        colliderRadius: 3.8,
      }, 4.8, 6.8)
    ) {
      bCount += 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = rng() * Math.PI * 2;
    const d = 5 + rng() * 16;
    placeProp({
      x: ctZone.x + Math.cos(a) * d,
      z: ctZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI,
      scale: 1.0,
      kind: i % 2 === 0 ? 'streetlamp' : 'barricade',
      variant: i % 2,
      colliderRadius: i % 2 === 0 ? 0.65 : 1.5,
    }, 3.2, 4.8);
  }
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const d = 4 + rng() * 17;
    placeBreakable({
      x: ctZone.x + Math.cos(a) * d,
      z: ctZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      kind: i % 3 === 0 ? 'scrap_box' : i % 3 === 1 ? 'supply_crate' : 'fuel_barrel',
    });
  }

  // --- ZONE 5: LAUTAN KENDARAAN RUSAK (vehicles) ---
  const vhZone = getZone('vehicles');
  for (let i = 0; i < 24; i++) {
    const a = rng() * Math.PI * 2;
    const d = 5.5 + rng() * (vhZone.radius - 2);
    const roll = rng();
    const kind = roll < 0.56 ? 'car_sedan' : roll < 0.84 ? 'car_truck' : 'car_bus';
    placeProp({
      x: vhZone.x + Math.cos(a) * d,
      z: vhZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      scale: 0.96 + rng() * 0.14,
      kind,
      variant: Math.floor(rng() * 4),
      colliderRadius: kind === 'car_bus' ? 2.8 : kind === 'car_truck' ? 2.2 : 1.65,
    }, 3.9, 5.8);
  }
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const d = 5 + rng() * 18;
    placeBreakable({
      x: vhZone.x + Math.cos(a) * d,
      z: vhZone.z + Math.sin(a) * d,
      rotY: rng() * Math.PI * 2,
      kind: i % 3 === 0 ? 'fuel_barrel' : i % 2 === 0 ? 'scrap_box' : 'supply_crate',
    });
  }

  // --- Scatter natural bridging trees, rocks & scrap between zones so transitions feel seamless ---
  for (let i = 0; i < 28; i++) {
    const a = rng() * Math.PI * 2;
    const d = 19 + rng() * (arenaRadius - 25);
    const px = Math.cos(a) * d;
    const pz = Math.sin(a) * d;
    placeProp({
      x: px,
      z: pz,
      rotY: rng() * Math.PI * 2,
      scale: 0.9 + rng() * 0.6,
      kind: i % 3 === 0 ? 'tree_pine' : i % 3 === 1 ? 'rock' : 'car_sedan',
      variant: i % 4,
      colliderRadius: 1.5,
    }, 4.8, 7.0);
  }
  // Roadside breakables to reward following the trail!
  for (const r of roads) {
    for (let t = 0.25; t <= 0.75; t += 0.5) {
      const mx = r.ax + (r.bx - r.ax) * t + (rng() - 0.5) * 6;
      const mz = r.az + (r.bz - r.az) * t + (rng() - 0.5) * 6;
      if (isOnRoad(mx, mz, 3.0)) continue;
      placeBreakable({
        x: mx,
        z: mz,
        rotY: rng() * Math.PI * 2,
        kind: rng() < 0.35 ? 'fuel_barrel' : rng() < 0.7 ? 'wood_crate' : 'supply_crate',
      });
    }
  }

  return {
    seed,
    arenaRadius,
    zones,
    roads,
    routeOrder,
    waypoints,
    props,
    breakables,
    spawnX: 0,
    spawnZ: 0,
    zoneSummaries: zones.map((z) => ({
      id: z.id,
      name: z.name,
      x: z.x,
      z: z.z,
      radius: z.radius,
      color: z.color,
    })),
    roadSummaries: roads.map((r) => ({
      ax: r.ax,
      az: r.az,
      bx: r.bx,
      bz: r.bz,
      isMainRoute: r.isMainRoute,
    })),
  };
}
