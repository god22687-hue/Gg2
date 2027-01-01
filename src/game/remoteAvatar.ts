import * as THREE from 'three';
import { PlayerPosePayload } from './multiplayer';
import { EmoteKind } from './types';
import { addAnimeOutline, getAnimeGradientMap } from './animeStyle';
import { AnimatedModelHandle, ModelRegistry, PLAYER_MODEL_IDS } from './ModelRegistry';

export interface SurvivorProfile {
  key: 'sarah' | 'mark' | 'david' | 'daniel' | 'emily';
  nameAr: string;
  heightScale: number;
  shoulderScale: number;
  armThickness: number;
  hipScale: number;
  skinColor: number;
  hairColor: number;
  eyeColor: number;
  shirtColor: number;
  innerShirtColor: number;
  pantsColor: number;
  bootColor: number;
  packColor: number;
  hasPonytail?: boolean;
  isSleeveless?: boolean;
  isOpenShirt?: boolean;
  hasHood?: boolean;
  hasGlasses?: boolean;
  hasBeard?: 'full' | 'stubble';
  hasWatch?: boolean;
  hasHolster?: boolean;
  bloodIntensity: number;
}

export const SURVIVOR_PROFILES: readonly SurvivorProfile[] = [
  {
    // 1. Sarah (سارة) — 1.70m, athletic slim female, high messy dark ponytail, burgundy torn hoodie over stained grey tank
    key: 'sarah',
    nameAr: 'سارة',
    heightScale: 0.96,
    shoulderScale: 0.90,
    armThickness: 0.88,
    hipScale: 1.02,
    skinColor: 0xdfb193,
    hairColor: 0x261a14,
    eyeColor: 0x3b2c23,
    shirtColor: 0x6b2228,
    innerShirtColor: 0x7c8280,
    pantsColor: 0x36362c,
    bootColor: 0x3f2d21,
    packColor: 0x222625,
    hasPonytail: true,
    hasHood: true,
    hasHolster: true,
    bloodIntensity: 0.72,
  },
  {
    // 2. Mark (مارك) — 1.88m, heavily muscular Black male, short cropped hair & full beard, torn blood-stained pale grey sleeveless tank
    key: 'mark',
    nameAr: 'مارك',
    heightScale: 1.06,
    shoulderScale: 1.18,
    armThickness: 1.24,
    hipScale: 1.02,
    skinColor: 0x6d4732,
    hairColor: 0x161210,
    eyeColor: 0x241914,
    shirtColor: 0x9aa09c,
    innerShirtColor: 0x868c88,
    pantsColor: 0x383428,
    bootColor: 0x3b281c,
    packColor: 0x272a27,
    isSleeveless: true,
    hasBeard: 'full',
    hasWatch: true,
    bloodIntensity: 0.95,
  },
  {
    // 3. David (ديفيد) — 1.82m, fit slim male, messy brown parted hair, dark rectangular glasses, open slate-blue denim shirt over grey tee
    key: 'david',
    nameAr: 'ديفيد',
    heightScale: 1.02,
    shoulderScale: 1.01,
    armThickness: 0.98,
    hipScale: 0.98,
    skinColor: 0xdab08f,
    hairColor: 0x3d281b,
    eyeColor: 0x2d434f,
    shirtColor: 0x3d556b,
    innerShirtColor: 0x9a9f9b,
    pantsColor: 0x3a3228,
    bootColor: 0x452f20,
    packColor: 0x2a2623,
    isOpenShirt: true,
    hasGlasses: true,
    hasWatch: true,
    bloodIntensity: 0.55,
  },
  {
    // 4. Daniel (دانيال) — 1.80m, average build male, tousled dark brown hair & stubble, dark grey-indigo hooded zip jacket over grey tee
    key: 'daniel',
    nameAr: 'دانيال',
    heightScale: 1.01,
    shoulderScale: 1.04,
    armThickness: 1.02,
    hipScale: 1.0,
    skinColor: 0xd6a686,
    hairColor: 0x1e1714,
    eyeColor: 0x312b27,
    shirtColor: 0x323942,
    innerShirtColor: 0x828784,
    pantsColor: 0x262930,
    bootColor: 0x3a281d,
    packColor: 0x232528,
    hasHood: true,
    hasBeard: 'stubble',
    hasHolster: true,
    bloodIntensity: 0.85,
  },
  {
    // 5. Emily (إميلي) — 1.65m, slim athletic female, dark brown ponytail w/ loose strands, fitted torn charcoal sleeveless tank
    key: 'emily',
    nameAr: 'إميلي',
    heightScale: 0.93,
    shoulderScale: 0.88,
    armThickness: 0.84,
    hipScale: 1.0,
    skinColor: 0xe2b698,
    hairColor: 0x2f1f17,
    eyeColor: 0x2f493f,
    shirtColor: 0x2a2e31,
    innerShirtColor: 0x25292c,
    pantsColor: 0x383a2d,
    bootColor: 0x3c2b1f,
    packColor: 0x1f2322,
    hasPonytail: true,
    isSleeveless: true,
    hasHolster: true,
    bloodIntensity: 0.65,
  },
];

function resolveProfileIndex(id: string, name: string, explicitIdx?: number): number {
  if (typeof explicitIdx === 'number' && explicitIdx >= 0) {
    return explicitIdx % SURVIVOR_PROFILES.length;
  }
  const key = `${id} ${name}`.toLowerCase();
  if (key.includes('sarah') || key.includes('سارة')) return 0;
  if (key.includes('mark') || key.includes('مارك')) return 1;
  if (key.includes('david') || key.includes('ديفيد')) return 2;
  if (key.includes('daniel') || key.includes('دانيال')) return 3;
  if (key.includes('emily') || key.includes('إميلي') || key.includes('اميلي')) return 4;
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash) % SURVIVOR_PROFILES.length;
}

/**
 * Unified Realistic Anime Cel-Shaded 3D Survivor Rig (My Hero One's Justice style).
 * Single source of truth for: Lobby, Intro Cutscene, Action Cutscenes, Solo & Multiplayer.
 * ZERO BoxGeometry anatomy — strictly smooth organic LatheGeometry / CapsuleGeometry / SphereGeometry
 * with 3D sculpted eyes (w/ highlights), eyebrows, nose, lips, ears, hair, tattered clothes & outlines.
 */
export class RemoteSurvivorAvatar {
  readonly id: string;
  readonly group = new THREE.Group();
  readonly profile: SurvivorProfile;
  readonly profileIndex: number;
  private glbHandle: AnimatedModelHandle | null = null;

  private readonly rigScale = new THREE.Group();
  private readonly hipsPivot = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly neckPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();

  private readonly leftShoulderPivot = new THREE.Group();
  private readonly leftElbowPivot = new THREE.Group();
  private readonly leftWristPivot = new THREE.Group();
  private readonly rightShoulderPivot = new THREE.Group();
  private readonly rightElbowPivot = new THREE.Group();
  private readonly rightWristPivot = new THREE.Group();

  private readonly leftHipPivot = new THREE.Group();
  private readonly leftKneePivot = new THREE.Group();
  private readonly rightHipPivot = new THREE.Group();
  private readonly rightKneePivot = new THREE.Group();

  private readonly flashlightSpot: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();
  private readonly beamMesh: THREE.Mesh;
  private readonly lensMat: THREE.MeshBasicMaterial;
  private readonly nameSprite: THREE.Sprite;
  private readonly reviveRing: THREE.Mesh;
  private readonly recallDeviceRig: THREE.Group;
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly lodDetailParts: THREE.Object3D[] = [];

  private targetX = 0;
  private targetY = 0;
  private targetZ = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private prevYaw = 0;
  private floorIdx = 0;
  private crouching = false;
  private flashlightOn = false;
  private hiding = false;
  private downed = false;
  private downedLeft = 40;
  private carriedById: string | null = null;
  private ridingGurneyId: string | null = null;
  private boosted = false;
  private carryingRecallDevice = false;
  private activeEmote: EmoteKind | null = null;
  private emoteTimer = 0;
  private emoteTime = 0;
  private handAction: 'none' | 'reach' | 'revive' | 'tape' = 'none';
  private handActionTimer = 0;
  private readonly memberName: string;
  private walkPhase = 0;
  private breathPhase = Math.random() * Math.PI * 2;
  private smoothSpeed = 0;
  private leftWristX = 0;
  private leftWristVelX = 0;
  private leftWristZ = 0;
  private leftWristVelZ = 0;
  private rightWristX = 0;
  private rightWristVelX = 0;
  private rightWristY = 0;
  private rightWristVelY = 0;
  private lodHigh = true;
  private fearLevel = 0;
  private bodyToonMats: THREE.MeshToonMaterial[] = [];
  private hitBodyTimer = 0;
  private hitNameTimer = 0;

  triggerHitFlash(): void {
    this.hitBodyTimer = 0.25;
    this.hitNameTimer = 1.0;
  }

  setFearLevel(level: number): void {
    this.fearLevel = THREE.MathUtils.clamp(level, 0, 1);
  }

  /**
   * Trigger anchored realistic wrist & hand motion (reviving ally, inserting VHS tape, direct handoff).
   */
  setHandAction(kind: 'none' | 'reach' | 'revive' | 'tape', duration = 1.4): void {
    this.handAction = kind;
    this.handActionTimer = kind === 'none' ? 0 : duration;
  }

  constructor(id: string, name: string, colorHex: string, explicitProfileIdx?: number) {
    this.id = id;
    this.memberName = name;
    this.profileIndex = resolveProfileIndex(id, name, explicitProfileIdx);
    this.profile = SURVIVOR_PROFILES[this.profileIndex];

    const p = this.profile;
    this.rigScale.scale.setScalar(p.heightScale);
    this.group.add(this.rigScale);

    this.hipsPivot.position.set(0, 0.92, 0);
    this.rigScale.add(this.hipsPivot);

    const reg = <T extends { dispose: () => void }>(r: T): T => {
      this.disposables.push(r);
      return r;
    };

    const gradMap = getAnimeGradientMap();
    const accent = new THREE.Color(colorHex);
    const shirtHex = `#${p.shirtColor.toString(16).padStart(6, '0')}`;
    const pantsHex = `#${p.pantsColor.toString(16).padStart(6, '0')}`;

    const fabricTex = reg(createClothTexture(shirtHex, p.bloodIntensity));
    const pantsTex = reg(createClothTexture(pantsHex, p.bloodIntensity * 0.55));
    const skinTex = reg(createSkinTexture(p.skinColor, p.bloodIntensity * 0.45));

    const toonShirt = reg(new THREE.MeshToonMaterial({ map: fabricTex, gradientMap: gradMap, color: 0xffffff }));
    const toonInner = reg(new THREE.MeshToonMaterial({ color: p.innerShirtColor, gradientMap: gradMap }));
    const toonTrim = reg(
      new THREE.MeshToonMaterial({
        color: new THREE.Color(p.shirtColor).multiplyScalar(0.72),
        gradientMap: gradMap,
        side: THREE.DoubleSide,
      }),
    );
    const toonPants = reg(new THREE.MeshToonMaterial({ map: pantsTex, gradientMap: gradMap, color: 0xffffff }));
    const toonSkin = reg(new THREE.MeshToonMaterial({ map: skinTex, gradientMap: gradMap, color: 0xffffff }));
    const toonLip = reg(
      new THREE.MeshToonMaterial({
        color: new THREE.Color(p.skinColor).lerp(new THREE.Color(0x9b4d49), 0.45),
        gradientMap: gradMap,
      }),
    );
    const toonHair = reg(new THREE.MeshToonMaterial({ color: p.hairColor, gradientMap: gradMap }));
    const toonBoot = reg(new THREE.MeshToonMaterial({ color: p.bootColor, gradientMap: gradMap }));
    const toonSole = reg(new THREE.MeshToonMaterial({ color: 0x1d1a18, gradientMap: gradMap }));
    const toonStrap = reg(new THREE.MeshToonMaterial({ color: p.packColor, gradientMap: gradMap }));
    const toonGlove = reg(new THREE.MeshToonMaterial({ color: 0x1f2224, gradientMap: gradMap }));
    const metalMat = reg(new THREE.MeshStandardMaterial({ color: 0xadb8bf, roughness: 0.24, metalness: 0.88 }));
    const scleraMat = reg(new THREE.MeshBasicMaterial({ color: 0xf4f4f0 }));
    const irisMat = reg(new THREE.MeshBasicMaterial({ color: p.eyeColor }));
    const pupilMat = reg(new THREE.MeshBasicMaterial({ color: 0x0b0b0e }));
    const glintMat = reg(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const glassesMat = reg(new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.35, metalness: 0.4 }));
    const glassLensMat = reg(
      new THREE.MeshBasicMaterial({ color: 0xb6d6eb, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
    );

    // --- PELVIS / HIPS (contoured organic lathe + belt + rounded buckle) ---
    const pelvisPoints = [
      new THREE.Vector2(0.01, -0.09),
      new THREE.Vector2(0.135, -0.07),
      new THREE.Vector2(0.172, 0.0),
      new THREE.Vector2(0.158, 0.08),
      new THREE.Vector2(0.134, 0.115),
      new THREE.Vector2(0.01, 0.115),
    ];
    const pelvis = new THREE.Mesh(reg(new THREE.LatheGeometry(pelvisPoints, 16)), toonPants);
    pelvis.scale.set(1.06 * p.hipScale, 1.0, 0.78);
    addAnimeOutline(pelvis, 1.045);
    this.hipsPivot.add(pelvis);

    const belt = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.154, 0.16, 0.044, 16)), toonStrap);
    belt.scale.set(1.08 * p.hipScale, 1, 0.79);
    belt.position.set(0, 0.078, 0);
    this.hipsPivot.add(belt);

    const buckle = new THREE.Mesh(reg(new THREE.TorusGeometry(0.022, 0.006, 6, 12)), metalMat);
    buckle.position.set(0, 0.078, 0.128);
    this.hipsPivot.add(buckle);
    this.lodDetailParts.push(buckle);

    // Tactical belt pouches (rounded capsules, zero boxiness)
    const pouchGeo = reg(new THREE.CapsuleGeometry(0.028, 0.042, 4, 8));
    for (const sx of [-0.145 * p.hipScale, 0.145 * p.hipScale]) {
      const pouch = new THREE.Mesh(pouchGeo, toonStrap);
      pouch.position.set(sx, 0.052, 0.03);
      pouch.rotation.z = sx < 0 ? 0.15 : -0.15;
      this.hipsPivot.add(pouch);
      this.lodDetailParts.push(pouch);
    }

    // --- TORSO / SPINE (athletic organic contour, inner shirt/hood/open denim detail) ---
    this.torsoPivot.position.set(0, 0.08, 0);
    this.hipsPivot.add(this.torsoPivot);

    const torsoPoints = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.142, 0.0),
      new THREE.Vector2(0.148 * (p.shoulderScale > 1.1 ? 1.06 : 1), 0.12),
      new THREE.Vector2(0.172 * p.shoulderScale, 0.28),
      new THREE.Vector2(0.198 * p.shoulderScale, 0.42),
      new THREE.Vector2(0.174 * p.shoulderScale, 0.49),
      new THREE.Vector2(0.086, 0.52),
      new THREE.Vector2(0.01, 0.52),
    ];
    const torso = new THREE.Mesh(reg(new THREE.LatheGeometry(torsoPoints, 18)), toonShirt);
    torso.scale.set(1.06, 1.0, 0.72);
    addAnimeOutline(torso, 1.04);
    this.torsoPivot.add(torso);

    // Open shirt / zipper hoodie inner tee panel (Sarah, David, Daniel)
    if (p.isOpenShirt || p.hasHood) {
      const innerPanel = new THREE.Mesh(
        reg(new THREE.CylinderGeometry(0.082, 0.072, 0.42, 10, 1, false, -0.58, 1.16)),
        toonInner,
      );
      innerPanel.position.set(0, 0.26, 0.078);
      innerPanel.scale.set(1.12, 1.0, 1.0);
      this.torsoPivot.add(innerPanel);

      // Collar lapels
      const lapelGeo = reg(new THREE.CapsuleGeometry(0.018, 0.28, 4, 8));
      for (const sx of [-0.055, 0.055]) {
        const lapel = new THREE.Mesh(lapelGeo, toonTrim);
        lapel.position.set(sx, 0.30, 0.132);
        lapel.rotation.z = sx < 0 ? 0.12 : -0.12;
        this.torsoPivot.add(lapel);
        this.lodDetailParts.push(lapel);
      }
    }

    // Draped torn hem strips around waist
    const tearGeo = reg(new THREE.PlaneGeometry(0.068, 0.11));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const strip = new THREE.Mesh(tearGeo, toonTrim);
      strip.position.set(Math.sin(ang) * 0.175, -0.055 - (i % 2) * 0.02, Math.cos(ang) * 0.125);
      strip.rotation.y = ang;
      strip.rotation.x = 0.14 + (i % 3) * 0.07;
      this.torsoPivot.add(strip);
      this.lodDetailParts.push(strip);
    }

    // Rounded collarbone / shoulder yoke
    const yoke = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.072, 0.29 * p.shoulderScale, 6, 12)), toonShirt);
    yoke.rotation.z = Math.PI / 2;
    yoke.position.set(0, 0.455, 0);
    yoke.scale.set(0.95, 1.0, 1.05);
    this.torsoPivot.add(yoke);

    // Optional folded hood at back of neck (Sarah & Daniel)
    if (p.hasHood) {
      const hood = new THREE.Mesh(reg(new THREE.TorusGeometry(0.115, 0.042, 8, 16, Math.PI * 1.15)), toonShirt);
      hood.rotation.x = Math.PI * 0.42;
      hood.rotation.z = Math.PI * 0.92;
      hood.position.set(0, 0.475, -0.048);
      addAnimeOutline(hood, 1.06);
      this.torsoPivot.add(hood);
    }

    // Contoured survival backpack
    const packBody = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.095, 0.18, 6, 10)), toonStrap);
    packBody.scale.set(1.22, 1.0, 0.62);
    packBody.position.set(0, 0.29, -0.155);
    addAnimeOutline(packBody, 1.05);
    this.torsoPivot.add(packBody);

    const strapGeo = reg(new THREE.TorusGeometry(0.112, 0.015, 6, 16, Math.PI * 0.95));
    for (const sx of [-0.115 * p.shoulderScale, 0.115 * p.shoulderScale]) {
      const strap = new THREE.Mesh(strapGeo, toonStrap);
      strap.rotation.y = Math.PI / 2;
      strap.rotation.z = 0.08;
      strap.position.set(sx, 0.36, 0.0);
      this.torsoPivot.add(strap);
      this.lodDetailParts.push(strap);
    }

    // Squad accent tag patch (rounded capsule disc, zero box)
    const patch = new THREE.Mesh(reg(new THREE.CircleGeometry(0.024, 12)), reg(new THREE.MeshBasicMaterial({ color: accent })));
    patch.position.set(-0.09 * p.shoulderScale, 0.35, 0.145);
    this.torsoPivot.add(patch);
    this.lodDetailParts.push(patch);

    // --- NECK & ANIME SCULPTED HEAD (3D Eyes + Glints + Brows + Nose + Lips + Ears + Distinct Hair) ---
    this.neckPivot.position.set(0, 0.51, 0.005);
    this.torsoPivot.add(this.neckPivot);

    const neck = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.056, 0.068, 0.125, 12)), toonSkin);
    neck.position.set(0, 0.055, 0);
    this.neckPivot.add(neck);

    this.headGroup.position.set(0, 0.148, 0.012);
    this.neckPivot.add(this.headGroup);

    const headPoints = [
      new THREE.Vector2(0.005, -0.106),
      new THREE.Vector2(0.056, -0.092),
      new THREE.Vector2(0.092, -0.045),
      new THREE.Vector2(0.108, 0.016),
      new THREE.Vector2(0.11, 0.068),
      new THREE.Vector2(0.092, 0.114),
      new THREE.Vector2(0.054, 0.136),
      new THREE.Vector2(0.005, 0.142),
    ];
    const headMesh = new THREE.Mesh(reg(new THREE.LatheGeometry(headPoints, 18)), toonSkin);
    headMesh.scale.set(0.92, 1.0, 1.05);
    addAnimeOutline(headMesh, 1.045);
    this.headGroup.add(headMesh);

    // 3D Sculpted Nose
    const nose = new THREE.Mesh(reg(new THREE.ConeGeometry(0.015, 0.046, 8)), toonSkin);
    nose.rotation.x = Math.PI * 0.43;
    nose.position.set(0, -0.006, 0.113);
    this.headGroup.add(nose);

    // Expressive rounded eyebrows
    const browGeo = reg(new THREE.CapsuleGeometry(0.0055, 0.032, 3, 6));
    for (const ex of [-0.038, 0.038]) {
      const brow = new THREE.Mesh(browGeo, toonHair);
      brow.rotation.z = Math.PI / 2 + (ex < 0 ? 0.1 : -0.1);
      brow.position.set(ex, 0.039, 0.102);
      this.headGroup.add(brow);
      this.lodDetailParts.push(brow);
    }

    // Crisp Anime Eyes (sclera + colored iris + pupil + bright white specular glint!)
    const scleraGeo = reg(new THREE.SphereGeometry(0.017, 10, 8));
    const irisGeo = reg(new THREE.SphereGeometry(0.0105, 8, 6));
    const pupilGeo = reg(new THREE.SphereGeometry(0.0055, 6, 6));
    const glintGeo = reg(new THREE.SphereGeometry(0.0032, 5, 5));
    for (const ex of [-0.037, 0.037]) {
      const sc = new THREE.Mesh(scleraGeo, scleraMat);
      sc.scale.set(1.18, 0.86, 0.65);
      sc.position.set(ex, 0.018, 0.098);
      this.headGroup.add(sc);

      const ir = new THREE.Mesh(irisGeo, irisMat);
      ir.scale.set(1.0, 1.0, 0.6);
      ir.position.set(ex, 0.018, 0.106);
      this.headGroup.add(ir);

      const pu = new THREE.Mesh(pupilGeo, pupilMat);
      pu.position.set(ex, 0.018, 0.111);
      this.headGroup.add(pu);

      const gl = new THREE.Mesh(glintGeo, glintMat);
      gl.position.set(ex + 0.004, 0.023, 0.113);
      this.headGroup.add(gl);
      this.lodDetailParts.push(gl);
    }

    // Optional David dark rectangular glasses (curved torus rim approximation, zero clunky boxes)
    if (p.hasGlasses) {
      const rimGeo = reg(new THREE.TorusGeometry(0.026, 0.0042, 6, 16));
      const lensGeo = reg(new THREE.CircleGeometry(0.025, 14));
      for (const ex of [-0.038, 0.038]) {
        const rim = new THREE.Mesh(rimGeo, glassesMat);
        rim.scale.set(1.18, 0.82, 1.0);
        rim.position.set(ex, 0.018, 0.118);
        this.headGroup.add(rim);

        const ln = new THREE.Mesh(lensGeo, glassLensMat);
        ln.scale.set(1.14, 0.78, 1.0);
        ln.position.set(ex, 0.018, 0.117);
        this.headGroup.add(ln);
      }
      const bridge = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.0032, 0.0032, 0.022, 6)), glassesMat);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.021, 0.12);
      this.headGroup.add(bridge);
    }

    // Sculpted lips
    const mouth = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.0055, 0.036, 4, 6)), toonLip);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.048, 0.094);
    this.headGroup.add(mouth);

    // Optional Beard / Stubble (Mark full beard, Daniel stubble)
    if (p.hasBeard === 'full') {
      const beard = new THREE.Mesh(
        reg(new THREE.SphereGeometry(0.094, 14, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44)),
        toonHair,
      );
      beard.scale.set(0.95, 0.92, 1.06);
      beard.position.set(0, -0.026, 0.016);
      this.headGroup.add(beard);
    } else if (p.hasBeard === 'stubble') {
      const stubbleMat = reg(new THREE.MeshToonMaterial({ color: p.hairColor, gradientMap: gradMap, transparent: true, opacity: 0.45 }));
      const stub = new THREE.Mesh(
        reg(new THREE.SphereGeometry(0.092, 12, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.36)),
        stubbleMat,
      );
      stub.scale.set(0.94, 0.9, 1.04);
      stub.position.set(0, -0.028, 0.014);
      this.headGroup.add(stub);
    }

    // Ears
    const earGeo = reg(new THREE.SphereGeometry(0.022, 8, 6));
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, toonSkin);
      ear.scale.set(0.45, 1.12, 0.78);
      ear.position.set(sx * 0.099, 0.008, -0.004);
      this.headGroup.add(ear);
      this.lodDetailParts.push(ear);
    }

    // Distinctive Anime Hair Volume
    const hairCrown = new THREE.Mesh(
      reg(new THREE.SphereGeometry(0.116, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      toonHair,
    );
    hairCrown.scale.set(0.96, 1.05, 1.1);
    hairCrown.position.set(0, 0.032, -0.012);
    hairCrown.rotation.x = -0.22;
    addAnimeOutline(hairCrown, 1.045);
    this.headGroup.add(hairCrown);

    const hairBack = new THREE.Mesh(reg(new THREE.SphereGeometry(0.096, 12, 10)), toonHair);
    hairBack.scale.set(0.98, 1.06, 0.74);
    hairBack.position.set(0, 0.002, -0.068);
    this.headGroup.add(hairBack);

    // Messy layered bangs matching reference sheets
    const bangGeo = reg(new THREE.CapsuleGeometry(0.024, 0.072, 4, 8));
    const bangPositions: [number, number, number, number][] = [
      [-0.035, 0.092, 0.076, 0.35],
      [0.025, 0.096, 0.074, -0.28],
    ];
    for (const [bx, by, bz, rotZ] of bangPositions) {
      const bang = new THREE.Mesh(bangGeo, toonHair);
      bang.position.set(bx, by, bz);
      bang.rotation.set(0.45, 0, rotZ);
      bang.scale.set(1.0, 1.0, 0.6);
      this.headGroup.add(bang);
    }

    // High messy ponytail for Sarah & Emily
    if (p.hasPonytail) {
      const ponyBase = new THREE.Mesh(reg(new THREE.SphereGeometry(0.044, 10, 8)), toonHair);
      ponyBase.position.set(0, 0.058, -0.118);
      this.headGroup.add(ponyBase);

      const ponyTail = new THREE.Mesh(reg(new THREE.ConeGeometry(0.048, 0.24, 10)), toonHair);
      ponyTail.position.set(0, -0.045, -0.165);
      ponyTail.rotation.x = 2.65;
      addAnimeOutline(ponyTail, 1.06);
      this.headGroup.add(ponyTail);

      // Loose side face-framing strands
      const strandGeo = reg(new THREE.CapsuleGeometry(0.011, 0.095, 3, 6));
      for (const sx of [-0.088, 0.088]) {
        const strand = new THREE.Mesh(strandGeo, toonHair);
        strand.position.set(sx, 0.005, 0.056);
        strand.rotation.z = sx < 0 ? 0.14 : -0.14;
        this.headGroup.add(strand);
        this.lodDetailParts.push(strand);
      }
    }

    // --- ARMS (Full Organic Shoulders -> Upper Arm -> Elbow -> Forearm -> Sculpted Fingerless Gloved Hands) ---
    const armR = p.armThickness;
    const upperArmGeo = reg(new THREE.CapsuleGeometry(0.048 * armR, 0.21, 5, 10));
    const forearmGeo = reg(new THREE.CapsuleGeometry(0.038 * armR, 0.19, 5, 10));
    const palmGeo = reg(new THREE.SphereGeometry(0.036, 10, 8));
    const fingerGeo = reg(new THREE.CapsuleGeometry(0.012, 0.028, 3, 6));
    const upperArmMat = p.isSleeveless ? toonSkin : toonShirt;

    // Left Arm
    this.leftShoulderPivot.position.set(-0.222 * p.shoulderScale, 0.445, 0);
    this.torsoPivot.add(this.leftShoulderPivot);
    const lUpper = new THREE.Mesh(upperArmGeo, upperArmMat);
    lUpper.position.set(0, -0.145, 0);
    addAnimeOutline(lUpper, 1.06);
    this.leftShoulderPivot.add(lUpper);

    this.leftElbowPivot.position.set(0, -0.28, 0);
    this.leftShoulderPivot.add(this.leftElbowPivot);
    const lForearm = new THREE.Mesh(forearmGeo, p.hasHood && !p.isSleeveless ? toonShirt : toonSkin);
    lForearm.position.set(0, -0.125, 0);
    addAnimeOutline(lForearm, 1.06);
    this.leftElbowPivot.add(lForearm);

    if (p.hasWatch) {
      const watch = new THREE.Mesh(reg(new THREE.TorusGeometry(0.036 * armR, 0.008, 6, 12)), metalMat);
      watch.rotation.x = Math.PI / 2;
      watch.position.set(0, -0.19, 0);
      this.leftElbowPivot.add(watch);
      this.lodDetailParts.push(watch);
    }

    this.leftWristPivot.position.set(0, -0.225, 0);
    this.leftElbowPivot.add(this.leftWristPivot);
    const lHand = new THREE.Mesh(palmGeo, toonGlove);
    lHand.scale.set(0.88, 1.08, 0.56);
    lHand.position.set(0, -0.028, 0.005);
    this.leftWristPivot.add(lHand);
    const lFingers = new THREE.Mesh(fingerGeo, toonSkin);
    lFingers.position.set(0, -0.068, 0.014);
    lFingers.rotation.z = Math.PI / 2;
    this.leftWristPivot.add(lFingers);
    this.lodDetailParts.push(lFingers);

    // Right Arm (holding realistic metallic flashlight!)
    this.rightShoulderPivot.position.set(0.222 * p.shoulderScale, 0.445, 0);
    this.torsoPivot.add(this.rightShoulderPivot);
    const rUpper = new THREE.Mesh(upperArmGeo, upperArmMat);
    rUpper.position.set(0, -0.145, 0);
    addAnimeOutline(rUpper, 1.06);
    this.rightShoulderPivot.add(rUpper);

    this.rightElbowPivot.position.set(0, -0.28, 0);
    this.rightShoulderPivot.add(this.rightElbowPivot);
    const rForearm = new THREE.Mesh(forearmGeo, p.hasHood && !p.isSleeveless ? toonShirt : toonSkin);
    rForearm.position.set(0, -0.125, 0);
    addAnimeOutline(rForearm, 1.06);
    this.rightElbowPivot.add(rForearm);

    this.rightWristPivot.position.set(0, -0.225, 0);
    this.rightElbowPivot.add(this.rightWristPivot);
    const rHand = new THREE.Mesh(palmGeo, toonGlove);
    rHand.scale.set(0.88, 1.08, 0.56);
    rHand.position.set(0, -0.028, 0.008);
    this.rightWristPivot.add(rHand);

    // Metallic Flashlight
    const torchGroup = new THREE.Group();
    torchGroup.position.set(0, -0.05, 0.025);
    torchGroup.rotation.x = Math.PI;
    this.rightWristPivot.add(torchGroup);

    torchGroup.add(new THREE.Mesh(reg(new THREE.CylinderGeometry(0.022, 0.02, 0.17, 12)), metalMat));
    const torchBezel = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.036, 0.024, 0.058, 12)), metalMat);
    torchBezel.position.set(0, 0.11, 0);
    torchGroup.add(torchBezel);
    const torchCap = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.021, 0.021, 0.024, 10)), toonStrap);
    torchCap.position.set(0, -0.092, 0);
    torchGroup.add(torchCap);

    this.lensMat = reg(new THREE.MeshBasicMaterial({ color: 0x2a2c2e }));
    const lens = new THREE.Mesh(reg(new THREE.CircleGeometry(0.031, 12)), this.lensMat);
    lens.rotation.x = -Math.PI / 2;
    lens.position.set(0, 0.141, 0);
    torchGroup.add(lens);

    this.flashlightSpot = new THREE.SpotLight(0xfff1cc, 0, 18, Math.PI * 0.21, 0.48, 1.45);
    this.flashlightSpot.castShadow = false;
    this.flashlightSpot.position.set(0, 0.15, 0);
    this.flashlightTarget.position.set(0, 8.0, 0);
    torchGroup.add(this.flashlightSpot, this.flashlightTarget);
    this.flashlightSpot.target = this.flashlightTarget;

    const beamGeo = reg(new THREE.ConeGeometry(1.25, 5.8, 14, 1, true));
    beamGeo.rotateX(Math.PI);
    beamGeo.translate(0, 2.9, 0);
    const beamMat = reg(
      new THREE.MeshBasicMaterial({
        color: 0xfff3d4,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.beamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.beamMesh.position.set(0, 0.15, 0);
    this.beamMesh.visible = false;
    torchGroup.add(this.beamMesh);

    this.rightShoulderPivot.rotation.set(-0.55, -0.06, -0.06);
    this.rightElbowPivot.rotation.set(-0.98, 0, 0);

    // --- LEGS (Organic Thighs -> Knees -> Shins -> Laced Combat Boots) ---
    const thighGeo = reg(new THREE.CapsuleGeometry(0.076 * p.hipScale, 0.29, 5, 10));
    const shinGeo = reg(new THREE.CapsuleGeometry(0.058, 0.29, 5, 10));
    const bootUpperGeo = reg(new THREE.CapsuleGeometry(0.056, 0.11, 4, 8));
    const bootSoleGeo = reg(new THREE.CapsuleGeometry(0.058, 0.115, 4, 8));

    const buildLeg = (hipPivot: THREE.Group, kneePivot: THREE.Group, offsetX: number, addHolster = false) => {
      hipPivot.position.set(offsetX, -0.04, 0);
      this.hipsPivot.add(hipPivot);

      const thigh = new THREE.Mesh(thighGeo, toonPants);
      thigh.position.set(0, -0.21, 0);
      addAnimeOutline(thigh, 1.055);
      hipPivot.add(thigh);

      if (addHolster) {
        const holStrap = new THREE.Mesh(reg(new THREE.TorusGeometry(0.078 * p.hipScale, 0.011, 6, 12)), toonStrap);
        holStrap.rotation.x = Math.PI / 2;
        holStrap.position.set(0, -0.17, 0);
        hipPivot.add(holStrap);
        const holBag = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.025, 0.075, 4, 8)), toonStrap);
        holBag.position.set(0.082 * p.hipScale, -0.18, 0.01);
        hipPivot.add(holBag);
        this.lodDetailParts.push(holBag);
      }

      kneePivot.position.set(0, -0.43, 0);
      hipPivot.add(kneePivot);

      const shin = new THREE.Mesh(shinGeo, toonPants);
      shin.position.set(0, -0.21, 0);
      addAnimeOutline(shin, 1.055);
      kneePivot.add(shin);

      const ankle = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.054, 0.058, 0.095, 10)), toonBoot);
      ankle.position.set(0, -0.372, 0);
      kneePivot.add(ankle);

      const bootUpper = new THREE.Mesh(bootUpperGeo, toonBoot);
      bootUpper.rotation.x = Math.PI / 2;
      bootUpper.position.set(0, -0.404, 0.055);
      bootUpper.scale.set(1.0, 1.0, 0.72);
      kneePivot.add(bootUpper);

      const sole = new THREE.Mesh(bootSoleGeo, toonSole);
      sole.rotation.x = Math.PI / 2;
      sole.position.set(0, -0.434, 0.048);
      sole.scale.set(1.05, 1.08, 0.34);
      kneePivot.add(sole);
    };

    buildLeg(this.leftHipPivot, this.leftKneePivot, -0.102 * p.hipScale, false);
    buildLeg(this.rightHipPivot, this.rightKneePivot, 0.102 * p.hipScale, Boolean(p.hasHolster));

    // Floating Name Badge above head
    const spriteTex = reg(createNameSpriteTexture(name, colorHex));
    const spriteMat = reg(new THREE.SpriteMaterial({ map: spriteTex, transparent: true, depthTest: false }));
    this.nameSprite = new THREE.Sprite(spriteMat);
    this.nameSprite.position.set(0, 2.02, 0);
    this.nameSprite.scale.set(1.12, 0.27, 1);
    this.rigScale.add(this.nameSprite);

    // Pulsing Crimson Revive Ring Halo when downed
    const ringGeo = reg(new THREE.RingGeometry(0.45, 0.62, 24));
    const ringMat = reg(
      new THREE.MeshBasicMaterial({
        color: 0xff5a52,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.reviveRing = new THREE.Mesh(ringGeo, ringMat);
    this.reviveRing.rotation.x = -Math.PI / 2;
    this.reviveRing.position.set(0, 0.06, 0);
    this.reviveRing.visible = false;
    this.group.add(this.reviveRing);

    // Massive Recall Device rig when carrying assembled 8-piece device
    this.recallDeviceRig = new THREE.Group();
    const rdBodyMat = reg(new THREE.MeshToonMaterial({ color: 0x2c3c42, gradientMap: gradMap }));
    const rdTrimMat = reg(new THREE.MeshStandardMaterial({ color: 0x9aa6ac, roughness: 0.28, metalness: 0.85 }));
    const rdGlowMat = reg(new THREE.MeshBasicMaterial({ color: 0x4ef2be }));
    const rdBody = new THREE.Mesh(reg(new THREE.CapsuleGeometry(0.22, 0.26, 6, 12)), rdBodyMat);
    rdBody.scale.set(1.22, 1.0, 0.68);
    rdBody.position.set(0, 0.28, -0.26);
    addAnimeOutline(rdBody, 1.04);
    this.recallDeviceRig.add(rdBody);
    const rdScreen = new THREE.Mesh(reg(new THREE.PlaneGeometry(0.32, 0.14)), rdGlowMat);
    rdScreen.rotation.y = Math.PI;
    rdScreen.position.set(0, 0.34, -0.42);
    this.recallDeviceRig.add(rdScreen);
    for (const sx of [-0.19, 0.19]) {
      const ant = new THREE.Mesh(reg(new THREE.CylinderGeometry(0.012, 0.018, 0.54, 8)), rdTrimMat);
      ant.position.set(sx, 0.74, -0.28);
      this.recallDeviceRig.add(ant);
      const tip = new THREE.Mesh(reg(new THREE.SphereGeometry(0.026, 8, 8)), rdGlowMat);
      tip.position.set(sx, 1.02, -0.28);
      this.recallDeviceRig.add(tip);
    }
    this.recallDeviceRig.visible = false;
    this.torsoPivot.add(this.recallDeviceRig);

    // Collect unique toon body materials once for zero-GC 0.25s crimson shove flash
    const seenMats = new Set<THREE.MeshToonMaterial>();
    this.rigScale.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshToonMaterial) {
        if (!seenMats.has(obj.material)) {
          seenMats.add(obj.material);
          this.bodyToonMats.push(obj.material);
        }
      }
    });

    // Immediately upgrade to real GLB model if ModelRegistry already loaded
    if (ModelRegistry.ready) {
      this.attachGlbModel();
    }
  }

  /**
   * Swaps out the old procedural anatomy for the real player1..5.glb model
   * while preserving flashlight, beam, overhead name badge, revive halo, and recall device.
   */
  attachGlbModel(): boolean {
    if (this.glbHandle) return true;
    const modelId = PLAYER_MODEL_IDS[this.profileIndex % PLAYER_MODEL_IDS.length];
    const targetHeight = 1.75 * THREE.MathUtils.clamp(this.profile.heightScale, 0.94, 1.06);
    const handle = ModelRegistry.instantiate(modelId, {
      targetHeight,
      uniqueMaterials: true,
    });
    if (!handle) return false;

    this.glbHandle = handle;
    handle.group.position.set(0, 0, 0);
    this.group.add(handle.group);

    // Re-parent functional attachments onto group so old rigScale can be cleanly removed
    this.nameSprite.position.set(0, targetHeight + 0.26, 0);
    this.group.add(this.nameSprite);

    this.recallDeviceRig.position.set(0, targetHeight * 0.56, 0);
    this.group.add(this.recallDeviceRig);

    this.flashlightSpot.position.set(0.24, targetHeight * 0.68, 0.24);
    this.flashlightTarget.position.set(0.24, targetHeight * 0.66, 8.0);
    this.group.add(this.flashlightSpot);
    this.group.add(this.flashlightTarget);
    this.beamMesh.position.set(0.24, targetHeight * 0.68, 1.15);
    this.group.add(this.beamMesh);

    // Hide & remove old procedural anatomy so zero blocky/legacy meshes remain
    this.rigScale.visible = false;
    this.rigScale.removeFromParent();
    this.bodyToonMats.length = 0;
    return true;
  }

  get currentFloorIdx(): number {
    return this.floorIdx;
  }

  get currentX(): number {
    return this.group.position.x;
  }

  get currentZ(): number {
    return this.group.position.z;
  }

  get isHiding(): boolean {
    return this.hiding;
  }

  get isDowned(): boolean {
    return this.downed;
  }

  get downedSecondsLeft(): number {
    return this.downedLeft;
  }

  get displayName(): string {
    return this.memberName;
  }

  playEmote(emote: EmoteKind): void {
    this.activeEmote = emote;
    this.emoteTimer = emote === 'dance' ? 4.2 : 2.8;
    this.emoteTime = 0;
  }

  applyPose(pose: PlayerPosePayload, snap = false): void {
    this.targetX = pose.x;
    this.targetY = pose.y;
    this.targetZ = pose.z;
    this.targetYaw = pose.yaw + Math.PI;
    this.targetPitch = pose.pitch;
    this.floorIdx = pose.floorIdx;
    this.crouching = pose.crouching;
    this.flashlightOn = pose.flashlightOn;
    this.hiding = pose.hiding;
    this.downed = Boolean(pose.downed);
    this.downedLeft = pose.downedLeft ?? 40;
    this.carriedById = pose.carriedById ?? null;
    this.ridingGurneyId = pose.ridingGurneyId ?? null;
    this.boosted = Boolean(pose.boosted);
    this.carryingRecallDevice = Boolean(pose.carryingRecallDevice);
    this.recallDeviceRig.visible = this.carryingRecallDevice;
    if (snap) {
      this.group.position.set(pose.x, pose.y, pose.z);
      this.group.rotation.y = this.targetYaw;
    }
  }

  update(dt: number, distToCamera = 4): void {
    const wantHighLod = distToCamera <= 11.0;
    if (wantHighLod !== this.lodHigh) {
      this.lodHigh = wantHighLod;
      for (let i = 0; i < this.lodDetailParts.length; i++) {
        this.lodDetailParts[i].visible = wantHighLod;
      }
    }

    const prevX = this.group.position.x;
    const prevZ = this.group.position.z;
    this.group.position.x = THREE.MathUtils.damp(this.group.position.x, this.targetX, 13, dt);
    this.group.position.y = THREE.MathUtils.damp(this.group.position.y, this.targetY, 13, dt);
    this.group.position.z = THREE.MathUtils.damp(this.group.position.z, this.targetZ, 13, dt);

    let diff = this.targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * (1 - Math.exp(-15 * dt));

    let yawDelta = this.group.rotation.y - this.prevYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.prevYaw = this.group.rotation.y;
    const yawRate = THREE.MathUtils.clamp(yawDelta / Math.max(dt, 0.001), -6, 6);

    const instSpeed = Math.hypot(this.group.position.x - prevX, this.group.position.z - prevZ) / Math.max(dt, 0.001);
    this.smoothSpeed = THREE.MathUtils.damp(this.smoothSpeed, instSpeed, 10, dt);
    this.breathPhase += dt * 1.9;
    const breath = Math.sin(this.breathPhase) * 0.015;

    const moving = this.smoothSpeed > 0.18;
    const runFactor = THREE.MathUtils.clamp((this.smoothSpeed - 1.8) / 2.2, 0, 1);

    // Fast path for real GLB avatar models (AnimationMixer + smooth procedural bob/sway/tilt)
    if (this.glbHandle) {
      const h = this.glbHandle.size.y;
      if (this.carriedById) {
        this.glbHandle.inner.position.y = THREE.MathUtils.damp(this.glbHandle.inner.position.y, 1.15, 12, dt);
        this.glbHandle.inner.rotation.x = THREE.MathUtils.damp(this.glbHandle.inner.rotation.x, 1.48, 12, dt);
        this.reviveRing.visible = true;
        this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, h + 0.25, 10, dt);
        this.flashlightSpot.intensity = 0;
        this.lensMat.color.setHex(0x2a2c2e);
        this.beamMesh.visible = false;
      } else if (this.ridingGurneyId) {
        this.glbHandle.inner.position.y = THREE.MathUtils.damp(this.glbHandle.inner.position.y, 0.55, 12, dt);
        this.glbHandle.inner.rotation.x = THREE.MathUtils.damp(this.glbHandle.inner.rotation.x, -0.45, 12, dt);
        this.reviveRing.visible = false;
        this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, h * 0.9, 10, dt);
        const active = this.flashlightOn && !this.hiding;
        this.flashlightSpot.intensity = active ? 4.4 : 0;
        this.lensMat.color.setHex(active ? 0xfff8dc : 0x2a2c2e);
        this.beamMesh.visible = active;
      } else if (this.downed) {
        this.glbHandle.inner.position.y = THREE.MathUtils.damp(this.glbHandle.inner.position.y, 0.16, 10, dt);
        this.glbHandle.inner.rotation.x = THREE.MathUtils.damp(this.glbHandle.inner.rotation.x, -1.42, 10, dt);
        this.reviveRing.visible = true;
        const pulse = 1.0 + Math.sin(this.breathPhase * 3.5) * 0.14;
        this.reviveRing.scale.set(pulse, pulse, 1);
        this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.05, 10, dt);
        this.flashlightSpot.intensity = 0;
        this.lensMat.color.setHex(0x2a2c2e);
        this.beamMesh.visible = false;
      } else {
        this.reviveRing.visible = false;
        if (this.activeEmote) {
          this.emoteTimer -= dt;
          this.emoteTime += dt;
          const t = this.emoteTime;
          if (this.activeEmote === 'dance') {
            this.glbHandle.inner.position.y = Math.abs(Math.sin(t * 8.5)) * 0.12;
            this.glbHandle.inner.rotation.z = Math.sin(t * 4.25) * 0.14;
            this.glbHandle.inner.rotation.y = Math.sin(t * 4.25) * 0.35;
          } else if (this.activeEmote === 'wave' || this.activeEmote === 'salute') {
            this.glbHandle.inner.rotation.z = Math.sin(t * 6.0) * 0.08;
          } else if (this.activeEmote === 'laugh') {
            this.glbHandle.inner.rotation.x = Math.sin(t * 14.0) * 0.09;
          }
          if (this.emoteTimer <= 0) {
            this.activeEmote = null;
            this.glbHandle.inner.rotation.set(0, 0, 0);
          }
        } else {
          this.glbHandle.update(dt, {
            speed: this.smoothSpeed,
            moving,
            crouching: this.crouching,
            phaseOffset: this.breathPhase,
          });
        }
        this.nameSprite.position.y = THREE.MathUtils.damp(
          this.nameSprite.position.y,
          this.crouching ? h * 0.78 + 0.24 : h + 0.24,
          10,
          dt,
        );
        const active = this.flashlightOn && !this.hiding;
        this.flashlightSpot.intensity = active ? 4.4 : 0;
        this.lensMat.color.setHex(active ? 0xfff8dc : 0x2a2c2e);
        this.beamMesh.visible = active;
      }

      if (this.hitBodyTimer > 0) {
        this.hitBodyTimer = Math.max(0, this.hitBodyTimer - dt);
        this.glbHandle.setEmissiveFlash(0xe61c1c, this.hitBodyTimer > 0 ? 0.95 : 0);
      }
      if (this.hitNameTimer > 0) {
        this.hitNameTimer = Math.max(0, this.hitNameTimer - dt);
        (this.nameSprite.material as THREE.SpriteMaterial).color.setHex(this.hitNameTimer > 0 ? 0xff3b30 : 0xffffff);
      }
      return;
    }

    let hipY = this.crouching ? 0.68 : 0.92;
    let hipSwingL = 0;
    let hipSwingR = 0;
    let kneeBendL = this.crouching ? 0.72 : 0.04;
    let kneeBendR = this.crouching ? 0.72 : 0.04;
    let leftArmSwing = -0.05;
    let leftElbowBend = -0.18;
    let torsoTwist = 0;
    let torsoLeanX = this.crouching ? 0.24 : 0.02 + breath * 0.4;
    let hipRollZ = 0;

    if (moving) {
      this.walkPhase += dt * (4.8 + this.smoothSpeed * 1.45);
      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);
      const amp = THREE.MathUtils.clamp(this.smoothSpeed * 0.19, 0.22, 0.72);

      hipSwingL = s * amp;
      hipSwingR = -s * amp;

      const recL = Math.max(0, -c);
      const recR = Math.max(0, c);
      kneeBendL = (this.crouching ? 0.52 : 0.08) + recL * (0.58 + runFactor * 0.45);
      kneeBendR = (this.crouching ? 0.52 : 0.08) + recR * (0.58 + runFactor * 0.45);

      leftArmSwing = -s * (amp * 0.78);
      leftElbowBend = -0.25 - runFactor * 0.55 - Math.max(0, -s) * 0.22;

      hipY += Math.abs(s) * (0.028 + runFactor * 0.032) - (this.crouching ? 0.02 : 0);
      torsoTwist = s * (0.08 + runFactor * 0.07);
      torsoLeanX = (this.crouching ? 0.26 : 0.05) + runFactor * 0.14;
      hipRollZ = c * (0.03 + runFactor * 0.025);
    } else if (this.crouching) {
      hipSwingL = -0.38;
      hipSwingR = -0.38;
      kneeBendL = 0.76;
      kneeBendR = 0.76;
    }

    this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, hipY, 12, dt);
    this.hipsPivot.rotation.z = THREE.MathUtils.damp(this.hipsPivot.rotation.z, hipRollZ, 12, dt);

    this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -hipSwingL, 14, dt);
    this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, -hipSwingR, 14, dt);
    this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, kneeBendL, 14, dt);
    this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, kneeBendR, 14, dt);

    this.torsoPivot.rotation.y = THREE.MathUtils.damp(this.torsoPivot.rotation.y, torsoTwist, 12, dt);
    this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, torsoLeanX, 12, dt);

    this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -leftArmSwing, 12, dt);
    this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 0.07, 10, dt);
    this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, leftElbowBend, 12, dt);

    if (this.carriedById) {
      this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, 1.28, 12, dt);
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, 1.48, 12, dt);
      this.reviveRing.visible = true;
      this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.95, 10, dt);
      this.flashlightSpot.intensity = 0;
      this.lensMat.color.setHex(0x2a2c2e);
      this.beamMesh.visible = false;
      return;
    } else if (this.ridingGurneyId) {
      this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, 0.88, 12, dt);
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, -0.35, 12, dt);
      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, -1.15, 12, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, -1.15, 12, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0.55, 12, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0.55, 12, dt);
      this.reviveRing.visible = false;
      this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.78, 10, dt);
      const active = this.flashlightOn && !this.hiding;
      this.flashlightSpot.intensity = active ? 4.4 : 0;
      this.lensMat.color.setHex(active ? 0xfff8dc : 0x2a2c2e);
      this.beamMesh.visible = active;
      return;
    } else if (this.downed) {
      this.hipsPivot.position.y = THREE.MathUtils.damp(this.hipsPivot.position.y, 0.22, 10, dt);
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, -1.35, 10, dt);
      this.leftHipPivot.rotation.x = THREE.MathUtils.damp(this.leftHipPivot.rotation.x, 0.35, 10, dt);
      this.rightHipPivot.rotation.x = THREE.MathUtils.damp(this.rightHipPivot.rotation.x, 0.22, 10, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0.45, 10, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0.3, 10, dt);
      this.reviveRing.visible = true;
      const pulse = 1.0 + Math.sin(this.breathPhase * 3.5) * 0.14;
      this.reviveRing.scale.set(pulse, pulse, 1);
      this.nameSprite.position.y = THREE.MathUtils.damp(this.nameSprite.position.y, 1.05, 10, dt);
      this.flashlightSpot.intensity = 0;
      this.lensMat.color.setHex(0x2a2c2e);
      this.beamMesh.visible = false;
      return;
    } else {
      this.reviveRing.visible = false;
      this.hipsPivot.rotation.x = THREE.MathUtils.damp(this.hipsPivot.rotation.x, 0, 10, dt);
    }

    // Anchored Hand/Wrist Action Animation (revive, VHS tape, direct item handoff)
    if (this.handActionTimer > 0) {
      this.handActionTimer = Math.max(0, this.handActionTimer - dt);
      if (this.handActionTimer <= 0) this.handAction = 'none';
    }

    let rightArmOverride = false;
    if (this.handAction === 'reach' || this.handAction === 'tape') {
      this.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.x, -1.32, 15, dt);
      this.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.leftElbowPivot.rotation.x, -0.35, 15, dt);
      this.leftWristPivot.rotation.x = THREE.MathUtils.damp(this.leftWristPivot.rotation.x, -0.22, 15, dt);
    } else if (this.handAction === 'revive') {
      rightArmOverride = true;
      this.torsoPivot.rotation.x = THREE.MathUtils.damp(this.torsoPivot.rotation.x, 0.42, 12, dt);
      this.leftShoulderPivot.rotation.x = -1.15;
      this.rightShoulderPivot.rotation.x = -1.15;
      const press = Math.sin(this.breathPhase * 7.5) * 0.14;
      this.leftElbowPivot.rotation.x = -0.45 + press;
      this.rightElbowPivot.rotation.x = -0.45 - press;
    }

    if (this.activeEmote) {
      this.emoteTimer -= dt;
      this.emoteTime += dt;
      const t = this.emoteTime;
      if (this.activeEmote === 'wave') {
        this.leftShoulderPivot.rotation.z = THREE.MathUtils.damp(this.leftShoulderPivot.rotation.z, 2.45, 14, dt);
        this.leftElbowPivot.rotation.z = Math.sin(t * 10) * 0.45;
      } else if (this.activeEmote === 'dance') {
        rightArmOverride = true;
        this.hipsPivot.position.y = 0.92 + Math.abs(Math.sin(t * 8.5)) * 0.08;
        this.hipsPivot.rotation.z = Math.sin(t * 4.25) * 0.16;
        this.torsoPivot.rotation.y = Math.sin(t * 4.25) * 0.38;
        this.leftShoulderPivot.rotation.x = -1.1 + Math.sin(t * 8.5) * 0.55;
        this.leftShoulderPivot.rotation.z = 0.9 + Math.cos(t * 4.25) * 0.35;
        this.rightShoulderPivot.rotation.x = -1.1 - Math.sin(t * 8.5) * 0.55;
        this.rightShoulderPivot.rotation.z = -0.9 - Math.cos(t * 4.25) * 0.35;
        this.leftKneePivot.rotation.x = Math.max(0, Math.sin(t * 8.5)) * 0.48;
        this.rightKneePivot.rotation.x = Math.max(0, -Math.sin(t * 8.5)) * 0.48;
      } else if (this.activeEmote === 'clap') {
        rightArmOverride = true;
        const c = Math.abs(Math.sin(t * 9.5));
        this.leftShoulderPivot.rotation.x = -1.1;
        this.leftShoulderPivot.rotation.z = 0.35 - c * 0.25;
        this.rightShoulderPivot.rotation.x = -1.1;
        this.rightShoulderPivot.rotation.z = -0.35 + c * 0.25;
        this.leftElbowPivot.rotation.x = -0.8;
        this.rightElbowPivot.rotation.x = -0.8;
      } else if (this.activeEmote === 'salute') {
        rightArmOverride = true;
        this.rightShoulderPivot.rotation.x = -1.65;
        this.rightShoulderPivot.rotation.z = -0.45;
        this.rightElbowPivot.rotation.x = -1.45;
        this.torsoPivot.rotation.x = -0.04;
      } else if (this.activeEmote === 'laugh') {
        this.torsoPivot.rotation.x = 0.14 + Math.sin(t * 14) * 0.08;
        this.headGroup.rotation.x = -0.18 + Math.sin(t * 14) * 0.1;
      }
      if (this.emoteTimer <= 0) {
        this.activeEmote = null;
        this.leftShoulderPivot.rotation.z = 0.07;
        this.leftElbowPivot.rotation.z = 0;
        this.rightShoulderPivot.rotation.z = -0.06;
      }
    } else {
      this.leftElbowPivot.rotation.z = THREE.MathUtils.damp(this.leftElbowPivot.rotation.z, 0, 10, dt);
      this.rightShoulderPivot.rotation.z = THREE.MathUtils.damp(this.rightShoulderPivot.rotation.z, -0.06, 10, dt);
    }

    const tremble = this.hiding && this.fearLevel > 0.08 ? this.fearLevel : 0;
    const trembleYaw = tremble > 0 ? Math.sin(this.breathPhase * 28.0) * 0.065 * tremble : 0;
    const tremblePitch = tremble > 0 ? Math.cos(this.breathPhase * 23.0) * 0.04 * tremble : 0;
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, trembleYaw, 18, dt);
    this.torsoPivot.rotation.z = THREE.MathUtils.damp(
      this.torsoPivot.rotation.z,
      tremble > 0 ? Math.sin(this.breathPhase * 32.0) * 0.032 * tremble : 0,
      16,
      dt,
    );
    if (!rightArmOverride) {
      const clampedPitch = THREE.MathUtils.clamp(-this.targetPitch, -0.62, 0.58) + tremblePitch;
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, clampedPitch, 14, dt);
      this.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(
        this.rightShoulderPivot.rotation.x,
        -0.55 + clampedPitch * 0.72 + (moving ? Math.sin(this.walkPhase) * 0.05 : breath * 0.5),
        14,
        dt,
      );
      this.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
        this.rightElbowPivot.rotation.x,
        -0.98 + clampedPitch * 0.28,
        14,
        dt,
      );
    }

    const safeDt = Math.min(dt, 0.05);
    const stiffness = 120;
    const damping = 13;
    const targetLWX = moving ? Math.sin(this.walkPhase - 0.55) * (0.22 + runFactor * 0.16) : breath * 1.4;
    const targetLWZ = -yawRate * 0.045 + (this.activeEmote === 'wave' ? Math.sin(this.emoteTime * 11) * 0.35 : 0);
    const targetRWX = moving ? -Math.sin(this.walkPhase - 0.45) * (0.09 + runFactor * 0.06) : -breath * 0.9;
    const targetRWY = -yawRate * 0.065;

    this.leftWristVelX += ((targetLWX - this.leftWristX) * stiffness - this.leftWristVelX * damping) * safeDt;
    this.leftWristX += this.leftWristVelX * safeDt;
    this.leftWristVelZ += ((targetLWZ - this.leftWristZ) * stiffness - this.leftWristVelZ * damping) * safeDt;
    this.leftWristZ += this.leftWristVelZ * safeDt;
    this.rightWristVelX += ((targetRWX - this.rightWristX) * stiffness - this.rightWristVelX * damping) * safeDt;
    this.rightWristX += this.rightWristVelX * safeDt;
    this.rightWristVelY += ((targetRWY - this.rightWristY) * stiffness - this.rightWristVelY * damping) * safeDt;
    this.rightWristY += this.rightWristVelY * safeDt;

    if (this.handAction === 'none') {
      this.leftWristPivot.rotation.set(this.leftWristX, 0, this.leftWristZ);
    }
    this.rightWristPivot.rotation.set(this.rightWristX, this.rightWristY, 0);

    this.nameSprite.position.y = THREE.MathUtils.damp(
      this.nameSprite.position.y,
      this.crouching ? 1.62 : 2.02,
      10,
      dt,
    );

    const active = this.flashlightOn && !this.hiding;
    this.flashlightSpot.intensity = active ? 4.4 : 0;
    this.lensMat.color.setHex(active ? 0xfff8dc : 0x2a2c2e);
    this.beamMesh.visible = active;

    // 0.25s crimson body hit flash on shove/impact
    if (this.hitBodyTimer > 0) {
      this.hitBodyTimer = Math.max(0, this.hitBodyTimer - dt);
      const intensity = this.hitBodyTimer > 0 ? 0.95 : 0;
      const hex = this.hitBodyTimer > 0 ? 0xe61c1c : 0x000000;
      for (let i = 0; i < this.bodyToonMats.length; i++) {
        this.bodyToonMats[i].emissive.setHex(hex);
        this.bodyToonMats[i].emissiveIntensity = intensity;
      }
    }

    // 1.0s red overhead name badge highlight on shove/impact
    if (this.hitNameTimer > 0) {
      this.hitNameTimer = Math.max(0, this.hitNameTimer - dt);
      (this.nameSprite.material as THREE.SpriteMaterial).color.setHex(this.hitNameTimer > 0 ? 0xff3b30 : 0xffffff);
    }
  }

  dispose(): void {
    this.glbHandle?.dispose();
    this.glbHandle = null;
    this.group.removeFromParent();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}

function createClothTexture(baseColor: string, bloodIntensity = 0.5): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.075)';
    ctx.fillRect(0, y, 128, 1);
  }
  ctx.strokeStyle = 'rgba(15,14,16,0.28)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 128);
  ctx.stroke();
  ctx.setLineDash([]);

  // Grime & weathered wear patches
  for (let i = 0; i < 6; i++) {
    const gx = Math.random() * 128;
    const gy = Math.random() * 128;
    const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 16 + Math.random() * 14);
    grad.addColorStop(0, 'rgba(22,18,14,0.28)');
    grad.addColorStop(1, 'rgba(22,18,14,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - 30, gy - 30, 60, 60);
  }

  // Realistic tattered blood scuffs matching reference sheets
  const stains = Math.round(2 + bloodIntensity * 4);
  for (let i = 0; i < stains; i++) {
    const bx = 18 + Math.random() * 92;
    const by = 22 + Math.random() * 88;
    const r = 6 + Math.random() * (12 * bloodIntensity);
    const bGrad = ctx.createRadialGradient(bx, by, 1, bx, by, r);
    bGrad.addColorStop(0, `rgba(115,18,16,${0.48 * bloodIntensity})`);
    bGrad.addColorStop(0.65, `rgba(82,12,12,${0.25 * bloodIntensity})`);
    bGrad.addColorStop(1, 'rgba(82,12,12,0)');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkinTexture(baseHex: number, bloodIntensity = 0.35): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = `#${baseHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle dirt & dried scratch smudges
  for (let i = 0; i < 4; i++) {
    const x = Math.random() * 64;
    const y = Math.random() * 64;
    ctx.fillStyle = `rgba(98,28,22,${0.14 * bloodIntensity})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + Math.random() * 5, 2 + Math.random() * 2, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNameSpriteTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(6, 12, 13, 0.85)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 26px "Cairo", system-ui, sans-serif';
  ctx.fillStyle = '#f2f7f5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
