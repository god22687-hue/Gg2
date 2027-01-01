export type PhysicsQualityLevel = 'good' | 'excellent' | 'legendary';

export interface PhysicsPreset {
  id: PhysicsQualityLevel;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  crackScaleMult: number;
  crackReliefHeight: number;
  crackLifeSec: number;
  wallDebrisCols: number;
  wallDebrisRows: number;
  debrisCountMult: number;
  dustCountMult: number;
  bloodDropletMult: number;
  hitStopSec: number;
  shakeMult: number;
  heavyShadows: boolean;
  maxActiveCracks: number;
}

/**
 * Unified Realistic Physics Constants (Single Source of Truth)
 */
export const PHYSICS_CONFIG = {
  /** World gravity (m/s^2, downward negative) */
  GRAVITY: -24.0,
  GRAVITY_MAG: 24.0,

  /** Human-like grounded locomotion accel/decel (no ice sliding) */
  PLAYER_ACCEL: 19.0,
  PLAYER_DECEL: 18.0,
  PLAYER_AIR_ACCEL: 5.5,
  PLAYER_JUMP_VELOCITY: 6.4,
  PLAYER_MAX_JUMP_HEIGHT: 0.86,

  /** Friendly shove / tool hit physics (pure horizontal — NEVER launches vertically!) */
  FRIEND_SHOVE_IMPULSE_XZ: 4.2,
  FRIEND_SHOVE_IMPULSE_Y: 0.0,
  FRIEND_SHOVE_DAMPING: 8.8,
  FRIEND_SHOVE_SHAKE_SEC: 0.18,
  FRIEND_BODY_FLASH_SEC: 0.25,
  FRIEND_NAME_RED_SEC: 1.0,

  /** Out-of-bounds rooftop / building freefall */
  FALL_BLACKOUT_SEC: 1.0,

  /** Gorilla Boss throw mechanics */
  GORILLA_NORMAL_THROW_DIST: 5.5,
  GORILLA_NORMAL_THROW_DUR: 0.72,
  GORILLA_RECOVER_SEC: 2.0,
  GORILLA_LEGENDARY_THROW_DIST: 14.5,
  GORILLA_LEGENDARY_THROW_DUR: 1.55,
  GORILLA_LEGENDARY_SLOW_MO: 0.6,
  HIT_STOP_SEC: 0.05,
  WALL_REGEN_SEC: 60.0,

  /** Intro & Statue Shatter dramatic timeline */
  INTRO_DURATION: 19.0,
  INTRO_STATUE_SHATTER_START: 16.0,
  INTRO_STATUE_SHATTER_END: 17.5,
  INTRO_ZOMBIE_DESCENT_END: 19.0,
  INTRO_SLOW_MO_SCALE: 0.5,

  /** Swept AABB table/gurney carry substeps */
  SWEPT_AABB_SUBSTEPS: 5,
  TABLE_CARRY_RADIUS: 0.64,
} as const;

export const PHYSICS_PRESETS: Record<PhysicsQualityLevel, PhysicsPreset> = {
  good: {
    id: 'good',
    labelAr: 'جيدة',
    labelEn: 'Good',
    descAr: 'متوازنة وخفيفة للأجهزة الضعيفة (Android Box 32GB) لثبات 60 FPS',
    descEn: 'Light & balanced for low-end devices & Android Box 32GB (steady 60 FPS)',
    crackScaleMult: 0.78,
    crackReliefHeight: 0.035,
    crackLifeSec: 12,
    wallDebrisCols: 5,
    wallDebrisRows: 4,
    debrisCountMult: 0.48,
    dustCountMult: 0.45,
    bloodDropletMult: 0.5,
    hitStopSec: 0,
    shakeMult: 0.72,
    heavyShadows: false,
    maxActiveCracks: 6,
  },
  excellent: {
    id: 'excellent',
    labelAr: 'ممتازة',
    labelEn: 'Excellent',
    descAr: 'فيزياء واقعية متكاملة للجوالات: دفع أفقي، تشققات مظللة وغبار متوسط',
    descEn: 'Balanced realistic physics: horizontal push, shaded cracks & medium dust',
    crackScaleMult: 1.0,
    crackReliefHeight: 0.075,
    crackLifeSec: 18,
    wallDebrisCols: 8,
    wallDebrisRows: 6,
    debrisCountMult: 1.0,
    dustCountMult: 1.0,
    bloodDropletMult: 1.0,
    hitStopSec: 0.035,
    shakeMult: 1.0,
    heavyShadows: true,
    maxActiveCracks: 12,
  },
  legendary: {
    id: 'legendary',
    labelAr: 'خرافية',
    labelEn: 'Legendary',
    descAr: 'فيزياء أنمي سينمائية قصوى: تشققات عميقة، عشرات الأحجار وتوقف لحظي 0.05s',
    descEn: 'Peak anime physics: deep cracks, dozens of flying rocks & 0.05s hit-stop',
    crackScaleMult: 1.48,
    crackReliefHeight: 0.14,
    crackLifeSec: 28,
    wallDebrisCols: 10,
    wallDebrisRows: 7,
    debrisCountMult: 1.65,
    dustCountMult: 1.75,
    bloodDropletMult: 1.5,
    hitStopSec: 0.05,
    shakeMult: 1.32,
    heavyShadows: true,
    maxActiveCracks: 18,
  },
};

export interface HumanVelocityState {
  vx: number;
  vz: number;
}

/**
 * Frame-rate independent human acceleration/deceleration (zero ice sliding).
 * Mutates `state` in place for zero GC inside render loop.
 */
export function stepHumanVelocity(
  state: HumanVelocityState,
  targetVx: number,
  targetVz: number,
  dt: number,
  grounded = true,
): void {
  const moving = targetVx * targetVx + targetVz * targetVz > 0.0004;
  const rate = grounded
    ? moving
      ? PHYSICS_CONFIG.PLAYER_ACCEL
      : PHYSICS_CONFIG.PLAYER_DECEL
    : PHYSICS_CONFIG.PLAYER_AIR_ACCEL;
  const alpha = 1 - Math.exp(-rate * dt);
  state.vx += (targetVx - state.vx) * alpha;
  state.vz += (targetVz - state.vz) * alpha;
  if (!moving && Math.abs(state.vx) < 0.02 && Math.abs(state.vz) < 0.02) {
    state.vx = 0;
    state.vz = 0;
  }
}

/**
 * Pure horizontal shove impulse helper (strictly enforces Vertical Impulse = 0).
 */
export function computeFriendlyShoveImpulse(
  dirX: number,
  dirZ: number,
): { ix: number; iy: 0; iz: number } {
  const len = Math.hypot(dirX, dirZ) || 1;
  return {
    ix: (dirX / len) * PHYSICS_CONFIG.FRIEND_SHOVE_IMPULSE_XZ,
    iy: PHYSICS_CONFIG.FRIEND_SHOVE_IMPULSE_Y,
    iz: (dirZ / len) * PHYSICS_CONFIG.FRIEND_SHOVE_IMPULSE_XZ,
  };
}

/**
 * Strict Swept AABB / multi-substep circle sweep to prevent carried tables/gurneys
 * from ever clipping through walls or closed doors.
 */
export function resolveSweptCircle(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  radius: number,
  floorIdx: number,
  resolveFn: (x: number, z: number, r: number, out: { x: number; z: number }, floorIdx: number) => void,
  out: { x: number; z: number },
  subSteps = PHYSICS_CONFIG.SWEPT_AABB_SUBSTEPS,
): void {
  let cx = startX;
  let cz = startZ;
  const dx = (endX - startX) / subSteps;
  const dz = (endZ - startZ) / subSteps;
  for (let i = 0; i < subSteps; i++) {
    const nx = cx + dx;
    const nz = cz + dz;
    resolveFn(nx, nz, radius, out, floorIdx);
    const pushDist = Math.hypot(out.x - nx, out.z - nz);
    cx = out.x;
    cz = out.z;
    // Stop early if blocked solidly by a wall/door face
    if (pushDist > 0.28) {
      break;
    }
  }
  out.x = cx;
  out.z = cz;
}
