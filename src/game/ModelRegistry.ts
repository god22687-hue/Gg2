import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export type ModelId =
  | 'player1'
  | 'player2'
  | 'player3'
  | 'player4'
  | 'player5'
  | 'zombie'
  | 'gorilla'
  | 'robot'
  | 'ghoul'
  | 'bacteria'
  | 'ghost'
  | 'mannequin'
  | 'dog'
  | 'snake'
  | 'scorpion'
  | 'crow'
  | 'bat'
  | 'wheelchair';

export type ModelAnimState = 'idle' | 'walk' | 'run' | 'attack' | 'fly' | 'dead';

export interface ModelSpec {
  id: ModelId;
  url: string;
  targetHeight: number;
  labelAr: string;
  labelEn: string;
  envMapIntensity: number;
  darkLift?: number; // Subtle emissive lift factor for very dark horror models
  rotationYOffset?: number;
  optional?: boolean;
  /** If true, normalize using max horizontal span instead of Y height */
  scaleBySpan?: boolean;
  targetSpan?: number;
}

export const MODEL_SPECS: readonly ModelSpec[] = [
  { id: 'player1', url: '/models/player1.glb', targetHeight: 1.72, labelAr: 'الناجية سارة', labelEn: 'Sarah', envMapIntensity: 1.45 },
  { id: 'player2', url: '/models/player2.glb', targetHeight: 1.82, labelAr: 'الناجي مارك', labelEn: 'Mark', envMapIntensity: 1.45 },
  { id: 'player3', url: '/models/player3.glb', targetHeight: 1.78, labelAr: 'الناجي ديفيد', labelEn: 'David', envMapIntensity: 1.45 },
  { id: 'player4', url: '/models/player4.glb', targetHeight: 1.76, labelAr: 'الناجي دانيال', labelEn: 'Daniel', envMapIntensity: 1.45 },
  { id: 'player5', url: '/models/player5.glb', targetHeight: 1.68, labelAr: 'الناجية إميلي', labelEn: 'Emily', envMapIntensity: 1.45 },
  { id: 'zombie', url: '/models/zombie.glb', targetHeight: 2.30, labelAr: 'الزومبي الزعيم', labelEn: 'Giant Zombie', envMapIntensity: 1.35, darkLift: 0.08 },
  { id: 'gorilla', url: '/models/gorilla.glb', targetHeight: 3.20, labelAr: 'الغوريلا الضخمة', labelEn: 'Black Gorilla Boss', envMapIntensity: 1.4, darkLift: 0.14 },
  { id: 'robot', url: '/models/robot.glb', targetHeight: 1.75, labelAr: 'الروبوت المرافق', labelEn: 'Companion Robot', envMapIntensity: 1.65 },
  { id: 'ghoul', url: '/models/ghoul.glb', targetHeight: 2.05, labelAr: 'الوحش المطارد', labelEn: 'Ghoul Stalker', envMapIntensity: 1.35, darkLift: 0.10 },
  { id: 'bacteria', url: '/models/bacteria.glb', targetHeight: 2.95, labelAr: 'كائن البكتيريا', labelEn: 'Bacteria Entity', envMapIntensity: 1.25, darkLift: 0.09 },
  { id: 'ghost', url: '/models/ghost.glb', targetHeight: 1.95, labelAr: 'الشبح', labelEn: 'Hallway Ghost', envMapIntensity: 1.5, darkLift: 0.25 },
  { id: 'mannequin', url: '/models/mannequin.glb', targetHeight: 1.80, labelAr: 'المانيكان', labelEn: 'Mannequin', envMapIntensity: 1.45 },
  { id: 'dog', url: '/models/dog.glb', targetHeight: 0.80, labelAr: 'كلب الحراسة', labelEn: 'Guard Dog', envMapIntensity: 1.4, darkLift: 0.10 },
  { id: 'snake', url: '/models/snake.glb', targetHeight: 0.40, scaleBySpan: true, targetSpan: 1.05, labelAr: 'الثعبان', labelEn: 'Snake', envMapIntensity: 1.45, darkLift: 0.10 },
  { id: 'scorpion', url: '/models/scorpion.glb', targetHeight: 0.36, scaleBySpan: true, targetSpan: 0.72, labelAr: 'العقرب', labelEn: 'Scorpion', envMapIntensity: 1.5, darkLift: 0.12 },
  { id: 'crow', url: '/models/crow.glb', targetHeight: 0.44, labelAr: 'الغراب', labelEn: 'Crow', envMapIntensity: 1.4, darkLift: 0.12 },
  { id: 'bat', url: '/models/bat.glb', targetHeight: 0.32, scaleBySpan: true, targetSpan: 0.52, labelAr: 'الخفاش', labelEn: 'Bat', envMapIntensity: 1.4, darkLift: 0.14 },
  { id: 'wheelchair', url: '/models/wheelchair.glb', targetHeight: 1.02, labelAr: 'الكرسي المتحرك', labelEn: 'Wheelchair', envMapIntensity: 1.5, optional: true },
];

export const PLAYER_MODEL_IDS: readonly ModelId[] = [
  'player1',
  'player2',
  'player3',
  'player4',
  'player5',
];

export interface ModelLoadProgress {
  loaded: number;
  total: number;
  percent: number;
  currentId: ModelId | null;
  currentLabelAr: string;
  currentLabelEn: string;
  done: boolean;
  loadedIds: ModelId[];
  failedIds: ModelId[];
}

export interface NormalizedAsset {
  spec: ModelSpec;
  gltf: GLTF;
  animations: THREE.AnimationClip[];
  /** Bounding box measurements after scaling & grounding to y = 0 */
  size: THREE.Vector3;
  scaleFactor: number;
  offset: THREE.Vector3;
  /** First valid mesh geometry + material normalized for InstancedMesh (e.g. bats) */
  batGeometry?: THREE.BufferGeometry;
  batMaterial?: THREE.MeshStandardMaterial;
}

export interface ModelInstanceOptions {
  /** Override target height in meters */
  targetHeight?: number;
  /** Clone materials so tint/emissive flashes don't affect other clones */
  uniqueMaterials?: boolean;
  /** Extra uniform scale multiplier */
  scaleMult?: number;
  /** Force rotation offset around Y (radians) */
  rotYOffset?: number;
  /** Enable translucent ghostly styling */
  ghostly?: boolean;
  /** Enable petrified stone styling (rooftop statue) */
  stoneStatue?: boolean;
  /** Slight base color tint */
  tintHex?: number;
  /** Override envMapIntensity */
  envMapIntensity?: number;
}

export interface AnimatedModelHandle {
  id: ModelId;
  /** Root pivot grounded at y = 0 */
  group: THREE.Group;
  /** Animated inner wrapper holding the cloned GLB (bobbing/sway/tilt applied here) */
  inner: THREE.Group;
  /** Cloned materials when uniqueMaterials=true (for hit flash / purple phase / fading) */
  materials: THREE.MeshStandardMaterial[];
  /** Whether the GLB has embedded keyframe animation clips */
  hasClips: boolean;
  mixer: THREE.AnimationMixer | null;
  size: THREE.Vector3;
  setState: (state: ModelAnimState, speed?: number) => void;
  update: (dt: number, opts?: { speed?: number; moving?: boolean; attacking?: boolean; crouching?: boolean; flying?: boolean; slithering?: boolean; phaseOffset?: number }) => void;
  setEmissiveFlash: (hex: number, intensity: number) => void;
  setOpacity: (opacity: number) => void;
  dispose: () => void;
}

// Reusable scratch math objects (zero GC in loop)
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _white = new THREE.Color(0xffffff);

function ensureStandardMaterial(
  mat: THREE.Material,
  spec: ModelSpec,
  opts?: ModelInstanceOptions,
): THREE.MeshStandardMaterial {
  let std: THREE.MeshStandardMaterial;
  if (mat instanceof THREE.MeshStandardMaterial) {
    std = opts?.uniqueMaterials || opts?.ghostly || opts?.stoneStatue ? mat.clone() : mat;
  } else {
    const anyMat = mat as THREE.MeshBasicMaterial & THREE.MeshPhongMaterial;
    std = new THREE.MeshStandardMaterial({
      color: anyMat.color ? anyMat.color.clone() : _white.clone(),
      map: anyMat.map ?? null,
      transparent: Boolean(anyMat.transparent),
      opacity: typeof anyMat.opacity === 'number' ? anyMat.opacity : 1,
      roughness: 0.72,
      metalness: 0.08,
      side: anyMat.side ?? THREE.FrontSide,
    });
  }

  // Ensure crisp color space on albedo maps
  if (std.map) {
    std.map.colorSpace = THREE.SRGBColorSpace;
  }
  if (std.emissiveMap) {
    std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
  }

  std.envMapIntensity = opts?.envMapIntensity ?? spec.envMapIntensity;

  // Keep PBR materials readable in dark horror corridors & under flashlight/candles
  if (std.roughness > 0.94) std.roughness = 0.88;
  if (spec.darkLift && !opts?.stoneStatue) {
    if (!std.emissiveMap && std.emissive.getHex() === 0x000000) {
      std.emissive.setHex(0x1f2830);
      std.emissiveIntensity = Math.max(std.emissiveIntensity, spec.darkLift);
    }
  }

  if (opts?.tintHex !== undefined) {
    std.color.multiply(new THREE.Color(opts.tintHex));
  }

  if (opts?.ghostly) {
    std.color.lerp(new THREE.Color(0xc8ecff), 0.55);
    std.emissive.setHex(0x2d6278);
    std.emissiveIntensity = 0.85;
    std.transparent = true;
    std.opacity = 0.62;
    std.depthWrite = false;
  }

  if (opts?.stoneStatue) {
    std.map = null;
    std.normalMap = null;
    std.color.setHex(0x4b5156);
    std.roughness = 0.94;
    std.metalness = 0.08;
    std.emissive.setHex(0x0c141c);
    std.emissiveIntensity = 0.18;
  }

  std.needsUpdate = true;
  return std;
}

function classifyClips(clips: THREE.AnimationClip[]): {
  idle: THREE.AnimationClip | null;
  walk: THREE.AnimationClip | null;
  run: THREE.AnimationClip | null;
  attack: THREE.AnimationClip | null;
  fly: THREE.AnimationClip | null;
  dead: THREE.AnimationClip | null;
  fallback: THREE.AnimationClip | null;
} {
  const find = (re: RegExp) => clips.find((c) => re.test(c.name.toLowerCase())) ?? null;
  const fallback = clips.length > 0 ? clips[0] : null;
  return {
    idle: find(/idle|breath|stand|wait|rest|pose/) ?? fallback,
    walk: find(/walk|patrol|stroll|crawl|slither|move|creep/) ?? fallback,
    run: find(/run|sprint|chase|charge|gallop|dash/) ?? find(/walk|move/) ?? fallback,
    attack: find(/attack|bite|hit|slash|smash|roar|punch|strike|swing/) ?? null,
    fly: find(/fly|flap|glide|hover|wing/) ?? fallback,
    dead: find(/dead|death|die|fall|collapse/) ?? null,
    fallback,
  };
}

/**
 * Safely dispose & remove old procedural primitive meshes from a group
 * while keeping helper objects tagged with `userData.preserveOnGlb === true`.
 */
export function stripLegacyMeshes(group: THREE.Group): void {
  const toRemove: THREE.Object3D[] = [];
  for (const child of group.children) {
    if (child.userData?.preserveOnGlb) continue;
    toRemove.push(child);
  }
  for (const child of toRemove) {
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose?.();
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) m?.dispose?.();
        } else {
          obj.material?.dispose?.();
        }
      }
    });
    group.remove(child);
  }
}

/**
 * Unified Singleton Model Registry for loading, auto-normalizing, grounding,
 * SkeletonUtils cloning, and driving embedded or procedural animations for all 17+ GLBs.
 */
class ModelRegistryImpl {
  private readonly loader = new GLTFLoader();
  private readonly assets = new Map<ModelId, NormalizedAsset>();
  private readonly failedIds = new Set<ModelId>();
  private loadPromise: Promise<ModelLoadProgress> | null = null;
  private isLoaded = false;

  constructor() {
    THREE.Cache.enabled = true;
  }

  has(id: ModelId): boolean {
    return this.assets.has(id);
  }

  get loadedCount(): number {
    return this.assets.size;
  }

  getAsset(id: ModelId): NormalizedAsset | null {
    return this.assets.get(id) ?? null;
  }

  getLoadedIds(): ModelId[] {
    return Array.from(this.assets.keys());
  }

  getFailedIds(): ModelId[] {
    return Array.from(this.failedIds);
  }

  get ready(): boolean {
    return this.isLoaded;
  }

  private async loadOne(spec: ModelSpec): Promise<NormalizedAsset | null> {
    if (this.assets.has(spec.id)) return this.assets.get(spec.id)!;

    // For optional models (like wheelchair.glb), do a quick HEAD/fetch check first
    if (spec.optional) {
      try {
        const res = await fetch(spec.url, { method: 'HEAD' });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || ct.includes('text/html')) {
          return null;
        }
      } catch {
        return null;
      }
    }

    try {
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        this.loader.load(spec.url, resolve, undefined, reject);
      });

      const root = gltf.scene;
      root.updateMatrixWorld(true);

      // Compute exact bounding box & uniform scale factor
      _box.setFromObject(root);
      if (_box.isEmpty()) {
        throw new Error(`Empty bounding box for ${spec.id}`);
      }
      _box.getSize(_size);
      _box.getCenter(_center);

      let scaleFactor = 1.0;
      if (spec.scaleBySpan && spec.targetSpan) {
        const maxSpan = Math.max(_size.x, _size.z, _size.y, 0.001);
        scaleFactor = spec.targetSpan / maxSpan;
      } else {
        const h = Math.max(_size.y, 0.001);
        scaleFactor = spec.targetHeight / h;
      }

      // Guard against crazy scales on malformed files
      scaleFactor = THREE.MathUtils.clamp(scaleFactor, 0.001, 200);

      const offset = new THREE.Vector3(
        -_center.x * scaleFactor,
        -_box.min.y * scaleFactor,
        -_center.z * scaleFactor,
      );
      const scaledSize = _size.clone().multiplyScalar(scaleFactor);

      // Pre-optimize source meshes & materials once for zero-overhead cloning
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          if (obj instanceof THREE.SkinnedMesh) {
            obj.frustumCulled = false;
          }
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map((m) => ensureStandardMaterial(m, spec));
          } else if (obj.material) {
            obj.material = ensureStandardMaterial(obj.material, spec);
          }
        }
      });

      // Optimize embedded animations
      const animations = (gltf.animations ?? []).map((clip) => {
        const cloned = clip.clone();
        cloned.optimize();
        return cloned;
      });

      const asset: NormalizedAsset = {
        spec,
        gltf,
        animations,
        size: scaledSize,
        scaleFactor,
        offset,
      };

      // Extract a clean normalized mesh geometry for single-draw-call InstancedMesh bats
      if (spec.id === 'bat') {
        let bestMesh: THREE.Mesh | null = null;
        let maxVerts = 0;
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry) {
            const count = obj.geometry.attributes?.position?.count ?? 0;
            if (count > maxVerts) {
              maxVerts = count;
              bestMesh = obj;
            }
          }
        });
        if (bestMesh) {
          const bm = bestMesh as THREE.Mesh;
          const geo = bm.geometry.clone();
          geo.applyMatrix4(bm.matrixWorld);
          const gBox = new THREE.Box3().setFromBufferAttribute(
            geo.attributes.position as THREE.BufferAttribute,
          );
          const gSize = new THREE.Vector3();
          const gCenter = new THREE.Vector3();
          gBox.getSize(gSize);
          gBox.getCenter(gCenter);
          const span = Math.max(gSize.x, gSize.z, gSize.y, 0.001);
          const batScale = 0.56 / span;
          geo.translate(-gCenter.x, -gCenter.y, -gCenter.z);
          geo.scale(batScale, batScale, batScale);
          geo.computeBoundingSphere();
          const srcMat = Array.isArray(bm.material) ? bm.material[0] : bm.material;
          asset.batGeometry = geo;
          asset.batMaterial = ensureStandardMaterial(
            srcMat ?? new THREE.MeshStandardMaterial({ color: 0x161418 }),
            spec,
          );
        }
      }

      this.assets.set(spec.id, asset);
      return asset;
    } catch (err) {
      if (!spec.optional) {
        console.warn(`[ModelRegistry] Failed to load ${spec.url}:`, err);
        this.failedIds.add(spec.id);
      }
      return null;
    }
  }

  /**
   * Loads all required 17 GLB models (plus optional wheelchair.glb probe) with bounded concurrency
   * so mobile CPUs remain responsive while updating the progress bar smoothly.
   */
  loadAll(onProgress?: (p: ModelLoadProgress) => void): Promise<ModelLoadProgress> {
    if (this.loadPromise) return this.loadPromise;

    const requiredSpecs = MODEL_SPECS.filter((s) => !s.optional);
    const optionalSpecs = MODEL_SPECS.filter((s) => s.optional);
    const total = requiredSpecs.length;
    let loaded = 0;

    const emit = (current: ModelSpec | null, done: boolean) => {
      onProgress?.({
        loaded,
        total,
        percent: total > 0 ? Math.round((loaded / total) * 100) : 100,
        currentId: current?.id ?? null,
        currentLabelAr: current?.labelAr ?? (done ? 'جاهز!' : 'جارٍ التحميل...'),
        currentLabelEn: current?.labelEn ?? (done ? 'Ready!' : 'Loading...'),
        done,
        loadedIds: this.getLoadedIds(),
        failedIds: this.getFailedIds(),
      });
    };

    emit(requiredSpecs[0] ?? null, false);

    this.loadPromise = (async () => {
      const queue = [...requiredSpecs];
      const concurrency = 4;

      const worker = async () => {
        while (queue.length > 0) {
          const spec = queue.shift()!;
          emit(spec, false);
          await this.loadOne(spec);
          loaded += 1;
          emit(spec, false);
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));

      // Silently probe optional wheelchair.glb without blocking progress
      await Promise.all(optionalSpecs.map((s) => this.loadOne(s)));

      this.isLoaded = true;
      const finalProgress: ModelLoadProgress = {
        loaded,
        total,
        percent: 100,
        currentId: null,
        currentLabelAr: 'تم تحميل جميع المجسمات',
        currentLabelEn: 'All models loaded',
        done: true,
        loadedIds: this.getLoadedIds(),
        failedIds: this.getFailedIds(),
      };
      onProgress?.(finalProgress);
      return finalProgress;
    })();

    return this.loadPromise;
  }

  /**
   * Instantiates a normalized, ground-pivoted clone using SkeletonUtils.clone
   * with AnimationMixer (if clips exist) and smooth procedural animation fallback.
   */
  instantiate(id: ModelId, opts?: ModelInstanceOptions): AnimatedModelHandle | null {
    const asset = this.assets.get(id);
    if (!asset) return null;

    const { spec, gltf, animations } = asset;
    const clonedScene = SkeletonUtils.clone(gltf.scene) as THREE.Group;

    const group = new THREE.Group();
    group.name = `glb_root_${id}`;

    const inner = new THREE.Group();
    inner.name = `glb_inner_${id}`;
    group.add(inner);

    const scaleMult =
      (opts?.targetHeight ? opts.targetHeight / spec.targetHeight : 1.0) * (opts?.scaleMult ?? 1.0);
    const finalScale = asset.scaleFactor * scaleMult;
    clonedScene.scale.setScalar(finalScale);
    clonedScene.position.copy(asset.offset).multiplyScalar(scaleMult);
    if (opts?.rotYOffset !== undefined || spec.rotationYOffset !== undefined) {
      clonedScene.rotation.y = opts?.rotYOffset ?? spec.rotationYOffset ?? 0;
    }

    const materials: THREE.MeshStandardMaterial[] = [];
    const baseEmissive = new Map<THREE.MeshStandardMaterial, { hex: number; intensity: number }>();

    clonedScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        if (obj instanceof THREE.SkinnedMesh) {
          obj.frustumCulled = false;
        }
        const applyMat = (m: THREE.Material) => {
          const std = ensureStandardMaterial(m, spec, opts);
          if (opts?.uniqueMaterials || opts?.ghostly || opts?.stoneStatue) {
            materials.push(std);
            baseEmissive.set(std, { hex: std.emissive.getHex(), intensity: std.emissiveIntensity });
          }
          return std;
        };
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map(applyMat);
        } else if (obj.material) {
          obj.material = applyMat(obj.material);
        }
      }
    });

    inner.add(clonedScene);

    // Embedded animation setup (when .glb includes skeletal/keyframe clips)
    let mixer: THREE.AnimationMixer | null = null;
    const actionMap: Partial<Record<ModelAnimState, THREE.AnimationAction>> = {};
    let currentState: ModelAnimState = 'idle';
    let currentAction: THREE.AnimationAction | null = null;
    const hasClips = animations.length > 0;

    if (hasClips) {
      mixer = new THREE.AnimationMixer(clonedScene);
      const classified = classifyClips(animations);
      const attach = (state: ModelAnimState, clip: THREE.AnimationClip | null) => {
        if (!clip || !mixer) return;
        const action = mixer.clipAction(clip);
        action.enabled = true;
        if (state === 'dead') {
          action.loop = THREE.LoopOnce;
          action.clampWhenFinished = true;
        } else {
          action.loop = THREE.LoopRepeat;
        }
        actionMap[state] = action;
      };
      attach('idle', classified.idle);
      attach('walk', classified.walk);
      attach('run', classified.run);
      attach('attack', classified.attack);
      attach('fly', classified.fly);
      attach('dead', classified.dead);

      const startAction = actionMap.idle ?? actionMap.walk ?? actionMap.fly;
      if (startAction) {
        startAction.play();
        currentAction = startAction;
      }
    }

    let animTime = Math.random() * 10;
    let basePosY = 0;

    const setState = (state: ModelAnimState, speed = 1.0) => {
      if (state === currentState) {
        if (currentAction && state !== 'dead') {
          currentAction.timeScale = THREE.MathUtils.clamp(speed, 0.35, 2.2);
        }
        return;
      }
      currentState = state;
      if (!mixer) return;
      const next = actionMap[state] ?? actionMap.idle ?? actionMap.walk;
      if (!next) return;
      if (next !== currentAction) {
        if (currentAction) currentAction.fadeOut(0.18);
        next.reset().fadeIn(0.18).play();
        currentAction = next;
      }
      next.timeScale = THREE.MathUtils.clamp(speed, 0.35, 2.2);
    };

    const update: AnimatedModelHandle['update'] = (dt, uOpts) => {
      const safeDt = Math.min(Math.max(dt, 0), 0.05);
      const speed = uOpts?.speed ?? 0;
      const moving = uOpts?.moving ?? speed > 0.12;
      const attacking = Boolean(uOpts?.attacking);
      const crouching = Boolean(uOpts?.crouching);
      const flying = Boolean(uOpts?.flying);
      const slithering = Boolean(uOpts?.slithering);
      const phaseOffset = uOpts?.phaseOffset ?? 0;

      animTime += safeDt * (moving ? Math.max(1.2, speed * 1.45) : 1.0);
      const t = animTime + phaseOffset;

      if (mixer) {
        if (flying) setState('fly', 1.25);
        else if (attacking && actionMap.attack) setState('attack', 1.2);
        else if (moving && speed > 2.4) setState('run', speed / 2.6);
        else if (moving) setState('walk', Math.max(0.7, speed / 1.4));
        else setState('idle', 1.0);
        mixer.update(safeDt);
      }

      // Layered procedural motion so static GLBs feel 100% alive & grounded at y = 0
      const targetScaleY = crouching ? 0.72 : 1.0;
      const breathWave = Math.sin(t * 2.1);

      if (flying) {
        // Winged hover/bob + bank sway
        inner.position.y = basePosY + Math.sin(t * 9.5) * 0.09;
        inner.rotation.z = Math.sin(t * 14) * 0.18;
        inner.rotation.x = 0.18 + Math.sin(t * 5.2) * 0.08;
        inner.scale.set(1 + Math.sin(t * 22) * 0.08, 1, 1);
      } else if (slithering) {
        // Snake / scorpion undulating lateral sway
        inner.position.y = basePosY;
        inner.rotation.y = Math.sin(t * 5.5) * (moving ? 0.22 : 0.08);
        inner.rotation.z = Math.sin(t * 5.5) * (moving ? 0.06 : 0.02);
        inner.rotation.x = 0;
        inner.scale.set(1, 1 + breathWave * 0.025, 1 + Math.sin(t * 5.5) * 0.03);
      } else if (moving) {
        // Smooth walk bobbing, stride tilt & shoulder sway (strictly >= 0 so feet never sink!)
        const walkRate = hasClips ? 4.2 : 6.2;
        const bobAmp = hasClips ? 0.018 : Math.min(0.068, 0.024 + speed * 0.012);
        const swayAmp = hasClips ? 0.018 : Math.min(0.062, 0.026 + speed * 0.01);
        const lean = hasClips ? 0.03 : Math.min(0.11, 0.035 + speed * 0.022);
        inner.position.y = basePosY + Math.abs(Math.sin(t * walkRate)) * bobAmp;
        inner.rotation.z = THREE.MathUtils.damp(inner.rotation.z, Math.sin(t * walkRate) * swayAmp, 12, safeDt);
        inner.rotation.x = THREE.MathUtils.damp(inner.rotation.x, attacking ? 0.22 : lean, 12, safeDt);
        inner.scale.y = THREE.MathUtils.damp(inner.scale.y, targetScaleY * (1 + Math.abs(Math.sin(t * walkRate)) * 0.018), 10, safeDt);
      } else {
        // Alive idle breathing, subtle head/torso sway, and attack lunge
        inner.position.y = THREE.MathUtils.damp(inner.position.y, basePosY, 10, safeDt);
        inner.rotation.z = THREE.MathUtils.damp(inner.rotation.z, Math.sin(t * 1.1) * 0.016, 8, safeDt);
        inner.rotation.x = THREE.MathUtils.damp(inner.rotation.x, attacking ? 0.26 : breathWave * 0.015, 10, safeDt);
        inner.scale.y = THREE.MathUtils.damp(inner.scale.y, targetScaleY * (1 + breathWave * 0.016), 8, safeDt);
      }
    };

    const setEmissiveFlash = (hex: number, intensity: number) => {
      for (const m of materials) {
        if (intensity > 0) {
          m.emissive.setHex(hex);
          m.emissiveIntensity = intensity;
        } else {
          const base = baseEmissive.get(m);
          m.emissive.setHex(base ? base.hex : 0x000000);
          m.emissiveIntensity = base ? base.intensity : 0;
        }
      }
    };

    const setOpacity = (opacity: number) => {
      const clamped = THREE.MathUtils.clamp(opacity, 0, 1);
      for (const m of materials) {
        m.transparent = clamped < 0.99;
        m.opacity = clamped;
      }
    };

    const dispose = () => {
      if (mixer) {
        mixer.stopAllAction();
        mixer.uncacheRoot(clonedScene);
      }
      for (const m of materials) {
        m.dispose();
      }
      group.removeFromParent();
    };

    return {
      id,
      group,
      inner,
      materials,
      hasClips,
      mixer,
      size: asset.size.clone().multiplyScalar(scaleMult),
      setState,
      update,
      setEmissiveFlash,
      setOpacity,
      dispose,
    };
  }
}

export const ModelRegistry = new ModelRegistryImpl();
