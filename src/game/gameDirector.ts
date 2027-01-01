/**
 * Auto-Healing Game Director AI
 * Lightweight background supervisor running every 0.5s across all players:
 *  1. Zone Enforcer (ghoul strictly in B1, gorilla outside locked roof room, zombie locked until 45m, bacteria hidden)
 *  2. Anti-Stuck Recovery (gently relocates player to nearest safe corridor/room center after 2s stuck)
 *  3. Dynamic FPS Auto-Tuner (drops secondary dust/shadows automatically if FPS < 40)
 *  4. Smart Hint Pulse (highlights nearby handles/items after extended idle/no-progress)
 */

export interface DirectorContext {
  elapsed: number;
  currentFps: number;
  playSeconds: number;
  activeFloorIdx: number;
  playerX: number;
  playerZ: number;
  playerMovingInput: boolean;
  playerLockedByState: boolean;
  // Ghoul (Basement B1 only)
  ghoulFloorIdx: number;
  ghoulX: number;
  ghoulZ: number;
  // Gorilla (open rooftop outside locked room door at x = -9.4)
  gorillaX: number;
  gorillaZ: number;
  gorillaDead: boolean;
  // Zombie (locked until 45 min)
  zombieActive: boolean;
  zombieTimerSeconds: number;
  zombieFloorIdx: number;
  zombieX: number;
  zombieZ: number;
  // Bacteria (never active during normal SP/MP gameplay)
  bacteriaVisible: boolean;
}

export interface DirectorCallbacks {
  fixGhoulZone: (floorIdx: number, x: number, z: number) => void;
  fixGorillaZone: (x: number, z: number) => void;
  hideZombieBefore45: () => void;
  hideBacteriaInGameplay: () => void;
  recoverStuckPlayer: (safeX: number, safeZ: number) => void;
  applyFpsRelief: (active: boolean) => void;
  setSmartHintPulse: (active: boolean) => void;
}

export const BASEMENT_B1_BOUNDS = {
  minX: -22.2,
  maxX: 15.6,
  minZ: -4.4,
  maxZ: 13.0,
} as const;

export const ROOFTOP_OPEN_BOUNDS = {
  // Keep Gorilla strictly EAST of the locked robot room door (x = -9.4)
  minX: -8.1,
  maxX: 15.2,
  minZ: -7.8,
  maxZ: 9.8,
} as const;

export class AutoHealingGameDirector {
  private tickAccum = 0;
  private readonly tickInterval = 0.5;

  // Anti-stuck tracking
  private lastAnchorX = 0;
  private lastAnchorZ = 0;
  private lastAnchorFloor = -1;
  private stuckAccum = 0;

  // Smart hint pulse tracking
  private progressAnchorX = 0;
  private progressAnchorZ = 0;
  private progressAnchorFloor = -1;
  private idleRoomAccum = 0;
  private hintActive = false;

  // FPS auto-tuner hysteresis
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private fpsReliefActive = false;

  reset(): void {
    this.tickAccum = 0;
    this.stuckAccum = 0;
    this.idleRoomAccum = 0;
    this.hintActive = false;
    this.lastAnchorFloor = -1;
    this.progressAnchorFloor = -1;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.fpsReliefActive = false;
  }

  update(dt: number, ctx: DirectorContext, cb: DirectorCallbacks): void {
    this.tickAccum += dt;
    if (this.tickAccum < this.tickInterval) return;
    const step = this.tickAccum;
    this.tickAccum = 0;

    // 1. Zone Enforcer
    // a) Single Ghoul MUST stay strictly inside Basement B1 parking garage (floorIdx = 4)
    if (
      ctx.ghoulFloorIdx !== 4 ||
      ctx.ghoulX < BASEMENT_B1_BOUNDS.minX ||
      ctx.ghoulX > BASEMENT_B1_BOUNDS.maxX ||
      ctx.ghoulZ < BASEMENT_B1_BOUNDS.minZ ||
      ctx.ghoulZ > BASEMENT_B1_BOUNDS.maxZ
    ) {
      const safeX = Math.min(BASEMENT_B1_BOUNDS.maxX - 0.5, Math.max(BASEMENT_B1_BOUNDS.minX + 0.5, ctx.ghoulX));
      const safeZ = Math.min(BASEMENT_B1_BOUNDS.maxZ - 0.5, Math.max(BASEMENT_B1_BOUNDS.minZ + 0.5, ctx.ghoulZ));
      cb.fixGhoulZone(4, ctx.ghoulFloorIdx !== 4 ? -6.0 : safeX, ctx.ghoulFloorIdx !== 4 ? 5.2 : safeZ);
    }

    // b) Gorilla MUST stay in open rooftop arena outside locked door (x >= -8.1)
    if (
      !ctx.gorillaDead &&
      (ctx.gorillaX < ROOFTOP_OPEN_BOUNDS.minX ||
        ctx.gorillaX > ROOFTOP_OPEN_BOUNDS.maxX ||
        ctx.gorillaZ < ROOFTOP_OPEN_BOUNDS.minZ ||
        ctx.gorillaZ > ROOFTOP_OPEN_BOUNDS.maxZ)
    ) {
      const gx = Math.min(ROOFTOP_OPEN_BOUNDS.maxX, Math.max(ROOFTOP_OPEN_BOUNDS.minX, ctx.gorillaX));
      const gz = Math.min(ROOFTOP_OPEN_BOUNDS.maxZ, Math.max(ROOFTOP_OPEN_BOUNDS.minZ, ctx.gorillaZ));
      cb.fixGorillaZone(gx, gz);
    }

    // c) Zombie Boss MUST NOT appear or attack before minute 45
    if (ctx.playSeconds < ctx.zombieTimerSeconds && ctx.zombieActive) {
      cb.hideZombieBefore45();
    }

    // d) Bacteria MUST remain hidden during normal SP/MP gameplay
    if (ctx.bacteriaVisible) {
      cb.hideBacteriaInGameplay();
    }

    // 2. Anti-Stuck Recovery (>2.0s holding movement with <0.12m displacement)
    if (ctx.playerLockedByState || ctx.activeFloorIdx !== this.lastAnchorFloor) {
      this.lastAnchorX = ctx.playerX;
      this.lastAnchorZ = ctx.playerZ;
      this.lastAnchorFloor = ctx.activeFloorIdx;
      this.stuckAccum = 0;
    } else if (ctx.playerMovingInput) {
      const moved = Math.hypot(ctx.playerX - this.lastAnchorX, ctx.playerZ - this.lastAnchorZ);
      if (moved < 0.12) {
        this.stuckAccum += step;
        if (this.stuckAccum >= 2.0) {
          this.stuckAccum = 0;
          // Relocate gently to nearest safe open corridor/arena centerline
          let safeX = Math.max(-16.0, Math.min(14.8, ctx.playerX));
          let safeZ = 5.78;
          if (ctx.activeFloorIdx === 6) {
            // Rooftop open plaza
            safeX = Math.max(-7.5, Math.min(13.5, ctx.playerX));
            safeZ = Math.max(-5.5, Math.min(7.5, ctx.playerZ));
          } else if (ctx.activeFloorIdx === 4) {
            // Basement parking aisle
            safeX = Math.max(-18.5, Math.min(13.5, ctx.playerX));
            safeZ = 5.4;
          } else if (ctx.activeFloorIdx === 5) {
            // Courtyard center lane
            safeX = Math.max(-44, Math.min(-26, ctx.playerX));
            safeZ = 5.8;
          }
          cb.recoverStuckPlayer(safeX, safeZ);
          this.lastAnchorX = safeX;
          this.lastAnchorZ = safeZ;
        }
      } else {
        this.lastAnchorX = ctx.playerX;
        this.lastAnchorZ = ctx.playerZ;
        this.stuckAccum = 0;
      }
    } else {
      this.lastAnchorX = ctx.playerX;
      this.lastAnchorZ = ctx.playerZ;
      this.stuckAccum = 0;
    }

    // 3. Dynamic FPS Auto-Tuner (< 40 FPS triggers light FX relief)
    if (ctx.currentFps > 0 && ctx.currentFps < 40) {
      this.lowFpsStreak += 1;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 3 && !this.fpsReliefActive) {
        this.fpsReliefActive = true;
        cb.applyFpsRelief(true);
      }
    } else if (ctx.currentFps >= 54) {
      this.highFpsStreak += 1;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 8 && this.fpsReliefActive) {
        this.fpsReliefActive = false;
        cb.applyFpsRelief(false);
      }
    }

    // 4. Smart Hint Pulse (subtle hint if player remains in same spot/room for > 32s)
    if (ctx.activeFloorIdx !== this.progressAnchorFloor) {
      this.progressAnchorFloor = ctx.activeFloorIdx;
      this.progressAnchorX = ctx.playerX;
      this.progressAnchorZ = ctx.playerZ;
      this.idleRoomAccum = 0;
      if (this.hintActive) {
        this.hintActive = false;
        cb.setSmartHintPulse(false);
      }
    } else {
      const dist = Math.hypot(ctx.playerX - this.progressAnchorX, ctx.playerZ - this.progressAnchorZ);
      if (dist > 4.2) {
        this.progressAnchorX = ctx.playerX;
        this.progressAnchorZ = ctx.playerZ;
        this.idleRoomAccum = 0;
        if (this.hintActive) {
          this.hintActive = false;
          cb.setSmartHintPulse(false);
        }
      } else {
        this.idleRoomAccum += step;
        if (this.idleRoomAccum >= 32 && !this.hintActive) {
          this.hintActive = true;
          cb.setSmartHintPulse(true);
        }
      }
    }
  }
}
