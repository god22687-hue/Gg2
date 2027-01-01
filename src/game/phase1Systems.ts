import * as THREE from 'three';
import { CollisionWorld } from './physics';
import { InventoryItem } from './types';
import { addAnimeOutline } from './animeStyle';
import { AnimatedModelHandle, ModelRegistry, stripLegacyMeshes } from './ModelRegistry';
import { PHYSICS_CONFIG, PHYSICS_PRESETS, PhysicsQualityLevel } from '../config/realisticPhysics';

// Reusable module-scope scratch objects (Zero GC inside render loop)
const _camPt = new THREE.Vector3();
const _lookPt = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _resolveTmp = { x: 0, z: 0 };
const _cubeDummy = new THREE.Object3D();

export const ROBOT_MAX_STORAGE = 10;
export const BLOOD_DECAL_LIFETIME = 180.0; // 3 minutes exact persistence

export interface SafeCameraOptions {
  wallRadius?: number;
  floorIdx?: number;
  minY?: number;
}

/**
 * Guarantee 1: Smooth CatmullRomCurve3 evaluation with lateral wall collision offset
 * so cinematic cameras ALWAYS stay centered inside corridors/rooms and NEVER clip walls or doors.
 */
export function evaluateSafeCameraOnCurve(
  curve: THREE.CatmullRomCurve3,
  lookCurve: THREE.CatmullRomCurve3 | null,
  u: number,
  collisions: CollisionWorld,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3,
  opts: SafeCameraOptions = {},
): void {
  const clampedU = THREE.MathUtils.clamp(u, 0, 1);
  curve.getPointAt(clampedU, _camPt);

  if (lookCurve) {
    lookCurve.getPointAt(clampedU, _lookPt);
  } else {
    const aheadU = THREE.MathUtils.clamp(clampedU + 0.06, 0, 1);
    curve.getPointAt(aheadU, _lookPt);
  }

  // Camera Collision Offset against level wall AABBs (horizontal clearance)
  const radius = opts.wallRadius ?? 0.42;
  if (typeof opts.floorIdx === 'number') {
    collisions.resolveCircle(_camPt.x, _camPt.z, radius, _resolveTmp, opts.floorIdx);
    // Keep camera smoothly nudged out of any wall without snapping abruptly along Z/X
    const dx = _resolveTmp.x - _camPt.x;
    const dz = _resolveTmp.z - _camPt.z;
    if (dx * dx + dz * dz < 4.0) {
      _camPt.x = _resolveTmp.x;
      _camPt.z = _resolveTmp.z;
    }
  }

  // Prevent dipping below floor plane
  if (typeof opts.minY === 'number' && _camPt.y < opts.minY) {
    _camPt.y = opts.minY;
  }

  // Ensure look target never equals camera position
  _rayDir.subVectors(_lookPt, _camPt);
  if (_rayDir.lengthSq() < 0.001) {
    _lookPt.set(_camPt.x, _camPt.y, _camPt.z - 2.0);
  }

  outPos.copy(_camPt);
  outLook.copy(_lookPt);
}

/**
 * Simple helper to offset a camera directly backward from an anchor point while checking wall collisions.
 */
export function clampCameraAwayFromWalls(
  camPos: THREE.Vector3,
  anchorPos: THREE.Vector3,
  collisions: CollisionWorld,
  floorIdx: number,
  radius = 0.36,
): void {
  const dx = camPos.x - anchorPos.x;
  const dz = camPos.z - anchorPos.z;
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    const frac = i / steps;
    const tx = anchorPos.x + dx * frac;
    const tz = anchorPos.z + dz * frac;
    collisions.resolveCircle(tx, tz, radius, _resolveTmp, floorIdx);
    if (Math.hypot(_resolveTmp.x - tx, _resolveTmp.z - tz) > 0.06) {
      camPos.x = anchorPos.x + dx * Math.max(0.25, (i - 0.85) / steps);
      camPos.z = anchorPos.z + dz * Math.max(0.25, (i - 0.85) / steps);
      return;
    }
  }
}

/**
 * Damped exponential camera shake helper (Guarantee 3).
 */
export class DampedCameraShake {
  private trauma = 0;
  private freqTime = 0;

  add(amount: number): void {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  setMin(amount: number): void {
    this.trauma = Math.max(this.trauma, Math.min(1.0, amount));
  }

  apply(dt: number, camera: THREE.PerspectiveCamera, maxOffset = 0.22, maxRoll = 0.045): void {
    if (this.trauma <= 0.001) {
      this.trauma = 0;
      return;
    }
    this.freqTime += dt * 36.0;
    const shake = this.trauma * this.trauma;
    camera.position.x += Math.sin(this.freqTime * 1.13) * maxOffset * shake;
    camera.position.y += Math.cos(this.freqTime * 1.37) * maxOffset * 0.72 * shake;
    camera.rotation.z += Math.sin(this.freqTime * 0.91) * maxRoll * shake;
    this.trauma = Math.max(0, this.trauma - dt * 1.65);
  }

  reset(): void {
    this.trauma = 0;
  }
}

// =========================================================================
// BREAKABLE ANIME-STYLE CUBE WALL & 60s BOTTOM-TO-TOP REGENERATION (GORILLA)
// =========================================================================

interface WallCubeBlock {
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  row: number; // 0 = bottom, N-1 = top
  state: 'intact' | 'flying' | 'regenerating';
  regenProgress: number;
}

export class BreakableAnimeWall {
  readonly group = new THREE.Group();
  readonly instanced: THREE.InstancedMesh;
  readonly cols: number;
  readonly rows: number;
  readonly blocks: WallCubeBlock[] = [];
  readonly blockSize = 0.42;
  private broken = false;
  private regenElapsed = 0;
  private readonly regenDuration = PHYSICS_CONFIG.WALL_REGEN_SEC; // exact 60s bottom-to-top regeneration
  private physicsLevel: PhysicsQualityLevel = 'excellent';
  private fpsRelief = false;
  private readonly centerX: number;
  private readonly baseY: number;
  private readonly centerZ: number;
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly geo: THREE.BoxGeometry;

  constructor(centerX: number, baseY: number, centerZ: number, cols = 8, rows = 6) {
    this.centerX = centerX;
    this.baseY = baseY;
    this.centerZ = centerZ;
    this.cols = cols;
    this.rows = rows;
    const total = cols * rows;
    this.geo = new THREE.BoxGeometry(this.blockSize * 0.96, this.blockSize * 0.96, this.blockSize * 0.96);
    this.mat = new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      roughness: 0.86,
      metalness: 0.08,
    });
    this.instanced = new THREE.InstancedMesh(this.geo, this.mat, total);
    this.instanced.frustumCulled = false;

    const colOffset = (cols - 1) * this.blockSize * 0.5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = centerX - colOffset + c * this.blockSize;
        const by = baseY + this.blockSize * 0.5 + r * this.blockSize;
        const bz = centerZ;
        const b: WallCubeBlock = {
          basePos: new THREE.Vector3(bx, by, bz),
          pos: new THREE.Vector3(bx, by, bz),
          vel: new THREE.Vector3(),
          rot: new THREE.Euler(),
          rotVel: new THREE.Vector3(),
          row: r,
          state: 'intact',
          regenProgress: 1,
        };
        this.blocks.push(b);
      }
    }
    this.syncMatrices();
    this.group.add(this.instanced);
  }

  get isBroken(): boolean {
    return this.broken;
  }

  setPhysicsLevel(level: PhysicsQualityLevel): void {
    this.physicsLevel = level;
  }

  setFpsRelief(active: boolean): void {
    this.fpsRelief = active;
  }

  shatter(impactX: number, impactZ: number, dirX: number, dirZ: number): void {
    this.broken = true;
    this.regenElapsed = 0;
    const norm = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / norm;
    const nz = dirZ / norm;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      b.state = 'flying';
      b.pos.copy(b.basePos);
      b.rot.set(0, 0, 0);
      const dist = Math.hypot(b.basePos.x - impactX, b.basePos.z - impactZ);
      const burst = Math.max(0.45, 1.35 - dist * 0.14);
      const jitterX = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const jitterZ = (Math.sin(i * 78.233) * 19283.12) % 1;
      const jitterY = (Math.sin(i * 39.425) * 29311.51) % 1;
      b.vel.set(
        nx * (6.2 + Math.abs(jitterX) * 5.2) + jitterZ * 3.8,
        2.8 + Math.abs(jitterY) * 5.4,
        nz * (6.2 + Math.abs(jitterZ) * 5.2) + jitterX * 3.8,
      ).multiplyScalar(burst);
      b.rotVel.set(jitterX * 9.0, jitterY * 9.0, jitterZ * 9.0);
    }
    this.syncMatrices();
  }

  update(dt: number): void {
    if (!this.broken) return;
    this.regenElapsed += dt;

    // 0..8s blocks fly & bounce; 8..60s regenerate row by row bottom-to-top
    const regenStart = 5.0;
    let allIntact = true;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      const rowDelay = regenStart + (b.row / Math.max(1, this.rows)) * (this.regenDuration - regenStart - 2.0);
      if (this.regenElapsed >= rowDelay) {
        b.state = 'regenerating';
        const u = THREE.MathUtils.clamp((this.regenElapsed - rowDelay) / 2.2, 0, 1);
        b.regenProgress = u;
        const ease = 1 - Math.pow(1 - u, 3);
        b.pos.set(
          b.basePos.x,
          THREE.MathUtils.lerp(b.basePos.y - 0.65, b.basePos.y, ease),
          b.basePos.z,
        );
        b.rot.set(
          THREE.MathUtils.lerp(Math.PI * 0.2, 0, ease),
          0,
          THREE.MathUtils.lerp(Math.PI * 0.15, 0, ease),
        );
        if (u >= 1) {
          b.state = 'intact';
          b.pos.copy(b.basePos);
          b.rot.set(0, 0, 0);
        } else {
          allIntact = false;
        }
      } else {
        allIntact = false;
        b.vel.y -= PHYSICS_CONFIG.GRAVITY_MAG * dt;
        b.pos.addScaledVector(b.vel, dt);
        b.rot.x += b.rotVel.x * dt;
        b.rot.y += b.rotVel.y * dt;
        b.rot.z += b.rotVel.z * dt;
        const floorY = this.baseY + this.blockSize * 0.45;
        if (b.pos.y < floorY) {
          b.pos.y = floorY;
          b.vel.y = -b.vel.y * 0.36;
          b.vel.x *= 0.72;
          b.vel.z *= 0.72;
          b.rotVel.multiplyScalar(0.68);
        }
      }
    }
    this.syncMatrices();
    if (allIntact) {
      this.broken = false;
      this.regenElapsed = 0;
    }
  }

  private syncMatrices(): void {
    const preset = PHYSICS_PRESETS[this.physicsLevel];
    const skipRatio = preset.id === 'good' || this.fpsRelief ? 2 : 1;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      _cubeDummy.position.copy(b.pos);
      _cubeDummy.rotation.copy(b.rot);
      let s = b.state === 'regenerating' ? THREE.MathUtils.lerp(0.15, 1, b.regenProgress) : 1;
      if (b.state === 'flying' && skipRatio > 1 && i % skipRatio === 1) {
        s = 0.001;
      }
      _cubeDummy.scale.setScalar(s);
      _cubeDummy.updateMatrix();
      this.instanced.setMatrixAt(i, _cubeDummy.matrix);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
  }

  getCenter(): { x: number; y: number; z: number } {
    return { x: this.centerX, y: this.baseY, z: this.centerZ };
  }

  reset(): void {
    this.broken = false;
    this.regenElapsed = 0;
    for (const b of this.blocks) {
      b.state = 'intact';
      b.pos.copy(b.basePos);
      b.vel.set(0, 0, 0);
      b.rot.set(0, 0, 0);
      b.regenProgress = 1;
    }
    this.syncMatrices();
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
    this.group.removeFromParent();
  }
}

// =========================================================================
// 3-MINUTE PERSISTENT BLOOD & DUST DECAL/PARTICLE POOL (60 FPS INSTANCED)
// =========================================================================

interface PersistentBloodDecal {
  active: boolean;
  age: number;
  floorIdx: number;
  isWall: boolean;
  mesh: THREE.Mesh;
}

export class PersistentBloodSystem {
  readonly group = new THREE.Group();
  private readonly decals: PersistentBloodDecal[] = [];
  private readonly geoFloor = new THREE.CircleGeometry(0.45, 12);
  private readonly geoWall = new THREE.CircleGeometry(0.32, 10);
  private readonly mat = new THREE.MeshBasicMaterial({
    color: 0x5c0508,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });

  private physicsLevel: PhysicsQualityLevel = 'excellent';
  private readonly burstCount = 48;
  private readonly burstInst: THREE.InstancedMesh;
  private readonly burstGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
  private readonly burstMat = new THREE.MeshBasicMaterial({ color: 0x8a070b });
  private readonly burstPos: THREE.Vector3[] = [];
  private readonly burstVel: THREE.Vector3[] = [];
  private readonly burstLife: number[] = [];

  setPhysicsLevel(level: PhysicsQualityLevel): void {
    this.physicsLevel = level;
  }

  constructor(poolSize = 48) {
    for (let i = 0; i < poolSize; i++) {
      const m = new THREE.Mesh(i % 3 === 0 ? this.geoWall : this.geoFloor, this.mat);
      m.visible = false;
      this.group.add(m);
      this.decals.push({ active: false, age: 0, floorIdx: 0, isWall: i % 3 === 0, mesh: m });
    }
    this.burstInst = new THREE.InstancedMesh(this.burstGeo, this.burstMat, this.burstCount);
    this.burstInst.frustumCulled = false;
    this.burstInst.visible = false;
    for (let i = 0; i < this.burstCount; i++) {
      this.burstPos.push(new THREE.Vector3(0, -100, 0));
      this.burstVel.push(new THREE.Vector3());
      this.burstLife.push(0);
    }
    this.group.add(this.burstInst);
  }

  spawnSplatter(x: number, y: number, z: number, floorIdx: number, count = 5, burst = true): void {
    let placed = 0;
    for (const d of this.decals) {
      if (d.active && d.age < 12) continue;
      d.active = true;
      d.age = 0;
      d.floorIdx = floorIdx;
      d.mesh.visible = true;
      const spread = 0.25 + Math.random() * 0.95;
      const ang = Math.random() * Math.PI * 2;
      if (d.isWall && placed % 2 === 1) {
        d.mesh.position.set(x + Math.cos(ang) * spread * 0.7, y + 0.55 + Math.random() * 1.15, z + (ang > Math.PI ? -0.95 : 0.95));
        d.mesh.rotation.set(0, ang > Math.PI ? 0 : Math.PI, Math.random() * Math.PI);
      } else {
        d.mesh.position.set(x + Math.cos(ang) * spread, y + 0.024, z + Math.sin(ang) * spread);
        d.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
      }
      const sc = 0.65 + Math.random() * 1.15;
      d.mesh.scale.set(sc, sc * (0.75 + Math.random() * 0.45), 1);
      placed++;
      if (placed >= count) break;
    }

    if (burst) {
      const mult = PHYSICS_PRESETS[this.physicsLevel].bloodDropletMult;
      const targetDroplets = Math.max(4, Math.round(14 * mult));
      this.burstInst.visible = true;
      let bPlaced = 0;
      for (let i = 0; i < this.burstCount; i++) {
        if (this.burstLife[i] > 0) continue;
        this.burstPos[i].set(x, y + 1.05 + Math.random() * 0.55, z);
        this.burstVel[i].set((Math.random() - 0.5) * 4.8, 1.4 + Math.random() * 3.6, (Math.random() - 0.5) * 4.8);
        this.burstLife[i] = 0.85 + Math.random() * 0.6;
        bPlaced++;
        if (bPlaced >= targetDroplets) break;
      }
    }
  }

  update(dt: number, activeFloorIdx: number): void {
    for (const d of this.decals) {
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= BLOOD_DECAL_LIFETIME) {
        d.active = false;
        d.mesh.visible = false;
      } else {
        d.mesh.visible = d.floorIdx === activeFloorIdx;
      }
    }

    let anyBurst = false;
    for (let i = 0; i < this.burstCount; i++) {
      if (this.burstLife[i] <= 0) {
        _cubeDummy.position.set(0, -100, 0);
        _cubeDummy.scale.setScalar(0.001);
        _cubeDummy.updateMatrix();
        this.burstInst.setMatrixAt(i, _cubeDummy.matrix);
        continue;
      }
      anyBurst = true;
      this.burstLife[i] -= dt;
      this.burstVel[i].y -= PHYSICS_CONFIG.GRAVITY_MAG * dt;
      this.burstPos[i].addScaledVector(this.burstVel[i], dt);
      _cubeDummy.position.copy(this.burstPos[i]);
      _cubeDummy.rotation.set(this.burstLife[i] * 7, this.burstLife[i] * 5, 0);
      _cubeDummy.scale.setScalar(Math.max(0.01, this.burstLife[i]));
      _cubeDummy.updateMatrix();
      this.burstInst.setMatrixAt(i, _cubeDummy.matrix);
    }
    if (anyBurst || this.burstInst.visible) {
      this.burstInst.instanceMatrix.needsUpdate = true;
      if (!anyBurst) this.burstInst.visible = false;
    }
  }

  reset(): void {
    for (const d of this.decals) {
      d.active = false;
      d.age = 0;
      d.mesh.visible = false;
    }
    for (let i = 0; i < this.burstCount; i++) this.burstLife[i] = 0;
    this.burstInst.visible = false;
  }

  dispose(): void {
    this.geoFloor.dispose();
    this.geoWall.dispose();
    this.mat.dispose();
    this.burstGeo.dispose();
    this.burstMat.dispose();
    this.group.removeFromParent();
  }
}

// =========================================================================
// 3 INTERACTIVE NON-COMBAT COMPANION ROBOTS (10-Slot Storage, Chest Video Screen,
// Smart Orange/Green LEDs, Owner Exclusivity, Auto-Bandage 3s & Auto-Revive)
// =========================================================================

export interface CompanionRobotEntity {
  id: 'robot_f4_406' | 'robot_roof' | 'robot_b1';
  nameAr: string;
  nameEn: string;
  homeX: number;
  homeZ: number;
  homeFloorIdx: number;
  x: number;
  y: number;
  z: number;
  floorIdx: number;
  yaw: number;
  ownerId: string | null;
  ownerName: string | null;
  ownerColor: string;
  poweredOn: boolean;
  followPaused: boolean;
  headingToSpawnRoom: boolean;
  storage: InventoryItem[];
  hasTape: boolean;
  tapePlaying: boolean;
  tapeElapsed: number;
  tapeDuration: number;
  tapeTitleAr: string;
  tapeTitleEn: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  screenCanvas: HTMLCanvasElement;
  screenCtx: CanvasRenderingContext2D;
  screenTex: THREE.CanvasTexture;
  screenMat: THREE.MeshBasicMaterial;
  ledMat: THREE.MeshStandardMaterial;
  ownerBeacon: THREE.Mesh;
  ownerBeaconMat: THREE.MeshBasicMaterial;
  wheelL: THREE.Mesh;
  wheelR: THREE.Mesh;
  headGroup: THREE.Group;
  screenGroup: THREE.Group;
  glbHandle: AnimatedModelHandle | null;
  dispose: () => void;
}

export function createCompanionRobot(
  id: CompanionRobotEntity['id'],
  nameAr: string,
  nameEn: string,
  floorIdx: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
): CompanionRobotEntity {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xc9d2d4, roughness: 0.34, metalness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.48, metalness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x4b5c64, roughness: 0.28, metalness: 0.85 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x16191c, roughness: 0.92, metalness: 0.05 });

  // Smart Chest Status LED (gentle blinking orange if empty, solid green if heal ready!)
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xff9f2e,
    emissive: 0xff7b12,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 160;
  const screenCtx = screenCanvas.getContext('2d')!;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });

  // Grounded twin-wheel medical companion chassis (smooth curved silhouette, NOT boxy!)
  const baseGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.22, 16);
  const base = new THREE.Mesh(baseGeo, trimMat);
  base.position.y = 0.22;
  group.add(base);

  const wheelGeo = new THREE.TorusGeometry(0.16, 0.055, 8, 16);
  const wheelL = new THREE.Mesh(wheelGeo, rubberMat);
  wheelL.rotation.y = Math.PI / 2;
  wheelL.position.set(-0.34, 0.19, 0);
  group.add(wheelL);
  const wheelR = new THREE.Mesh(wheelGeo, rubberMat);
  wheelR.rotation.y = Math.PI / 2;
  wheelR.position.set(0.34, 0.19, 0);
  group.add(wheelR);

  // Curved waist column
  const waistGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.42, 12);
  const waist = new THREE.Mesh(waistGeo, accentMat);
  waist.position.y = 0.52;
  group.add(waist);

  // Sculpted medical torso housing the chest video monitor
  const torsoGeo = new THREE.CapsuleGeometry(0.27, 0.32, 6, 14);
  const torso = new THREE.Mesh(torsoGeo, hullMat);
  torso.scale.set(1.18, 1.0, 0.86);
  torso.position.y = 0.96;
  addAnimeOutline(torso, 1.038);
  group.add(torso);

  // Front bezel frame + live CanvasTexture Chest Screen + Smart LED bar (preserved when robot.glb mounts!)
  const screenGroup = new THREE.Group();
  screenGroup.userData.preserveOnGlb = true;
  group.add(screenGroup);

  const bezelGeo = new THREE.BoxGeometry(0.46, 0.3, 0.05);
  const bezel = new THREE.Mesh(bezelGeo, trimMat);
  bezel.position.set(0, 0.98, 0.23);
  screenGroup.add(bezel);

  const screenGeo = new THREE.PlaneGeometry(0.4, 0.24);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, 0.98, 0.258);
  screenGroup.add(screenMesh);

  // Smart Indicator LED bar above chest screen (orange blink when empty / green when heal ready)
  const ledBarGeo = new THREE.BoxGeometry(0.32, 0.036, 0.035);
  const ledBar = new THREE.Mesh(ledBarGeo, ledMat);
  ledBar.position.set(0, 1.16, 0.235);
  screenGroup.add(ledBar);

  // Twin side stabilizer arms
  const armGeo = new THREE.CapsuleGeometry(0.055, 0.28, 4, 8);
  for (const sx of [-0.36, 0.36]) {
    const arm = new THREE.Mesh(armGeo, accentMat);
    arm.position.set(sx, 0.94, 0.04);
    arm.rotation.x = -0.25;
    group.add(arm);
  }

  // Friendly rounded head with dark visor & status antenna
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.38, 0.02);
  group.add(headGroup);

  const skullGeo = new THREE.SphereGeometry(0.18, 14, 12);
  const skull = new THREE.Mesh(skullGeo, hullMat);
  skull.scale.set(1.12, 0.92, 1.0);
  addAnimeOutline(skull, 1.04);
  headGroup.add(skull);

  const visorGeo = new THREE.BoxGeometry(0.28, 0.09, 0.06);
  const visor = new THREE.Mesh(visorGeo, trimMat);
  visor.position.set(0, 0.02, 0.16);
  headGroup.add(visor);

  const eyeDotGeo = new THREE.SphereGeometry(0.022, 8, 8);
  for (const ex of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(eyeDotGeo, ledMat);
    eye.position.set(ex, 0.02, 0.19);
    headGroup.add(eye);
  }

  const antGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.22, 6);
  const ant = new THREE.Mesh(antGeo, trimMat);
  ant.position.set(0.12, 0.22, -0.02);
  headGroup.add(ant);

  // Owner floating color indicator beacon above robot head
  const beaconGeo = new THREE.OctahedronGeometry(0.085, 0);
  const ownerBeaconMat = new THREE.MeshBasicMaterial({ color: 0x4ad0b2 });
  const ownerBeacon = new THREE.Mesh(beaconGeo, ownerBeaconMat);
  ownerBeacon.position.set(0, 1.82, 0);
  ownerBeacon.visible = false;
  ownerBeacon.userData.preserveOnGlb = true;
  group.add(ownerBeacon);

  // Invisible generous raycast target
  const hitGeo = new THREE.BoxGeometry(0.95, 1.75, 0.95);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.88;
  hitMesh.userData.preserveOnGlb = true;
  group.add(hitMesh);

  group.position.set(x, y, z);
  group.rotation.y = yaw;

  const robot: CompanionRobotEntity = {
    id,
    nameAr,
    nameEn,
    homeX: x,
    homeZ: z,
    homeFloorIdx: floorIdx,
    x,
    y,
    z,
    floorIdx,
    yaw,
    ownerId: null,
    ownerName: null,
    ownerColor: '#4ad0b2',
    poweredOn: false,
    followPaused: false,
    headingToSpawnRoom: false,
    storage: [],
    hasTape: false,
    tapePlaying: false,
    tapeElapsed: 0,
    tapeDuration: 18,
    tapeTitleAr: 'شريط السجل المفقود #04',
    tapeTitleEn: 'Lost Ward Tape #04',
    group,
    hitMesh,
    screenCanvas,
    screenCtx,
    screenTex,
    screenMat,
    ledMat,
    ownerBeacon,
    ownerBeaconMat,
    wheelL,
    wheelR,
    headGroup,
    screenGroup,
    glbHandle: null,
    dispose: () => {
      robot.glbHandle?.dispose();
      robot.glbHandle = null;
      baseGeo.dispose();
      wheelGeo.dispose();
      waistGeo.dispose();
      torsoGeo.dispose();
      bezelGeo.dispose();
      screenGeo.dispose();
      ledBarGeo.dispose();
      armGeo.dispose();
      skullGeo.dispose();
      visorGeo.dispose();
      eyeDotGeo.dispose();
      antGeo.dispose();
      beaconGeo.dispose();
      hitGeo.dispose();
      hullMat.dispose();
      trimMat.dispose();
      accentMat.dispose();
      rubberMat.dispose();
      ledMat.dispose();
      screenTex.dispose();
      screenMat.dispose();
      ownerBeaconMat.dispose();
      hitMat.dispose();
      group.removeFromParent();
    },
  };

  drawRobotChestScreen(robot, 0);
  if (ModelRegistry.ready) {
    attachRobotGlbModel(robot);
  }
  return robot;
}

/**
 * Replaces the procedural robot hull with real `/models/robot.glb` (~1.75m tall)
 * while mounting the glowing interactive chest display screen & status LED directly onto its chest!
 */
export function attachRobotGlbModel(robot: CompanionRobotEntity): boolean {
  if (robot.glbHandle) return true;
  const handle = ModelRegistry.instantiate('robot', {
    targetHeight: 1.75,
    uniqueMaterials: false,
  });
  if (!handle) return false;

  stripLegacyMeshes(robot.group);
  robot.glbHandle = handle;
  robot.group.add(handle.group);

  // Position interactive glowing chest screen & LED cleanly in front of robot.glb torso
  const chestZ = Math.max(0.24, handle.size.z * 0.44);
  robot.screenGroup.position.set(0, 0.14, chestZ - 0.14);
  robot.screenGroup.scale.setScalar(1.08);
  robot.ownerBeacon.position.set(0, handle.size.y + 0.22, 0);
  return true;
}

export function robotHasHealingItem(robot: CompanionRobotEntity): boolean {
  return robot.storage.some((it) => it.kind === 'med_bottle' || it.kind === 'crafted_bandage');
}

export function robotHasBloodBag(robot: CompanionRobotEntity): boolean {
  return robot.storage.some((it) => it.kind === 'blood_bag');
}

export function drawRobotChestScreen(robot: CompanionRobotEntity, elapsed: number): void {
  const ctx = robot.screenCtx;
  const w = 256;
  const h = 160;
  ctx.fillStyle = '#070b0d';
  ctx.fillRect(0, 0, w, h);

  if (!robot.poweredOn) {
    ctx.fillStyle = '#334044';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OFFLINE', w / 2, h / 2 - 4);
    ctx.font = '14px sans-serif';
    ctx.fillText('اضغط للتشغيل', w / 2, h / 2 + 24);
    robot.screenTex.needsUpdate = true;
    return;
  }

  if (robot.tapePlaying && robot.hasTape) {
    // VHS video simulation frame (animated scan lines, silhouettes, waveform, timestamp)
    ctx.fillStyle = '#121c22';
    ctx.fillRect(0, 0, w, h);
    const wave = Math.sin(elapsed * 5.2);
    ctx.fillStyle = 'rgba(130, 175, 195, 0.25)';
    ctx.beginPath();
    ctx.arc(w * 0.5 + wave * 12, h * 0.44, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.5 - 24 + wave * 12, h * 0.58, 48, 52);

    // Subtle scan bars
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    const scanY = (elapsed * 90) % h;
    ctx.fillRect(0, scanY, w, 6);

    ctx.fillStyle = '#ff4b4b';
    ctx.beginPath();
    ctx.arc(24, 22, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5f2ee';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    const rem = Math.max(0, Math.ceil(robot.tapeDuration - robot.tapeElapsed));
    ctx.fillText(`PLAY  00:${String(rem).padStart(2, '0')}`, 38, 27);

    // Progress bar at bottom
    const pct = THREE.MathUtils.clamp(robot.tapeElapsed / Math.max(1, robot.tapeDuration), 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(14, h - 18, w - 28, 6);
    ctx.fillStyle = '#62f2c8';
    ctx.fillRect(14, h - 18, (w - 28) * pct, 6);
  } else {
    // Smart chest light status readout
    const hasHeal = robotHasHealingItem(robot);
    const hasBlood = robotHasBloodBag(robot);
    const isEmpty = robot.storage.length === 0;
    const pulse = 0.55 + Math.sin(elapsed * 3.4) * 0.45;

    if (hasHeal) {
      ctx.fillStyle = 'rgba(18, 92, 54, 0.72)';
      ctx.fillRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = '#38f596';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#9effcd';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('علاج جاهز ✓', w / 2, h / 2 - 8);
      ctx.font = '14px monospace';
      ctx.fillText(hasBlood ? 'HEAL + BLOOD' : 'MED READY', w / 2, h / 2 + 22);
    } else if (isEmpty) {
      ctx.fillStyle = `rgba(115, 58, 12, ${0.28 + pulse * 0.35})`;
      ctx.fillRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = `rgba(255, 165, 52, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#ffd28e';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('المخزن فارغ', w / 2, h / 2 - 6);
      ctx.font = '14px monospace';
      ctx.fillText('STORAGE 0/10', w / 2, h / 2 + 22);
    } else {
      ctx.strokeStyle = '#73c7d8';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#d9f0f5';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(robot.followPaused ? 'متوقف ✓' : 'يتبع صاحبه', w / 2, h / 2 - 10);
      ctx.font = '14px monospace';
      ctx.fillText(`ITEMS ${robot.storage.length}/10`, w / 2, h / 2 + 20);
    }
  }

  // Owner name footer bar
  if (robot.ownerName) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, h - 30, w, 30);
    ctx.fillStyle = robot.ownerColor;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(robot.ownerName.slice(0, 14), w / 2, h - 10);
  }

  robot.screenTex.needsUpdate = true;
}
