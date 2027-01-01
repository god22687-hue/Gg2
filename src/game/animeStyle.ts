import * as THREE from 'three';
import { PHYSICS_CONFIG, PHYSICS_PRESETS, PhysicsQualityLevel } from '../config/realisticPhysics';

let _cachedGradientMap: THREE.DataTexture | null = null;
let _cachedOutlineMat: THREE.MeshBasicMaterial | null = null;
let _cachedPurpleOutlineMat: THREE.MeshBasicMaterial | null = null;
let _cachedCrackTex: THREE.CanvasTexture | null = null;

/**
 * Shared 4-band crisp anime cel-shading gradient map (My Hero One's Justice style).
 * Zero per-mesh texture allocations; safe for steady 60 FPS.
 */
export function getAnimeGradientMap(): THREE.DataTexture {
  if (_cachedGradientMap) return _cachedGradientMap;
  // Crisp stepped brightness levels: deep shadow -> mid shadow -> lit -> bright rim
  const data = new Uint8Array([
    68, 68, 80, 255,
    132, 132, 146, 255,
    208, 208, 214, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _cachedGradientMap = tex;
  return tex;
}

/**
 * Shared inverted-hull ink outline material for stylized anime character crispness.
 */
export function getAnimeOutlineMaterial(variant: 'ink' | 'purple' = 'ink'): THREE.MeshBasicMaterial {
  if (variant === 'purple') {
    if (_cachedPurpleOutlineMat) return _cachedPurpleOutlineMat;
    _cachedPurpleOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x3b0764,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.9,
    });
    return _cachedPurpleOutlineMat;
  }
  if (_cachedOutlineMat) return _cachedOutlineMat;
  _cachedOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x07080d,
    side: THREE.BackSide,
  });
  return _cachedOutlineMat;
}

/**
 * Lightweight single-mesh inverted-hull outline child for anime cel look.
 */
export function addAnimeOutline(
  mesh: THREE.Mesh,
  thickness = 1.045,
  variant: 'ink' | 'purple' = 'ink',
): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getAnimeOutlineMaterial(variant));
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.frustumCulled = true;
  outline.name = 'anime_outline';
  mesh.add(outline);
  return outline;
}

/**
 * Create a radial deep ground impact crack CanvasTexture with scorch rim.
 */
export function getGroundCrackTexture(): THREE.CanvasTexture {
  if (_cachedCrackTex) return _cachedCrackTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Scorch/dust crater halo
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(8, 6, 8, 0.92)');
  halo.addColorStop(0.28, 'rgba(20, 16, 18, 0.78)');
  halo.addColorStop(0.62, 'rgba(32, 26, 26, 0.36)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Subtle inner depression ring
  ctx.strokeStyle = 'rgba(10, 8, 10, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp anime fracture rays
  const rays = 11;
  for (let i = 0; i < rays; i++) {
    const baseAngle = (i / rays) * Math.PI * 2 + (Math.sin(i * 7.3) * 0.24);
    const len = 62 + Math.abs(Math.sin(i * 3.9)) * 56;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    let px = cx;
    let py = cy;
    const segs = 5;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const jitter = (Math.sin(i * 11.7 + s * 5.2) * 0.22);
      const nx = cx + Math.cos(baseAngle + jitter) * (len * t);
      const ny = cy + Math.sin(baseAngle + jitter) * (len * t);
      ctx.lineTo(nx, ny);
      if (s === 2 || s === 3) {
        // Branch crack
        ctx.save();
        ctx.strokeStyle = 'rgba(5, 4, 6, 0.92)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        const ba = baseAngle + (s === 2 ? 0.52 : -0.48);
        ctx.lineTo(nx + Math.cos(ba) * 26, ny + Math.sin(ba) * 26);
        ctx.stroke();
        ctx.restore();
      }
      px = nx;
      py = ny;
    }
    ctx.strokeStyle = 'rgba(220, 210, 200, 0.22)';
    ctx.lineWidth = 5.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(6, 5, 8, 0.96)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    void px;
    void py;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedCrackTex = tex;
  return tex;
}

interface ActiveCrack {
  group: THREE.Group;
  decal: THREE.Mesh;
  shards: THREE.Mesh[];
  age: number;
  life: number;
  baseScale: number;
  reliefHeight: number;
  mat: THREE.MeshBasicMaterial;
}

interface ActiveParticle {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
  grow: number;
  kind: 'dust' | 'spark' | 'fire' | 'smoke' | 'purple';
  rot: number;
}

/**
 * Pooled, zero-GC Anime Combat FX system:
 * - Dynamic 3D Relief Ground Impact Cracks (decal + raised shaded concrete fracture rims)
 * - Flying dust & spark bursts (gravity-aware)
 * - Anime cel-shaded fire / purple shockwave & smoke plumes
 * - Scales dynamically with PhysicsQualityLevel ('good' | 'excellent' | 'legendary') and FPS relief
 */
export class GroundCrackAndFireFX {
  readonly group = new THREE.Group();
  private cracks: ActiveCrack[] = [];
  private crackPool: ActiveCrack[] = [];
  private crackGeo = new THREE.PlaneGeometry(1, 1);
  private shardGeo = new THREE.BoxGeometry(0.28, 0.08, 0.14);
  private shardMat = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.92,
    metalness: 0.08,
  });

  private physicsLevel: PhysicsQualityLevel = 'excellent';
  private fpsRelief = false;

  private readonly MAX_PARTICLES = 180;
  private particles: ActiveParticle[] = [];
  private instMesh: THREE.InstancedMesh;
  private particleGeo = new THREE.IcosahedronGeometry(0.14, 0);
  private particleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  private _dummy = new THREE.Object3D();
  private _color = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.group.name = 'anime_combat_fx';
    this.crackGeo.rotateX(-Math.PI / 2);

    this.instMesh = new THREE.InstancedMesh(this.particleGeo, this.particleMat, this.MAX_PARTICLES);
    this.instMesh.frustumCulled = false;
    this.instMesh.count = this.MAX_PARTICLES;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        alive: false,
        x: 0, y: -999, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 0, life: 1, scale: 0, grow: 0,
        kind: 'dust', rot: 0,
      });
      this._dummy.position.set(0, -999, 0);
      this._dummy.scale.setScalar(0);
      this._dummy.updateMatrix();
      this.instMesh.setMatrixAt(i, this._dummy.matrix);
      this.instMesh.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.instMesh.instanceMatrix.needsUpdate = true;
    if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true;
    this.group.add(this.instMesh);
    scene.add(this.group);
  }

  setPhysicsLevel(level: PhysicsQualityLevel): void {
    this.physicsLevel = level;
  }

  setFpsRelief(active: boolean): void {
    this.fpsRelief = active;
  }

  private spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    life: number, scale: number, grow: number,
    kind: ActiveParticle['kind'],
  ) {
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.alive) {
        p.alive = true;
        p.x = x; p.y = y; p.z = z;
        p.vx = vx; p.vy = vy; p.vz = vz;
        p.age = 0; p.life = life;
        p.scale = scale; p.grow = grow;
        p.kind = kind;
        p.rot = Math.random() * Math.PI * 2;
        return;
      }
    }
  }

  /**
   * Spawn dust plume burst (reusable for statue shatter, wall smash, heavy falls).
   */
  spawnDustCloud(x: number, y: number, z: number, count = 14, radius = 1.2): void {
    const preset = PHYSICS_PRESETS[this.physicsLevel];
    const mult = preset.dustCountMult * (this.fpsRelief ? 0.5 : 1.0);
    const n = Math.max(4, Math.round(count * mult));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.45;
      const r = Math.random() * radius;
      const spd = 1.4 + Math.random() * 2.8;
      this.spawnParticle(
        x + Math.cos(a) * r, y + 0.14 + Math.random() * 0.35, z + Math.sin(a) * r,
        Math.cos(a) * spd, 1.0 + Math.random() * 2.2, Math.sin(a) * spd,
        0.95 + Math.random() * 0.65,
        1.55 + (preset.id === 'legendary' ? 0.6 : 0),
        2.6,
        i % 3 === 0 ? 'smoke' : 'dust',
      );
    }
  }

  /**
   * Spawn 3D relief ground fracture (shaded decal + raised rim shards) + dust/sparks + anime fire/smoke burst.
   */
  spawnImpact(
    x: number,
    y: number,
    z: number,
    intensity: 'normal' | 'legendary' = 'normal',
  ) {
    const isLeg = intensity === 'legendary';
    const preset = PHYSICS_PRESETS[this.physicsLevel];
    const fxMult = this.fpsRelief ? 0.55 : 1.0;
    const baseScale = (isLeg ? 3.8 : 2.15) * preset.crackScaleMult;

    // 1. Dynamic 3D Relief Ground Crack (decal + raised concrete shards)
    let entry = this.crackPool.pop();
    if (!entry) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        map: getGroundCrackTexture(),
        color: isLeg ? 0xd8b4fe : 0xffffff,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const decal = new THREE.Mesh(this.crackGeo, mat);
      grp.add(decal);

      // 8 raised angled 3D concrete fracture rim shards around crater
      const shards: THREE.Mesh[] = [];
      for (let s = 0; s < 8; s++) {
        const sm = new THREE.Mesh(this.shardGeo, this.shardMat);
        const a = (s / 8) * Math.PI * 2 + (s % 2) * 0.18;
        const r = 0.24 + (s % 3) * 0.06;
        sm.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r);
        sm.rotation.set(0.32 + (s % 2) * 0.16, -a, 0.14);
        sm.receiveShadow = true;
        sm.castShadow = preset.heavyShadows && !this.fpsRelief;
        grp.add(sm);
        shards.push(sm);
      }
      this.group.add(grp);
      entry = {
        group: grp,
        decal,
        shards,
        age: 0,
        life: preset.crackLifeSec,
        baseScale,
        reliefHeight: preset.crackReliefHeight,
        mat,
      };
    } else {
      entry.mat.color.setHex(isLeg ? 0xd8b4fe : 0xffffff);
      entry.mat.opacity = 0.96;
      entry.group.visible = true;
      entry.age = 0;
      entry.life = isLeg ? preset.crackLifeSec * 1.4 : preset.crackLifeSec;
      entry.baseScale = baseScale;
      entry.reliefHeight = preset.crackReliefHeight;
    }

    const shardShowCount = preset.id === 'good' ? 4 : preset.id === 'legendary' ? 8 : 6;
    for (let s = 0; s < entry.shards.length; s++) {
      const sm = entry.shards[s];
      sm.visible = s < shardShowCount;
      sm.scale.set(1.0, Math.max(0.4, (entry.reliefHeight / 0.075) * (isLeg ? 1.65 : 1.0)), 1.0);
      sm.castShadow = preset.heavyShadows && !this.fpsRelief;
    }

    entry.group.position.set(x, y + 0.022, z);
    entry.group.rotation.y = Math.random() * Math.PI * 2;
    entry.group.scale.setScalar(baseScale * 0.35);
    this.cracks.push(entry);

    // Cap active cracks by physics level for guaranteed 60 FPS
    const maxCracks = this.fpsRelief ? Math.min(6, preset.maxActiveCracks) : preset.maxActiveCracks;
    while (this.cracks.length > maxCracks) {
      const oldest = this.cracks.shift()!;
      oldest.group.visible = false;
      this.crackPool.push(oldest);
    }

    // 2. Dust ring (scaled by preset & FPS relief)
    const dustCount = Math.max(4, Math.round((isLeg ? 18 : 10) * preset.dustCountMult * fxMult));
    for (let i = 0; i < dustCount; i++) {
      const a = (i / dustCount) * Math.PI * 2 + Math.random() * 0.35;
      const spd = (isLeg ? 4.4 : 2.6) + Math.random() * 2.2;
      this.spawnParticle(
        x + Math.cos(a) * 0.25, y + 0.08, z + Math.sin(a) * 0.25,
        Math.cos(a) * spd, 0.9 + Math.random() * 1.9, Math.sin(a) * spd,
        0.55 + Math.random() * 0.35, isLeg ? 1.65 : 1.15, 2.2, 'dust',
      );
    }

    // 3. Sparks
    const sparkCount = Math.max(3, Math.round((isLeg ? 16 : 8) * preset.debrisCountMult * fxMult));
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (isLeg ? 6.2 : 3.8) + Math.random() * 3.4;
      this.spawnParticle(
        x, y + 0.16, z,
        Math.cos(a) * spd, 2.6 + Math.random() * 4.1, Math.sin(a) * spd,
        0.38 + Math.random() * 0.28, isLeg ? 0.58 : 0.42, -0.5, 'spark',
      );
    }

    // 4. Anime Fire & Smoke (legendary adds dramatic purple energy fire!)
    const fireCount = Math.max(2, Math.round((isLeg ? 16 : 6) * preset.dustCountMult * fxMult));
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (isLeg ? 1.05 : 0.45);
      this.spawnParticle(
        x + Math.cos(a) * r, y + 0.14, z + Math.sin(a) * r,
        Math.cos(a) * 1.1, 1.8 + Math.random() * (isLeg ? 4.4 : 2.3), Math.sin(a) * 1.1,
        0.48 + Math.random() * 0.45,
        isLeg ? 1.8 : 1.05,
        isLeg ? 1.9 : 1.1,
        isLeg && i % 2 === 0 ? 'purple' : 'fire',
      );
    }

    const smokeCount = Math.max(2, Math.round((isLeg ? 12 : 5) * preset.dustCountMult * fxMult));
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnParticle(
        x + Math.cos(a) * 0.4, y + 0.28, z + Math.sin(a) * 0.4,
        Math.cos(a) * 0.9, 1.3 + Math.random() * 1.8, Math.sin(a) * 0.9,
        1.1 + Math.random() * 0.65, isLeg ? 2.1 : 1.35, 2.4, 'smoke',
      );
    }
  }

  update(dt: number) {
    // Update 3D relief ground fracture groups
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.age += dt;
      // Snap-open anime impact feel
      const pop = Math.min(1, c.age / 0.12);
      const ease = 1 - Math.pow(1 - pop, 3);
      const s = c.baseScale * (0.35 + 0.65 * ease);
      c.group.scale.set(s, 1, s);
      if (c.age > c.life - 4) {
        const fade = Math.max(0, (c.life - c.age) / 4);
        c.mat.opacity = fade * 0.96;
        for (const sh of c.shards) {
          sh.scale.y = Math.max(0.05, fade * (c.reliefHeight / 0.075));
        }
      }
      if (c.age >= c.life) {
        c.group.visible = false;
        this.crackPool.push(c);
        this.cracks.splice(i, 1);
      }
    }

    // Update instanced combat particles
    let dirty = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.alive) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.instMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      const t = p.age / p.life;
      if (p.kind === 'spark') {
        p.vy -= PHYSICS_CONFIG.GRAVITY_MAG * dt;
      } else if (p.kind === 'dust') {
        p.vy -= 2.2 * dt;
        p.vx *= 0.92;
        p.vz *= 0.92;
      } else {
        // Fire / smoke / purple rise
        p.vy += (p.kind === 'smoke' ? 0.6 : 1.4) * dt;
        p.vx *= 0.95;
        p.vz *= 0.95;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += dt * 4.2;

      const s = Math.max(0.01, (p.scale + p.grow * t) * (1 - t * 0.72));
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.rot * 0.7, p.rot, 0);
      if (p.kind === 'spark') {
        this._dummy.scale.set(s * 0.45, s * 1.45, s * 0.45);
      } else {
        this._dummy.scale.setScalar(s);
      }
      this._dummy.updateMatrix();
      this.instMesh.setMatrixAt(i, this._dummy.matrix);

      if (p.kind === 'fire') {
        this._color.setHex(t < 0.35 ? 0xfef08a : t < 0.7 ? 0xf97316 : 0xb91c1c);
      } else if (p.kind === 'purple') {
        this._color.setHex(t < 0.4 ? 0xf0abfc : t < 0.75 ? 0x9333ea : 0x4c1d95);
      } else if (p.kind === 'spark') {
        this._color.setHex(t < 0.5 ? 0xffffff : 0xfbbf24);
      } else if (p.kind === 'smoke') {
        this._color.setHex(0x27272a);
      } else {
        this._color.setHex(0x9ca3af);
      }
      this.instMesh.setColorAt(i, this._color);
    }

    if (dirty) {
      this.instMesh.instanceMatrix.needsUpdate = true;
      if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    this.crackGeo.dispose();
    this.shardGeo.dispose();
    this.shardMat.dispose();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    for (const c of this.cracks) c.mat.dispose();
    for (const m of this.crackPool) m.mat.dispose();
    this.group.parent?.remove(this.group);
  }
}
