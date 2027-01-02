import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorrorAudioEngine } from './audio';
import {
  buildAllFloors,
  ContainerRecord,
  DoorRecord,
  evaluateFloorAndStairHeight,
  FloorBuildResult,
  GurneyRecord,
  IntercomRecord,
  RunningFaucetRecord,
  SharedSafeRecord,
  WING_DIVIDER_X,
} from './hospitalBuilder';
import { CollisionWorld } from './physics';
import {
  createCodeNoteTexture,
  createDustParticles,
  createECGMonitor,
  createFluorescentFixture,
  createHospitalBed,
  createHospitalChair,
  createHospitalDoor,
  createHospitalExterior,
  createIVStand,
  createMaterialPalette,
  createMoonlitWindow,
  createOpenableMedicalTable,
  createOpenableNightstand,
  createOpenableWardCabinet,
  MaterialPalette,
} from './props';
import { createDynamicCodeNoteTexture, createPhase2ItemMesh } from './propsPhase2';
import {
  attachCrowGlb,
  attachGuardDogGlb,
  attachScorpionGlb,
  attachSnakeGlb,
  attachStalkerGlb,
  createCrowModel,
  createStalkerModel,
} from './propsPhase3';
import {
  BASEMENT_FLOOR_IDX,
  BASEMENT_Y,
  buildBasementAndCourtyard,
  COURTYARD_FLOOR_IDX,
  COURTYARD_Y,
  Phase3WorldResult,
} from './worldPhase3';
import {
  BLOOD_POOL_SPOTS,
  buildElevatorShaft,
  buildWingSystemsAndHorrorProps,
  createFootprintPool,
  ELEVATOR_DOOR_Z,
  ELEVATOR_FLOOR_LABELS,
  ELEVATOR_X,
  ElevatorStop,
  FootprintPool,
  NightWeatherSystem,
  ProjectorFilmRenderer,
  updateElevatorIndicator,
} from './worldSystems';
import { CctvMonitorWall } from './cctvSystem';
import {
  attachRobotGlbModel,
  BreakableAnimeWall,
  clampCameraAwayFromWalls,
  CompanionRobotEntity,
  createCompanionRobot,
  DampedCameraShake,
  drawRobotChestScreen,
  evaluateSafeCameraOnCurve,
  PersistentBloodSystem,
  ROBOT_MAX_STORAGE,
  robotHasBloodBag,
  robotHasHealingItem,
} from './phase1Systems';
import {
  createCandleRig,
  createElevatorFuelGen,
  createFloorMapBoard,
  createLandlinePhone,
  createMedicineCabinet,
  createToxicVaporCloud,
} from './phase4Systems';
import {
  clearSoloCheckpoint,
  createCorpseProp,
  createCursedPiano,
  createPowerDistPanel,
  createUvFootprintTrail,
  createVolumetricDustMotes,
  createWindowVisitorModel,
  loadSoloCheckpoint,
  saveSoloCheckpoint,
} from './phase5Systems';
import { createProceduralTextures, ECGScreenTexture, ProceduralTextureSet } from './textures';
import { PersistedPlayerState, PlayerPosePayload, WorldSyncEvent } from './multiplayer';
import {
  attachBacteriaGlb,
  attachBatSwarmGlb,
  attachGhostGlb,
  attachGorillaGlb,
  attachHauntedWheelchairGlb,
  attachMannequinGlb,
  attachStatueGlb,
  attachZombieGlb,
  BackroomsEntityModel,
  BatSwarmEntity,
  buildRooftopArena,
  createBackroomsBacteriaModel,
  createBatSwarm,
  createDistortedClownModel,
  createDoorBarricadeVisual,
  createGhostModel,
  createGorillaBossModel,
  createHauntedMirror,
  createHauntedWheelchair,
  createMannequin,
  createMimicShadowModel,
  createRottenFloorPatch,
  createTripwireBell,
  createWristwatchViewmodel,
  createZombieModel,
  GhostModel,
  GORILLA_MAX_HP,
  HauntedMirrorEntity,
  HauntedWheelchairEntity,
  MannequinEntity,
  MimicShadowModel,
  ROOF_FLOOR_IDX,
  ROOF_Y,
  RooftopBuildResult,
  RottenFloorEntity,
  TripwireBellEntity,
  WristwatchRig,
  ZOMBIE_TIMER_SECONDS,
  resetStatueShatter,
  stepStatueShatterPhysics,
  triggerStatueShatterBurst,
} from './bossAndHorror';
import { GroundCrackAndFireFX } from './animeStyle';
import { AnimatedModelHandle, ModelLoadProgress, ModelRegistry } from './ModelRegistry';
import { RemoteSurvivorAvatar, SURVIVOR_PROFILES } from './remoteAvatar';
import {
  computeFriendlyShoveImpulse,
  PHYSICS_CONFIG,
  PHYSICS_PRESETS,
  PhysicsQualityLevel,
  resolveSweptCircle,
  stepHumanVelocity,
} from '../config/realisticPhysics';
import { AutoHealingGameDirector, BASEMENT_B1_BOUNDS, ROOFTOP_OPEN_BOUNDS } from './gameDirector';
import {
  ActiveKeypadData,
  CLUE_NOTES,
  ClueNoteData,
  ControlMode,
  DeathCause,
  DEFAULT_MOVE_KEY_BINDINGS,
  EmoteKind,
  CctvCameraPlacement,
  DevCameraKeyframe,
  DevDirectorCameraReadout,
  DevFlySpeed,
  DevTeleportId,
  F_KEYS,
  FKeyCode,
  GraphicsQuality,
  HudSnapshot,
  InteractPrompt,
  InventoryItem,
  isStackableConsumable,
  ITEM_HINTS,
  ItemKind,
  MAX_CONSUMABLE_STACK,
  MAX_INVENTORY_SLOTS,
  MAX_SURVIVAL_DAYS,
  MicMode,
  MoveKeyBindings,
  PingCategory,
  QuickPingMarker,
  ScreenMode,
  SECRET_DOOR_CODE,
  STRINGS,
  TargetFps,
} from './types';

const START_BEDS: { x: number; z: number; standX: number; standZ: number; yaw: number }[] = [
  { x: -1.65, z: -2.25, standX: -0.68, standZ: -1.55, yaw: -Math.PI * 0.92 }, // Bed 1 (Host / Player 1)
  { x: -2.05, z: -5.65, standX: -0.88, standZ: -5.65, yaw: -Math.PI * 0.98 }, // Bed 2 (Player 2)
  { x: 2.05, z: -5.65, standX: 0.88, standZ: -5.65, yaw: -Math.PI * 1.02 },   // Bed 3 (Player 3)
  { x: -2.05, z: -9.65, standX: -0.88, standZ: -9.65, yaw: -Math.PI * 0.98 }, // Bed 4 (Player 4)
  { x: 2.05, z: -9.65, standX: 0.88, standZ: -9.65, yaw: -Math.PI * 1.02 },   // Bed 5 (Player 5)
];

interface InteractableEntry {
  id: string;
  floorIdx: number; // -1 = always, 0..3 = specific floor
  mesh: THREE.Object3D;
  prompt: () => InteractPrompt;
  maxDist: number;
  active: () => boolean;
}

interface WorldItemEntity {
  uid: string;
  kind: ItemKind;
  floorIdx: number;
  nameAr: string;
  nameEn: string;
  noteData?: ClueNoteData;
  containerId?: string;
  uses?: number;
  maxUses?: number;
  mesh: THREE.Group;
  picked: boolean;
  falling: boolean;
  vy: number;
  groundY: number;
  origParent: THREE.Object3D;
  origFloorIdx: number;
  origLocalPos: THREE.Vector3;
  origRotY: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onNoteOpen: () => void;
  onCodeNoteOpen: (note: ClueNoteData) => void;
  onKeypadOpen: (keypad: ActiveKeypadData) => void;
  onTransientMessage: (
    kind:
      | 'need_item'
      | 'inv_full'
      | 'no_flashlight'
      | 'battery_empty'
      | 'battery_loaded'
      | 'door_unlocked'
      | 'hold_hint'
      | 'picked'
      | 'glass_broken'
      | 'planks_broken'
      | 'chain_cut'
      | 'gen_need_parts'
      | 'gen_on'
      | 'gen_off_gate'
      | 'stalker_stunned'
      | 'dog_distracted'
      | 'dog_scared'
      | 'snake_repelled'
      | 'snake_bite'
      | 'dog_bite'
      | 'trapped'
      | 'trap_free'
      | 'hiding'
      | 'caught_warn'
      | 'faucet_closed'
      | 'fuse_needed'
      | 'power_on'
      | 'power_out'
      | 'spray_used'
      | 'spray_empty'
      | 'elevator_moving'
      | 'food_full'
      | 'uv_on'
      | 'uv_off'
      | 'projector_on'
      | 'projector_off'
      | 'bottle_thrown'
      | 'radio_toggled'
      | 'roof_coop_need2'
      | 'roof_door_opened'
      | 'f4_down_locked'
      | 'gorilla_roar'
      | 'gorilla_defeated'
      | 'zombie_awakened'
      | 'ghost_scare'
      | 'mannequin_hit'
      | 'cctv_switch'
      | 'elevator_no_fuel'
      | 'elevator_fueled'
      | 'polaroid_flash'
      | 'polaroid_empty'
      | 'lighter_on'
      | 'lighter_off'
      | 'lighter_empty'
      | 'med_healed'
      | 'toxic_break'
      | 'crafted_bandage'
      | 'crafted_weapon'
      | 'cassette_inserted'
      | 'winter_suit_on'
      | 'frozen_cracked'
      | 'phone_whisper'
      | 'piano_playing'
      | 'piano_sleep'
      | 'piano_wake'
      | 'power_switched'
      | 'corpse_looted'
      | 'wall_written'
      | 'checkpoint_saved'
      | 'visitor_seen',
    extra?: string,
  ) => void;
  onIntroFinished: () => void;
  onAwakeningDone: () => void;
  onEscaped: (seconds: number, roomsExplored: number) => void;
  onCaught: (seconds: number, roomsExplored: number) => void;
  onPauseRequested: () => void;
  onRespawnStart?: (dayCount: number, text: string) => void;
  onElevatorOpen?: (currentFloorIdx: number) => void;
  onFKeyPressed?: (code: FKeyCode) => void;
  onModelProgress?: (progress: ModelLoadProgress) => void;
}

// Pre-allocated scratch helpers (zero GC in loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookTarget = new THREE.Vector3();
const _flashPos = new THREE.Vector3();
const _flashDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _centerNDC = new THREE.Vector2(0, 0);
const _resolveOut = { x: 0, z: 0 };
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _cullSphere = new THREE.Sphere(new THREE.Vector3(), 4.8);
const _pingProj = new THREE.Vector3();
const _batDummy = new THREE.Object3D();

const PLAYER_RADIUS = 0.28;
const STAND_EYE_HEIGHT = 1.62;
const CROUCH_EYE_HEIGHT = 0.96;

const ITEM_NAMES: Record<ItemKind, { ar: string; en: string }> = {
  flashlight: { ar: 'كشاف يدوي', en: 'Flashlight' },
  battery: { ar: 'بطارية', en: 'Battery' },
  key_404: { ar: 'مفتاح الغرفة 404', en: 'Room 404 Key' },
  key_wing_4w: { ar: 'مفتاح الجناح الغربي (ط4)', en: 'Floor 4 West Wing Key' },
  key_stair_4: { ar: 'مفتاح درج الطابق 4', en: 'Floor 4 Stairwell Key' },
  key_stair_3: { ar: 'مفتاح درج الطابق 3', en: 'Floor 3 Stairwell Key' },
  key_stair_2: { ar: 'مفتاح درج الطابق 2', en: 'Floor 2 Stairwell Key' },
  key_roof_boss: { ar: 'مفتاح النزول للطابق الثالث (الغوريلا)', en: 'Floor 3 Descent Key (Gorilla)' },
  key_exit: { ar: 'مفتاح باب الحوش', en: 'Courtyard Exit Key' },
  car_key: { ar: 'مفتاح السيارة', en: 'Car Key' },
  safe_key: { ar: 'مفتاح خزنة الحارس', en: 'Safe Key' },
  guard_key: { ar: 'مفتاح غرفة الحارس', en: 'Guard House Key' },
  master_key: { ar: 'المفتاح الرئيسي للبوابة', en: 'Gate Master Key' },
  nurse_key: { ar: 'مفتاح مكتب الممرضات', en: 'Nurse Desk Key' },
  screwdriver: { ar: 'مفك براغي', en: 'Screwdriver' },
  crowbar: { ar: 'عتلة حديدية', en: 'Crowbar' },
  hammer: { ar: 'مطرقة', en: 'Hammer' },
  axe: { ar: 'فأس إطفاء', en: 'Fire Axe' },
  bat: { ar: 'مضرب خشبي', en: 'Wooden Bat' },
  knife: { ar: 'سكين قتال', en: 'Combat Knife' },
  wire_cutter: { ar: 'قاطع الأسلاك', en: 'Wire Cutter' },
  gear: { ar: 'ترس المولد', en: 'Generator Gear' },
  car_battery: { ar: 'بطارية سيارة', en: 'Car Battery' },
  meat: { ar: 'قطعة لحم', en: 'Meat' },
  code_note: { ar: 'ورقة رمز سري', en: 'Secret Code Note' },
  uv_flashlight: { ar: 'كشاف الأشعة البنفسجية (UV)', en: 'UV Flashlight' },
  spray_paint: { ar: 'بخاخ طلاء علامات', en: 'Spray Paint Can' },
  fuse: { ar: 'فيوز كهربائي', en: 'Electrical Fuse' },
  food_beans: { ar: 'علبة فاصوليا', en: 'Canned Beans' },
  food_tuna: { ar: 'علبة تونة', en: 'Canned Tuna' },
  food_pepsi: { ar: 'علبة بيبسي', en: 'Pepsi Can' },
  food_chicken: { ar: 'دجاج مشوي', en: 'Roast Chicken' },
  distraction_bottle: { ar: 'زجاجة تشتيت', en: 'Distraction Bottle' },
  blood_bag: { ar: 'كيس دم', en: 'Blood Bag' },
  recall_part: { ar: 'قطعة جهاز الاستدعاء', en: 'Recall Device Part' },
  recall_device: { ar: 'جهاز الاستدعاء الضخم', en: 'Massive Recall Device' },
  red_flashlight: { ar: 'كشاف أحمر خفي', en: 'Stealth Red Flashlight' },
  fuel_can: { ar: 'جالون وقود المصعد', en: 'Elevator Fuel Can' },
  polaroid_cam: { ar: 'كاميرا بولارويد (5 ومضات)', en: 'Polaroid Camera (5 Flashes)' },
  lighter: { ar: 'ولاعة معدنية', en: 'Metal Lighter' },
  emf_meter: { ar: 'جهاز كشف الخطر (EMF)', en: 'EMF Danger Detector' },
  winter_suit: { ar: 'بدلة شتاء ثقيلة', en: 'Heavy Winter Suit' },
  cassette_tape: { ar: 'شريط كاسيت قديم', en: 'Old Cassette Tape' },
  med_bottle: { ar: 'دواء علاجي', en: 'Medicine Bottle' },
  toxic_vial: { ar: 'قارورة سمّ هشة', en: 'Fragile Toxic Vial' },
  cloth: { ar: 'قطعة قماش', en: 'Cloth' },
  alcohol: { ar: 'كحول طبي', en: 'Medical Alcohol' },
  pipe: { ar: 'ماسورة معدنية', en: 'Metal Pipe' },
  duct_tape: { ar: 'شريط لاصق قوي', en: 'Duct Tape' },
  crafted_bandage: { ar: 'ضمادة مصنوعة', en: 'Crafted Bandage' },
  crafted_weapon: { ar: 'سلاح بدائي مُركّب', en: 'Crafted Pipe Weapon' },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class HospitalEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly audio: HorrorAudioEngine;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTextureSet;
  private readonly codeNoteTex: THREE.CanvasTexture;
  private readonly palette: MaterialPalette;
  private readonly ecgTex: ECGScreenTexture;
  private readonly collisions = new CollisionWorld();
  private readonly dust: ReturnType<typeof createDustParticles>;
  private readonly exterior: ReturnType<typeof createHospitalExterior>;
  private readonly builtWorld: FloorBuildResult;
  private readonly phase3: Phase3WorldResult;
  private readonly rooftop: RooftopBuildResult;
  // Geometry & Material Pooling for zero-lag mobile rendering
  private readonly wallMatPool = new Map<number, THREE.MeshStandardMaterial>();
  private readonly wallGeoPool = new Map<string, THREE.BoxGeometry>();
  private readonly pooledWallTexs: THREE.Texture[] = [];

  // Rooftop Gorilla Boss, Heavy Co-op Door, 45-min Statue & Zombie, Psychological Horror Entities
  private roofDoorOpened = false;
  private roofDoorPushProgress = 0;
  private roofDoorAngle = 0;
  private f4DownGateUnlocked = false;
  private f4DownGateAngle = 0;
  private readonly gorillaModel = createGorillaBossModel();
  private gorillaHp = GORILLA_MAX_HP;
  private gorillaDead = false;
  private gorillaX = -6.8;
  private gorillaZ = 0.2;
  private gorillaYaw = Math.PI / 2;
  private gorillaPhase = 0;
  private gorillaAttackCooldown = 0;
  private gorillaFlashTimer = 0;
  private gorillaRoared = false;
  private gorillaKeyDropped = false;
  private bossOstOn = false;

  private readonly zombieModel = createZombieModel();
  private zombieActive = false;
  private zombieX = -14.5;
  private zombieZ = 7.2;
  private zombieFloorIdx = ROOF_FLOOR_IDX;
  private zombieYaw = 0;
  private zombieTargetX = 4.0;
  private zombieTargetZ = 5.78;
  private zombieTargetFloor = 0;
  private zombiePhase = 0;
  private zombieStepTimer = 0;
  private zombieKillCutscene = 0;
  private zombieKillElapsed = 0;
  private zombieKillAnchorX = 0;
  private zombieKillAnchorZ = 0;
  private zombieKillCrunchPlayed = false;
  private zombieKillAlpha = 0;
  private zombieRestMode = false;
  private zombieCycleTimer = 180.0; // 3 min patrol -> 5 min rest in locked Room 409!
  private readonly zombieRestDuration = 300.0;
  private readonly zombiePatrolDuration = 180.0;

  // Phase 1 Directorial Systems: Time Scale (0.6x slow-mo), Damped Shake, CatmullRom Intro Curves,
  // Breakable Anime Wall, Persistent Blood Decals (3 min), 5 Unified Intro Characters, 3 Robots
  private timeScale = 1.0;
  private slowMoTimer = 0;
  private hitStopTimer = 0;
  private readonly camShake = new DampedCameraShake();
  private introCrossFade = 0;
  private introStingPlayed = false;
  private introShatterPlayed = false;
  private introZombieDescentStarted = false;
  private awakeningGaspPlayed = false;
  private zombieDescentActive = false;
  private zombieDescentElapsed = 0;
  private physicsLevel: PhysicsQualityLevel = 'excellent';
  private fpsReliefActive = false;
  private smartHintPulse = false;
  private bacteriaCutsceneOnly = false;
  private readonly director = new AutoHealingGameDirector();
  private readonly playerVelState = { vx: 0, vz: 0 };
  private shoveShakeTimer = 0;
  private readonly _gurneyOut = { x: 0, z: 0 };
  private readonly introExteriorCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-28, 16.5, -26),
    new THREE.Vector3(-12, 11.2, -38),
    new THREE.Vector3(6, 7.6, -46),
    new THREE.Vector3(10, 5.8, -54),
  ]);
  private readonly introExteriorLook = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 7.2, -68.0),
    new THREE.Vector3(0, 6.4, -68.0),
    new THREE.Vector3(2, 5.8, -68.0),
    new THREE.Vector3(0, 5.2, -68.0),
  ]);
  private readonly introCorridorCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12.5, 1.56, 5.78),
    new THREE.Vector3(-5.0, 1.58, 5.78),
    new THREE.Vector3(2.5, 1.55, 5.78),
    new THREE.Vector3(9.5, 1.57, 5.78),
    new THREE.Vector3(14.0, 1.56, 5.78),
  ]);
  private readonly introCorridorLook = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.0, 1.48, 5.78),
    new THREE.Vector3(3.5, 1.48, 5.78),
    new THREE.Vector3(10.5, 1.46, 5.78),
    new THREE.Vector3(15.8, 1.44, 5.35),
    new THREE.Vector3(16.6, 1.42, 4.95),
  ]);
  private readonly introFighters: RemoteSurvivorAvatar[] = [];
  private readonly introFightersGroup = new THREE.Group();
  private breakableRoofWall!: BreakableAnimeWall;
  private persistentBlood!: PersistentBloodSystem;
  private readonly robots: CompanionRobotEntity[] = [];
  private robotDoorUnlocked = false;
  private robotDoorAngle = 0;
  private openRobotStorageId: string | null = null;
  private robotBandageElapsed = 0;
  private robotBandageActiveId: string | null = null;
  private gorillaPurplePhase = false;
  private gorillaLegendaryUsed = false;
  private gorillaGrabbingPlayer = false;
  private gorillaGrabTimer = 0;
  private gorillaThrowActive = false;
  private gorillaThrowLegendary = false;
  private gorillaThrowElapsed = 0;
  private gorillaThrowStart = new THREE.Vector3();
  private gorillaThrowDir = new THREE.Vector3();
  private gorillaRecoverTimer = 0;
  private handReachAnim = 0;
  private nearbyGiveTargetId: string | null = null;
  private nearbyGiveTargetName: string | null = null;
  private nearbyRobotId: string | null = null;
  private robotScreenTick = 0;

  // === DEV DIRECTOR & FREE-CAM STUDIO STATE ===
  private devFlySpeed: DevFlySpeed = 'normal';
  private devVerticalInput = 0;
  private readonly devPos = new THREE.Vector3(-26, 15.0, -32);
  private devYaw = -0.58;
  private devPitch = -0.22;
  private devPreviewActive = false;
  private devPreviewKeyframes: DevCameraKeyframe[] = [];
  private devPreviewElapsed = 0;
  private devPreviewTotal = 0;
  private devPreviewCurve: THREE.CatmullRomCurve3 | null = null;
  private devPreviewCumTimes: number[] = [];
  private devPreviewOnEnd: (() => void) | null = null;
  private readonly devCctvPlacements: (CctvCameraPlacement | null)[] = [null, null, null, null];
  private readonly devCctvSnapshots: (HTMLCanvasElement | null)[] = [null, null, null, null];
  private readonly devForward = new THREE.Vector3();
  private readonly devTargetVec = new THREE.Vector3();
  private static readonly DEV_CCTV_STORAGE_KEY = 'lastward_dev_cctv_placements_v1';

  private readonly ghosts: {
    model: GhostModel;
    floorIdx: number;
    x: number;
    z: number;
    homeX: number;
    homeZ: number;
    hostile: boolean;
    cooldown: number;
    activeTimer: number;
  }[] = [];
  private readonly hauntedWheelchairs: HauntedWheelchairEntity[] = [];
  private readonly batSwarms: BatSwarmEntity[] = [];
  private readonly mannequins: MannequinEntity[] = [];
  private batOverlayAlpha = 0;
  private knockdownAlpha = 0;

  // Phase 3 Extended Entities & Traps
  private readonly bacteriaModel: BackroomsEntityModel = createBackroomsBacteriaModel();
  private bacteriaX = 8.5;
  private bacteriaZ = 5.78;
  private bacteriaFloorIdx = 2; // Floor 2
  private bacteriaYaw = 0;
  private bacteriaPhase = 0;
  private bacteriaAttackCd = 0;

  private readonly clownModel: BackroomsEntityModel = createDistortedClownModel();
  private clownX = -6.0;
  private clownZ = 5.78;
  private clownFloorIdx = 3; // Floor 1
  private clownYaw = 0;
  private clownPhase = 0;
  private clownAttackCd = 0;

  private readonly mimicShadow: MimicShadowModel = createMimicShadowModel();
  private mimicActive = false;
  private mimicTimer = 0;
  private mimicCooldown = 36;
  private mimicX = 0;
  private mimicZ = 5.78;
  private mimicFloorIdx = 0;

  private readonly tripwires: TripwireBellEntity[] = [];
  private readonly rottenFloors: RottenFloorEntity[] = [];
  private readonly hauntedMirrors: HauntedMirrorEntity[] = [];
  private readonly barricadeVisuals = new Map<string, THREE.Group>();
  private readonly barricadedDoors = new Map<string, number>(); // doorId -> expiry elapsed time
  private nearbyBarricadeDoorId: string | null = null;
  private readonly wristwatch: WristwatchRig = createWristwatchViewmodel();
  private watchHeld = false;
  private watchRaise = 0;
  private watchTickAccum = 0;
  private watchTock = false;
  private breathHold = 100;
  private breathActive = false;
  private redLight!: THREE.SpotLight;
  private readonly redLightTarget = new THREE.Object3D();
  private redFlashlightOn = false;

  // Phase 3 Entities: SINGLE Ghoul strictly inside Basement B1 parking garage!
  private readonly stalkerModel = createStalkerModel();
  private stalkerX = -6.0;
  private stalkerZ = 5.2;
  private stalkerFloorIdx = BASEMENT_FLOOR_IDX; // Exclusively Basement B1
  private stalkerYaw = 0;
  private stalkerState: 'patrol' | 'investigate' | 'chase' | 'stunned' = 'patrol';
  private stalkerTargetX = 6.0;
  private stalkerTargetZ = 5.2;
  private stalkerTargetFloor = BASEMENT_FLOOR_IDX;
  private stalkerStunTimer = 0;
  private stalkerStepTimer = 0;
  private stalkerPhase = 0;
  private dangerLevel = 0;
  private heartbeatTimer = 0;
  private lastSawPlayerAt = -999;

  private readonly crowObj = createCrowModel();
  private crowTriggered = false;
  private crowTimer = 0;
  private owlTimer = 8.0;
  private readonly ambientCrows: { handle: AnimatedModelHandle; floorIdx: number; cx: number; cy: number; cz: number; radius: number; speed: number; angle: number }[] = [];

  private health = 100;
  private isHiding = false;
  private activeHideId: string | null = null;
  private hideReturnX = 0;
  private hideReturnZ = 0;
  private hideSawWarning = false;
  private hideBreathTimer = 0;
  private faucetAlertTimer = 0;
  private trappedInId: string | null = null;
  private trapProgress = 0;
  private weaponCooldown = 0;
  private screenShake = 0;

  private readonly interactables: InteractableEntry[] = [];
  private readonly worldItems: WorldItemEntity[] = [];
  private readonly allDoors = new Map<string, DoorRecord>();
  private readonly allContainers = new Map<string, ContainerRecord>();
  private readonly extraTextures: THREE.CanvasTexture[] = [];
  private readonly remoteAvatars = new Map<string, RemoteSurvivorAvatar>();
  private worldEventEmitter: ((ev: WorldSyncEvent) => void) | null = null;
  private isApplyingRemote = false;

  // Handcrafted Hero Room 404 Group (lives on Floor 4 -> floorIdx = 0)
  private readonly room404Group = new THREE.Group();
  private room404Visited = true;
  private door404Ref!: DoorRecord;

  // Animated Atmosphere
  private curtainLeft!: THREE.Mesh;
  private curtainRight!: THREE.Mesh;
  private room404WindowUpdate: ((elapsed: number, lightningAlpha: number) => void) | null = null;
  private combatFX!: GroundCrackAndFireFX;
  private ecgScreenMat!: THREE.MeshStandardMaterial;
  private ecgActive = true;
  private ecgLight!: THREE.PointLight;
  private ecgWorldPos = new THREE.Vector3(-2.72, 1.35, -2.42);
  private flickerTimer = 0;
  private flickerState = 1;

  // Flashlight Rig + UV Purple Light
  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();
  private flashlightOn = false;
  private flashlightBattery = 100;
  private readonly uvLight: THREE.SpotLight;
  private readonly uvLightTarget = new THREE.Object3D();
  private uvOn = false;

  // Environmental & Story World Systems
  private readonly elevatorStops: ElevatorStop[];
  private readonly elevatorGroup: THREE.Group;
  private elevatorFloor = 0; // 0=F4,1=F3,2=F2,3=F1,4=P
  private elevatorTargetFloor = 0;
  private elevatorMoving = false;
  private elevatorMoveTimer = 0;
  private elevatorOpenCb: ((floorIdx: number) => void) | null = null;
  private readonly wingSys: ReturnType<typeof buildWingSystemsAndHorrorProps>;
  private readonly projector: ProjectorFilmRenderer;
  private readonly directorCctv: CctvMonitorWall;
  private readonly guardCctv: CctvMonitorWall;
  private readonly weather: NightWeatherSystem;
  private readonly footprints: FootprintPool;
  private readonly sprayDecals: THREE.Mesh[] = [];
  private readonly sprayGeo = new THREE.PlaneGeometry(0.46, 0.46);
  private readonly sprayMat: THREE.MeshBasicMaterial;
  private readonly sprayTex: THREE.CanvasTexture;
  private blackoutEventTimer = 85;
  private radioAlertTimer = 0;

  // Phase 4 Systems: Fuel-powered elevator, Floor maps, Polaroid, Lighter, Candles, EMF, Med Cabinets/Toxicity, Crafting, Bleeding, Blizzard Cold, Phones, Cassette
  private elevatorFueled = false;
  private elevatorFuelGen!: { group: THREE.Group; hitMesh: THREE.Mesh; ledMat: THREE.MeshStandardMaterial };
  private readonly floorMapBoards: THREE.Group[] = [];
  private readonly candles: {
    group: THREE.Group;
    flame: THREE.Mesh;
    light: THREE.PointLight;
    hitMesh: THREE.Mesh;
    lit: boolean;
    floorIdx: number;
    x: number;
    z: number;
  }[] = [];
  private readonly medCabinets: {
    id: string;
    group: THREE.Group;
    doorPivot: THREE.Group;
    hitMesh: THREE.Mesh;
    open: boolean;
    hasToxic: boolean;
    looted: boolean;
    floorIdx: number;
    x: number;
    z: number;
  }[] = [];
  private toxicCloud!: { group: THREE.Group; mat: THREE.MeshBasicMaterial };
  private toxicActiveTimer = 0;
  private toxicX = 0;
  private toxicZ = 0;
  private toxicFloorIdx = 0;
  private poisonTimer = 0;
  private poisonTickAccum = 0;
  private readonly landlinePhones: {
    id: string;
    group: THREE.Group;
    handset: THREE.Group;
    hitMesh: THREE.Mesh;
    floorIdx: number;
    x: number;
    z: number;
    ringing: boolean;
    held: boolean;
  }[] = [];
  private phoneHeldTimer = 0;
  private phoneRingCooldown = 36;
  private polaroidFlashes = 5;
  private polaroidFlashAlpha = 0;
  private zombieBlindedTimer = 0;
  private clownBlindedTimer = 0;
  private ghostRevealTimer = 0;
  private lighterOn = false;
  private lighterFuel = 100;
  private readonly lighterLight: THREE.PointLight;
  private emfLevel = 0;
  private emfBeepTimer = 0;
  private hasWinterSuit = false;
  private coldLevel = 0;
  private bleeding = false;
  private bleedTickAccum = 0;
  private readonly bleedPool: { mesh: THREE.Mesh; age: number; active: boolean; floorIdx: number }[] = [];
  private readonly bleedGeo = new THREE.PlaneGeometry(0.42, 0.42);
  private readonly bleedMat = new THREE.MeshBasicMaterial({
    color: 0x5c0a0a,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  private cassetteInserted = false;
  private cassetteSlotMesh!: THREE.Mesh;
  private frozenDoorProgress = 0;
  private toolDecayAccum = 0;

  // Phase 5 Systems: Volumetric dust motes, Cursed Piano puzzle, Window Visitor, Power Panel, Corpses, UV Trails, Peeking, Wall Writing & Auto-Checkpoint
  private dustMotes!: ReturnType<typeof createVolumetricDustMotes>;
  private cursedPiano!: { group: THREE.Group; hitMesh: THREE.Mesh; keysGroup: THREE.Group; lid: THREE.Mesh };
  private pianoFloorIdx = 1; // Floor 3 Room 305 (Large Entertainment Room)
  private pianoRoomBounds = { minX: 3.4, maxX: 9.9, minZ: -4.2, maxZ: 4.1 };
  private pianoPlaying = false;
  private pianoPlayElapsed = 0;
  private pianoSleepActive = false;
  private pianoSleepElapsed = 0;
  private pianoCooldown = 0;
  private windowVisitor!: THREE.Group;
  private visitorActiveTimer = 0;
  private visitorCooldown = 28;
  private visitorFlash = false;
  private powerPanel!: ReturnType<typeof createPowerDistPanel>;
  private powerRoute: 'east' | 'west' | 'elevator' | 'balanced' = 'balanced';
  private readonly corpses: { id: string; group: THREE.Group; hitMesh: THREE.Mesh; floorIdx: number; x: number; z: number; searched: boolean; rewardKind: ItemKind }[] = [];
  private readonly uvTrails: { group: THREE.Group; mat: THREE.MeshBasicMaterial; floorIdx: number }[] = [];
  private peekingSide: -1 | 0 | 1 = 0;
  private peekLeanOffset = 0;
  private wallWriteMode: 'off' | 'blood' | 'chalk' = 'off';
  private readonly wallWritePool: THREE.Mesh[] = [];
  private wallWriteCursor = 0;
  private readonly wallWriteGeo = new THREE.PlaneGeometry(0.38, 0.24);
  private readonly wallBloodMat = new THREE.MeshBasicMaterial({ color: 0x7a0d0d, transparent: true, opacity: 0.85, depthWrite: false });
  private readonly wallChalkMat = new THREE.MeshBasicMaterial({ color: 0xe6e8e0, transparent: true, opacity: 0.8, depthWrite: false });
  private checkpointSaveTimer = 20;

  // Realistic Hunger + Handheld Food Eating Viewmodel
  private hunger = 100;
  private readonly eatingGroup = new THREE.Group();
  private eatingActive = false;
  private eatingElapsed = 0;
  private readonly eatingDuration = 3.2;
  private eatingNextBite = 0.65;
  private eatingKind: ItemKind | null = null;
  private eatingLabel: string | null = null;
  private eatingSlotIdx = -1;

  // Jump + Dynamic Footprints
  private jumpVy = 0;
  private jumpOffset = 0;
  private isJumping = false;
  private playerFootprintDist = 0;
  private playerBloodSteps = 0;
  private playerLastPrintX = -0.68;
  private playerLastPrintZ = -1.55;
  private stalkerPrintDist = 0;
  private stalkerLastPrintX = 4.0;
  private stalkerLastPrintZ = 5.78;
  private readonly waterStreamColor = new THREE.Color(0x88b4cc);
  private readonly bloodFaucetColor = new THREE.Color(0x6e0808);

  // Inventory (5 slots max, starts EMPTY!)
  private inventory: (InventoryItem | null)[] = Array(MAX_INVENTORY_SLOTS).fill(null);
  private selectedSlot = 0;

  // Hold-to-Unlock state
  private holdInteractActive = false;
  private holdProgress = 0;
  private holdTargetId: string | null = null;
  private holdScrapeTimer = 0;

  // Game mode & player state
  private mode: ScreenMode = 'menu';
  private paused = false;
  private sensitivity = 1.0;
  private controlMode: ControlMode = 'touch';
  private dayCount = 1;
  private respawnText: string | null = null;
  private deathCause: DeathCause | null = null;
  private deathMessage: string | null = null;
  private spawnGraceTimer = 14;
  private respawnTimerId: number | null = null;
  private introBoostHemi!: THREE.HemisphereLight;
  private introBoostDir!: THREE.DirectionalLight;
  private gameplayAmbient!: THREE.AmbientLight;
  private gameplayHemi!: THREE.HemisphereLight;
  private gameplayMoonKey!: THREE.DirectionalLight;
  private activeHidePrompt: InteractPrompt | null = null;
  private readonly hideSpotMeta = new Map<
    string,
    { requireOpenContainerId?: string; isCab: boolean; floorIdx: number; x: number; z: number }
  >();
  private gamepadPrevButtons: boolean[] = [];

  private playerX = -0.68;
  private playerZ = -1.55;
  private playerFootY = 0;
  private activeFloorIdx = 0; // 0=F4, 1=F3, 2=F2, 3=F1, 4=B1, 5=Courtyard
  private eyeOffsetY = STAND_EYE_HEIGHT;
  private yaw = -Math.PI * 0.92;
  private pitch = 0;
  private targetYaw = -Math.PI * 0.92;
  private targetPitch = 0;
  private headBobPhase = 0;
  private lastBobSinSign = 1;
  private crouching = false;
  private sprinting = false;
  private sprintHeld = false;
  private stamina = 100;
  private exhausted = false;
  private exhaustHeartbeatTimer = 0;
  private playSeconds = 0;
  private inspectedItemHint: { name: string; hint: string } | null = null;
  private lastInputLen = 0;

  // Inputs
  private joystickX = 0;
  private joystickY = 0;
  private readonly keysHeld = new Set<string>();
  private readonly arabicKeysHeld = new Set<string>();
  private dragLooking = false;
  private dragLastX = 0;
  private dragLastY = 0;

  // Intro & Awakening state (Guarantee 4: Master DeltaTime Accumulator, NO setTimeout drift!)
  private introElapsed = 0;
  private introLanguage: 'ar' | 'en' = 'ar';
  private awakeningTime = 0;
  private readonly awakeningDuration = 5.0; // exact 5-second cinematic awakening!
  private yawnPlayed = false;
  private blackoutAlpha = 0;
  private hudReady = false;
  private introBlackoutTimerId: number | null = null;
  private introCompleteTimerId: number | null = null;

  // Smart Performance Mode & FPS cap (30 / 60 / 90 / 120 / 144)
  private targetFps: TargetFps = 60;
  private smartPerformance = true;
  private basePixelRatio = 1.25;
  private smartScaleFactor = 1.0;
  private lastRenderMs = 0;
  private fpsSampleAccum = 0;
  private fpsSampleFrames = 0;
  private currentFps = 60;

  // Interactive Pull-to-Peek Door State
  private doorDragId: string | null = null;
  private doorHoldStartMs = 0;
  private doorPeekActive = false;
  private lastMoveForward = 0;
  private peekSoundCooldown = 0;

  // Multiplayer Slot, 40s Downed/12s Blood-Bag Revive, Carry, Gurneys, Recall Device, Safes, Boost, Shove & Intercom
  private isMultiplayerSession = false;
  private localSlot = 1;
  private localPlayerId = '';
  private localPlayerName = 'لاعب 1';
  private localPlayerColor = '#4ad0b2';
  private downed = false;
  private downedLeft = 40;
  private downedPendingCause: DeathCause = 'stalker';
  private nearbyReviveId: string | null = null;
  private nearbyReviveName: string | null = null;
  private reviveHoldActive = false;
  private reviveHoldElapsed = 0; // 0..12s
  private reviveTickAccum = 0;
  private carryingTeammateId: string | null = null;
  private carriedById: string | null = null;
  private ridingGurneyId: string | null = null;
  private pushingGurneyId: string | null = null;
  private mpDeaths = 0; // 0..9 (banished after 9th death!)
  private banished = false;
  private recallPartsSet = new Set<string>();
  private hasRecallDevice = false;
  private nearbyCarryId: string | null = null;
  private nearbyBoostId: string | null = null;
  private nearbyShoveId: string | null = null;
  private boostedActive = false;
  private boostedTimer = 0;
  private shoveCooldown = 0;
  private shoveVelX = 0;
  private shoveVelZ = 0;
  private shoveFlashAlpha = 0;
  private fallingOffBuilding = false;
  private fallVelY = 0;
  private fallBlackoutTimer = 0;
  private lowEndMode = false;
  private moveKeyBindings: MoveKeyBindings = { ...DEFAULT_MOVE_KEY_BINDINGS };
  private lowEndHemiLight: THREE.HemisphereLight | null = null;
  private characterShadowLight: THREE.DirectionalLight | null = null;
  private bloodRespawnTimer = 0;
  private micMode: MicMode = 'team';
  private intercomActive = false;
  private safeBoxContents = new Map<string, InventoryItem[]>();
  private openSafeBoxId: string | null = null;
  private thrownArcItems: {
    item: InventoryItem;
    mesh: THREE.Group;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    floorIdx: number;
    age: number;
  }[] = [];
  private revivesCount = 0;
  private doorsUnlockedCount = 0;
  private pingsSentCount = 0;
  private emotesUsedCount = 0;
  private activePings: {
    id: string;
    x: number;
    y: number;
    z: number;
    floorIdx: number;
    category: PingCategory;
    color: string;
    senderName: string;
    timeLeft: number;
    mesh: THREE.Mesh;
  }[] = [];

  private activePrompt: InteractPrompt | null = null;
  private activeKeypadDoorId: string | null = null;
  private raycastTimer = 0;
  private cullTimer = 0;
  private hudEmitTimer = 0;
  private elapsed = 0;

  private frameId = 0;
  private lastFrameMs = 0;
  private disposed = false;

  constructor(container: HTMLElement, audio: HorrorAudioEngine, callbacks: EngineCallbacks) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const aspect = width / height;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    // Ultra-fast mobile 60 FPS default: pixelRatio = 1 (user can raise quality in Settings)
    const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    this.renderer.setPixelRatio(this.isSoftwareGl || isMobileDevice ? 1 : Math.min(window.devicePixelRatio, 1.0));
    this.renderer.setSize(width, height);
    // Disable heavy dynamic shadow pass by default for zero stutter on phones
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);
    const domStyle = this.renderer.domElement.style;
    domStyle.display = 'block';
    domStyle.position = 'fixed';
    domStyle.top = '0';
    domStyle.left = '0';
    domStyle.width = '100vw';
    domStyle.height = '100dvh';
    domStyle.overflow = 'hidden';
    domStyle.touchAction = 'none';
    domStyle.overscrollBehavior = 'none';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010203);
    this.scene.fog = new THREE.FogExp2(0x020304, 0.185);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42; // Crisp PBR readability for GLB models in dark corridors & flashlight!
    pmrem.dispose();

    // Dynamic FOV: wider on portrait phones so narrow corridors feel clear & comfortable
    this.camera = new THREE.PerspectiveCamera(aspect < 1 ? 76 : 66, aspect, 0.08, 120);
    this.scene.add(this.camera);

    const maxAniso = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.textures = createProceduralTextures(maxAniso);
    this.codeNoteTex = createCodeNoteTexture(SECRET_DOOR_CODE);
    this.palette = createMaterialPalette(this.textures, this.isSoftwareGl);
    this.ecgTex = new ECGScreenTexture(maxAniso);

    // Handheld flashlight spotlight — crisp strong anime-style beam (castShadow=false for 60 FPS)
    this.flashlight = new THREE.SpotLight(0xfff5db, 0, 31, Math.PI * 0.19, 0.36, 1.15);
    this.flashlight.castShadow = false;
    this.flashlight.shadow.mapSize.width = 512;
    this.flashlight.shadow.mapSize.height = 512;
    this.flashlight.shadow.bias = -0.0005;
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Handheld UV Purple Flashlight SpotLight (reveals hidden UV clues, zero shadow pass!)
    this.uvLight = new THREE.SpotLight(0x9c42ff, 0, 14, Math.PI * 0.24, 0.52, 1.4);
    this.uvLight.castShadow = false;
    this.scene.add(this.uvLight);
    this.scene.add(this.uvLightTarget);
    this.uvLight.target = this.uvLightTarget;

    // Rare Stealth Red Flashlight SpotLight (does NOT attract monsters, zero shadow pass!)
    this.redLight = new THREE.SpotLight(0xff2020, 0, 13.5, Math.PI * 0.23, 0.55, 1.45);
    this.redLight.castShadow = false;
    this.scene.add(this.redLight);
    this.scene.add(this.redLightTarget);
    this.redLight.target = this.redLightTarget;

    // Phase 4 Metal Lighter warm hand-held PointLight (zero shadow pass for 60 FPS)
    this.lighterLight = new THREE.PointLight(0xff9f40, 0, 6.8, 1.6);
    this.lighterLight.castShadow = false;
    this.scene.add(this.lighterLight);

    // Lightweight HemisphereLight for Low-End / Android Box 32GB mode (zero shadow pass)
    this.lowEndHemiLight = new THREE.HemisphereLight(0x8aa0b2, 0x222624, 0.0);
    this.scene.add(this.lowEndHemiLight);

    // Character & Boss-only PCFSoftShadowMap key light (active ONLY in High quality mode)
    this.characterShadowLight = new THREE.DirectionalLight(0xdce8f4, 0.0);
    this.characterShadowLight.position.set(6, 14, 8);
    this.characterShadowLight.castShadow = false;
    this.characterShadowLight.shadow.mapSize.width = 512;
    this.characterShadowLight.shadow.mapSize.height = 512;
    this.characterShadowLight.shadow.camera.near = 1;
    this.characterShadowLight.shadow.camera.far = 36;
    const d = 14;
    this.characterShadowLight.shadow.camera.left = -d;
    this.characterShadowLight.shadow.camera.right = d;
    this.characterShadowLight.shadow.camera.top = d;
    this.characterShadowLight.shadow.camera.bottom = -d;
    this.characterShadowLight.shadow.bias = -0.0008;
    this.scene.add(this.characterShadowLight);

    // Mechanical Wristwatch attached to player camera (smoothly raises while held!)
    this.wristwatch.group.position.set(-0.22, -0.58, -0.34);
    this.wristwatch.group.rotation.set(0.95, 0.25, -0.2);
    this.wristwatch.group.visible = false;
    this.camera.add(this.wristwatch.group);

    // Handheld food eating viewmodel attached cleanly to camera
    this.eatingGroup.position.set(0.18, -0.22, -0.42);
    this.eatingGroup.visible = false;
    this.camera.add(this.eatingGroup);

    // Phase 5 Volumetric Dust Motes suspended inside the flashlight cone
    this.dustMotes = createVolumetricDustMotes();
    this.camera.add(this.dustMotes.points);

    // Spray paint red-X decal texture
    const sc = document.createElement('canvas');
    sc.width = 128;
    sc.height = 128;
    const sctx = sc.getContext('2d')!;
    sctx.clearRect(0, 0, 128, 128);
    sctx.strokeStyle = 'rgba(205, 32, 28, 0.88)';
    sctx.lineWidth = 14;
    sctx.lineCap = 'round';
    sctx.beginPath();
    sctx.moveTo(24, 24);
    sctx.lineTo(104, 104);
    sctx.moveTo(104, 24);
    sctx.lineTo(24, 104);
    sctx.stroke();
    this.sprayTex = new THREE.CanvasTexture(sc);
    this.sprayMat = new THREE.MeshBasicMaterial({
      map: this.sprayTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    // Exterior hospital zone at z = -68 for the 18s intro cutscene (unchanged!)
    this.exterior = createHospitalExterior(this.palette);
    this.exterior.group.position.set(0, 0, -68);
    this.scene.add(this.exterior.group);

    this.buildLighting();

    // Build all 4 floors (8 wings, 48 rooms, stairwell, progression!)
    this.builtWorld = buildAllFloors(
      this.scene,
      this.collisions,
      this.palette,
      this.textures,
      (w, h, rx) => this.createWallMesh(w, h, rx),
    );
    this.extraTextures.push(...this.builtWorld.extraTextures);

    // Build Phase 3: Basement B1 Parking Garage + Exterior Courtyard!
    this.phase3 = buildBasementAndCourtyard(
      this.scene,
      this.collisions,
      this.palette,
      this.textures,
    );

    // Build Environmental Systems: Elevator (4,3,2,1,P), 8 Wing Fuse Boxes, Fridges, Radios, Gore, UV Clues, Projector, Night Weather & Footprints
    const elev = buildElevatorShaft(this.scene, this.collisions);
    this.elevatorStops = elev.stops;
    this.elevatorGroup = elev.group;
    updateElevatorIndicator(this.elevatorStops, this.elevatorFloor);
    this.applyElevatorDoorPositions();

    this.wingSys = buildWingSystemsAndHorrorProps(this.scene);
    this.projector = new ProjectorFilmRenderer(0); // Room 406 on Floor 4 (y=0)
    this.builtWorld.floorGroups[0].add(this.projector.group);

    // Live CCTV Surveillance Rooms: Director Room 406 (inside) + Courtyard Guard House (outside)
    this.directorCctv = new CctvMonitorWall('director');
    this.directorCctv.group.position.set(16.34, 1.68, 0.85);
    this.directorCctv.group.rotation.y = -Math.PI / 2;
    this.builtWorld.floorGroups[0].add(this.directorCctv.group);

    this.guardCctv = new CctvMonitorWall('guard');
    this.guardCctv.group.position.set(-41.05, 1.62, 16.2);
    this.guardCctv.group.rotation.y = Math.PI / 2;
    this.phase3.courtyardGroup.add(this.guardCctv.group);

    this.loadSavedDevCctvPlacements();

    this.weather = new NightWeatherSystem(this.scene);
    this.footprints = createFootprintPool(this.scene);

    // Phase 4 Toxic Gas Cloud & 32-decal Bleeding Pool (each expires after 5 minutes / 300s)
    this.toxicCloud = createToxicVaporCloud();
    this.scene.add(this.toxicCloud.group);
    for (let i = 0; i < 32; i++) {
      const bm = new THREE.Mesh(this.bleedGeo, this.bleedMat);
      bm.rotation.x = -Math.PI / 2;
      bm.visible = false;
      this.scene.add(bm);
      this.bleedPool.push({ mesh: bm, age: 0, active: false, floorIdx: 0 });
    }

    // Build Rooftop Boss Arena, Heavy Co-op Door, Descent Gate, and Statue
    this.rooftop = buildRooftopArena(this.scene, this.collisions);
    this.gorillaModel.group.position.set(this.gorillaX, ROOF_Y, this.gorillaZ);
    this.gorillaModel.group.rotation.y = this.gorillaYaw;
    this.rooftop.group.add(this.gorillaModel.group);

    // Breakable anime-style cube wall on Rooftop for Gorilla's Legendary Purple Throw!
    this.breakableRoofWall = new BreakableAnimeWall(6.8, ROOF_Y, -3.5, 8, 6);
    this.rooftop.group.add(this.breakableRoofWall.group);

    // 3-minute persistent blood splatter pool + Anime ground fracture cracks/fire/smoke FX
    this.persistentBlood = new PersistentBloodSystem(54);
    this.scene.add(this.persistentBlood.group);
    this.combatFX = new GroundCrackAndFireFX(this.scene);

    // 5 unified organic anime survivors (Sarah, Mark, David, Daniel, Emily) — single source of truth!
    const fighterColors = ['#d95a6f', '#f0a642', '#6ea8ff', '#8ea1b2', '#4ad0b2'];
    const fighterPositions: [number, number, number][] = [
      [-1.5, 1.8, -1.9],
      [-2.8, -2.6, -0.7],
      [0.4, 2.2, -2.4],
      [0.9, -2.1, -0.8],
      [-4.2, 3.1, -2.7],
    ];
    for (let i = 0; i < 5; i++) {
      const av = new RemoteSurvivorAvatar(`intro_f_${i}`, SURVIVOR_PROFILES[i].nameAr, fighterColors[i], i);
      const [fx, fz, fyaw] = fighterPositions[i];
      av.group.position.set(fx, ROOF_Y, fz);
      av.group.rotation.y = fyaw;
      this.introFighters.push(av);
      this.introFightersGroup.add(av.group);
    }
    this.introFightersGroup.visible = false;
    this.rooftop.group.add(this.introFightersGroup);

    // 3 Interactive Non-Combat Companion Robots (Room 406 F4, behind Gorilla on Rooftop, Basement B1)
    const r1 = createCompanionRobot('robot_f4_406', 'روبوت الجناح 406', 'Ward 406 Bot', 0, 13.2, 0, 2.15, 0);
    const r2 = createCompanionRobot('robot_roof', 'روبوت السطح', 'Rooftop Bot', ROOF_FLOOR_IDX, -10.8, ROOF_Y, -0.3, Math.PI / 2);
    const r3 = createCompanionRobot('robot_b1', 'روبوت القبو B1', 'Basement Bot', BASEMENT_FLOOR_IDX, -5.8, BASEMENT_Y, 7.8, Math.PI);
    this.robots.push(r1, r2, r3);
    for (const rb of this.robots) this.scene.add(rb.group);

    this.zombieModel.group.position.set(this.zombieX, ROOF_Y, this.zombieZ);
    this.zombieModel.group.visible = false;
    this.scene.add(this.zombieModel.group);

    // Mount Stalker AI figure & Corridor Scare Crow
    this.stalkerModel.group.position.set(this.stalkerX, -this.stalkerFloorIdx * 4.0, this.stalkerZ);
    this.scene.add(this.stalkerModel.group);

    this.crowObj.group.position.set(8.2, -4.0 + 1.25, 4.9); // Floor 3 corridor scare
    this.crowObj.group.visible = false;
    this.scene.add(this.crowObj.group);

    // Psychological Horror: Hallway Ghosts (scare only unless attacked!)
    for (const [floorIdx, gx, gz] of [
      [0, -10.5, 5.78],
      [1, 6.2, 5.78],
      [2, -6.5, 5.78],
    ]) {
      const gm = createGhostModel();
      gm.group.position.set(gx, -floorIdx * 4.0, gz);
      gm.group.visible = false;
      this.scene.add(gm.group);
      this.ghosts.push({ model: gm, floorIdx, x: gx, z: gz, homeX: gx, homeZ: gz, hostile: false, cooldown: 0, activeTimer: 0 });
    }

    // Haunted Wheelchairs with Corpses rolling rapidly into closed doors
    const wDefs: [string, number, number, number, number, number][] = [
      ['wc_f4', 0, -4.2, 5.78, -16.8, 5.78],
      ['wc_f3', 1, 9.2, 5.78, -2.5, 5.78],
      ['wc_f2', 2, -13.0, 5.78, 2.5, 5.78],
    ];
    for (const [id, fIdx, sx, sz, tx, tz] of wDefs) {
      const wc = createHauntedWheelchair(id, fIdx, sx, sz, tx, tz);
      this.scene.add(wc.group);
      this.hauntedWheelchairs.push(wc);
    }

    // Instanced Bat Swarms (1 draw call each!)
    const batDefs: [string, number, number, number, number][] = [
      ['bat_roof', ROOF_FLOOR_IDX, 9.0, 4.8, ROOF_Y],
      ['bat_f4', 0, -14.0, 5.78, 0],
      ['bat_f2', 2, 7.5, 5.78, -8.0],
    ];
    for (const [id, fIdx, tx, tz, by] of batDefs) {
      const bs = createBatSwarm(id, fIdx, tx, tz, by);
      this.scene.add(bs.mesh);
      this.batSwarms.push(bs);
    }

    // Moving Mannequins STRICTLY inside Operating Rooms & Storage Rooms!
    let mIdx = 0;
    for (const r of this.builtWorld.rooms) {
      if (r.archetype === 'operating' || r.archetype === 'storage') {
        const mn = createMannequin(
          `man_${mIdx++}`,
          r.floorIdx,
          r.centerX + 0.9,
          r.centerZ,
          r.minX + 0.55,
          r.maxX - 0.55,
          r.minZ + 0.55,
          r.maxZ - 0.55,
        );
        this.scene.add(mn.group);
        this.mannequins.push(mn);
      }
    }

    // Backrooms Bacteria (tall black slender entity), Distorted Clown & Mimic Shadow (unkillable shadow on walls/ceiling/floor!)
    this.bacteriaModel.group.position.set(this.bacteriaX, -this.bacteriaFloorIdx * 4.0, this.bacteriaZ);
    this.bacteriaModel.group.visible = false;
    this.scene.add(this.bacteriaModel.group);

    this.clownModel.group.position.set(this.clownX, -this.clownFloorIdx * 4.0, this.clownZ);
    this.clownModel.group.visible = false;
    this.scene.add(this.clownModel.group);

    this.mimicShadow.group.visible = false;
    this.scene.add(this.mimicShadow.group);

    // Visible Tripwire Alarm Bells (jumpable OR cuttable with Knife!)
    const twDefs: [string, number, number, number][] = [
      ['tw_f4', 0, 7.2, 5.78],
      ['tw_f3', 1, -4.5, 5.78],
      ['tw_f2', 2, 2.5, 5.78],
      ['tw_f1', 3, -8.5, 5.78],
    ];
    for (const [id, fIdx, tx, tz] of twDefs) {
      const tw = createTripwireBell(id, fIdx, tx, tz, 2.9);
      this.scene.add(tw.group);
      this.tripwires.push(tw);
      this.interactables.push({
        id,
        floorIdx: fIdx,
        mesh: tw.hitMesh,
        maxDist: 2.3,
        active: () => tw.armed,
        prompt: () => ({
          id,
          kind: 'tripwire_bell',
          requiredItem: 'knife',
          labelAr: 'سلك إنذار (اقفز أو اقطعه بالسكين)',
          labelEn: 'Tripwire Bell (Jump or Cut with Knife)',
        }),
      });
    }

    // Collapsing Rotten Wooden Floors (instant death if target lower floor locked, 50 HP if opened!)
    const rfDefs: [string, number, number, number, number][] = [
      ['rf_f3_a', 1, 2, 10.6, 5.78],
      ['rf_f2_a', 2, 3, -10.4, 5.78],
      ['rf_f1_a', 3, BASEMENT_FLOOR_IDX, 5.6, 5.78],
    ];
    for (const [id, fIdx, targetF, rx, rz] of rfDefs) {
      const rf = createRottenFloorPatch(id, fIdx, targetF, rx, rz);
      this.scene.add(rf.group);
      this.rottenFloors.push(rf);
    }

    // Haunted Bathroom Mirrors inside bathroom rooms (F4, F3, F2)
    let hmIdx = 0;
    for (const r of this.builtWorld.rooms) {
      if (r.archetype === 'bathroom' && hmIdx < 4) {
        const hmId = `hm_${hmIdx++}`;
        const mz = r.centerZ > 6 ? r.maxZ - 0.16 : r.minZ + 0.16;
        const mRot = r.centerZ > 6 ? Math.PI : 0;
        const hm = createHauntedMirror(hmId, r.floorIdx, r.centerX, mz, mRot);
        this.scene.add(hm.group);
        this.hauntedMirrors.push(hm);
        this.interactables.push({
          id: hmId,
          floorIdx: r.floorIdx,
          mesh: hm.hitMesh,
          maxDist: 2.3,
          active: () => !hm.scared,
          prompt: () => ({
            id: hmId,
            kind: 'haunted_mirror',
            labelAr: 'المرآة',
            labelEn: 'Mirror',
          }),
        });
      }
    }

    // Register all generated doors, containers, items, cars, panels, traps, hiding spots, generator, and gate!
    this.registerGeneratedWorld();
    this.registerPhase3World();
    this.registerWorldSystems();

    // Mount handcrafted hero Room 404 inside Floor 4 (index 0) so it's culled seamlessly with Floor 4!
    this.builtWorld.floorGroups[0].add(this.room404Group);
    this.buildWard404();

    // Dust motes drifting across Room 404 & corridor (memory-tuned for mobile)
    this.dust = createDustParticles(120);
    this.scene.add(this.dust.points);

    // Strip all heavy room/corridor PointLights (relying on Emissive materials + Flashlight + soft ambient)
    // and disable castShadow on all furniture/small props for locked 60 FPS mobile performance!
    this.optimizeSceneForMobile60Fps();

    // Apply initial smart culling (Floor 4 visible, other floors & courtyard hidden)
    this.updateCulling();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Start unified async GLB loader (17 models + optional wheelchair.glb) with live progress callback
    void ModelRegistry.loadAll((progress) => {
      if (!this.disposed) this.callbacks.onModelProgress?.(progress);
    }).then(() => {
      if (!this.disposed) this.bindAllGlbModels();
    });

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  /**
   * Swaps every legacy procedural character, boss, robot, monster, animal, and bat swarm
   * to the real auto-normalized, grounded GLB models once ModelRegistry finishes loading.
   */
  private bindAllGlbModels(): void {
    // 1. 5 Unified Survivors (Lobby / Intro Cutscene / Remote Multiplayer players)
    for (const av of this.introFighters) av.attachGlbModel();
    this.remoteAvatars.forEach((av) => av.attachGlbModel());

    // 2. Rooftop Gorilla Boss (~3.2m) & Giant Zombie (~2.3m) & Petrified Rooftop Statue
    attachGorillaGlb(this.gorillaModel);
    attachZombieGlb(this.zombieModel);
    attachStatueGlb(this.rooftop);

    // 3. 3 Interactive Companion Robots (~1.75m with glowing interactive chest screen)
    for (const rb of this.robots) attachRobotGlbModel(rb);

    // 4. Hallway Monsters & Entities
    attachStalkerGlb(this.stalkerModel);
    attachBacteriaGlb(this.bacteriaModel);
    for (const gh of this.ghosts) attachGhostGlb(gh.model);
    for (const mn of this.mannequins) attachMannequinGlb(mn);

    // 5. Bat Swarms (single draw call InstancedMesh using real bat.glb geometry!)
    for (const bs of this.batSwarms) attachBatSwarmGlb(bs);

    // 6. Haunted Wheelchairs (uses wheelchair.glb if uploaded, otherwise realistic spoked wheelchair)
    for (const wc of this.hauntedWheelchairs) attachHauntedWheelchairGlb(wc);

    // 7. Courtyard Guard Dog (~0.8m), Basement Snakes (~0.4m), Scorpions (~0.36m), Scare Crow (~0.44m)
    attachGuardDogGlb(this.phase3.guardDog);
    for (const sn of this.phase3.snakes) attachSnakeGlb(sn);
    for (const sc of this.phase3.scorpions) attachScorpionGlb(sc);
    attachCrowGlb(this.crowObj);

    // 8. Ambient circling crows on Rooftop & Courtyard forest using crow.glb
    if (this.ambientCrows.length === 0 && ModelRegistry.has('crow')) {
      const crowDefs: [number, number, number, number, number, number][] = [
        [ROOF_FLOOR_IDX, -4.0, ROOF_Y + 4.8, 0.5, 6.8, 0.65],
        [ROOF_FLOOR_IDX, 5.2, ROOF_Y + 5.6, -2.5, 5.4, -0.55],
        [COURTYARD_FLOOR_IDX, -38.0, COURTYARD_Y + 5.8, 6.0, 9.2, 0.48],
        [COURTYARD_FLOOR_IDX, -44.0, COURTYARD_Y + 6.5, 11.0, 7.6, -0.62],
      ];
      for (let i = 0; i < crowDefs.length; i++) {
        const [fIdx, cx, cy, cz, radius, speed] = crowDefs[i];
        const handle = ModelRegistry.instantiate('crow', { targetHeight: 0.46 });
        if (!handle) continue;
        handle.group.position.set(cx + radius, cy, cz);
        this.scene.add(handle.group);
        this.ambientCrows.push({ handle, floorIdx: fIdx, cx, cy, cz, radius, speed, angle: i * 1.57 });
      }
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private optimizeSceneForMobile60Fps(): void {
    const pointLightsToDetach: THREE.PointLight[] = [];
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.PointLight) {
        pointLightsToDetach.push(obj);
      } else if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
    for (const pl of pointLightsToDetach) {
      pl.intensity = 0;
      pl.removeFromParent();
    }
  }

  private buildLighting(): void {
    // Minimal low-cost horror base lighting (Flashlight SpotLight + light ambient/hemi fill, zero extra PointLights!)
    this.gameplayAmbient = new THREE.AmbientLight(0x16222c, 0.09);
    this.scene.add(this.gameplayAmbient);

    this.gameplayHemi = new THREE.HemisphereLight(0x1d3042, 0x050809, 0.07);
    this.scene.add(this.gameplayHemi);

    this.gameplayMoonKey = new THREE.DirectionalLight(0x527aa6, 0.11);
    this.gameplayMoonKey.position.set(-10.5, 4.8, -0.4);
    this.gameplayMoonKey.target.position.set(0.8, 0.3, -0.2);
    this.gameplayMoonKey.castShadow = false; // Disable second heavy shadow pass for smooth 60 FPS on Android
    this.gameplayMoonKey.shadow.camera.left = -5.5;
    this.gameplayMoonKey.shadow.camera.right = 5.5;
    this.gameplayMoonKey.shadow.camera.top = 5.0;
    this.gameplayMoonKey.shadow.camera.bottom = -4.0;
    this.gameplayMoonKey.shadow.camera.near = 1;
    this.gameplayMoonKey.shadow.camera.far = 22;
    this.gameplayMoonKey.shadow.bias = -0.0006;
    this.gameplayMoonKey.shadow.normalBias = 0.02;
    this.scene.add(this.gameplayMoonKey);
    this.scene.add(this.gameplayMoonKey.target);

    // Cinematic fill lights enabled EXCLUSIVELY during Intro Cutscene for crystal clarity
    this.introBoostHemi = new THREE.HemisphereLight(0x6e92b8, 0x161d24, 0);
    this.scene.add(this.introBoostHemi);
    this.introBoostDir = new THREE.DirectionalLight(0x9cbfe0, 0);
    this.introBoostDir.position.set(-18, 18, -32);
    this.scene.add(this.introBoostDir);

    const windowGlow = new THREE.PointLight(0x466d96, 0.34, 4.8, 2.0);
    windowGlow.position.set(-2.75, 1.9, -0.1);
    this.room404Group.add(windowGlow);

    this.ecgLight = new THREE.PointLight(0x24d67e, 0.32, 2.5, 2.0);
    this.ecgLight.position.set(-2.55, 1.38, -1.95);
    this.room404Group.add(this.ecgLight);
  }

  private createWallMesh(w: number, h: number, repeatX: number): THREE.Mesh {
    // Geometry & Material Pooling: reuse cloned wall materials by quantized repeatX & BoxGeometries by size
    const qRep = Math.max(1, Math.round(repeatX * 2) / 2);
    let mat = this.wallMatPool.get(qRep);
    if (!mat) {
      const tex = this.textures.wallColor.clone();
      tex.needsUpdate = true;
      tex.repeat.set(qRep, 1);
      const bump = this.textures.wallBump.clone();
      bump.needsUpdate = true;
      bump.repeat.set(qRep, 1);
      this.pooledWallTexs.push(tex, bump);
      mat = new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: bump,
        bumpScale: 0.02,
        roughness: 0.86,
        metalness: 0.04,
      });
      this.wallMatPool.set(qRep, mat);
    }
    const geoKey = `${w.toFixed(2)}_${h.toFixed(2)}`;
    let geo = this.wallGeoPool.get(geoKey);
    if (!geo) {
      geo = new THREE.BoxGeometry(w, h, 0.18);
      this.wallGeoPool.set(geoKey, geo);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    return mesh;
  }

  private registerWorldItem(
    uid: string,
    kind: ItemKind,
    floorIdx: number,
    parent: THREE.Object3D,
    localPos: THREE.Vector3,
    rotY = 0,
    containerId?: string,
    noteId?: string,
    uses?: number,
    maxUses?: number,
  ): void {
    let customTex: THREE.CanvasTexture | undefined;
    let noteData: ClueNoteData | undefined;
    if (kind === 'code_note') {
      noteData = CLUE_NOTES[noteId || 'note_406'];
      if (noteId && noteId !== 'note_406') {
        customTex = createDynamicCodeNoteTexture(noteId.replace('note_', 'ROOM '), noteData.code);
        this.extraTextures.push(customTex);
      } else {
        customTex = this.codeNoteTex;
      }
    }

    const mesh = createPhase2ItemMesh(kind, this.palette, customTex);
    mesh.position.copy(localPos);
    mesh.rotation.y = rotY;
    parent.add(mesh);

    const names = ITEM_NAMES[kind];
    const entity: WorldItemEntity = {
      uid,
      kind,
      floorIdx,
      nameAr: noteData ? noteData.titleAr : names.ar,
      nameEn: noteData ? noteData.titleEn : names.en,
      noteData,
      containerId,
      uses,
      maxUses,
      mesh,
      picked: false,
      falling: false,
      vy: 0,
      groundY: -floorIdx * 4.0 + 0.015,
      origParent: parent,
      origFloorIdx: floorIdx,
      origLocalPos: localPos.clone(),
      origRotY: rotY,
    };
    this.worldItems.push(entity);

    this.interactables.push({
      id: `item_${uid}`,
      floorIdx: -1, // filtered dynamically via entity.floorIdx so dropped items work on any floor!
      mesh,
      maxDist: 2.45,
      active: () =>
        !entity.picked &&
        entity.floorIdx === this.activeFloorIdx &&
        this.isItemAccessible(entity),
      prompt: () => ({
        id: `item_${uid}`,
        kind: 'pickup_item',
        labelAr: `التقاط: ${entity.nameAr}`,
        labelEn: `Take: ${entity.nameEn}`,
      }),
    });
  }

  private isItemAccessible(entity: WorldItemEntity): boolean {
    if (entity.mesh.parent === this.scene) return true; // dropped on floor!
    if (entity.containerId) {
      const c = this.allContainers.get(entity.containerId);
      if (c) return c.open;
      const fr = this.wingSys.fridges.find((f) => f.id === entity.containerId);
      if (fr) return fr.open;
      const car = this.phase3.cars.find((p) => p.id === entity.containerId);
      if (car) return car.part === 'glass' ? car.broken : car.open;
      const pnl = this.phase3.panels.find((p) => p.id === entity.containerId);
      if (pnl) return pnl.open;
    }
    return true;
  }

  private getGateLocksLeft(): number {
    const g = this.phase3.gate;
    return (
      (g.planksRemoved ? 0 : 1) +
      (g.chainCut ? 0 : 1) +
      (g.elecDisabled ? 0 : 1) +
      (g.padlockRemoved ? 0 : 1)
    );
  }

  private hasMeleeWeapon(): boolean {
    return (
      this.hasItemKind('axe') ||
      this.hasItemKind('hammer') ||
      this.hasItemKind('crowbar') ||
      this.hasItemKind('bat') ||
      this.hasItemKind('knife') ||
      this.hasItemKind('crafted_weapon')
    );
  }

  private getWeaponDamage(): number {
    const sel = this.inventory[this.selectedSlot]?.kind;
    if (sel === 'axe') return 34;
    if (sel === 'crafted_weapon') return 30;
    if (sel === 'hammer') return 25;
    if (sel === 'crowbar') return 22;
    if (sel === 'bat') return 18;
    if (sel === 'knife') return 14;
    if (this.hasItemKind('axe')) return 34;
    if (this.hasItemKind('hammer')) return 25;
    if (this.hasItemKind('crowbar')) return 22;
    if (this.hasItemKind('bat')) return 18;
    if (this.hasItemKind('knife')) return 14;
    return 0;
  }

  private makeDoorPrompt(d: DoorRecord): InteractPrompt {
    if (d.lockType === 'exit' && !d.unlocked) {
      return {
        id: d.id,
        kind: 'door_exit',
        requiredItem: d.requiredItem,
        labelAr: 'فتح باب الخروج إلى الحوش (مفتاح باب الحوش)',
        labelEn: 'Unlock Courtyard Exit (Courtyard Key)',
      };
    }
    if (d.lockType === 'planks' && !d.unlocked) {
      return {
        id: d.id,
        kind: 'door_planks',
        requiredItem: 'hammer',
        labelAr: `كسر ألواح ${d.labelNameAr} (مطرقة/عتلة)`,
        labelEn: `Break Planks — ${d.labelNameEn} (Hammer/Crowbar)`,
      };
    }
    if (d.lockType === 'keypad' && !d.unlocked) {
      return {
        id: d.id,
        kind: 'door_keypad',
        keypadId: d.id,
        labelAr: `إدخال الرمز السري — ${d.labelNameAr}`,
        labelEn: `Enter Code — ${d.labelNameEn}`,
      };
    }
    if (d.lockType === 'hold' && !d.unlocked) {
      const toolAr = d.requiredItem ? ITEM_NAMES[d.requiredItem].ar : '';
      const toolEn = d.requiredItem ? ITEM_NAMES[d.requiredItem].en : '';
      return {
        id: d.id,
        kind: 'door_hold',
        requiredItem: d.requiredItem,
        labelAr: toolAr ? `فتح ${d.labelNameAr} (${toolAr})` : `فتح ${d.labelNameAr}`,
        labelEn: toolEn ? `Unlock ${d.labelNameEn} (${toolEn})` : `Unlock ${d.labelNameEn}`,
      };
    }
    if (d.lockType === 'key' && !d.unlocked) {
      const keyAr = d.requiredItem ? ITEM_NAMES[d.requiredItem].ar : '';
      const keyEn = d.requiredItem ? ITEM_NAMES[d.requiredItem].en : '';
      return {
        id: d.id,
        kind: 'door_key',
        requiredItem: d.requiredItem,
        labelAr: `${d.labelNameAr} (مقفل: ${keyAr})`,
        labelEn: `${d.labelNameEn} (Locked: ${keyEn})`,
      };
    }
    return {
      id: d.id,
      kind: 'door_open',
      labelAr: d.open ? `إغلاق ${d.labelNameAr}` : `فتح ${d.labelNameAr}`,
      labelEn: d.open ? `Close ${d.labelNameEn}` : `Open ${d.labelNameEn}`,
    };
  }

  private registerGeneratedWorld(): void {
    for (const d of this.builtWorld.doors) {
      this.allDoors.set(d.id, d);
    }
    for (const c of this.builtWorld.containers) {
      this.allContainers.set(c.id, c);
    }
    for (const di of this.builtWorld.doorInteractables) {
      const rec = this.allDoors.get(di.id);
      if (!rec) continue;
      this.interactables.push({
        id: di.id,
        floorIdx: di.floorIdx,
        mesh: di.mesh,
        maxDist: di.maxDist,
        active: () => true,
        prompt: () => this.makeDoorPrompt(rec),
      });
    }
    for (const ci of this.builtWorld.containerInteractables) {
      const rec = this.allContainers.get(ci.id);
      if (!rec) continue;
      this.interactables.push({
        id: ci.id,
        floorIdx: ci.floorIdx,
        mesh: ci.mesh,
        maxDist: ci.maxDist,
        active: () => true,
        prompt: () => ({
          id: ci.id,
          kind: rec.kind === 'drawer' ? 'container_drawer' : 'container_door',
          labelAr: '',
          labelEn: '',
        }),
      });
    }
    for (const item of this.builtWorld.itemSpecs) {
      this.registerWorldItem(
        item.uid,
        item.kind,
        item.floorIdx,
        item.parent,
        item.localPos,
        item.rotY ?? 0,
        item.containerId,
        item.noteId,
      );
    }
    // Register Phase 5 OR safe directly into phase3.panels list before registerPhase3World runs
    for (const s of this.builtWorld.extraSafes) {
      this.phase3.panels.push(s);
    }
    // Register Phase 5 open running water faucets (instant single-tap shutoff!)
    for (const f of this.builtWorld.faucets) {
      this.interactables.push({
        id: f.id,
        floorIdx: f.floorIdx,
        mesh: f.hitMesh,
        maxDist: 2.35,
        active: () => f.running,
        prompt: () => ({
          id: f.id,
          kind: 'faucet',
          labelAr: 'إغلاق صنبور المياه',
          labelEn: 'Turn Off Faucet',
        }),
      });
    }
    // Register Phase 2 interactive corridor gurneys (toss corpses off / ride / push)
    for (const gr of this.builtWorld.gurneys) {
      this.interactables.push({
        id: gr.id,
        floorIdx: gr.floorIdx,
        mesh: gr.hitMesh,
        maxDist: 2.6,
        active: () => true,
        prompt: () => ({
          id: gr.id,
          kind: 'gurney_ride',
          labelAr: !gr.corpseThrown
            ? 'إبعاد الجثة'
            : this.pushingGurneyId === gr.id
              ? 'ترك النقالة'
              : gr.riderId
                ? 'دفع النقالة'
                : 'ركوب / دفع النقالة',
          labelEn: !gr.corpseThrown
            ? 'Clear Corpse'
            : this.pushingGurneyId === gr.id
              ? 'Release Gurney'
              : gr.riderId
                ? 'Push Gurney'
                : 'Ride / Push Gurney',
        }),
      });
    }
    // Register Phase 2 Shared Safe Boxes (5 total: 1 F4, 2 F3, 1 F2, 1 F1)
    for (const sf of this.builtWorld.sharedSafes) {
      if (!this.safeBoxContents.has(sf.id)) this.safeBoxContents.set(sf.id, []);
      this.interactables.push({
        id: sf.id,
        floorIdx: sf.floorIdx,
        mesh: sf.hitMesh,
        maxDist: 2.5,
        active: () => true,
        prompt: () => ({
          id: sf.id,
          kind: 'shared_safe',
          labelAr: 'خزنة الفريق المشتركة',
          labelEn: 'Team Safe Box',
        }),
      });
    }
    // Register Phase 2 Hospital Intercom PA Microphone
    for (const ic of this.builtWorld.intercomMics) {
      this.interactables.push({
        id: ic.id,
        floorIdx: ic.floorIdx,
        mesh: ic.hitMesh,
        maxDist: 2.4,
        active: () => true,
        prompt: () => ({
          id: ic.id,
          kind: 'intercom',
          labelAr: this.intercomActive ? 'إيقاف البث الصوتي' : 'بث عبر مايك المستشفى',
          labelEn: this.intercomActive ? 'Stop PA Broadcast' : 'Broadcast on Intercom',
        }),
      });
    }
  }

  private registerPhase3World(): void {
    // Register Guard House door & drawer
    for (const d of this.phase3.doors) this.allDoors.set(d.id, d);
    for (const c of this.phase3.containers) this.allContainers.set(c.id, c);
    for (const di of this.phase3.doorInteractables) {
      const rec = this.allDoors.get(di.id);
      if (!rec) continue;
      this.interactables.push({
        id: di.id,
        floorIdx: di.floorIdx,
        mesh: di.mesh,
        maxDist: di.maxDist,
        active: () => true,
        prompt: () => this.makeDoorPrompt(rec),
      });
    }
    for (const ci of this.phase3.containerInteractables) {
      const rec = this.allContainers.get(ci.id);
      if (!rec) continue;
      this.interactables.push({
        id: ci.id,
        floorIdx: ci.floorIdx,
        mesh: ci.mesh,
        maxDist: ci.maxDist,
        active: () => true,
        prompt: () => ({
          id: ci.id,
          kind: rec.kind === 'drawer' ? 'container_drawer' : 'container_door',
          labelAr: '',
          labelEn: '',
        }),
      });
    }

    // Register all Phase 3 basement/courtyard loot items
    for (const item of this.phase3.itemSpecs) {
      this.registerWorldItem(
        item.uid,
        item.kind,
        item.floorIdx,
        item.parent,
        item.localPos,
        item.rotY ?? 0,
        item.containerId,
        item.noteId,
      );
    }

    // Register parked car parts (trunk / hood / breakable glass window)
    for (const cp of this.phase3.cars) {
      this.interactables.push({
        id: cp.id,
        floorIdx: cp.floorIdx,
        mesh: cp.hitMesh,
        maxDist: 2.8,
        active: () => (cp.part === 'glass' ? !cp.broken : true),
        prompt: () => {
          if (cp.part === 'glass') {
            return {
              id: cp.id,
              kind: 'car_glass',
              requiredItem: 'hammer',
              labelAr: 'كسر زجاج السيارة (مطرقة/عتلة)',
              labelEn: 'Smash Car Glass (Hammer/Crowbar)',
            };
          }
          if (cp.part === 'trunk') {
            return {
              id: cp.id,
              kind: 'car_trunk',
              requiredItem: cp.unlocked ? undefined : cp.requiredItem,
              labelAr: cp.open
                ? 'إغلاق صندوق السيارة'
                : cp.unlocked
                  ? 'فتح صندوق السيارة'
                  : cp.requiredItem === 'car_key'
                    ? 'فتح صندوق السيارة (مفتاح السيارة / عتلة)'
                    : 'فتح صندوق السيارة (عتلة)',
              labelEn: cp.open
                ? 'Close Car Trunk'
                : cp.unlocked
                  ? 'Open Car Trunk'
                  : cp.requiredItem === 'car_key'
                    ? 'Unlock Trunk (Car Key / Crowbar)'
                    : 'Pry Trunk (Crowbar)',
            };
          }
          return {
            id: cp.id,
            kind: 'car_hood',
            requiredItem: cp.unlocked ? undefined : 'crowbar',
            labelAr: cp.open
              ? 'إغلاق غطاء المحرك'
              : cp.unlocked
                ? 'فتح غطاء المحرك'
                : 'فتح غطاء المحرك (عتلة)',
            labelEn: cp.open
              ? 'Close Hood'
              : cp.unlocked
                ? 'Open Hood'
                : 'Pry Hood (Crowbar)',
          };
        },
      });
    }

    // Register Electrical Panel, Air Vent & Guard House Safe
    for (const p of this.phase3.panels) {
      this.interactables.push({
        id: p.id,
        floorIdx: p.floorIdx,
        mesh: p.hitMesh,
        maxDist: 2.5,
        active: () => !p.open,
        prompt: () => ({
          id: p.id,
          kind: p.kind === 'safe' ? 'safe_lock' : p.kind === 'elec' ? 'elec_panel' : 'vent_grate',
          requiredItem: p.requiredItem,
          labelAr: p.kind === 'safe' ? p.labelAr : `فك ${p.labelAr}`,
          labelEn: p.kind === 'safe' ? p.labelEn : `Unscrew ${p.labelEn}`,
        }),
      });
    }

    // Register Basement Backup Generator
    this.interactables.push({
      id: 'b1_generator',
      floorIdx: BASEMENT_FLOOR_IDX,
      mesh: this.phase3.generator.interactMesh,
      maxDist: 2.8,
      active: () => !this.phase3.generator.running,
      prompt: () => ({
        id: 'b1_generator',
        kind: 'generator',
        labelAr: this.phase3.generator.running
          ? 'المولد يعمل'
          : 'تشغيل المولد (الترس + بطارية السيارة)',
        labelEn: this.phase3.generator.running
          ? 'Generator Running'
          : 'Start Generator (Gear + Car Battery)',
      }),
    });

    // Register Fortified Courtyard Escape Gate (4 physical locks — instant single tap each!)
    this.interactables.push({
      id: 'cy_escape_gate',
      floorIdx: COURTYARD_FLOOR_IDX,
      mesh: this.phase3.gate.interactMesh,
      maxDist: 3.4,
      active: () => !this.phase3.gate.open,
      prompt: () => {
        const g = this.phase3.gate;
        if (!g.planksRemoved) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            requiredItem: 'hammer',
            labelAr: 'قفل (1/4): كسر الألواح الخشبية (مطرقة/عتلة)',
            labelEn: 'Lock (1/4): Break Planks (Hammer/Crowbar)',
          };
        }
        if (!g.chainCut) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            requiredItem: 'wire_cutter',
            labelAr: 'قفل (2/4): قطع السلسلة المعدنية (قاطع الأسلاك)',
            labelEn: 'Lock (2/4): Cut Chain (Wire Cutter)',
          };
        }
        if (!g.elecDisabled) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            labelAr: this.phase3.generator.running
              ? 'قفل (3/4): تعطيل القفل الإلكتروني'
              : 'قفل (3/4): شغّل مولد القبو B1 أولًا!',
            labelEn: this.phase3.generator.running
              ? 'Lock (3/4): Disable Electronic Lock'
              : 'Lock (3/4): Start Basement Generator First!',
          };
        }
        if (!g.padlockRemoved) {
          return {
            id: 'cy_escape_gate',
            kind: 'gate_lock',
            requiredItem: 'master_key',
            labelAr: 'قفل (4/4): فتح القفل الرئيسي (المفتاح الرئيسي)',
            labelEn: 'Lock (4/4): Unlock Master Padlock (Master Key)',
          };
        }
        return {
          id: 'cy_escape_gate',
          kind: 'gate_lock',
          labelAr: 'فتح بوابة الهروب!',
          labelEn: 'Open Escape Gate!',
        };
      },
    });

    // Register Patient Room Bed & Cabinet Hiding Spots from builtWorld
    for (const hs of this.builtWorld.hideSpotDefs) {
      const isCab = hs.kind === 'cabinet';
      this.phase3.hideSpots.push({
        id: hs.id,
        floorIdx: hs.floorIdx,
        kind: hs.kind,
        x: hs.x,
        z: hs.z,
        y: -hs.floorIdx * 4.0 + (isCab ? 1.34 : 0.36),
        exitX: hs.exitX,
        exitZ: hs.exitZ,
        lookYaw: hs.lookYaw,
        hitMesh: hs.mesh as THREE.Mesh,
        labelAr: '',
        labelEn: '',
      });
      this.hideSpotMeta.set(hs.id, {
        requireOpenContainerId: hs.requireOpenContainerId,
        isCab,
        floorIdx: hs.floorIdx,
        x: hs.x,
        z: hs.z,
      });
    }

    // Register the 4 Basement B1 Parking Garage hiding spots into hideSpotMeta
    for (const hs of this.phase3.hideSpots) {
      if (!this.hideSpotMeta.has(hs.id)) {
        this.hideSpotMeta.set(hs.id, {
          isCab: false,
          floorIdx: hs.floorIdx,
          x: hs.x,
          z: hs.z,
        });
      }
    }
  }

  private applyElevatorDoorPositions(): void {
    for (const s of this.elevatorStops) {
      const open = !this.elevatorMoving && s.floorIdx === this.elevatorFloor;
      s.leftDoor.position.x = open ? -1.04 : -0.35;
      s.rightDoor.position.x = open ? 1.04 : 0.35;
      this.collisions.setEnabled(s.colliderId, !open);
    }
  }

  setElevatorOpenCallback(fn: ((floorIdx: number) => void) | null): void {
    this.elevatorOpenCb = fn;
  }

  travelElevatorTo(targetFloorIdx: number): void {
    if (targetFloorIdx < 0 || targetFloorIdx > 4 || this.elevatorMoving) return;
    if (!this.elevatorFueled) {
      this.audio.playLockedRattle();
      this.callbacks.onTransientMessage('elevator_no_fuel');
      return;
    }
    if (this.elevatorFloor === 0 && targetFloorIdx > 0 && !this.f4DownGateUnlocked) {
      this.audio.playLockedRattle();
      this.callbacks.onTransientMessage('f4_down_locked');
      return;
    }
    if (targetFloorIdx === this.elevatorFloor) {
      this.applyElevatorDoorPositions();
      this.audio.playElevatorDing();
      return;
    }
    this.elevatorTargetFloor = targetFloorIdx;
    this.elevatorMoving = true;
    this.elevatorMoveTimer = 2.2;
    this.applyElevatorDoorPositions();
    this.audio.playElevatorMove();
    this.callbacks.onTransientMessage('elevator_moving', ELEVATOR_FLOOR_LABELS[targetFloorIdx]);
    this.emitHud();
  }

  triggerJump(): void {
    if (this.mode !== 'playing' || this.paused || this.isHiding || this.trappedInId) return;
    if (this.isJumping) return;
    this.isJumping = true;
    this.jumpVy = PHYSICS_CONFIG.PLAYER_JUMP_VELOCITY;
  }

  private registerWorldSystems(): void {
    // 1. Interior Elevator stops (4, 3, 2, 1, P)
    for (const s of this.elevatorStops) {
      this.interactables.push({
        id: `elev_call_${s.floorIdx}`,
        floorIdx: s.floorIdx,
        mesh: s.callMesh,
        maxDist: 2.5,
        active: () => !this.elevatorMoving,
        prompt: () => ({
          id: `elev_call_${s.floorIdx}`,
          kind: 'elevator_call',
          labelAr: !this.elevatorFueled
            ? 'المصعد معطّل — يحتاج وقودًا في المواقف (P)'
            : this.elevatorFloor === s.floorIdx
              ? 'المصعد جاهز — ادخل لاختيار الطابق'
              : 'استدعاء المصعد إلى هذا الطابق',
          labelEn: !this.elevatorFueled
            ? 'Elevator Disabled — Fuel Generator in Parking (P)'
            : this.elevatorFloor === s.floorIdx
              ? 'Elevator Ready — Enter for Floor Panel'
              : 'Call Elevator',
        }),
      });
      this.interactables.push({
        id: `elev_panel_${s.floorIdx}`,
        floorIdx: s.floorIdx,
        mesh: s.panelMesh,
        maxDist: 2.4,
        active: () => !this.elevatorMoving && this.elevatorFloor === s.floorIdx,
        prompt: () => ({
          id: `elev_panel_${s.floorIdx}`,
          kind: 'elevator_panel',
          labelAr: !this.elevatorFueled
            ? 'المصعد بدون وقود — املأ المولد في (P)'
            : 'لوحة أزرار المصعد (4 · 3 · 2 · 1 · P)',
          labelEn: !this.elevatorFueled
            ? 'No Fuel — Fill Generator in Parking (P)'
            : 'Elevator Panel (4 · 3 · 2 · 1 · P)',
        }),
      });
    }

    // 2. 8 Wing Fuse Boxes (East & West on Floors 4, 3, 2, 1)
    for (const fb of this.wingSys.fuseBoxes) {
      this.interactables.push({
        id: fb.id,
        floorIdx: fb.floorIdx,
        mesh: fb.interactMesh,
        maxDist: 2.5,
        active: () => true,
        prompt: () => ({
          id: fb.id,
          kind: 'fuse_box',
          requiredItem: fb.powered ? undefined : 'fuse',
          labelAr: fb.powered
            ? `صندوق كهرباء الجناح (${fb.wing === 'east' ? 'شرقي' : 'غربي'}) — يعمل`
            : `إصلاح كهرباء الجناح (يحتاج فيوز)`,
          labelEn: fb.powered
            ? `Wing Fuse Box (${fb.wing}) — ON`
            : `Repair Wing Power (Needs Fuse)`,
        }),
      });
    }

    // 3. 5 Refrigerators stocked with canned beans, tuna, Pepsi, chicken & meat
    const fridgeLoot: ItemKind[][] = [
      ['food_beans', 'food_pepsi', 'food_tuna'],
      ['food_tuna', 'food_chicken', 'food_pepsi'],
      ['food_beans', 'meat', 'food_pepsi'],
      ['food_chicken', 'food_tuna', 'food_beans'],
      ['meat', 'food_pepsi', 'food_beans'],
    ];
    this.wingSys.fridges.forEach((fr, idx) => {
      this.collisions.addCenterSize(`col_${fr.id}`, fr.x, fr.z, 0.78, 0.7, true, fr.floorIdx);
      this.interactables.push({
        id: fr.id,
        floorIdx: fr.floorIdx,
        mesh: fr.interactMesh,
        maxDist: 2.6,
        active: () => true,
        prompt: () => ({
          id: fr.id,
          kind: 'fridge',
          labelAr: fr.open ? 'إغلاق الثلاجة' : 'فتح الثلاجة',
          labelEn: fr.open ? 'Close Fridge' : 'Open Fridge',
        }),
      });
      const stock = fridgeLoot[idx % fridgeLoot.length];
      stock.forEach((kind, si) => {
        const shelfY = si === 0 ? 1.46 : si === 1 ? 1.04 : 0.57;
        const offsetX = (si - 1) * 0.17;
        this.registerWorldItem(
          `${fr.id}_${kind}_${si}`,
          kind,
          fr.floorIdx,
          fr.group,
          new THREE.Vector3(offsetX, shelfY, 0.06),
          si * 0.4,
          fr.id,
        );
      });
    });

    // 4. 4 Cursed Radios (toggleable, attract Stalker when ON)
    for (const r of this.wingSys.radios) {
      this.interactables.push({
        id: r.id,
        floorIdx: r.floorIdx,
        mesh: r.interactMesh,
        maxDist: 2.5,
        active: () => true,
        prompt: () => ({
          id: r.id,
          kind: 'radio',
          labelAr: r.on ? 'إطفاء المذياع الملعون' : 'تشغيل المذياع الملعون',
          labelEn: r.on ? 'Turn Off Cursed Radio' : 'Turn On Cursed Radio',
        }),
      });
    }

    // 5. Room 406 Admin Projector (40s Two-Children Story)
    this.interactables.push({
      id: 'proj_406',
      floorIdx: 0,
      mesh: this.projector.interactMesh,
      maxDist: 2.9,
      active: () => true,
      prompt: () => ({
        id: 'proj_406',
        kind: 'projector',
        labelAr: this.projector.active
          ? 'إيقاف جهاز العرض (البروجيكتور)'
          : 'تشغيل فيلم الأرشيف على الجدار (40 ثانية)',
        labelEn: this.projector.active
          ? 'Stop Projector Film'
          : 'Play Archive Projector Film (40s)',
      }),
    });

    // 5b. Live CCTV Surveillance Monitor Consoles (Director Room 406 + Guard House)
    this.interactables.push({
      id: 'cctv_director',
      floorIdx: 0,
      mesh: this.directorCctv.interactMesh,
      maxDist: 3.1,
      active: () => true,
      prompt: () => ({
        id: 'cctv_director',
        kind: 'cctv',
        labelAr: 'تبديل كاميرات مراقبة الممرات والطوابق',
        labelEn: 'Cycle Interior CCTV Cameras',
      }),
    });
    this.interactables.push({
      id: 'cctv_guard',
      floorIdx: COURTYARD_FLOOR_IDX,
      mesh: this.guardCctv.interactMesh,
      maxDist: 3.1,
      active: () => true,
      prompt: () => ({
        id: 'cctv_guard',
        kind: 'cctv',
        labelAr: 'تبديل كاميرات الشارع والحوش والمواقف',
        labelEn: 'Cycle Exterior & Parking CCTV',
      }),
    });

    // 6. Abundant Combat Weapons & Backup Copies on Floor 4 before ascending to the Rooftop Gorilla fight!
    this.registerWorldItem('f4_axe', 'axe', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(5.2, 0.04, 4.55), 0.3);
    this.registerWorldItem('f4_bat', 'bat', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(1.8, 0.04, 7.0), -0.4);
    this.registerWorldItem('f4_knife', 'knife', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(-8.4, 0.04, 4.6), 0.8);
    this.registerWorldItem('f4_crowbar_boss', 'crowbar', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(12.6, 0.04, 6.95), 0.2);
    this.registerWorldItem('f4_axe_2', 'axe', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(13.8, 0.04, 4.55), -0.2);
    this.registerWorldItem('f4_bat_2', 'bat', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(-12.4, 0.04, 6.95), 0.5);
    this.registerWorldItem('f4_knife_2', 'knife', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(9.4, 0.04, 4.65), -0.6);
    this.registerWorldItem('f4_hammer_boss', 'hammer', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(15.2, 0.04, 6.8), 0.15);
    this.registerWorldItem('f4_bat_backup_1', 'battery', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(10.8, 0.04, 6.95), 0.1);
    this.registerWorldItem('f4_bat_backup_2', 'battery', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(-5.6, 0.04, 4.6), -0.3);

    // STRICTLY ONLY 2 RARE RED FLASHLIGHTS in hard-to-reach secret spots (invisible to monsters!)
    this.registerWorldItem(
      'red_flash_b1',
      'red_flashlight',
      BASEMENT_FLOOR_IDX,
      this.phase3.basementGroup,
      new THREE.Vector3(-13.8, 0.05, 8.2),
      0.4,
    );
    this.registerWorldItem(
      'red_flash_f2',
      'red_flashlight',
      2,
      this.builtWorld.floorGroups[2],
      new THREE.Vector3(-15.1, 0.05, 4.6),
      -0.3,
    );

    // 7. Rooftop Heavy Co-op Door & Floor 4 -> Floor 3 Locked Descent Gate
    this.interactables.push({
      id: 'roof_heavy_door',
      floorIdx: ROOF_FLOOR_IDX,
      mesh: this.rooftop.heavyDoorHit,
      maxDist: 3.1,
      active: () => !this.roofDoorOpened,
      prompt: () => ({
        id: 'roof_heavy_door',
        kind: 'door_hold',
        labelAr: `باب السطح الثقيل (${Math.round(this.roofDoorPushProgress * 100)}%)`,
        labelEn: `Heavy Rooftop Door (${Math.round(this.roofDoorPushProgress * 100)}%)`,
      }),
    });
    this.interactables.push({
      id: 'f4_down_gate',
      floorIdx: 0,
      mesh: this.rooftop.downGateHit,
      maxDist: 2.8,
      active: () => !this.f4DownGateUnlocked,
      prompt: () => ({
        id: 'f4_down_gate',
        kind: 'door_key',
        requiredItem: 'key_roof_boss',
        labelAr: 'بوابة النزول للطابق 3 (مفتاح الغوريلا)',
        labelEn: 'Floor 3 Descent Gate (Gorilla Key)',
      }),
    });
    this.interactables.push({
      id: 'roof_robot_door',
      floorIdx: ROOF_FLOOR_IDX,
      mesh: this.rooftop.robotDoorHit,
      maxDist: 2.8,
      active: () => !this.robotDoorUnlocked,
      prompt: () => ({
        id: 'roof_robot_door',
        kind: 'door_open',
        labelAr: this.gorillaDead ? 'فتح غرفة روبوت السطح' : 'مقفل — اهزم الغوريلا أولًا',
        labelEn: this.gorillaDead ? 'Open Rooftop Robot Room' : 'Locked — Defeat Gorilla First',
      }),
    });

    // 6. STRICTLY ONLY 2 Spray Paint Cans in the ENTIRE hospital (Floor 4 + Floor 2, 25 marks each!)
    this.registerWorldItem(
      'spray_f4',
      'spray_paint',
      0,
      this.builtWorld.floorGroups[0],
      new THREE.Vector3(4.1, 0.02, 4.65),
      0.3,
      undefined,
      undefined,
      25,
      25,
    );
    this.registerWorldItem(
      'spray_f2',
      'spray_paint',
      2,
      this.builtWorld.floorGroups[2],
      new THREE.Vector3(-6.2, 0.02, 4.65),
      -0.4,
      undefined,
      undefined,
      25,
      25,
    );

    // 7. UV Purple Flashlight (reveals hidden UV clues across walls!)
    this.registerWorldItem(
      'uv_flash_1',
      'uv_flashlight',
      0,
      this.builtWorld.floorGroups[0],
      new THREE.Vector3(2.3, 0.02, 4.78),
      0.65,
    );

    // 8. Easy-to-find Fuses near each floor's corridor so repairing wing fuse boxes feels intuitive
    const fuseSpawns: [string, number, number, number][] = [
      ['fuse_pick_4e', 0, 7.6, 6.8],
      ['fuse_pick_4w', 0, -5.8, 6.8],
      ['fuse_pick_3e', 1, 4.4, 6.8],
      ['fuse_pick_3w', 1, -7.2, 6.8],
      ['fuse_pick_2e', 2, 6.2, 6.8],
      ['fuse_pick_1e', 3, 2.8, 6.8],
    ];
    for (const [uid, fIdx, fx, fz] of fuseSpawns) {
      this.registerWorldItem(
        uid,
        'fuse',
        fIdx,
        this.builtWorld.floorGroups[fIdx],
        new THREE.Vector3(fx, 0.02, fz),
        Math.random() * 1.2,
      );
    }

    // 9. Distraction Bottles to throw and lure the Stalker away
    const bottleSpawns: [string, number, number, number][] = [
      ['bottle_f4', 0, 9.8, 6.9],
      ['bottle_f3', 1, -2.4, 6.9],
      ['bottle_f2', 2, 3.2, 6.9],
      ['bottle_f1', 3, -9.4, 6.9],
    ];
    for (const [uid, fIdx, bx, bz] of bottleSpawns) {
      this.registerWorldItem(
        uid,
        'distraction_bottle',
        fIdx,
        this.builtWorld.floorGroups[fIdx],
        new THREE.Vector3(bx, 0.02, bz),
        0,
      );
    }

    // ─── Phase 4 World Props & Systems ───
    // A. Elevator Fuel Generator in Parking (P)
    this.elevatorFuelGen = createElevatorFuelGen();
    this.elevatorFuelGen.group.position.set(-14.6, 0, 11.2);
    this.phase3.basementGroup.add(this.elevatorFuelGen.group);
    this.interactables.push({
      id: 'elevator_fuel_gen',
      floorIdx: BASEMENT_FLOOR_IDX,
      mesh: this.elevatorFuelGen.hitMesh,
      maxDist: 2.8,
      active: () => !this.elevatorFueled,
      prompt: () => ({
        id: 'elevator_fuel_gen',
        kind: 'elevator_fuel',
        requiredItem: 'fuel_can',
        labelAr: 'تعبئة مولد المصعد (يحتاج جالون وقود)',
        labelEn: 'Fuel Elevator Generator (Needs Fuel Can)',
      }),
    });

    // B. 5 Torn Vintage Real Floor Map Boards mounted beside elevator & stairwell on 4, 3, 2, 1, P
    const mapLabels: [number, string, number, number, number][] = [
      [0, 'FLOOR 4', 13.0, 1.62, 4.18],
      [1, 'FLOOR 3', 13.0, 1.62, 4.18],
      [2, 'FLOOR 2', 13.0, 1.62, 4.18],
      [3, 'FLOOR 1', 13.0, 1.62, 4.18],
      [BASEMENT_FLOOR_IDX, 'PARKING (P)', 13.0, 1.62, 4.18],
    ];
    for (const [fIdx, label, mx, my, mz] of mapLabels) {
      const board = createFloorMapBoard(label, fIdx);
      board.position.set(mx, my, mz);
      if (fIdx === BASEMENT_FLOOR_IDX) {
        this.phase3.basementGroup.add(board);
      } else {
        this.builtWorld.floorGroups[fIdx].add(board);
      }
      this.floorMapBoards.push(board);
    }

    // C. Fuel Cans (Floor 3 primary + Rooftop backup)
    this.registerWorldItem('fuel_can_f3', 'fuel_can', 1, this.builtWorld.floorGroups[1], new THREE.Vector3(9.8, 0.02, 4.7), 0.35);
    this.registerWorldItem('fuel_can_roof', 'fuel_can', ROOF_FLOOR_IDX, this.rooftop.group, new THREE.Vector3(5.5, 0.02, 3.5), -0.4);

    // D. Polaroid Camera (5 flashes max) in Director/Admin Office on Floor 4
    this.registerWorldItem('polaroid_f4', 'polaroid_cam', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(14.3, 0.02, 1.4), 0.2, undefined, undefined, 5, 5);

    // E. 2 Metal Lighters + 8 Warm Candles (also warm players during Blizzard!)
    this.registerWorldItem('lighter_f4', 'lighter', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(3.1, 0.02, 6.75), 0.4, undefined, undefined, 100, 100);
    this.registerWorldItem('lighter_f2', 'lighter', 2, this.builtWorld.floorGroups[2], new THREE.Vector3(-4.5, 0.02, 4.7), -0.25, undefined, undefined, 100, 100);
    // Candles placed strictly on WALL SCONCES or TABLES — NEVER on the floor!
    // Strong warm orange-reddish glow covering 4.5m radius.
    const candleSpots: [number, number, number, number, boolean][] = [
      [0, 6.8, 1.48, 4.42, true],
      [0, -9.2, 1.48, 7.05, true],
      [1, 4.2, 1.48, 4.42, true],
      [1, -7.8, 1.48, 7.05, true],
      [2, 2.5, 1.48, 7.05, true],
      [3, -10.5, 1.48, 4.42, true],
      [BASEMENT_FLOOR_IDX, -11.5, 1.48, 10.65, true],
      [ROOF_FLOOR_IDX, 2.0, 1.38, 2.5, true],
    ];
    candleSpots.forEach(([cf, cx, cy, cz, wallMounted], idx) => {
      const c = createCandleRig(cx, cy, cz, wallMounted);
      if (cf === BASEMENT_FLOOR_IDX) this.phase3.basementGroup.add(c.group);
      else if (cf === ROOF_FLOOR_IDX) this.rooftop.group.add(c.group);
      else this.builtWorld.floorGroups[cf].add(c.group);
      this.candles.push({ ...c, floorIdx: cf, x: cx, z: cz });
      this.interactables.push({
        id: `candle_${idx}`,
        floorIdx: cf,
        mesh: c.hitMesh,
        maxDist: 2.3,
        active: () => true,
        prompt: () => ({
          id: `candle_${idx}`,
          kind: 'candle_light',
          labelAr: this.candles[idx].lit ? 'شمعة مضاءة (دفء وضوء)' : 'إشعال الشمعة',
          labelEn: this.candles[idx].lit ? 'Candle Lit (Warmth & Light)' : 'Light Candle',
        }),
      });
    });

    // F. 2 EMF Danger Detectors
    this.registerWorldItem('emf_f4', 'emf_meter', 0, this.builtWorld.floorGroups[0], new THREE.Vector3(-2.6, 0.02, 4.65), 0.1);
    this.registerWorldItem('emf_f3', 'emf_meter', 1, this.builtWorld.floorGroups[1], new THREE.Vector3(6.2, 0.02, 6.75), -0.35);

    // G. Heavy Winter Suit (protects against Blizzard cold!)
    this.registerWorldItem('winter_suit_f3', 'winter_suit', 1, this.builtWorld.floorGroups[1], new THREE.Vector3(-11.5, 0.02, 6.7), 0.25);

    // H. Old Cassette Tape (F2) + Insert Slot next to Room 406 Projector
    this.registerWorldItem('cassette_f2', 'cassette_tape', 2, this.builtWorld.floorGroups[2], new THREE.Vector3(12.2, 0.02, 4.65), 0.15);
    this.cassetteSlotMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.28, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x2c3032, roughness: 0.6, metalness: 0.5 })
    );
    this.cassetteSlotMesh.position.set(13.8, 1.02, -2.0);
    this.builtWorld.floorGroups[0].add(this.cassetteSlotMesh);
    this.interactables.push({
      id: 'cassette_slot_406',
      floorIdx: 0,
      mesh: this.cassetteSlotMesh,
      maxDist: 2.5,
      active: () => !this.cassetteInserted,
      prompt: () => ({
        id: 'cassette_slot_406',
        kind: 'cassette_slot',
        requiredItem: 'cassette_tape',
        labelAr: 'إدخال شريط الكاسيت في جهاز العرض',
        labelEn: 'Insert Cassette Tape into Projector',
      }),
    });

    // I. 4 Dual-Risk Medicine Cabinets (contain safe Med Bottle OR fragile Toxic Vial!)
    const cabSpots: [string, number, number, number, boolean][] = [
      ['med_cab_f4', 0, -14.2, 4.18, false],
      ['med_cab_f3', 1, -13.6, 4.18, true],
      ['med_cab_f2', 2, 10.6, 4.18, true],
      ['med_cab_f1', 3, -4.2, 4.18, false],
    ];
    for (const [id, mf, mx, mz, hasToxic] of cabSpots) {
      const cab = createMedicineCabinet();
      cab.group.position.set(mx, 1.45, mz);
      this.builtWorld.floorGroups[mf].add(cab.group);
      this.medCabinets.push({ id, ...cab, hasToxic, looted: false, floorIdx: mf, x: mx, z: mz });
      this.interactables.push({
        id,
        floorIdx: mf,
        mesh: cab.hitMesh,
        maxDist: 2.4,
        active: () => !this.medCabinets.find((x) => x.id === id)?.looted,
        prompt: () => ({
          id,
          kind: 'med_cabinet',
          labelAr: 'فتح خزانة الأدوية (قد تحوي سمًّا هشًا)',
          labelEn: 'Open Medicine Cabinet (Fragile Vial Risk)',
        }),
      });
    }

    // J. Manual Crafting Ingredients (Cloth + Alcohol => Bandage, Pipe + Duct Tape => Crafted Weapon)
    const craftLoot: [string, ItemKind, number, number, number][] = [
      ['cloth_4', 'cloth', 0, 7.2, 6.75],
      ['alcohol_4', 'alcohol', 0, -4.8, 4.65],
      ['pipe_4', 'pipe', 0, 11.4, 4.65],
      ['tape_4', 'duct_tape', 0, -11.2, 6.8],
      ['cloth_3', 'cloth', 1, -3.5, 4.7],
      ['alcohol_3', 'alcohol', 1, 8.1, 6.75],
      ['pipe_3', 'pipe', 1, -12.6, 4.7],
      ['tape_2', 'duct_tape', 2, 4.9, 6.75],
      ['cloth_2', 'cloth', 2, -8.5, 4.7],
      ['alcohol_2', 'alcohol', 2, 1.2, 6.75],
      ['pipe_1', 'pipe', 3, 6.5, 4.7],
      ['tape_1', 'duct_tape', 3, -7.8, 6.75],
      ['cloth_1', 'cloth', 3, -1.5, 4.7],
      ['alcohol_1', 'alcohol', 3, 11.8, 6.75],
    ];
    for (const [uid, kind, cf, cx, cz] of craftLoot) {
      this.registerWorldItem(uid, kind, cf, this.builtWorld.floorGroups[cf], new THREE.Vector3(cx, 0.02, cz), Math.random() * 1.4);
    }

    // K. 4 Cursed Landline Phones (far west wing of each floor)
    const phoneSpots: [string, number, number, number][] = [
      ['phone_f4', 0, -16.6, 4.75],
      ['phone_f3', 1, -16.6, 4.75],
      ['phone_f2', 2, -16.6, 4.75],
      ['phone_f1', 3, -16.6, 4.75],
    ];
    for (const [id, pf, px, pz] of phoneSpots) {
      const ph = createLandlinePhone();
      ph.group.position.set(px, 0.85, pz);
      this.builtWorld.floorGroups[pf].add(ph.group);
      this.landlinePhones.push({ id, ...ph, floorIdx: pf, x: px, z: pz, ringing: false, held: false });
      this.interactables.push({
        id,
        floorIdx: pf,
        mesh: ph.hitMesh,
        maxDist: 2.3,
        active: () => true,
        prompt: () => ({
          id,
          kind: 'landline_phone',
          labelAr: 'الرد على الهاتف الأرضي الملعون',
          labelEn: 'Answer Cursed Landline Phone',
        }),
      });
    }

    // ─── Phase 5 World Props & Puzzles ───
    // 1. Cursed Upright Piano inside Floor 3 Room 305 (Large Entertainment Room)
    const entRoom = this.builtWorld.rooms.find((r) => r.roomNumber === '305');
    this.pianoFloorIdx = entRoom ? entRoom.floorIdx : 1;
    if (entRoom) {
      this.pianoRoomBounds = { minX: entRoom.minX, maxX: entRoom.maxX, minZ: entRoom.minZ, maxZ: entRoom.maxZ };
    }
    this.cursedPiano = createCursedPiano();
    const px = entRoom ? entRoom.centerX : 6.65;
    const pz = entRoom ? entRoom.minZ + 1.05 : -2.6;
    this.cursedPiano.group.position.set(px, 0, pz);
    this.builtWorld.floorGroups[this.pianoFloorIdx].add(this.cursedPiano.group);
    this.interactables.push({
      id: 'cursed_piano_305',
      floorIdx: this.pianoFloorIdx,
      mesh: this.cursedPiano.hitMesh,
      maxDist: 2.8,
      active: () => !this.pianoPlaying && this.pianoCooldown <= 0,
      prompt: () => ({
        id: 'cursed_piano_305',
        kind: 'piano_cursed',
        labelAr: 'البيانو الملعون — لا تبقَ في الغرفة أثناء العزف!',
        labelEn: 'Cursed Piano — Do not stay inside while it plays!',
      }),
    });

    // 2. Main Electrical Power Distribution Board (routes limited power: Balanced / East / West / Elevator)
    this.powerPanel = createPowerDistPanel();
    this.powerPanel.group.position.set(11.4, 1.4, 4.18);
    this.builtWorld.floorGroups[0].add(this.powerPanel.group);
    this.interactables.push({
      id: 'main_power_panel',
      floorIdx: 0,
      mesh: this.powerPanel.hitMesh,
      maxDist: 2.6,
      active: () => true,
      prompt: () => ({
        id: 'main_power_panel',
        kind: 'power_panel',
        labelAr: 'لوحة توزيع الطاقة الكهربائية (شرق / غرب / مصعد)',
        labelEn: 'Main Power Distribution Board (East / West / Elevator)',
      }),
    });

    // 3. Realistic Window Visitor (pale organic silhouette outside Floor 4 corridor window under lightning)
    this.windowVisitor = createWindowVisitorModel();
    this.windowVisitor.position.set(3.2, 0.0, -5.0);
    this.builtWorld.floorGroups[0].add(this.windowVisitor);

    // 4. 3 Searchable Fallen Staff Corpses holding ID cards / bonus keys & supplies
    const corpseSpecs: [string, number, number, number, number, ItemKind][] = [
      ['corpse_f4', 0, -10.4, 5.2, 0.4, 'key_stair_4'],
      ['corpse_f3', 1, 1.8, 6.2, -1.2, 'med_bottle'],
      ['corpse_f2', 2, -9.2, 5.4, 0.9, 'fuse'],
    ];
    for (const [id, cf, cx, cz, rot, rewardKind] of corpseSpecs) {
      const cp = createCorpseProp();
      cp.group.position.set(cx, 0, cz);
      cp.group.rotation.y = rot;
      this.builtWorld.floorGroups[cf].add(cp.group);
      this.corpses.push({ id, ...cp, floorIdx: cf, x: cx, z: cz, searched: false, rewardKind });
      this.interactables.push({
        id,
        floorIdx: cf,
        mesh: cp.hitMesh,
        maxDist: 2.4,
        active: () => !this.corpses.find((x) => x.id === id)?.searched,
        prompt: () => ({
          id,
          kind: 'corpse_search',
          labelAr: 'تفتيش جيوب الجثة (بطاقات / مفاتيح)',
          labelEn: 'Search Corpse Pockets (ID / Keys)',
        }),
      });
    }

    // 5. Secret UV Footprint Trails visible ONLY under UV flashlight (lead toward secret rooms)
    const f4Trail = createUvFootprintTrail(0, [
      [8.2, 5.5, 1.5],
      [9.4, 5.8, 1.5],
      [10.6, 5.4, 1.5],
      [11.8, 5.7, 1.4],
      [12.8, 4.9, 0.2],
      [13.1, 4.1, 0.0],
    ]);
    this.builtWorld.floorGroups[0].add(f4Trail.group);
    this.uvTrails.push(f4Trail);
    const f2Trail = createUvFootprintTrail(2, [
      [3.5, 5.6, 1.5],
      [4.7, 5.8, 1.5],
      [5.9, 5.4, 1.5],
      [6.6, 4.6, 0.0],
    ]);
    this.builtWorld.floorGroups[2].add(f2Trail.group);
    this.uvTrails.push(f2Trail);

    // 6. Wall Writing Decal Pool (max 36 reusable meshes for Blood / Chalk)
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(this.wallWriteGeo, this.wallChalkMat);
      m.visible = false;
      this.scene.add(m);
      this.wallWritePool.push(m);
    }
  }

  private buildWard404(): void {
    const roomW = 6.8;
    const roomL = 16.6; // Doubled room depth (z: -12.51 .. +4.09) for 5 spaced numbered survivor beds!
    const centerZ = -4.205;
    const northWallZ = -12.51;
    const roomH = 3.35;
    const g = this.room404Group;

    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.floorColor,
      roughnessMap: this.textures.floorRoughness,
      bumpMap: this.textures.floorBump,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomL), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    floor.receiveShadow = true;
    g.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomL),
      new THREE.MeshStandardMaterial({
        map: this.textures.ceilingColor,
        bumpMap: this.textures.ceilingBump,
        bumpScale: 0.015,
        roughness: 0.94,
      }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, roomH, centerZ);
    g.add(ceiling);

    // Dead fluorescent light housings inside doubled 5-bed Ward 404
    const deadFixture = createFluorescentFixture(this.palette, false);
    deadFixture.group.position.set(0.2, roomH, -0.35);
    g.add(deadFixture.group);
    const deadFixtureNorth = createFluorescentFixture(this.palette, false);
    deadFixtureNorth.group.position.set(0, roomH, -7.8);
    g.add(deadFixtureNorth.group);

    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.42), this.palette.darkSteel);
    ventFrame.position.set(-1.55, roomH - 0.02, -1.6);
    g.add(ventFrame);

    // North wall (-Z) expanded to z = -12.51
    const wallN = this.createWallMesh(roomW + 0.36, roomH, 2.5);
    wallN.position.set(0, roomH * 0.5, northWallZ);
    g.add(wallN);
    this.collisions.addBox('wall_n', -3.6, 3.6, northWallZ - 0.14, northWallZ + 0.14, true, 0);

    // East wall (+X) full length covering doubled ward
    const wallE = this.createWallMesh(roomL + 0.36, roomH, 5.5);
    wallE.rotation.y = Math.PI / 2;
    wallE.position.set(3.49, roomH * 0.5, centerZ);
    g.add(wallE);
    this.collisions.addBox('wall_e', 3.35, 3.65, northWallZ - 0.12, 4.15, true, 0);

    // West wall (-X) around moonlit window + expanded north-west section
    const wallWBottom = this.createWallMesh(8.36, 1.08, 3);
    wallWBottom.rotation.y = Math.PI / 2;
    wallWBottom.position.set(-3.49, 0.54, 0);
    g.add(wallWBottom);
    const wallWTop = this.createWallMesh(8.36, roomH - 2.73, 3);
    wallWTop.rotation.y = Math.PI / 2;
    wallWTop.position.set(-3.49, 2.73 + (roomH - 2.73) * 0.5, 0);
    g.add(wallWTop);
    const wallWLeft = this.createWallMesh(2.6, 1.65, 1);
    wallWLeft.rotation.y = Math.PI / 2;
    wallWLeft.position.set(-3.49, 1.905, -2.7);
    g.add(wallWLeft);
    const wallWRight = this.createWallMesh(2.8, 1.65, 1.1);
    wallWRight.rotation.y = Math.PI / 2;
    wallWRight.position.set(-3.49, 1.905, 2.6);
    g.add(wallWRight);
    const wallWNorthExt = this.createWallMesh(8.56, roomH, 3.0);
    wallWNorthExt.rotation.y = Math.PI / 2;
    wallWNorthExt.position.set(-3.49, roomH * 0.5, -8.35);
    g.add(wallWNorthExt);
    this.collisions.addBox('wall_w', -3.65, -3.35, northWallZ - 0.12, 4.15, true, 0);

    const win = createMoonlitWindow(this.palette, this.textures);
    win.group.rotation.y = Math.PI / 2;
    win.group.position.set(-3.42, 1.905, -0.1);
    g.add(win.group);
    this.curtainLeft = win.curtainLeft;
    this.curtainRight = win.curtainRight;
    this.room404WindowUpdate = win.updateVista;

    // Door 404 (requires Brass Key from nightstand drawer!)
    const door404 = createHospitalDoor(this.palette, this.textures.plaque404);
    door404.frameGroup.position.set(0.8, 0, 4.09);
    this.builtWorld.floorGroups[0].add(door404.frameGroup);
    this.collisions.addBox('door_404', 0.22, 1.38, 3.96, 4.22, true, 0);

    this.door404Ref = {
      id: 'door_404',
      floorIdx: 0,
      pivot: door404.hingePivot,
      unlocked: false,
      open: false,
      angle: 0,
      openDir: 1.56,
      colliderId: 'door_404',
      lockType: 'key',
      requiredItem: 'key_404',
      labelNameAr: 'باب الغرفة 404',
      labelNameEn: 'Room 404',
    };
    this.allDoors.set('door_404', this.door404Ref);
    this.interactables.push({
      id: 'door_404',
      floorIdx: 0,
      mesh: door404.interactMesh,
      maxDist: 2.6,
      active: () => true,
      prompt: () => this.makeDoorPrompt(this.door404Ref),
    });

    // Detailed Hero Room 404 Furniture
    const bed = createHospitalBed(this.palette);
    bed.position.set(-1.65, 0, -2.25);
    g.add(bed);
    this.collisions.addCenterSize('bed_404', -1.65, -2.25, 1.18, 2.24, true, 0);

    const iv = createIVStand(this.palette);
    iv.position.set(-0.62, 0, -2.52);
    iv.rotation.y = 0.25;
    g.add(iv);
    this.collisions.addCenterSize('iv_404', -0.62, -2.52, 0.48, 0.48, true, 0);

    const ecg = createECGMonitor(this.palette, this.ecgTex.texture);
    ecg.group.position.set(-2.72, 0, -2.42);
    ecg.group.rotation.y = 0.52;
    g.add(ecg.group);
    this.ecgScreenMat = ecg.screenMat;
    this.ecgWorldPos.set(-2.72, 1.35, -2.42);
    this.collisions.addCenterSize('ecg_404', -2.72, -2.42, 0.5, 0.5, true, 0);
    this.interactables.push({
      id: 'ecg_monitor',
      floorIdx: 0,
      mesh: ecg.screenMesh,
      maxDist: 2.3,
      active: () => true,
      prompt: () => ({
        id: 'ecg_monitor',
        kind: 'ecg_monitor',
        labelAr: this.ecgActive ? 'إيقاف جهاز النبضات' : 'تشغيل جهاز النبضات',
        labelEn: this.ecgActive ? 'Mute Pulse Monitor' : 'Turn On Monitor',
      }),
    });

    // Openable Nightstand Drawer holding Key 404
    const stand = createOpenableNightstand(this.palette);
    stand.group.position.set(-0.55, 0, -3.52);
    g.add(stand.group);
    this.collisions.addCenterSize('ns_404', -0.55, -3.52, 0.56, 0.52, true, 0);
    const ns404Rec: ContainerRecord = {
      id: 'ns_404',
      floorIdx: 0,
      kind: 'drawer',
      open: false,
      current: 0,
      openValue: 0.34,
      baseZ: 0,
      target: stand.drawerGroup,
      labelAr: 'درج الكومودينو',
      labelEn: 'Nightstand Drawer',
    };
    this.allContainers.set('ns_404', ns404Rec);
    this.interactables.push({
      id: 'ns_404',
      floorIdx: 0,
      mesh: stand.drawerHit,
      maxDist: 2.3,
      active: () => true,
      prompt: () => ({
        id: 'ns_404',
        kind: 'container_drawer',
        labelAr: '',
        labelEn: '',
      }),
    });
    // Phase 2: Key 404 placed visibly on the MAIN TABLE inside Room 404!
    this.registerWorldItem('battery_ns_404', 'battery', 0, stand.drawerGroup, stand.itemMountLocal, 0.35, 'ns_404');

    // Openable Metal Table Drawer holding Code Note 4072 + Spare Battery
    const table = createOpenableMedicalTable(this.palette);
    table.group.position.set(2.15, 0, -2.25);
    table.group.rotation.y = -0.14;
    g.add(table.group);
    this.collisions.addCenterSize('med_table_404', 2.15, -2.25, 1.48, 0.85, true, 0);

    this.interactables.push({
      id: 'patient_note',
      floorIdx: 0,
      mesh: table.noteInteractMesh,
      maxDist: 2.4,
      active: () => true,
      prompt: () => ({
        id: 'patient_note',
        kind: 'patient_note',
        labelAr: 'قراءة سجل المريض',
        labelEn: 'Read Patient Chart',
      }),
    });
    const tbl404Rec: ContainerRecord = {
      id: 'tbl_404',
      floorIdx: 0,
      kind: 'drawer',
      open: false,
      current: 0,
      openValue: 0.36,
      baseZ: 0.08,
      target: table.drawerGroup,
      labelAr: 'درج الطاولة',
      labelEn: 'Table Drawer',
    };
    this.allContainers.set('tbl_404', tbl404Rec);
    this.interactables.push({
      id: 'tbl_404',
      floorIdx: 0,
      mesh: table.drawerHit,
      maxDist: 2.4,
      active: () => true,
      prompt: () => ({
        id: 'tbl_404',
        kind: 'container_drawer',
        labelAr: '',
        labelEn: '',
      }),
    });
    this.registerWorldItem('key_404', 'key_404', 0, table.group, new THREE.Vector3(-0.32, 0.89, 0.14), 0.42);
    this.registerWorldItem('code_note_406', 'code_note', 0, table.drawerGroup, table.noteMountLocal, 0.14, 'tbl_404', 'note_406');
    this.registerWorldItem('battery_tbl_404', 'battery', 0, table.drawerGroup, table.batteryMountLocal, 0.6, 'tbl_404');

    const chair = createHospitalChair(this.palette);
    chair.position.set(1.42, 0, -1.18);
    chair.rotation.y = 0.72;
    g.add(chair);
    this.collisions.addCenterSize('chair_404', 1.42, -1.18, 0.55, 0.55, true, 0);

    // Openable Hollow Steel Cabinet holding FLASHLIGHT + SPARE BATTERY
    const cabinet = createOpenableWardCabinet(this.palette);
    cabinet.group.position.set(2.98, 0, 1.65);
    cabinet.group.rotation.y = -Math.PI / 2;
    g.add(cabinet.group);
    this.collisions.addCenterSize('cab_404', 2.98, 1.65, 0.62, 1.14, true, 0);

    const cabLRec: ContainerRecord = {
      id: 'cabL_404',
      floorIdx: 0,
      kind: 'door',
      open: false,
      current: 0,
      openValue: -1.85,
      target: cabinet.leftDoorPivot,
      labelAr: 'باب الخزانة',
      labelEn: 'Cabinet Door',
    };
    const cabRRec: ContainerRecord = {
      id: 'cabR_404',
      floorIdx: 0,
      kind: 'door',
      open: false,
      current: 0,
      openValue: 1.85,
      target: cabinet.rightDoorPivot,
      labelAr: 'باب الخزانة',
      labelEn: 'Cabinet Door',
    };
    this.allContainers.set('cabL_404', cabLRec);
    this.allContainers.set('cabR_404', cabRRec);

    this.interactables.push({
      id: 'cabL_404',
      floorIdx: 0,
      mesh: cabinet.leftDoorHit,
      maxDist: 2.5,
      active: () => true,
      prompt: () => ({
        id: 'cabL_404',
        kind: 'container_door',
        labelAr: '',
        labelEn: '',
      }),
    });
    this.interactables.push({
      id: 'cabR_404',
      floorIdx: 0,
      mesh: cabinet.rightDoorHit,
      maxDist: 2.5,
      active: () => true,
      prompt: () => ({
        id: 'cabR_404',
        kind: 'container_door',
        labelAr: '',
        labelEn: '',
      }),
    });

    this.registerWorldItem('flashlight_1', 'flashlight', 0, cabinet.group, cabinet.shelfMidWorldLocal, 0.25, 'cabL_404');
    this.registerWorldItem('battery_cab_404', 'battery', 0, cabinet.group, cabinet.shelfLowWorldLocal, -0.35, 'cabR_404');

    // Add Room 404 Bed & Cabinet as Hiding Spots!
    this.phase3.hideSpots.push({
      id: 'hide_bed_404',
      floorIdx: 0,
      kind: 'bed',
      x: -1.65,
      z: -2.25,
      y: 0.34,
      exitX: -0.65,
      exitZ: -2.05,
      lookYaw: Math.PI * 0.5,
      hitMesh: bed as unknown as THREE.Mesh,
      labelAr: '',
      labelEn: '',
    });
    this.hideSpotMeta.set('hide_bed_404', {
      isCab: false,
      floorIdx: 0,
      x: -1.65,
      z: -2.25,
    });

    this.phase3.hideSpots.push({
      id: 'hide_cab_404',
      floorIdx: 0,
      kind: 'cabinet',
      x: 2.86,
      z: 1.65,
      y: 1.34,
      exitX: 1.98,
      exitZ: 1.65,
      lookYaw: Math.PI * 0.5,
      hitMesh: cabinet.group as unknown as THREE.Mesh,
      labelAr: '',
      labelEn: '',
    });
    this.hideSpotMeta.set('hide_cab_404', {
      isCab: true,
      floorIdx: 0,
      x: 2.86,
      z: 1.65,
    });

    // Helper for clear numbered bed plaques (1..5) so each player wakes up on their exact assigned bed!
    const addBedNumberPlaque = (num: number, bx: number, bz: number) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#0e1718';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#7ad4be';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = '#e8fff7';
      ctx.font = 'bold 78px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), 64, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.extraTextures.push(tex);
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
      const sideX = bx < 0 ? -3.32 : 3.32;
      sign.position.set(sideX, 1.92, bz);
      sign.rotation.y = bx < 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(sign);
    };

    // Plaque for Bed 1 (Host / Player 1)
    addBedNumberPlaque(1, START_BEDS[0].x, START_BEDS[0].z);

    // Beds 2..5 in the doubled north wing of Room 404 (strictly separated, numbered 2 to 5!)
    for (let i = 1; i < START_BEDS.length; i++) {
      const sb = START_BEDS[i];
      const b = createHospitalBed(this.palette);
      b.position.set(sb.x, 0, sb.z);
      g.add(b);
      const id = `bed_404_${i + 1}`;
      this.collisions.addCenterSize(id, sb.x, sb.z, 1.18, 2.24, true, 0);
      addBedNumberPlaque(i + 1, sb.x, sb.z);

      const ivSide = createIVStand(this.palette);
      ivSide.position.set(sb.x < 0 ? sb.x + 0.85 : sb.x - 0.85, 0, sb.z - 0.35);
      g.add(ivSide);

      const hideId = `hide_${id}`;
      this.phase3.hideSpots.push({
        id: hideId,
        floorIdx: 0,
        kind: 'bed',
        x: sb.x,
        z: sb.z,
        y: 0.34,
        exitX: sb.standX,
        exitZ: sb.standZ,
        lookYaw: sb.x < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        hitMesh: b as unknown as THREE.Mesh,
        labelAr: '',
        labelEn: '',
      });
      this.hideSpotMeta.set(hideId, { isCab: false, floorIdx: 0, x: sb.x, z: sb.z });
    }
  }

  /**
   * Smart Floor & Room Culling for rock-solid 60 FPS on Android:
   * - Hides non-active floors completely (unless player is walking inside the stairwell).
   * - Hides Basement B1 & Courtyard unless player is inside or crossing their doorway.
   */
  private updateCulling(): void {
    if (this.mode === 'dev_director') {
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const isOutside = cx < -18 || cz < -6 || cy > ROOF_Y + 0.4;
      for (let f = 0; f < this.builtWorld.floorGroups.length; f++) {
        const floorY = -f * 4.0;
        this.builtWorld.floorGroups[f].visible = isOutside || Math.abs(floorY - cy) <= 7.0;
      }
      this.exterior.group.visible = isOutside || cy > -11.0;
      this.phase3.courtyardGroup.visible = isOutside || cx < -14.0 || cy < -9.0;
      this.phase3.basementGroup.visible = cy < -11.5;
      this.rooftop.group.visible = cy > -1.0 || isOutside;
      this.introFightersGroup.visible = this.rooftop.group.visible;
      this.gorillaModel.group.visible = this.rooftop.group.visible && !this.gorillaDead;
      this.zombieModel.group.visible = this.rooftop.group.visible || this.zombieActive;
      this.stalkerModel.group.visible = this.phase3.basementGroup.visible;
      this.bacteriaModel.group.visible = this.bacteriaCutsceneOnly;
      for (const rb of this.robots) {
        rb.group.visible = true;
      }
      for (const mn of this.mannequins) {
        mn.group.visible = Math.abs(-mn.floorIdx * 4.0 - cy) <= 7.5;
      }
      for (const gh of this.ghosts) {
        gh.model.group.visible = Math.abs(-gh.floorIdx * 4.0 - cy) <= 7.5;
      }
      return;
    }

    const inStairwell = this.playerX > 16.2;
    const isMenuOrIntro = this.mode === 'menu' || this.mode === 'intro' || this.mode === 'awakening';
    const introShowMonsters = this.mode === 'intro' && this.introElapsed >= 6.0 && this.introElapsed < 9.0;
    const introShowBasement = this.mode === 'intro' && this.introElapsed >= 9.0 && this.introElapsed < 12.0;
    const introShowRoof = this.mode === 'intro' && this.introElapsed >= 12.0 && this.introElapsed <= 18.2;

    for (let f = 0; f < this.builtWorld.floorGroups.length; f++) {
      const fg = this.builtWorld.floorGroups[f];
      if (isMenuOrIntro) {
        fg.visible = !introShowBasement && !introShowRoof && f === 0;
      } else if (inStairwell) {
        fg.visible = Math.abs(f - this.activeFloorIdx) <= 1;
      } else if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
        fg.visible = f === 3 && this.playerX > -28;
      } else if (this.activeFloorIdx === ROOF_FLOOR_IDX) {
        fg.visible = f === 0 && this.playerX > 15;
      } else {
        fg.visible = f === this.activeFloorIdx;
      }
    }

    // Exterior & Basement visibility synced cleanly with exact 18s intro beats
    if (this.mode === 'intro') {
      this.phase3.basementGroup.visible = introShowBasement;
      this.exterior.group.visible = this.introElapsed < 3.5;
    }

    // Rooftop visibility (shown on Rooftop, ascending F4 stairwell, OR intro 12-18s!)
    this.rooftop.group.visible =
      introShowRoof ||
      (!isMenuOrIntro &&
        (this.activeFloorIdx === ROOF_FLOOR_IDX || (this.activeFloorIdx === 0 && this.playerX > 15.2)));

    this.introFightersGroup.visible = this.mode === 'intro' && this.introElapsed >= 12.0 && this.introElapsed < 16.0;

    // Show frozen mannequin & distant ghost safely during 6.0-9.0s corridor showcase (NO ghoul!)
    if (introShowMonsters) {
      this.stalkerModel.group.visible = false;
      if (this.ghosts[0]) {
        this.ghosts[0].model.group.visible = true;
      }
      if (this.mannequins[0]) {
        this.mannequins[0].group.visible = true;
      }
    }

    // Show the SINGLE ghoul patrolling between pillars inside Basement B1 shot (9.0-12.0s)
    if (introShowBasement) {
      this.stalkerModel.group.visible = true;
    }

    // Switch Boss OST seamlessly when on Rooftop with living Gorilla
    const shouldPlayBossOst =
      this.mode === 'playing' && this.activeFloorIdx === ROOF_FLOOR_IDX && !this.gorillaDead;
    if (shouldPlayBossOst && !this.bossOstOn) {
      this.bossOstOn = true;
      this.audio.startBossOST();
    } else if (!shouldPlayBossOst && this.bossOstOn) {
      this.bossOstOn = false;
      this.audio.stopBossOST(true);
    }

    // Zombie model visibility: shown during intro 17.0-19.0s plinth descent OR active floor after 45 min
    const zDistCull = Math.hypot(this.playerX - this.zombieX, this.playerZ - this.zombieZ);
    const introShowZombie = this.mode === 'intro' && this.introElapsed >= 17.0;
    this.zombieModel.group.visible =
      introShowZombie ||
      (this.zombieActive &&
        !isMenuOrIntro &&
        zDistCull <= 24 &&
        (this.zombieFloorIdx === this.activeFloorIdx ||
          this.zombieDescentActive ||
          (inStairwell && Math.abs(this.zombieFloorIdx - this.activeFloorIdx) <= 1)));

    // Companion robots visibility by active floor
    for (const rb of this.robots) {
      rb.group.visible = !isMenuOrIntro && rb.floorIdx === this.activeFloorIdx;
    }

    // Cull ghosts, haunted wheelchairs, bat swarms, and mannequins strictly by active floor & 18m distance
    for (const gh of this.ghosts) {
      const d = Math.hypot(this.playerX - gh.x, this.playerZ - gh.z);
      if (isMenuOrIntro || gh.floorIdx !== this.activeFloorIdx || d > 18) {
        gh.model.group.visible = false;
      }
    }
    for (const wc of this.hauntedWheelchairs) {
      const d = Math.hypot(this.playerX - wc.x, this.playerZ - wc.z);
      wc.group.visible =
        !isMenuOrIntro && wc.state !== 'vanished' && wc.floorIdx === this.activeFloorIdx && d <= 18;
    }
    for (const bs of this.batSwarms) {
      if (!bs.active) bs.mesh.visible = false;
    }
    for (const mn of this.mannequins) {
      const d = Math.hypot(this.playerX - mn.x, this.playerZ - mn.z);
      mn.group.visible = !isMenuOrIntro && mn.floorIdx === this.activeFloorIdx && d <= 18;
    }
    // STRICT RULE: bacteria.glb is completely removed from hospital floors/corridors in SP & MP!
    // Appears exclusively inside the dedicated two-children cutscene when bacteriaCutsceneOnly = true.
    this.bacteriaModel.group.visible = this.bacteriaCutsceneOnly;
    const clwD = Math.hypot(this.playerX - this.clownX, this.playerZ - this.clownZ);
    this.clownModel.group.visible = !isMenuOrIntro && this.clownFloorIdx === this.activeFloorIdx && clwD <= 18;
    for (const tw of this.tripwires) {
      const d = Math.hypot(this.playerX - tw.x, this.playerZ - tw.z);
      tw.group.visible = !isMenuOrIntro && tw.floorIdx === this.activeFloorIdx && d <= 18;
    }
    for (const rf of this.rottenFloors) {
      const d = Math.hypot(this.playerX - rf.x, this.playerZ - rf.z);
      rf.group.visible = !isMenuOrIntro && rf.floorIdx === this.activeFloorIdx && d <= 18;
    }
    for (const hm of this.hauntedMirrors) {
      const d = Math.hypot(this.playerX - hm.x, this.playerZ - hm.z);
      hm.group.visible = !isMenuOrIntro && hm.floorIdx === this.activeFloorIdx && d <= 18;
    }
    // Phase 4 18m Distance Culling for Candles, Med Cabinets, and Landline Phones
    for (const c of this.candles) {
      const d = Math.hypot(this.playerX - c.x, this.playerZ - c.z);
      c.group.visible = !isMenuOrIntro && c.floorIdx === this.activeFloorIdx && d <= 18;
    }
    for (const mc of this.medCabinets) {
      const d = Math.hypot(this.playerX - mc.x, this.playerZ - mc.z);
      mc.group.visible = !isMenuOrIntro && mc.floorIdx === this.activeFloorIdx && d <= 18;
    }
    for (const ph of this.landlinePhones) {
      const d = Math.hypot(this.playerX - ph.x, this.playerZ - ph.z);
      ph.group.visible = !isMenuOrIntro && ph.floorIdx === this.activeFloorIdx && d <= 18;
    }
    // Phase 5 Room Occlusion Culling: hide interior furniture of closed rooms player is NOT inside!
    if (!isMenuOrIntro) {
      for (const r of this.builtWorld.rooms) {
        if (r.floorIdx !== this.activeFloorIdx) continue;
        const playerInside =
          this.playerX >= r.minX - 0.5 &&
          this.playerX <= r.maxX + 0.5 &&
          this.playerZ >= r.minZ - 0.5 &&
          this.playerZ <= r.maxZ + 0.5;
        const door = r.doorId ? this.allDoors.get(r.doorId) : undefined;
        const dCenter = Math.hypot(this.playerX - r.centerX, this.playerZ - r.centerZ);
        r.interiorGroup.visible = playerInside || (dCenter <= 18 && (!door || door.open));
      }
      for (const cp of this.corpses) {
        const d = Math.hypot(this.playerX - cp.x, this.playerZ - cp.z);
        cp.group.visible = cp.floorIdx === this.activeFloorIdx && d <= 18;
      }
    }

    // Basement B1 visibility
    this.phase3.basementGroup.visible =
      introShowBasement ||
      (!isMenuOrIntro &&
        (this.activeFloorIdx === BASEMENT_FLOOR_IDX || (inStairwell && this.activeFloorIdx === 3)));

    // Courtyard visibility
    const exitDoor = this.allDoors.get('main_exit_door');
    this.phase3.courtyardGroup.visible =
      !isMenuOrIntro &&
      (this.activeFloorIdx === COURTYARD_FLOOR_IDX ||
        (this.activeFloorIdx === 3 && (this.playerX < -18 || Boolean(exitDoor?.open))));

    // Single Ghoul model visibility: EXCLUSIVELY Basement B1 (or intro 9-12s basement shot)
    const sDistCull = Math.hypot(this.playerX - this.stalkerX, this.playerZ - this.stalkerZ);
    this.stalkerModel.group.visible =
      introShowBasement ||
      (!isMenuOrIntro &&
        this.activeFloorIdx === BASEMENT_FLOOR_IDX &&
        this.stalkerFloorIdx === BASEMENT_FLOOR_IDX &&
        sDistCull <= 24);

    // Floor 3 scare crow only visible on Floor 3 before finishing its fly-away
    this.crowObj.group.visible =
      !isMenuOrIntro && this.activeFloorIdx === 1 && (!this.crowTriggered || this.crowTimer < 1.8);

    // Frustum + strict 18m Distance Culling on active floor room interiors (zero-GC)
    this.camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);
    const activeFloorY = this.activeFloorIdx === ROOF_FLOOR_IDX ? ROOF_Y : -this.activeFloorIdx * 4.0;

    for (let i = 0; i < this.builtWorld.rooms.length; i++) {
      const r = this.builtWorld.rooms[i];
      if (r.floorIdx !== this.activeFloorIdx || isMenuOrIntro) {
        r.interiorGroup.visible = false;
        continue;
      }
      const inside =
        this.playerX >= r.minX - 0.15 &&
        this.playerX <= r.maxX + 0.15 &&
        this.playerZ >= r.minZ - 0.15 &&
        this.playerZ <= r.maxZ + 0.15;
      if (inside) {
        r.visited = true;
        r.interiorGroup.visible = true;
        continue;
      }
      const d = r.doorId ? this.allDoors.get(r.doorId) : undefined;
      const dist = Math.hypot(this.playerX - r.centerX, this.playerZ - r.centerZ);
      if (!d || !(d.open || Math.abs(d.angle) > 0.04) || dist > 18) {
        r.interiorGroup.visible = false;
        continue;
      }
      _cullSphere.center.set(r.centerX, activeFloorY + 1.6, r.centerZ);
      _cullSphere.radius = 5.2;
      r.interiorGroup.visible = _frustum.intersectsSphere(_cullSphere);
    }

    // Distance/floor culling for remote multiplayer avatars (strict 18m limit)
    this.remoteAvatars.forEach((avatar) => {
      if (isMenuOrIntro) {
        avatar.group.visible = false;
        return;
      }
      const sameFloor = avatar.currentFloorIdx === this.activeFloorIdx;
      const nearStair = inStairwell && Math.abs(avatar.currentFloorIdx - this.activeFloorIdx) <= 1;
      const dist = Math.hypot(this.playerX - avatar.currentX, this.playerZ - avatar.currentZ);
      avatar.group.visible = !avatar.isHiding && (sameFloor || nearStair) && dist <= 18;
    });

    if (isMenuOrIntro) {
      this.room404Group.visible = true;
    } else if (this.activeFloorIdx !== 0) {
      this.room404Group.visible = false;
    } else {
      const inside404 = this.playerX >= -3.65 && this.playerX <= 3.65 && this.playerZ >= -12.8 && this.playerZ <= 4.35;
      this.room404Group.visible = inside404 || this.door404Ref.open || Math.abs(this.door404Ref.angle) > 0.04;
    }

    // Dynamic pitch-dark horror fog & adaptive ambient drone zone!
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (this.mode === 'playing') {
      if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
        if (fog) {
          fog.color.setHex(0x020407);
          fog.density = 0.095;
        }
        this.audio.setZone('courtyard');
      } else if (this.activeFloorIdx === BASEMENT_FLOOR_IDX) {
        if (fog) {
          fog.color.setHex(0x020202);
          fog.density = this.phase3.generator.running ? 0.125 : 0.21;
        }
        this.audio.setZone('basement');
      } else {
        if (fog) {
          fog.color.setHex(0x020304);
          fog.density = 0.18;
        }
        this.audio.setZone('hospital');
      }
    }
  }

  private resetGameplayState(): void {
    this.allDoors.forEach((d) => {
      d.unlocked = d.lockType === 'free';
      d.open = false;
      d.angle = 0;
      d.pivot.rotation.y = 0;
      if (d.pivot2) d.pivot2.rotation.y = 0;
      if (d.planksMesh) d.planksMesh.visible = true;
      this.collisions.setEnabled(d.colliderId, true);
      if (d.ledMat) {
        d.ledMat.color.setHex(0xff4433);
        d.ledMat.emissive.setHex(0xff2211);
      }
    });
    this.allContainers.forEach((c) => {
      c.open = false;
      c.current = 0;
      if (c.kind === 'door') c.target.rotation.y = 0;
      else c.target.position.z = c.baseZ ?? 0;
    });

    // Reset stair_door_3 back to planks->keypad 3849 stage
    const stair3 = this.allDoors.get('stair_door_3');
    if (stair3) {
      stair3.lockType = 'planks';
      stair3.unlocked = false;
      stair3.open = false;
      if (stair3.planksMesh) stair3.planksMesh.visible = true;
    }

    // Reset Phase 5 open running water faucets
    for (const f of this.builtWorld.faucets) {
      f.running = true;
      f.streamMesh.visible = true;
      f.puddleMesh.visible = true;
    }
    this.audio.updateWaterFlow(0);

    // Reset Phase 3 cars, panels, traps, snakes, generator, gate, guard dog, crow, Stalker
    for (const cp of this.phase3.cars) {
      cp.open = false;
      cp.broken = false;
      cp.current = 0;
      cp.unlocked = !cp.requiredItem;
      if (cp.pivot) cp.pivot.rotation.x = 0;
      if (cp.glassMesh) cp.glassMesh.visible = true;
    }
    for (const p of this.phase3.panels) {
      p.open = false;
      p.current = 0;
      p.pivot.rotation.y = 0;
    }
    for (const tr of this.phase3.traps) {
      tr.armed = true;
      tr.sprung = false;
      tr.jawL.rotation.z = 0;
      tr.jawR.rotation.z = 0;
    }
    for (const sn of this.phase3.snakes) {
      sn.x = sn.homeX;
      sn.z = sn.homeZ;
      sn.repelTimer = 0;
      sn.biteCooldown = 0;
      sn.group.visible = true;
      sn.group.position.set(sn.homeX, 0, sn.homeZ);
    }
    const gen = this.phase3.generator;
    gen.hasGear = false;
    gen.hasBattery = false;
    gen.running = false;
    gen.gearVisual.visible = false;
    gen.batVisual.visible = false;
    gen.ledMat.color.setHex(0xff3b2f);
    gen.ledMat.emissive.setHex(0xff2211);
    gen.light.color.setHex(0xff382a);
    gen.light.intensity = 1.8;

    const gt = this.phase3.gate;
    gt.planksRemoved = false;
    gt.chainCut = false;
    gt.elecDisabled = false;
    gt.padlockRemoved = false;
    gt.open = false;
    gt.angle = 0;
    gt.planksMesh.visible = true;
    gt.chainMesh.visible = true;
    gt.padlockMesh.visible = true;
    gt.elecLedMat.color.setHex(0xff3b2f);
    gt.elecLedMat.emissive.setHex(0xff1e10);
    gt.leftPivot.rotation.y = 0;
    gt.rightPivot.rotation.y = 0;
    this.collisions.setEnabled(gt.colliderId, true);

    const dog = this.phase3.guardDog;
    dog.x = dog.homeX;
    dog.z = dog.homeZ;
    dog.distractTimer = 0;
    dog.scaredTimer = 0;
    dog.barkCooldown = 0;
    dog.biteCooldown = 0;
    dog.meatPos = null;
    dog.group.position.set(dog.x, 0, dog.z);

    // Reset single Ghoul strictly inside Basement B1 parking garage
    this.stalkerX = -6.0;
    this.stalkerZ = 5.2;
    this.stalkerFloorIdx = BASEMENT_FLOOR_IDX;
    this.stalkerTargetFloor = BASEMENT_FLOOR_IDX;
    this.stalkerState = 'patrol';
    this.stalkerStunTimer = 0;
    this.dangerLevel = 0;
    this.lastSawPlayerAt = -999;
    this.stalkerModel.group.position.set(this.stalkerX, BASEMENT_Y, this.stalkerZ);
    this.bacteriaCutsceneOnly = false;
    this.bacteriaModel.group.visible = false;
    this.director.reset();
    this.playerVelState.vx = 0;
    this.playerVelState.vz = 0;
    this.hitStopTimer = 0;
    this.shoveShakeTimer = 0;
    this.smartHintPulse = false;
    this.zombieDescentActive = false;
    this.zombieDescentElapsed = 0;
    this.introZombieDescentStarted = false;
    this.introShatterPlayed = false;
    this.introStingPlayed = false;
    resetStatueShatter(this.rooftop);

    this.crowTriggered = false;
    this.crowTimer = 0;
    this.crowObj.group.position.set(8.2, -4.0 + 1.25, 4.9);
    this.crowObj.group.visible = false;

    this.health = 100;
    this.downed = false;
    this.downedLeft = 40;
    this.nearbyReviveId = null;
    this.nearbyReviveName = null;
    this.revivesCount = 0;
    this.doorsUnlockedCount = 0;
    this.pingsSentCount = 0;
    this.emotesUsedCount = 0;
    for (const p of this.activePings) p.mesh.removeFromParent();
    this.activePings.length = 0;
    this.doorDragId = null;
    this.doorPeekActive = false;
    this.isHiding = false;
    this.activeHideId = null;
    this.trappedInId = null;
    this.trapProgress = 0;
    this.weaponCooldown = 0;
    this.screenShake = 0;

    for (const r of this.builtWorld.rooms) r.visited = false;
    this.room404Visited = true;

    this.inventory = Array(MAX_INVENTORY_SLOTS).fill(null);
    this.selectedSlot = 0;
    this.flashlightOn = false;
    this.flashlightBattery = 100;
    this.ensureStarterFlashlight();
    this.uvOn = false;
    this.hunger = 100;
    this.eatingActive = false;
    this.eatingElapsed = 0;
    this.eatingKind = null;
    this.eatingLabel = null;
    this.eatingSlotIdx = -1;
    this.eatingGroup.visible = false;
    this.jumpVy = 0;
    this.jumpOffset = 0;
    this.isJumping = false;
    this.playerBloodSteps = 0;
    this.playerFootprintDist = 0;
    this.stalkerPrintDist = 0;
    this.footprints.clear();
    for (const dm of this.sprayDecals) dm.removeFromParent();
    this.sprayDecals.length = 0;
    this.elevatorFloor = 0;
    this.elevatorTargetFloor = 0;
    this.elevatorMoving = false;
    this.elevatorMoveTimer = 0;
    this.elevatorFueled = false;
    if (this.elevatorFuelGen) {
      this.elevatorFuelGen.ledMat.color.setHex(0xe03228);
      this.elevatorFuelGen.ledMat.emissive.setHex(0xe03228);
    }
    this.polaroidFlashes = 5;
    this.polaroidFlashAlpha = 0;
    this.zombieBlindedTimer = 0;
    this.clownBlindedTimer = 0;
    this.ghostRevealTimer = 0;
    this.lighterOn = false;
    this.lighterFuel = 100;
    this.hasWinterSuit = false;
    this.coldLevel = 0;
    this.bleeding = false;
    this.poisonTimer = 0;
    this.toxicActiveTimer = 0;
    if (this.toxicCloud) this.toxicCloud.group.visible = false;
    for (const b of this.bleedPool) {
      b.active = false;
      b.age = 0;
      b.mesh.visible = false;
    }
    for (const c of this.candles) {
      c.lit = false;
      c.flame.visible = false;
      c.light.intensity = 0;
    }
    for (const mc of this.medCabinets) {
      mc.open = false;
      mc.looted = false;
      mc.doorPivot.rotation.y = 0;
    }
    this.cassetteInserted = false;
    this.frozenDoorProgress = 0;
    this.phoneHeldTimer = 0;
    this.applyElevatorDoorPositions();
    updateElevatorIndicator(this.elevatorStops, 0);
    this.projector.stop();
    this.audio.stopProjectorMusic(false);
    this.blackoutEventTimer = 85;
    for (const fb of this.wingSys.fuseBoxes) {
      fb.powered = fb.floorIdx === 0 && fb.wing === 'east';
      fb.open = false;
      fb.doorPivot.rotation.y = 0;
      fb.ledMat.color.setHex(fb.powered ? 0x38ff8c : 0xff3b30);
      fb.ledMat.emissive.setHex(fb.powered ? 0x1fd16a : 0xff2820);
    }
    for (const fr of this.wingSys.fridges) {
      fr.open = false;
      fr.angle = 0;
      fr.doorPivot.rotation.y = 0;
    }
    for (const r of this.wingSys.radios) {
      r.on = r.id === 'radio_0' || r.id === 'radio_2';
      r.ledMat.color.setHex(r.on ? 0xe84838 : 0x222626);
    }
    this.holdInteractActive = false;
    this.holdProgress = 0;
    this.holdTargetId = null;
    this.crouching = false;
    this.sprinting = false;
    this.stamina = 100;
    this.exhausted = false;
    this.exhaustHeartbeatTimer = 0;
    this.inspectedItemHint = null;
    this.playerFootY = 0;
    this.activeFloorIdx = 0;
    this.playSeconds = 0;

    // Reset Rooftop Boss, Doors, Statue, Zombie & Horror Scares
    this.audio.resetMusicState();
    this.bossOstOn = false;
    this.roofDoorOpened = false;
    this.roofDoorPushProgress = 0;
    this.roofDoorAngle = 0;
    this.rooftop.heavyDoorPivot.rotation.y = 0;
    this.collisions.setEnabled(this.rooftop.heavyDoorColliderId, true);
    this.f4DownGateUnlocked = false;
    this.f4DownGateAngle = 0;
    this.rooftop.downGatePivot.rotation.y = 0;
    this.rooftop.downGateLedMat.color.setHex(0xff3b30);
    this.rooftop.downGateLedMat.emissive.setHex(0xff2211);
    this.collisions.setEnabled(this.rooftop.downGateColliderId, true);

    this.gorillaHp = GORILLA_MAX_HP;
    this.gorillaDead = false;
    this.gorillaKeyDropped = false;
    this.gorillaRoared = false;
    this.gorillaPurplePhase = false;
    this.gorillaLegendaryUsed = false;
    this.gorillaGrabbingPlayer = false;
    this.gorillaGrabTimer = 0;
    this.gorillaThrowActive = false;
    this.gorillaThrowLegendary = false;
    this.gorillaThrowElapsed = 0;
    this.gorillaRecoverTimer = 0;
    this.gorillaModel.furMat.emissive.setHex(0x000000);
    this.gorillaModel.furMat.emissiveIntensity = 0;
    this.gorillaModel.eyeMat.color.setHex(0xff3b1a);
    this.gorillaModel.eyeMat.emissive.setHex(0xff1e00);
    // Gorilla stands in OPEN rooftop arena clearly in front of locked door (x = -9.4)
    this.gorillaX = -6.8;
    this.gorillaZ = 0.2;
    this.gorillaYaw = Math.PI / 2;
    this.gorillaModel.group.visible = true;
    this.gorillaModel.group.position.set(this.gorillaX, ROOF_Y, this.gorillaZ);
    this.gorillaModel.group.rotation.set(0, this.gorillaYaw, 0);

    // Reset Rooftop robot door (RED LED while Gorilla alive) & breakable anime wall
    this.robotDoorUnlocked = false;
    this.robotDoorAngle = 0;
    this.rooftop.robotDoorPivot.rotation.y = 0;
    this.rooftop.robotDoorLedMat.color.setHex(0xff2b2b);
    this.rooftop.robotDoorLedMat.emissive.setHex(0xff1616);
    this.collisions.setEnabled(this.rooftop.robotDoorColliderId, true);
    this.breakableRoofWall?.reset();
    this.persistentBlood?.reset();

    // Reset 3 interactive companion robots
    for (const rb of this.robots) {
      rb.x = rb.homeX;
      rb.z = rb.homeZ;
      rb.floorIdx = rb.homeFloorIdx;
      rb.y = rb.homeFloorIdx === ROOF_FLOOR_IDX ? ROOF_Y : rb.homeFloorIdx === BASEMENT_FLOOR_IDX ? BASEMENT_Y : 0;
      rb.ownerId = null;
      rb.ownerName = null;
      rb.poweredOn = false;
      rb.followPaused = false;
      rb.headingToSpawnRoom = false;
      rb.storage = [];
      rb.hasTape = false;
      rb.tapePlaying = false;
      rb.tapeElapsed = 0;
      rb.ownerBeacon.visible = false;
      rb.group.position.set(rb.x, rb.y, rb.z);
      drawRobotChestScreen(rb, 0);
    }
    this.openRobotStorageId = null;
    this.robotBandageElapsed = 0;
    this.robotBandageActiveId = null;

    this.rooftop.statueGroup.visible = true;
    this.rooftop.statueDebris.visible = false;
    for (const ch of this.rooftop.statueRockChunks) {
      const bp = ch.userData.basePos as THREE.Vector3 | undefined;
      if (bp) ch.position.copy(bp);
      ch.rotation.set(0, 0, 0);
    }
    this.zombieActive = false;
    this.zombieRestMode = false;
    this.zombieCycleTimer = this.zombiePatrolDuration;
    this.zombieX = -14.5;
    this.zombieZ = 7.2;
    this.zombieFloorIdx = ROOF_FLOOR_IDX;
    this.zombieModel.group.visible = false;
    this.zombieKillCutscene = 0;
    this.zombieKillElapsed = 0;
    this.zombieKillCrunchPlayed = false;
    this.zombieKillAlpha = 0;
    this.timeScale = 1.0;
    this.slowMoTimer = 0;
    this.camShake.reset();
    this.batOverlayAlpha = 0;
    this.knockdownAlpha = 0;

    for (const gh of this.ghosts) {
      gh.x = gh.homeX;
      gh.z = gh.homeZ;
      gh.hostile = false;
      gh.cooldown = 0;
      gh.activeTimer = 0;
      gh.model.shroudMat.color.setHex(0xc8e4ee);
      gh.model.group.visible = false;
    }
    for (const wc of this.hauntedWheelchairs) {
      wc.state = 'idle';
      wc.x = wc.startX;
      wc.z = wc.startZ;
      wc.group.position.set(wc.startX, -wc.floorIdx * 4.0, wc.startZ);
      wc.group.visible = true;
    }
    for (const bs of this.batSwarms) {
      bs.active = false;
      bs.triggered = false;
      bs.elapsed = 0;
      bs.mesh.visible = false;
    }
    for (const tw of this.tripwires) {
      tw.armed = true;
      tw.wireMesh.visible = true;
    }
    for (const rf of this.rottenFloors) {
      rf.collapsed = false;
      rf.plankMesh.visible = true;
      rf.holeMesh.visible = false;
    }
    for (const hm of this.hauntedMirrors) {
      hm.scared = false;
      (hm.faceOverlay.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    this.barricadedDoors.clear();
    this.barricadeVisuals.forEach((v) => { v.visible = false; });
    this.mimicActive = false;
    this.mimicShadow.group.visible = false;
    this.mimicCooldown = 36;
    this.redFlashlightOn = false;
    this.breathHold = 100;
    this.breathActive = false;
    this.watchHeld = false;
    this.watchRaise = 0;

    for (const ent of this.worldItems) {
      if (ent.uid === 'key_roof_boss_drop' || ent.uid.includes('_drop_')) {
        ent.mesh.removeFromParent();
        continue;
      }
      ent.origParent.add(ent.mesh);
      ent.floorIdx = ent.origFloorIdx;
      ent.mesh.position.copy(ent.origLocalPos);
      ent.mesh.rotation.set(0, ent.origRotY, 0);
      ent.mesh.visible = true;
      ent.picked = false;
      ent.falling = false;
      ent.vy = 0;
      ent.groundY = -ent.origFloorIdx * 4.0 + 0.015;
    }
    for (let i = this.worldItems.length - 1; i >= 0; i--) {
      const uid = this.worldItems[i].uid;
      if (uid === 'key_roof_boss_drop' || uid.includes('_drop_')) {
        this.worldItems.splice(i, 1);
      }
    }
    for (let i = this.interactables.length - 1; i >= 0; i--) {
      if (this.interactables[i].id.includes('_drop_')) {
        this.interactables.splice(i, 1);
      }
    }
    this.updateCulling();
  }

  // === PUBLIC API ===
  setLanguage(lang: 'ar' | 'en'): void {
    this.introLanguage = lang;
  }

  /**
   * Smart pre-warming pass: compiles shaders, runs a culling pass, and warms audio buffers
   * behind the 2-3s loading overlay to eliminate intro/awakening stutter.
   */
  async warmUpScene(): Promise<void> {
    this.updateCulling();
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
        this.renderer.render(this.scene, this.camera);
      } catch {
        // Ignore shader precompile warnings on constrained devices
      }
    }
    await this.audio.warmUpBuffers();
  }

  triggerQuickTurn(): void {
    if (this.mode !== 'playing' || this.paused) return;
    this.targetYaw += Math.PI;
    this.audio.playUiTick();
  }

  private clearIntroFallbackTimers(): void {
    if (this.introBlackoutTimerId !== null) {
      window.clearTimeout(this.introBlackoutTimerId);
      this.introBlackoutTimerId = null;
    }
    if (this.introCompleteTimerId !== null) {
      window.clearTimeout(this.introCompleteTimerId);
      this.introCompleteTimerId = null;
    }
  }

  startIntroCutscene(): void {
    this.clearIntroFallbackTimers();
    this.resetGameplayState();
    this.mode = 'intro';
    this.introElapsed = 0;
    this.introCrossFade = 0;
    this.introShatterPlayed = false;
    this.introStingPlayed = false;
    this.timeScale = 1.0;
    this.slowMoTimer = 0;
    this.dayCount = 1;
    this.respawnText = null;
    this.deathCause = null;
    this.deathMessage = null;
    this.spawnGraceTimer = 14;
    if (this.respawnTimerId !== null) {
      window.clearTimeout(this.respawnTimerId);
      this.respawnTimerId = null;
    }
    this.blackoutAlpha = 0;
    this.hudReady = false;
    this.paused = false;
    this.introBoostHemi.intensity = 1.05;
    this.introBoostDir.intensity = 1.15;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.setHex(0x09131c);
      fog.density = 0.014;
    }
    this.exterior.group.visible = true;
    this.updateCulling();

    // Guarantee 4: Intro timeline is driven strictly by Master DeltaTime Accumulator in loop()!
    // Audio plays alongside it without controlling cutscene timing.
    void this.audio
      .startIntroSequence(
        () => {},
        () => {},
        () => {},
      )
      .catch(() => {});
    this.emitHud();
  }

  skipIntro(): void {
    if (this.mode !== 'intro') return;
    this.clearIntroFallbackTimers();
    this.audio.stopIntroSequence();
    this.timeScale = 1.0;
    this.slowMoTimer = 0;
    this.introCrossFade = 0;
    this.beginAwakening();
  }

  private beginAwakening(isRespawn = false): void {
    if (!isRespawn && this.mode !== 'intro') return;
    this.clearIntroFallbackTimers();
    this.mode = 'awakening';
    this.awakeningTime = 0;
    this.awakeningGaspPlayed = false;
    this.yawnPlayed = false;
    this.hudReady = false;
    this.blackoutAlpha = 0;
    this.introCrossFade = 0;
    this.timeScale = 1.0;
    this.slowMoTimer = 0;
    this.respawnText = null;
    this.deathCause = null;
    this.deathMessage = null;
    this.downed = false;
    this.downedLeft = 40;
    this.spawnGraceTimer = 14;
    this.activeFloorIdx = 0;
    this.playerFootY = 0;
    this.introBoostHemi.intensity = 0;
    this.introBoostDir.intensity = 0;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.setHex(0x020304);
      fog.density = 0.19;
    }
    this.audio.setZone('hospital');
    this.audio.startAmbience(false);
    // Start continuous seamless looping BGM soundtrack when waking up
    void this.audio.startGameplayBGM();
    this.audio.playSheetRustle();
    // Pre-warm shaders before player control starts to eliminate transition stutter
    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // ignore compile warnings
      }
    }
    this.ensureStarterFlashlight();
    this.callbacks.onIntroFinished();
    this.updateCulling();
    this.emitHud();
  }

  private ensureStarterFlashlight(): void {
    if (!this.hasItemKind('flashlight')) {
      const starter: InventoryItem = {
        uid: 'starter_flashlight',
        kind: 'flashlight',
        nameAr: 'كشاف يدوي',
        nameEn: 'Flashlight',
        quantity: 1,
        uses: 100,
        maxUses: 100,
      };
      const emptyIdx = this.inventory.findIndex((x) => x === null);
      const slot = emptyIdx >= 0 ? emptyIdx : 0;
      this.inventory[slot] = starter;
      this.selectedSlot = slot;
    }
    this.flashlightBattery = Math.max(this.flashlightBattery, 100);
    // Remove duplicate floor cabinet flashlight pickup to keep world clean
    const dup = this.worldItems.find((w) => w.uid === 'flashlight_1');
    if (dup) {
      dup.picked = true;
      dup.mesh.visible = false;
    }
  }

  setMode(mode: ScreenMode): void {
    this.mode = mode;
    if (mode === 'menu') {
      this.clearIntroFallbackTimers();
      if (this.respawnTimerId !== null) {
        window.clearTimeout(this.respawnTimerId);
        this.respawnTimerId = null;
      }
      this.respawnText = null;
      this.audio.stopIntroSequence();
      this.audio.stopGameplayBGM();
      this.audio.stopAmbience();
      this.audio.startAmbience(true);
      this.introBoostHemi.intensity = 0;
      this.introBoostDir.intensity = 0;
      this.blackoutAlpha = 0;
      this.hudReady = false;
      this.paused = false;
      this.activeFloorIdx = 0;
      this.playerFootY = 0;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      const fog = this.scene.fog as THREE.FogExp2 | null;
      if (fog) {
        fog.color.setHex(0x020304);
        fog.density = 0.16;
      }
      this.updateCulling();
    }
  }

  setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
    if (mode !== 'keyboard' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keysHeld.clear();
      this.joystickX = 0;
      this.joystickY = 0;
      this.sprintHeld = false;
      this.dragLooking = false;
      this.holdInteractActive = false;
      this.holdProgress = 0;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  skipAwakening(): void {
    if (this.mode !== 'awakening') return;
    this.finishAwakening();
  }

  private finishAwakening(): void {
    this.clearIntroFallbackTimers();
    this.blackoutAlpha = 0;
    this.mode = 'playing';
    this.hudReady = true;
    const sb = START_BEDS[(this.localSlot - 1) % START_BEDS.length];
    this.playerX = sb.standX;
    this.playerZ = sb.standZ;
    this.playerFootY = 0;
    this.activeFloorIdx = 0;
    this.eyeOffsetY = STAND_EYE_HEIGHT;
    this.yaw = sb.yaw;
    this.pitch = -0.04;
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
    this.callbacks.onAwakeningDone();
    this.updateCulling();
    this.emitHud();
  }

  setSensitivity(sens: number): void {
    this.sensitivity = sens;
  }

  setMoveKeyBindings(bindings: MoveKeyBindings): void {
    this.moveKeyBindings = { ...bindings };
  }

  setLowEndMode(enabled: boolean): void {
    this.lowEndMode = enabled;
    if (this.lowEndHemiLight) {
      this.lowEndHemiLight.intensity = enabled ? 0.55 : 0.0;
    }
    if (enabled) {
      this.renderer.shadowMap.enabled = false;
      if (this.characterShadowLight) {
        this.characterShadowLight.castShadow = false;
        this.characterShadowLight.intensity = 0.0;
      }
      this.basePixelRatio = 0.72;
      this.renderer.setPixelRatio(this.basePixelRatio);
    }
  }

  private applyCharacterShadowFlag(enabled: boolean): void {
    this.renderer.shadowMap.enabled = enabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.characterShadowLight) {
      this.characterShadowLight.castShadow = enabled;
      this.characterShadowLight.intensity = enabled ? 0.45 : 0.0;
    }
    // Cast shadows strictly on characters & bosses only (never heavy walls/furniture!)
    this.remoteAvatars.forEach((av) => {
      av.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.castShadow = enabled;
      });
    });
    this.gorillaModel.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.castShadow = enabled;
    });
    this.zombieModel.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.castShadow = enabled;
    });
    this.flashlight.castShadow = false;
  }

  setGraphics(quality: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.basePixelRatio = 1;
      this.renderer.setPixelRatio(1);
      return;
    }
    const base = Math.min(window.devicePixelRatio || 1, 1.5);
    if (this.lowEndMode || quality === 'low') {
      this.basePixelRatio = this.lowEndMode ? 0.72 : 0.85;
      this.applyCharacterShadowFlag(false);
      if (this.lowEndHemiLight) this.lowEndHemiLight.intensity = this.lowEndMode ? 0.55 : 0.22;
    } else if (quality === 'high') {
      this.basePixelRatio = Math.min(base, 1.25);
      this.applyCharacterShadowFlag(true);
      if (this.lowEndHemiLight) this.lowEndHemiLight.intensity = 0.0;
    } else {
      this.basePixelRatio = 1.0;
      this.applyCharacterShadowFlag(false);
      if (this.lowEndHemiLight) this.lowEndHemiLight.intensity = 0.0;
    }
    this.renderer.setPixelRatio(this.basePixelRatio * this.smartScaleFactor);
  }

  setPhysicsLevel(level: PhysicsQualityLevel): void {
    this.physicsLevel = level;
    this.combatFX?.setPhysicsLevel(level);
    this.breakableRoofWall?.setPhysicsLevel(level);
    this.persistentBlood?.setPhysicsLevel(level);
    const preset = PHYSICS_PRESETS[level];
    if (!this.isSoftwareGl && !this.lowEndMode) {
      this.applyCharacterShadowFlag(preset.heavyShadows && !this.fpsReliefActive);
    }
    this.emitHud();
  }

  /**
   * Smart Performance Mode & Target FPS selector (30 / 60 / 90 / 120 / 144 FPS).
   * Uncapped frame pacing for 144Hz desktop monitors; adaptive scaling for weaker devices.
   */
  setPerformanceProfile(fps: TargetFps, smartPerf: boolean): void {
    this.targetFps = fps;
    this.smartPerformance = smartPerf;
    this.smartScaleFactor = 1.0;
    if (this.isSoftwareGl) {
      this.basePixelRatio = 1;
      this.renderer.setPixelRatio(1);
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (this.lowEndMode) {
      this.basePixelRatio = 0.72;
      this.applyCharacterShadowFlag(false);
    } else if (fps <= 60) {
      this.basePixelRatio = 1.0;
    } else if (fps === 90) {
      this.basePixelRatio = Math.min(dpr, 1.15);
    } else {
      this.basePixelRatio = Math.min(dpr, 1.25);
    }
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.flashlight.castShadow = false;
  }

  triggerResize(): void {
    this.handleResize();
  }

  // === MULTIPLAYER API (PeerJS P2P Real-Time Sync + Drop-in + Revive + Emotes + Ping) ===
  setWorldEventEmitter(fn: ((ev: WorldSyncEvent) => void) | null): void {
    this.worldEventEmitter = fn;
  }

  setMultiplayerContext(active: boolean, slot: number, selfId: string, name: string, color: string): void {
    this.isMultiplayerSession = active;
    this.localSlot = Math.max(1, Math.min(5, slot || 1));
    this.localPlayerId = selfId;
    this.localPlayerName = name || `لاعب ${this.localSlot}`;
    this.localPlayerColor = color || '#4ad0b2';
  }

  startDropInAtBed(slot: number, restored?: PersistedPlayerState): void {
    this.clearIntroFallbackTimers();
    this.audio.stopIntroSequence();
    this.localSlot = Math.max(1, Math.min(5, restored?.slot || slot || 2));
    this.isMultiplayerSession = true;
    this.mode = 'awakening';
    this.awakeningTime = this.awakeningDuration - 4.0;
    this.yawnPlayed = true;
    this.blackoutAlpha = 0;
    this.hudReady = false;
    this.downed = false;
    this.downedLeft = 40;
    this.spawnGraceTimer = 14;
    if (restored) {
      this.mpDeaths = restored.deaths ?? 0;
      this.banished = Boolean(restored.banished);
      if (Array.isArray(restored.inventory) && restored.inventory.length === MAX_INVENTORY_SLOTS) {
        this.inventory = restored.inventory.map((it) => (it ? { ...it } : null));
      }
      if (restored.pose) {
        this.playerX = restored.pose.x;
        this.playerFootY = restored.pose.y;
        this.playerZ = restored.pose.z;
        this.yaw = restored.pose.yaw;
        this.pitch = restored.pose.pitch;
        this.activeFloorIdx = restored.pose.floorIdx;
        this.awakeningTime = this.awakeningDuration;
        this.mode = 'playing';
        this.hudReady = true;
      } else {
        const bed = START_BEDS[(this.localSlot - 1) % START_BEDS.length];
        this.playerX = bed.standX;
        this.playerZ = bed.standZ;
        this.yaw = bed.yaw;
        this.activeFloorIdx = 0;
        this.playerFootY = 0;
      }
    } else {
      const bed = START_BEDS[(this.localSlot - 1) % START_BEDS.length];
      this.playerX = bed.standX;
      this.playerZ = bed.standZ;
      this.yaw = bed.yaw;
      this.activeFloorIdx = 0;
      this.playerFootY = 0;
    }
    this.introBoostHemi.intensity = 0;
    this.introBoostDir.intensity = 0;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.setHex(0x020304);
      fog.density = 0.19;
    }
    void this.audio.startGameplayBGM();
    this.audio.playSheetRustle();
    this.callbacks.onIntroFinished();
    this.updateCulling();
    this.emitHud();
  }

  getLocalSnapshotForSave(): {
    inventory: (InventoryItem | null)[];
    deaths: number;
    banished: boolean;
    pose: { x: number; y: number; z: number; yaw: number; pitch: number; floorIdx: number };
  } {
    return {
      inventory: this.inventory.map((it) => (it ? { ...it } : null)),
      deaths: this.mpDeaths,
      banished: this.banished,
      pose: {
        x: Number(this.playerX.toFixed(3)),
        y: Number(this.playerFootY.toFixed(3)),
        z: Number(this.playerZ.toFixed(3)),
        yaw: Number(this.yaw.toFixed(3)),
        pitch: Number(this.pitch.toFixed(3)),
        floorIdx: this.activeFloorIdx,
      },
    };
  }

  setLocalMicMode(mode: MicMode): void {
    this.micMode = mode;
    this.emitHud();
  }

  private countBloodBags(): number {
    let total = 0;
    for (const s of this.inventory) {
      if (s && s.kind === 'blood_bag') total += s.quantity ?? 1;
    }
    return total;
  }

  private consumeBloodBag(): boolean {
    const idx = this.inventory.findIndex((s) => s?.kind === 'blood_bag');
    if (idx === -1) return false;
    this.consumeOneAtSlot(idx);
    return true;
  }

  setReviveHold(active: boolean): void {
    if (!active) {
      this.reviveHoldActive = false;
      this.reviveHoldElapsed = 0;
      this.emitHud();
      return;
    }
    if (!this.nearbyReviveId || this.mode !== 'playing' || this.paused) return;
    if (this.countBloodBags() < 1) {
      this.audio.playLockedRattle();
      this.callbacks.onTransientMessage(
        'need_item',
        this.introLanguage === 'ar' ? 'كيس دم' : 'Blood Bag',
      );
      return;
    }
    this.reviveHoldActive = true;
    this.reviveTickAccum = 0;
    this.emitHud();
  }

  toggleCarryTeammate(): void {
    if (this.mode !== 'playing' || this.paused || this.downed) return;
    if (this.carryingTeammateId) {
      this.emitWorldEvent({ kind: 'carry', carrierId: this.localPlayerId, targetId: null });
      this.carryingTeammateId = null;
      this.audio.playUiTick();
      this.emitHud();
      return;
    }
    const targetId = this.nearbyCarryId || this.nearbyReviveId;
    if (!targetId) return;
    this.carryingTeammateId = targetId;
    this.emitWorldEvent({ kind: 'carry', carrierId: this.localPlayerId, targetId });
    this.audio.playUiTick();
    this.emitHud();
  }

  triggerShoulderBoost(): void {
    if (this.mode !== 'playing' || this.paused || !this.nearbyBoostId) return;
    this.emitWorldEvent({ kind: 'boost', boosterId: this.localPlayerId, targetId: this.nearbyBoostId, active: true });
    this.audio.playUiTick();
    this.emitHud();
  }

  triggerShoveFriend(): void {
    if (this.mode !== 'playing' || this.paused || !this.nearbyShoveId || this.shoveCooldown > 0) return;
    this.shoveCooldown = 1.6;
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.audio.playShoveThud();
    // Immediately show 0.25s crimson body flash & 1.0s red overhead name badge on victim
    this.remoteAvatars.get(this.nearbyShoveId)?.triggerHitFlash();
    this.emitWorldEvent({
      kind: 'shove',
      targetId: this.nearbyShoveId,
      dirX: Number(_forward.x.toFixed(3)),
      dirZ: Number(_forward.z.toFixed(3)),
    });
    this.emitHud();
  }

  triggerThrowArcItem(): void {
    if (this.mode !== 'playing' || this.paused || this.downed) return;
    const item = this.inventory[this.selectedSlot];
    if (!item || item.kind === 'recall_device') return;
    const clone: InventoryItem = { ...item, quantity: 1 };
    this.consumeOneAtSlot(this.selectedSlot);
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const startX = this.playerX + _forward.x * 0.45;
    const startY = this.playerFootY + 1.38;
    const startZ = this.playerZ + _forward.z * 0.45;
    const speed = 7.2;
    const vx = _forward.x * speed;
    const vz = _forward.z * speed;
    const vy = 3.8 + Math.max(0, -this.pitch) * 2.2;
    this.spawnArcThrowProjectile(clone, startX, startY, startZ, vx, vy, vz, this.activeFloorIdx);
    this.emitWorldEvent({
      kind: 'throw_arc',
      item: clone,
      startX,
      startY,
      startZ,
      vx,
      vy,
      vz,
      floorIdx: this.activeFloorIdx,
    });
    this.audio.playUiTick();
    this.emitHud();
  }

  private spawnArcThrowProjectile(
    item: InventoryItem,
    startX: number,
    startY: number,
    startZ: number,
    vx: number,
    vy: number,
    vz: number,
    floorIdx: number,
  ): void {
    const mesh = createPhase2ItemMesh(item.kind, this.palette);
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);
    this.thrownArcItems.push({ item, mesh, x: startX, y: startY, z: startZ, vx, vy, vz, floorIdx, age: 0 });
  }

  safeBoxDeposit(): void {
    if (!this.openSafeBoxId) return;
    const list = this.safeBoxContents.get(this.openSafeBoxId) ?? [];
    if (list.length >= 6) return;
    const item = this.inventory[this.selectedSlot];
    if (!item || item.kind === 'recall_device') return;
    const deposited: InventoryItem = { ...item, quantity: 1 };
    this.consumeOneAtSlot(this.selectedSlot);
    list.push(deposited);
    this.safeBoxContents.set(this.openSafeBoxId, list);
    this.audio.playItemPickup();
    this.emitWorldEvent({ kind: 'safe_box', boxId: this.openSafeBoxId, items: [...list] });
    this.emitHud();
  }

  safeBoxWithdraw(idx: number): void {
    if (!this.openSafeBoxId) return;
    const list = this.safeBoxContents.get(this.openSafeBoxId) ?? [];
    const item = list[idx];
    if (!item) return;
    const freeSlot = this.inventory.findIndex((s) => s === null);
    if (freeSlot === -1) {
      this.callbacks.onTransientMessage('inv_full');
      return;
    }
    list.splice(idx, 1);
    this.inventory[freeSlot] = item;
    this.selectedSlot = freeSlot;
    this.safeBoxContents.set(this.openSafeBoxId, list);
    this.audio.playItemPickup();
    this.emitWorldEvent({ kind: 'safe_box', boxId: this.openSafeBoxId, items: [...list] });
    this.emitHud();
  }

  closeSafeBox(): void {
    this.openSafeBoxId = null;
    this.emitHud();
  }

  toggleIntercomBroadcast(on?: boolean): void {
    const next = on ?? !this.intercomActive;
    this.intercomActive = next;
    for (const ic of this.builtWorld.intercomMics) {
      ic.ledMat.emissiveIntensity = next ? 2.2 : 0.25;
    }
    this.audio.playIntercomChime(next);
    this.emitWorldEvent({ kind: 'intercom', senderId: this.localPlayerId, active: next });
    this.emitHud();
  }

  triggerEmote(emote: EmoteKind): void {
    if (this.mode !== 'playing' || this.paused) return;
    this.emotesUsedCount += 1;
    this.audio.playEmoteSound(emote);
    if (this.localPlayerId) {
      this.emitWorldEvent({ kind: 'emote', playerId: this.localPlayerId, emote });
    }
    this.emitHud();
  }

  triggerQuickPing(): void {
    if (this.mode !== 'playing' || this.paused) return;
    this.pingsSentCount += 1;
    _raycaster.setFromCamera(_centerNDC, this.camera);
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    let px = this.camera.position.x + dir.x * 6.5;
    let py = Math.max(0.25, this.camera.position.y + dir.y * 6.5);
    let pz = this.camera.position.z + dir.z * 6.5;
    let category: PingCategory = 'here';

    if (this.activePrompt) {
      if (this.activePrompt.kind === 'pickup_item') category = 'key';
    }
    if (this.dangerLevel > 0.35 && this.stalkerFloorIdx === this.activeFloorIdx) {
      const sd = Math.hypot(this.playerX - this.stalkerX, this.playerZ - this.stalkerZ);
      if (sd < 12) {
        px = this.stalkerX;
        py = -this.stalkerFloorIdx * 4.0 + 1.8;
        pz = this.stalkerZ;
        category = 'danger';
      }
    }
    const pingId = `ping_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.spawnPingBeacon(pingId, px, py, pz, this.activeFloorIdx, category, this.localPlayerColor, this.localPlayerName);
    this.emitWorldEvent({
      kind: 'ping',
      id: pingId,
      x: Number(px.toFixed(2)),
      y: Number(py.toFixed(2)),
      z: Number(pz.toFixed(2)),
      floorIdx: this.activeFloorIdx,
      category,
      color: this.localPlayerColor,
      senderName: this.localPlayerName,
    });
    this.emitHud();
  }

  private spawnPingBeacon(
    id: string,
    x: number,
    y: number,
    z: number,
    floorIdx: number,
    category: PingCategory,
    color: string,
    senderName: string,
  ): void {
    const colHex = category === 'danger' ? 0xff4b42 : category === 'key' ? 0xfacc15 : new THREE.Color(color).getHex();
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.9, depthTest: false }),
    );
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.activePings.push({ id, x, y, z, floorIdx, category, color, senderName, timeLeft: 8.5, mesh });
    if (this.activePings.length > 6) {
      const old = this.activePings.shift();
      old?.mesh.removeFromParent();
    }
  }

  triggerReviveNearby(): void {
    if (!this.nearbyReviveId || this.mode !== 'playing' || this.paused) return;
    if (!this.consumeBloodBag()) {
      this.audio.playLockedRattle();
      this.callbacks.onTransientMessage(
        'need_item',
        this.introLanguage === 'ar' ? 'كيس دم' : 'Blood Bag',
      );
      return;
    }
    this.revivesCount += 1;
    this.reviveHoldActive = false;
    this.reviveHoldElapsed = 0;
    this.audio.playReviveComplete();
    this.emitWorldEvent({ kind: 'revive', targetId: this.nearbyReviveId });
    this.nearbyReviveId = null;
    this.nearbyReviveName = null;
    this.emitHud();
  }

  getRemotePlayerDistances(): Map<string, number> {
    const out = new Map<string, number>();
    this.remoteAvatars.forEach((av, id) => {
      const dy = (av.currentFloorIdx - this.activeFloorIdx) * 4.0;
      const d = Math.hypot(av.currentX - this.playerX, av.currentZ - this.playerZ, dy);
      out.set(id, d);
    });
    return out;
  }

  private emitWorldEvent(ev: WorldSyncEvent): void {
    if (this.isApplyingRemote || !this.worldEventEmitter) return;
    this.worldEventEmitter(ev);
  }

  getLocalPlayerPose(): Omit<PlayerPosePayload, 'id' | 'slot' | 'name' | 'color'> {
    return {
      x: Number(this.playerX.toFixed(3)),
      y: Number(this.playerFootY.toFixed(3)),
      z: Number(this.playerZ.toFixed(3)),
      yaw: Number(this.yaw.toFixed(3)),
      pitch: Number(this.pitch.toFixed(3)),
      floorIdx: this.activeFloorIdx,
      crouching: this.crouching,
      flashlightOn: this.flashlightOn,
      hiding: this.isHiding,
      downed: this.downed,
      downedLeft: Math.ceil(this.downedLeft),
      carriedById: this.carriedById,
      ridingGurneyId: this.ridingGurneyId,
      boosted: this.boostedActive,
      carryingRecallDevice: this.hasRecallDevice,
      banished: this.banished,
    };
  }

  applyRemotePlayers(poses: PlayerPosePayload[]): void {
    const aliveIds = new Set<string>();
    for (const pose of poses) {
      aliveIds.add(pose.id);
      let avatar = this.remoteAvatars.get(pose.id);
      if (!avatar) {
        avatar = new RemoteSurvivorAvatar(pose.id, pose.name, pose.color);
        this.scene.add(avatar.group);
        this.remoteAvatars.set(pose.id, avatar);
        avatar.applyPose(pose, true);
      } else {
        avatar.applyPose(pose, false);
      }
    }
    this.remoteAvatars.forEach((avatar, id) => {
      if (!aliveIds.has(id)) {
        avatar.dispose();
        this.remoteAvatars.delete(id);
        // If owner disconnected, release their companion robot so a new player can claim it!
        for (const rb of this.robots) {
          if (rb.ownerId === id) {
            rb.ownerId = null;
            rb.ownerName = null;
            rb.poweredOn = false;
            rb.followPaused = false;
            rb.headingToSpawnRoom = false;
            rb.ownerBeacon.visible = false;
            drawRobotChestScreen(rb, this.elapsed);
          }
        }
      }
    });
  }

  clearRemotePlayers(): void {
    this.remoteAvatars.forEach((avatar) => avatar.dispose());
    this.remoteAvatars.clear();
  }

  applyRemoteWorldEvent(ev: WorldSyncEvent): void {
    this.isApplyingRemote = true;
    try {
      if (ev.kind === 'door') {
        const d = this.allDoors.get(ev.doorId);
        if (d) {
          if (ev.planksRemoved && d.planksMesh) d.planksMesh.visible = false;
          if (ev.lockType) d.lockType = ev.lockType as DoorRecord['lockType'];
          d.unlocked = ev.unlocked;
          d.open = ev.open;
          this.collisions.setEnabled(d.colliderId, !d.open);
          if (ev.unlocked && d.ledMat) {
            d.ledMat.color.setHex(0x38ff8c);
            d.ledMat.emissive.setHex(0x1fd16a);
          }
          this.updateCulling();
        }
      } else if (ev.kind === 'robot_door_unlock') {
        if (!this.robotDoorUnlocked) {
          this.robotDoorUnlocked = true;
          this.collisions.setEnabled(this.rooftop.robotDoorColliderId, false);
          this.rooftop.robotDoorLedMat.color.setHex(0x38ff8c);
          this.rooftop.robotDoorLedMat.emissive.setHex(0x18e06c);
        }
      } else if (ev.kind === 'container') {
        const c = this.allContainers.get(ev.containerId);
        if (c) c.open = ev.open;
      } else if (ev.kind === 'item_pickup') {
        const ent = this.worldItems.find((w) => w.uid === ev.uid);
        if (ent && !ent.picked) {
          ent.picked = true;
          ent.falling = false;
          ent.mesh.visible = false;
        }
      } else if (ev.kind === 'panel') {
        const pnl = this.phase3.panels.find((p) => p.id === ev.panelId);
        if (pnl) pnl.open = ev.open;
      } else if (ev.kind === 'car') {
        const cp = this.phase3.cars.find((c) => c.id === ev.partId);
        if (cp) {
          cp.unlocked = ev.unlocked;
          cp.open = ev.open;
          cp.broken = ev.broken;
          if (cp.broken && cp.glassMesh) cp.glassMesh.visible = false;
        }
      } else if (ev.kind === 'generator') {
        const gen = this.phase3.generator;
        gen.hasGear = ev.hasGear;
        gen.hasBattery = ev.hasBattery;
        gen.gearVisual.visible = ev.hasGear;
        gen.batVisual.visible = ev.hasBattery;
        if (ev.running && !gen.running) {
          gen.running = true;
          gen.ledMat.color.setHex(0x38ff8c);
          gen.ledMat.emissive.setHex(0x1fd16a);
          gen.light.color.setHex(0x64f0a8);
          gen.light.intensity = 2.0;
          this.phase3.gate.elecLedMat.color.setHex(0x38ff8c);
          this.phase3.gate.elecLedMat.emissive.setHex(0x1fd16a);
          this.updateCulling();
        }
      } else if (ev.kind === 'gate') {
        const g = this.phase3.gate;
        g.planksRemoved = ev.planksRemoved;
        g.chainCut = ev.chainCut;
        g.elecDisabled = ev.elecDisabled;
        g.padlockRemoved = ev.padlockRemoved;
        g.open = ev.open;
        g.planksMesh.visible = !ev.planksRemoved;
        g.chainMesh.visible = !ev.chainCut;
        g.padlockMesh.visible = !ev.padlockRemoved;
        if (ev.open) this.collisions.setEnabled(g.colliderId, false);
      } else if (ev.kind === 'faucet') {
        const f = this.builtWorld.faucets.find((x: RunningFaucetRecord) => x.id === ev.faucetId);
        if (f) {
          f.running = ev.running;
          f.streamMesh.visible = ev.running;
        }
      } else if (ev.kind === 'fuse_box') {
        const fb = this.wingSys.fuseBoxes.find((x) => x.id === ev.boxId);
        if (fb) {
          fb.powered = ev.powered;
          fb.ledMat.color.setHex(ev.powered ? 0x38ff8c : 0xff3b30);
          fb.ledMat.emissive.setHex(ev.powered ? 0x1fd16a : 0xff2820);
        }
      } else if (ev.kind === 'fridge') {
        const fr = this.wingSys.fridges.find((x) => x.id === ev.fridgeId);
        if (fr) fr.open = ev.open;
      } else if (ev.kind === 'revive') {
        if (ev.targetId === this.localPlayerId && this.downed) {
          this.downed = false;
          this.downedLeft = 40;
          this.carriedById = null;
          this.health = 60;
          this.audio.playReviveComplete();
        }
      } else if (ev.kind === 'carry') {
        if (ev.targetId === this.localPlayerId) {
          this.carriedById = ev.carrierId;
        } else if (this.carriedById === ev.carrierId && ev.targetId === null) {
          this.carriedById = null;
        }
      } else if (ev.kind === 'gurney_state') {
        const gr = this.builtWorld.gurneys.find((x: GurneyRecord) => x.id === ev.gurneyId);
        if (gr) {
          gr.x = ev.x;
          gr.z = ev.z;
          gr.rotY = ev.rotY;
          gr.corpseThrown = ev.corpseThrown;
          gr.corpseMesh.visible = !ev.corpseThrown;
          gr.riderId = ev.riderId;
          gr.group.position.set(ev.x, 0, ev.z);
          gr.group.rotation.y = ev.rotY;
        }
      } else if (ev.kind === 'blood_respawn') {
        for (const uid of ev.uids) {
          const ent = this.worldItems.find((w) => w.uid === uid);
          if (ent) {
            ent.picked = false;
            ent.mesh.visible = true;
          }
        }
      } else if (ev.kind === 'recall_part') {
        this.recallPartsSet.add(ev.uid);
        if (this.recallPartsSet.size >= 8 && !this.hasRecallDevice) {
          this.callbacks.onTransientMessage(
            'picked',
            this.introLanguage === 'ar' ? 'اكتمل جهاز الاستدعاء (8/8)!' : 'Recall Device Assembled (8/8)!',
          );
        }
      } else if (ev.kind === 'recall_complete') {
        this.recallPartsSet.clear();
        if (ev.carrierId === this.localPlayerId) this.hasRecallDevice = true;
      } else if (ev.kind === 'recall_revive') {
        if (ev.targetSlot === this.localSlot && this.banished) {
          this.banished = false;
          this.mpDeaths = 0;
          const bed = START_BEDS[(this.localSlot - 1) % START_BEDS.length];
          this.playerX = bed.standX;
          this.playerZ = bed.standZ;
          this.playerFootY = 0;
          this.activeFloorIdx = 0;
          this.health = 100;
          this.audio.playRecallActivate();
          this.emitHud();
        }
      } else if (ev.kind === 'shove') {
        // Third-party viewers see victim body flash red (0.25s) & name badge red (1.0s)
        this.remoteAvatars.get(ev.targetId)?.triggerHitFlash();
        if (ev.targetId === this.localPlayerId && !this.downed && !this.banished) {
          this.health = Math.max(5, this.health - 5); // 0.5 / 10 health damage
          this.shoveShakeTimer = PHYSICS_CONFIG.FRIEND_SHOVE_SHAKE_SEC;
          this.camShake.setMin(0.45 * PHYSICS_PRESETS[this.physicsLevel].shakeMult);
          this.shoveFlashAlpha = 0.42;
          // Pure horizontal XZ impulse = 4.2, Vertical Impulse = 0 (NEVER launches to ceiling!)
          const imp = computeFriendlyShoveImpulse(ev.dirX, ev.dirZ);
          this.shoveVelX = imp.ix;
          this.shoveVelZ = imp.iz;
          this.audio.playShoveThud();
          this.audio.playPlayerPainGrunt(false);
          this.emitHud();
        }
      } else if (ev.kind === 'boost') {
        if (ev.targetId === this.localPlayerId) {
          this.boostedActive = ev.active;
          this.boostedTimer = ev.active ? 8.0 : 0;
          this.emitHud();
        }
      } else if (ev.kind === 'throw_arc') {
        this.spawnArcThrowProjectile(ev.item, ev.startX, ev.startY, ev.startZ, ev.vx, ev.vy, ev.vz, ev.floorIdx);
      } else if (ev.kind === 'safe_box') {
        this.safeBoxContents.set(ev.boxId, [...ev.items]);
        if (this.openSafeBoxId === ev.boxId) this.emitHud();
      } else if (ev.kind === 'intercom') {
        this.audio.playIntercomChime(ev.active);
      } else if (ev.kind === 'emote') {
        const av = this.remoteAvatars.get(ev.playerId);
        if (av) {
          av.playEmote(ev.emote);
          this.audio.playEmoteSound(ev.emote);
        }
      } else if (ev.kind === 'ping') {
        this.spawnPingBeacon(ev.id, ev.x, ev.y, ev.z, ev.floorIdx, ev.category, ev.color, ev.senderName);
      } else if (ev.kind === 'roof_door_push') {
        this.roofDoorPushProgress = Math.max(this.roofDoorPushProgress, ev.progress);
        if (ev.opened && !this.roofDoorOpened) {
          this.roofDoorOpened = true;
          this.collisions.setEnabled(this.rooftop.heavyDoorColliderId, false);
          this.audio.playDoorCreak(true);
          this.callbacks.onTransientMessage('roof_door_opened');
        }
      } else if (ev.kind === 'gorilla_hit') {
        if (!this.gorillaDead) {
          this.gorillaHp = Math.min(this.gorillaHp, ev.hp);
          this.gorillaFlashTimer = 0.16;
          if (!this.gorillaPurplePhase && this.gorillaHp > 0 && this.gorillaHp <= Math.ceil(GORILLA_MAX_HP * 0.25)) {
            this.gorillaPurplePhase = true;
            this.gorillaModel.eyeMat.color.setHex(0xb84aff);
            this.gorillaModel.eyeMat.emissive.setHex(0x8814ff);
            this.audio.playGorillaRoarPurple();
          }
        }
      } else if (ev.kind === 'gorilla_dead') {
        if (!this.gorillaDead) {
          this.gorillaDead = true;
          this.gorillaHp = 0;
          this.bossOstOn = false;
          this.audio.stopBossOST(true);
          this.audio.playGorillaRoar();
          this.rooftop.robotDoorLedMat.color.setHex(0x38ff8c);
          this.rooftop.robotDoorLedMat.emissive.setHex(0x18e06c);
          this.spawnGorillaKey(ev.dropX, ev.dropZ);
          this.callbacks.onTransientMessage('gorilla_defeated');
        }
      } else if (ev.kind === 'zombie_spawn') {
        if (!this.zombieActive) {
          this.activateStatueZombie(true);
        }
      } else if (ev.kind === 'tripwire_cut') {
        const tw = this.tripwires.find((t) => t.id === ev.wireId);
        if (tw) {
          tw.armed = false;
          tw.wireMesh.visible = false;
        }
      } else if (ev.kind === 'floor_collapse') {
        const rf = this.rottenFloors.find((r) => r.id === ev.floorHoleId);
        if (rf) {
          rf.collapsed = true;
          rf.plankMesh.visible = false;
          rf.holeMesh.visible = true;
        }
      } else if (ev.kind === 'door_barricade') {
        const vis = this.barricadeVisuals.get(ev.doorId);
        if (vis) vis.visible = ev.barricaded;
        if (ev.barricaded) this.barricadedDoors.set(ev.doorId, this.playSeconds + 22);
        else this.barricadedDoors.delete(ev.doorId);
      } else if (ev.kind === 'mimic_laugh') {
        this.audio.playMimicLaughFade();
      } else if (ev.kind === 'direct_give') {
        if (ev.targetId === this.localPlayerId) {
          this.addItemToInventoryOrDrop(ev.item);
          this.audio.playRobotChime('tape');
          this.callbacks.onTransientMessage('picked', ev.item.nameAr);
        }
      } else if (ev.kind === 'robot_state') {
        const rb = this.robots.find((r) => r.id === ev.robotId);
        if (rb) {
          rb.ownerId = ev.ownerId;
          rb.ownerName = ev.ownerName;
          rb.ownerColor = ev.ownerColor;
          rb.poweredOn = ev.poweredOn;
          rb.followPaused = ev.followPaused;
          rb.storage = [...ev.storage];
          rb.hasTape = ev.hasTape;
          rb.tapePlaying = ev.tapePlaying;
          rb.ownerBeacon.visible = Boolean(ev.ownerId);
          rb.ownerBeaconMat.color.set(ev.ownerColor);
          drawRobotChestScreen(rb, this.elapsed);
        }
      } else if (ev.kind === 'gorilla_legendary_throw') {
        if (!this.breakableRoofWall.isBroken) {
          this.breakableRoofWall.shatter(ev.impactX, ev.impactZ, ev.dirX, ev.dirZ);
          this.combatFX?.spawnImpact(ev.impactX, ROOF_Y, ev.impactZ, 'legendary');
          this.audio.playAnimeWallSmash();
          this.audio.playGroundImpactThud(true);
          this.camShake.setMin(0.85);
          this.slowMoTimer = 1.6;
        }
      } else if (ev.kind === 'zombie_phase') {
        this.zombieActive = ev.active;
        this.zombieRestMode = ev.resting;
        this.zombieCycleTimer = ev.restLeft;
      } else if (ev.kind === 'blood_splat') {
        this.persistentBlood.spawnSplatter(ev.x, ev.y, ev.z, ev.floorIdx, 6, true);
      } else if (ev.kind === 'escaped' && this.mode === 'playing') {
        this.mode = 'escaped';
        this.audio.playVictoryChord();
        this.callbacks.onEscaped(Math.round(this.playSeconds), this.getRoomsExploredCount());
      }
      this.emitHud();
    } finally {
      this.isApplyingRemote = false;
    }
  }

  setJoystick(x: number, y: number): void {
    this.joystickX = Math.max(-1, Math.min(1, x));
    this.joystickY = Math.max(-1, Math.min(1, y));
  }

  addLookDelta(dx: number, dy: number): void {
    if ((this.mode !== 'playing' && this.mode !== 'dev_director') || this.paused) return;
    const clampedDx = Math.max(-90, Math.min(90, dx));
    const clampedDy = Math.max(-90, Math.min(90, dy));
    const scale = 0.0038 * this.sensitivity;
    if (this.mode === 'dev_director') {
      if (this.devPreviewActive) return;
      this.devYaw -= clampedDx * scale;
      this.devPitch = THREE.MathUtils.clamp(this.devPitch - clampedDy * scale, -1.45, 1.45);
      return;
    }
    this.targetYaw -= clampedDx * scale;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - clampedDy * scale, -1.25, 1.22);
  }

  private hasItemKind(kind: ItemKind): boolean {
    return this.inventory.some((s) => s !== null && s.kind === kind);
  }

  selectSlot(index: number): void {
    if (index < 0 || index >= MAX_INVENTORY_SLOTS) return;
    this.selectedSlot = index;
    const item = this.inventory[index];
    if (item && item.kind === 'battery' && this.hasItemKind('flashlight')) {
      this.useSelectedItem();
    } else if (item && item.kind === 'code_note') {
      this.useSelectedItem();
    } else {
      this.audio.playUiTick();
    }
    // Show cryptic name + hint at bottom of screen when inspecting while stopped
    if (item && this.lastInputLen < 0.12) {
      const hintData = ITEM_HINTS[item.kind];
      this.inspectedItemHint = {
        name: this.introLanguage === 'ar' ? item.nameAr : item.nameEn,
        hint: this.introLanguage === 'ar' ? hintData.ar : hintData.en,
      };
    } else if (!item) {
      this.inspectedItemHint = null;
    }
    this.emitHud();
  }

  useSelectedItem(): void {
    if (this.mode !== 'playing' || this.paused || this.eatingActive) return;
    const item = this.inventory[this.selectedSlot];
    if (!item) return;

    if (item.kind === 'flashlight') {
      this.toggleFlashlight();
    } else if (item.kind === 'red_flashlight') {
      this.toggleRedFlashlight();
    } else if (item.kind === 'uv_flashlight') {
      this.uvOn = !this.uvOn;
      this.audio.playFlashlightClick();
      this.callbacks.onTransientMessage(this.uvOn ? 'uv_on' : 'uv_off');
      this.emitHud();
    } else if (item.kind === 'spray_paint') {
      if ((item.uses ?? 0) <= 0) {
        this.callbacks.onTransientMessage('spray_empty');
        return;
      }
      _raycaster.setFromCamera(_centerNDC, this.camera);
      const hits = _raycaster.intersectObjects(this.scene.children, true);
      const hit = hits.find(
        (h) => h.distance > 0.35 && h.distance < 3.8 && h.face && h.object instanceof THREE.Mesh && h.object.visible,
      );
      if (hit && hit.face) {
        const decal = new THREE.Mesh(this.sprayGeo, this.sprayMat);
        const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
        decal.position.copy(hit.point).addScaledVector(normal, 0.02);
        decal.lookAt(decal.position.clone().add(normal));
        this.scene.add(decal);
        this.sprayDecals.push(decal);
        if (this.sprayDecals.length > 50) {
          const old = this.sprayDecals.shift();
          old?.removeFromParent();
        }
      }
      item.uses = Math.max(0, (item.uses ?? 1) - 1);
      this.audio.playSprayPaint();
      this.callbacks.onTransientMessage('spray_used', `${item.uses}/${item.maxUses ?? 25}`);
      if (item.uses <= 0) {
        this.inventory[this.selectedSlot] = null;
      }
      this.emitHud();
    } else if (
      item.kind === 'food_beans' ||
      item.kind === 'food_tuna' ||
      item.kind === 'food_pepsi' ||
      item.kind === 'food_chicken' ||
      item.kind === 'meat'
    ) {
      if (this.hunger >= 98 && this.health >= 98) {
        this.callbacks.onTransientMessage('food_full');
        return;
      }
      this.eatingActive = true;
      this.eatingElapsed = 0;
      this.eatingNextBite = 0.72;
      this.eatingKind = item.kind;
      this.eatingLabel = this.introLanguage === 'ar' ? item.nameAr : item.nameEn;
      this.eatingSlotIdx = this.selectedSlot;

      while (this.eatingGroup.children.length > 0) {
        this.eatingGroup.remove(this.eatingGroup.children[0]);
      }
      const mesh = createPhase2ItemMesh(item.kind, this.palette);
      mesh.scale.setScalar(1.35);
      this.eatingGroup.add(mesh);
      this.eatingGroup.scale.setScalar(1);
      this.eatingGroup.visible = true;

      if (item.kind === 'food_beans' || item.kind === 'food_tuna' || item.kind === 'food_pepsi') {
        this.audio.playCanOpen();
      }
      this.emitHud();
    } else if (item.kind === 'distraction_bottle') {
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const tx = this.playerX + _forward.x * 7.5;
      const tz = this.playerZ + _forward.z * 7.5;
      this.consumeOneAtSlot(this.selectedSlot);
      this.audio.playGlassShatter();
      this.alertStalker(tx, tz, this.activeFloorIdx, 34);
      this.callbacks.onTransientMessage('bottle_thrown');
      this.emitHud();
    } else if (item.kind === 'battery') {
      if (!this.hasItemKind('flashlight')) {
        this.callbacks.onTransientMessage('no_flashlight');
        return;
      }
      this.flashlightBattery = Math.min(100, this.flashlightBattery + 55);
      this.consumeOneAtSlot(this.selectedSlot);
      this.audio.playBatteryReload();
      this.callbacks.onTransientMessage('battery_loaded');
      this.emitHud();
    } else if (item.kind === 'polaroid_cam') {
      this.triggerPolaroidFlash();
    } else if (item.kind === 'lighter') {
      this.toggleLighter();
    } else if (item.kind === 'winter_suit') {
      this.hasWinterSuit = true;
      this.coldLevel = 0;
      this.consumeOneAtSlot(this.selectedSlot);
      this.audio.playUiTick();
      this.callbacks.onTransientMessage('winter_suit_on');
      this.emitHud();
    } else if (item.kind === 'med_bottle' || item.kind === 'crafted_bandage') {
      const heal = item.kind === 'med_bottle' ? 42 : 28;
      this.health = Math.min(100, this.health + heal);
      this.bleeding = false;
      this.poisonTimer = 0;
      this.consumeOneAtSlot(this.selectedSlot);
      this.audio.playSatisfiedSigh();
      this.callbacks.onTransientMessage('med_healed');
      this.emitHud();
    } else if (item.kind === 'code_note' && item.noteCode) {
      this.audio.playPaperRustle();
      this.callbacks.onCodeNoteOpen({
        id: item.uid,
        code: item.noteCode,
        titleAr: item.noteTitleAr || item.nameAr,
        titleEn: item.noteTitleEn || item.nameEn,
        bodyAr: item.noteBodyAr || '',
        bodyEn: item.noteBodyEn || '',
      });
    }
  }

  /**
   * Phase 4: Polaroid Camera Flash (5 max) — blinds Zombie/Clown for 3s & reveals hidden ghosts!
   */
  triggerPolaroidFlash(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (!this.hasItemKind('polaroid_cam')) return;
    if (this.polaroidFlashes <= 0) {
      this.callbacks.onTransientMessage('polaroid_empty');
      return;
    }
    this.polaroidFlashes -= 1;
    this.polaroidFlashAlpha = 1.0;
    const camSlot = this.inventory.find((i) => i?.kind === 'polaroid_cam');
    if (camSlot) camSlot.uses = this.polaroidFlashes;
    this.audio.playPolaroidFlash();
    this.callbacks.onTransientMessage('polaroid_flash', `${this.polaroidFlashes}/5`);

    // Blind Zombie for 3s if close on same floor
    if (this.zombieActive && this.zombieFloorIdx === this.activeFloorIdx && Math.hypot(this.playerX - this.zombieX, this.playerZ - this.zombieZ) < 13) {
      this.zombieBlindedTimer = 3.0;
    }
    // Blind Clown for 3s if close on same floor
    if (this.clownFloorIdx === this.activeFloorIdx && Math.hypot(this.playerX - this.clownX, this.playerZ - this.clownZ) < 13) {
      this.clownBlindedTimer = 3.0;
    }
    // Reveal hidden ghosts briefly
    this.ghostRevealTimer = 4.0;
    for (const gh of this.ghosts) {
      if (gh.floorIdx === this.activeFloorIdx && Math.hypot(this.playerX - gh.x, this.playerZ - gh.z) < 16) {
        gh.model.group.visible = true;
      }
    }
    this.emitHud();
  }

  toggleLighter(): void {
    if (!this.hasItemKind('lighter')) return;
    if (this.lighterFuel <= 0) {
      this.lighterOn = false;
      this.callbacks.onTransientMessage('lighter_empty');
      this.emitHud();
      return;
    }
    this.lighterOn = !this.lighterOn;
    this.audio.playLighterFlick();
    this.callbacks.onTransientMessage(this.lighterOn ? 'lighter_on' : 'lighter_off');
    this.emitHud();
  }

  private consumeOneByKind(kind: ItemKind): boolean {
    const idx = this.inventory.findIndex((i) => i?.kind === kind);
    if (idx === -1) return false;
    this.consumeOneAtSlot(idx);
    return true;
  }

  private addCraftedItem(kind: ItemKind): boolean {
    const emptyIdx = this.inventory.findIndex((i) => i === null);
    if (emptyIdx === -1) {
      this.callbacks.onTransientMessage('inv_full');
      return false;
    }
    const n = ITEM_NAMES[kind];
    this.inventory[emptyIdx] = {
      uid: `crafted_${kind}_${Date.now()}`,
      kind,
      nameAr: n.ar,
      nameEn: n.en,
      quantity: 1,
    };
    this.selectedSlot = emptyIdx;
    return true;
  }

  craftBandage(): void {
    if (!this.hasItemKind('cloth') || !this.hasItemKind('alcohol')) return;
    this.consumeOneByKind('cloth');
    this.consumeOneByKind('alcohol');
    this.addCraftedItem('crafted_bandage');
    this.audio.playCraftSnap();
    this.callbacks.onTransientMessage('crafted_bandage');
    this.emitHud();
  }

  craftWeapon(): void {
    if (!this.hasItemKind('pipe') || !this.hasItemKind('duct_tape')) return;
    this.consumeOneByKind('pipe');
    this.consumeOneByKind('duct_tape');
    this.addCraftedItem('crafted_weapon');
    this.audio.playCraftSnap();
    this.callbacks.onTransientMessage('crafted_weapon');
    this.emitHud();
  }

  private consumeOneAtSlot(slotIdx: number): void {
    const it = this.inventory[slotIdx];
    if (!it) return;
    const qty = it.quantity ?? 1;
    if (qty > 1) {
      it.quantity = qty - 1;
    } else {
      this.inventory[slotIdx] = null;
      this.inspectedItemHint = null;
    }
  }

  dropSelectedItem(): void {
    if (this.mode !== 'playing' || this.paused || this.eatingActive) return;
    const item = this.inventory[this.selectedSlot];
    if (!item) return;

    // Direct hand-to-hand item handoff if looking at a teammate within 1.0m!
    if (this.nearbyGiveTargetId) {
      const giveCopy: InventoryItem = { ...item, quantity: 1 };
      if (item.kind === 'flashlight') this.flashlightOn = false;
      if (item.kind === 'uv_flashlight') this.uvOn = false;
      const qty = item.quantity ?? 1;
      if (qty > 1) {
        item.quantity = qty - 1;
      } else {
        this.inventory[this.selectedSlot] = null;
        this.inspectedItemHint = null;
      }
      this.handReachAnim = 1.0;
      this.audio.playRobotChime('tape');
      this.emitWorldEvent({
        kind: 'direct_give',
        fromId: this.localPlayerId,
        targetId: this.nearbyGiveTargetId,
        item: giveCopy,
      });
      this.callbacks.onTransientMessage('picked', `→ ${this.nearbyGiveTargetName ?? ''}`);
      this.emitHud();
      return;
    }

    if (item.kind === 'flashlight') this.flashlightOn = false;
    if (item.kind === 'uv_flashlight') this.uvOn = false;
    const qty = item.quantity ?? 1;
    if (qty > 1) {
      item.quantity = qty - 1;
    } else {
      this.inventory[this.selectedSlot] = null;
      this.inspectedItemHint = null;
    }

    const ent = this.worldItems.find((w) => w.uid === item.uid);
    if (ent) {
      // Exact 1.0m drop distance directly in front of player!
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const dropX = this.playerX + _forward.x * 1.0;
      const dropZ = this.playerZ + _forward.z * 1.0;
      this.collisions.resolveCircle(dropX, dropZ, 0.14, _resolveOut, this.activeFloorIdx);

      // If dropping 1 unit from a stack, spawn an independent clone so the remaining stack stays unique
      let dropEnt = ent;
      if (qty > 1) {
        const cloneMesh = ent.mesh.clone(true);
        const cloneUid = `${ent.uid}_drop_${Math.random().toString(36).slice(2, 7)}`;
        dropEnt = {
          ...ent,
          uid: cloneUid,
          mesh: cloneMesh,
          containerId: undefined,
          picked: false,
          falling: true,
          vy: 0,
        };
        this.worldItems.push(dropEnt);
        const clonedRef = dropEnt;
        this.interactables.push({
          id: `item_${cloneUid}`,
          floorIdx: -1,
          mesh: cloneMesh,
          maxDist: 2.45,
          active: () =>
            !clonedRef.picked &&
            clonedRef.floorIdx === this.activeFloorIdx &&
            this.isItemAccessible(clonedRef),
          prompt: () => ({
            id: `item_${cloneUid}`,
            kind: 'pickup_item',
            labelAr: `التقاط: ${clonedRef.nameAr}`,
            labelEn: `Take: ${clonedRef.nameEn}`,
          }),
        });
      }

      dropEnt.uses = item.uses;
      dropEnt.maxUses = item.maxUses;
      this.scene.add(dropEnt.mesh);
      dropEnt.floorIdx = this.activeFloorIdx;
      dropEnt.groundY = this.playerFootY + 0.015;
      dropEnt.mesh.position.set(_resolveOut.x, this.playerFootY + 1.05, _resolveOut.z);
      dropEnt.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dropEnt.mesh.visible = true;
      dropEnt.picked = false;
      dropEnt.falling = true;
      dropEnt.vy = 0;
      // Dropping meat near Courtyard Guard Dog distracts it immediately!
      if (dropEnt.kind === 'meat' && this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
        this.phase3.guardDog.meatPos = new THREE.Vector3(_resolveOut.x, 0, _resolveOut.z);
        this.phase3.guardDog.distractTimer = 26;
        this.callbacks.onTransientMessage('dog_distracted');
      }
      // Loud drop alerts Stalker to investigate!
      this.alertStalker(_resolveOut.x, _resolveOut.z, this.activeFloorIdx, 18);
    }
    this.emitHud();
  }

  private getDropSoundType(kind: ItemKind): 'heavy_metal' | 'key' | 'plastic' | 'paper' | 'soft' {
    if (kind === 'hammer' || kind === 'crowbar' || kind === 'gear' || kind === 'car_battery' || kind === 'wire_cutter') {
      return 'heavy_metal';
    }
    if (kind.startsWith('key_') || kind === 'car_key' || kind === 'safe_key' || kind === 'guard_key' || kind === 'master_key') {
      return 'key';
    }
    if (kind === 'code_note') return 'paper';
    if (kind === 'meat') return 'soft';
    return 'plastic';
  }

  private alertStalker(x: number, z: number, floorIdx: number, radius: number): void {
    if (this.stalkerState === 'stunned' || this.stalkerState === 'chase') return;
    const dist = Math.hypot(this.stalkerX - x, this.stalkerZ - z) + Math.abs(this.stalkerFloorIdx - floorIdx) * 8;
    if (dist <= radius) {
      this.stalkerState = 'investigate';
      this.stalkerTargetX = x;
      this.stalkerTargetZ = z;
      this.stalkerTargetFloor = floorIdx;
    }
  }

  triggerStrike(): void {
    if (this.mode !== 'playing' || this.paused || this.isHiding || this.weaponCooldown > 0) return;
    if (!this.hasMeleeWeapon()) return;
    this.weaponCooldown = 0.65;
    this.audio.playWeaponHit();
    this.screenShake = Math.max(this.screenShake, 0.08);

    // Check Rooftop Black Gorilla Boss hit! (Exact 15 hits to kill, blood splatter, rescue grabbed ally!)
    if (this.activeFloorIdx === ROOF_FLOOR_IDX && !this.gorillaDead) {
      const gd = Math.hypot(this.gorillaX - this.playerX, this.gorillaZ - this.playerZ);
      if (gd < 3.85) {
        this.gorillaHp = Math.max(0, this.gorillaHp - 1);
        this.gorillaFlashTimer = 0.2;
        this.camShake.setMin(0.45);
        this.audio.playGorillaSlam();
        this.persistentBlood.spawnSplatter(this.gorillaX, ROOF_Y, this.gorillaZ, ROOF_FLOOR_IDX, 4, true);
        this.emitWorldEvent({ kind: 'blood_splat', x: this.gorillaX, y: ROOF_Y, z: this.gorillaZ, floorIdx: ROOF_FLOOR_IDX });
        this.emitWorldEvent({ kind: 'gorilla_hit', hp: this.gorillaHp });
        // If Gorilla was grabbing local player, rescue instantly!
        if (this.gorillaGrabbingPlayer) {
          this.gorillaGrabbingPlayer = false;
          this.gorillaGrabTimer = 0;
        }
        // Trigger Enraged Purple Phase at <= 25% HP (<= 4 hits left out of 15!)
        if (!this.gorillaPurplePhase && this.gorillaHp > 0 && this.gorillaHp <= Math.ceil(GORILLA_MAX_HP * 0.25)) {
          this.gorillaPurplePhase = true;
          this.gorillaModel.eyeMat.color.setHex(0xb84aff);
          this.gorillaModel.eyeMat.emissive.setHex(0x8814ff);
          this.audio.playGorillaRoarPurple();
        }
        if (this.gorillaHp <= 0) {
          this.gorillaDead = true;
          this.bossOstOn = false;
          this.audio.stopBossOST(true);
          this.audio.playGorillaRoar();
          // Turn Rooftop Robot Room Lock LED GREEN immediately!
          this.rooftop.robotDoorLedMat.color.setHex(0x38ff8c);
          this.rooftop.robotDoorLedMat.emissive.setHex(0x18e06c);
          this.spawnGorillaKey(this.gorillaX, this.gorillaZ);
          this.emitWorldEvent({ kind: 'gorilla_dead', dropX: this.gorillaX, dropZ: this.gorillaZ });
          this.callbacks.onTransientMessage('gorilla_defeated');
        }
        this.emitHud();
        return;
      }
    }
    // Check Hallway Ghost retaliation if player attacks a non-lethal Ghost!
    for (const gh of this.ghosts) {
      if (gh.floorIdx === this.activeFloorIdx && gh.model.group.visible) {
        const ghd = Math.hypot(gh.x - this.playerX, gh.z - this.playerZ);
        if (ghd < 3.0) {
          gh.hostile = true;
          gh.activeTimer = 9.0;
          gh.model.shroudMat.color.setHex(0xff3b30);
          this.audio.playGhostJumpScare();
          this.screenShake = 0.22;
          return;
        }
      }
    }
    // Check Stalker hit
    if (this.stalkerFloorIdx === this.activeFloorIdx) {
      const sd = Math.hypot(this.stalkerX - this.playerX, this.stalkerZ - this.playerZ);
      if (sd < 3.0) {
        this.stalkerState = 'stunned';
        this.stalkerStunTimer = 8.0;
        this.callbacks.onTransientMessage('stalker_stunned');
        this.emitHud();
        return;
      }
    }
    // Check Courtyard Guard Dog hit
    if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
      const d = this.phase3.guardDog;
      const dd = Math.hypot(d.x - this.playerX, d.z - this.playerZ);
      if (dd < 3.0) {
        d.scaredTimer = 14.0;
        this.callbacks.onTransientMessage('dog_scared');
        return;
      }
    }
    // Check Basement Snakes hit
    for (const s of this.phase3.snakes) {
      if (s.floorIdx === this.activeFloorIdx && s.repelTimer <= 0) {
        const sd = Math.hypot(s.x - this.playerX, s.z - this.playerZ);
        if (sd < 2.8) {
          s.repelTimer = 18.0;
          s.group.visible = false;
          this.callbacks.onTransientMessage('snake_repelled');
          return;
        }
      }
    }
  }

  exitHide(): void {
    if (!this.isHiding) return;
    this.isHiding = false;
    this.playerX = this.hideReturnX;
    this.playerZ = this.hideReturnZ;
    this.activeHideId = null;
    this.hideSawWarning = false;
    this.emitHud();
  }

  toggleFlashlight(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (!this.hasItemKind('flashlight')) {
      this.callbacks.onTransientMessage('no_flashlight');
      return;
    }
    if (!this.flashlightOn && this.flashlightBattery <= 0.5) {
      this.audio.playFlashlightClick();
      this.callbacks.onTransientMessage('battery_empty');
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
    this.emitHud();
  }

  toggleCrouch(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.isHiding) {
      this.exitHide();
      return;
    }
    this.crouching = !this.crouching;
    if (this.crouching) this.sprintHeld = false;
    this.emitHud();
  }

  setSprintHeld(held: boolean): void {
    this.sprintHeld = held;
    if (held && this.crouching) this.crouching = false;
  }

  submitDoorCode(code: string): boolean {
    const targetId = this.activeKeypadDoorId;
    if (!targetId) return false;
    const d = this.allDoors.get(targetId);
    if (!d || d.requiredCode !== code) {
      this.audio.playLockedRattle();
      return false;
    }
    d.unlocked = true;
    d.open = true;
    this.collisions.setEnabled(d.colliderId, false);
    if (d.ledMat) {
      d.ledMat.color.setHex(0x38ff8c);
      d.ledMat.emissive.setHex(0x1fd16a);
    }
    this.audio.playKeypadBeep(980);
    this.audio.playDoorCreak(true);
    this.callbacks.onTransientMessage('door_unlocked');
    this.emitWorldEvent({ kind: 'door', doorId: d.id, unlocked: true, open: true });
    this.updateCulling();
    this.emitHud();
    return true;
  }

  setInteractHeld(held: boolean): void {
    this.holdInteractActive = held;
    if (!held) {
      // Interactive Pull-to-Peek Doors: short tap toggles full open/close; hold + pull back keeps door cracked!
      if (this.doorDragId) {
        const d = this.allDoors.get(this.doorDragId);
        const heldMs = performance.now() - this.doorHoldStartMs;
        if (d && d.unlocked) {
          if (!this.doorPeekActive && heldMs < 260) {
            d.open = !d.open;
            this.collisions.setEnabled(d.colliderId, !d.open);
            this.audio.playDoorCreak(d.open);
            this.emitWorldEvent({ kind: 'door', doorId: d.id, unlocked: true, open: d.open });
            this.updateCulling();
          } else if (this.doorPeekActive) {
            // Keep door gently cracked open for stealth peeking!
            const passable = Math.abs(d.angle) > 0.45;
            this.collisions.setEnabled(d.colliderId, !passable);
            this.emitWorldEvent({ kind: 'door', doorId: d.id, unlocked: true, open: passable });
          }
        }
        this.doorDragId = null;
        this.doorPeekActive = false;
      }
      this.holdProgress = 0;
      this.holdTargetId = null;
      this.emitHud();
    }
  }

  private getRoomsExploredCount(): number {
    let count = this.room404Visited ? 1 : 0;
    for (const r of this.builtWorld.rooms) if (r.visited) count++;
    return count;
  }

  triggerHide(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.isHiding) {
      this.exitHide();
      return;
    }
    this.updateHideProximity();
    const target = this.activeHidePrompt;
    if (!target) return;
    const hs = this.phase3.hideSpots.find((h) => h.id === target.id);
    if (!hs) return;
    this.hideReturnX = this.playerX;
    this.hideReturnZ = this.playerZ;
    this.isHiding = true;
    this.activeHideId = hs.id;
    this.playerX = hs.x;
    this.playerZ = hs.z;
    this.yaw = hs.lookYaw;
    this.targetYaw = hs.lookYaw;
    this.targetPitch = this.pitch;
    this.hideSawWarning = this.elapsed - this.lastSawPlayerAt < 3.0;
    this.hideBreathTimer = 1.6;
    if (hs.kind === 'bed') this.audio.playSheetRustle();
    else this.audio.playCabinetCreak(false);
    this.callbacks.onTransientMessage('hiding');
    this.emitHud();
  }

  triggerInteract(): void {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.nearbyReviveId) {
      this.triggerReviveNearby();
      return;
    }
    if (this.isHiding) {
      this.exitHide();
      return;
    }
    if (this.trappedInId) {
      const tr = this.phase3.traps.find((t) => t.id === this.trappedInId);
      if (tr) {
        tr.armed = false;
        tr.jawL.rotation.z = 0;
        tr.jawR.rotation.z = 0;
      }
      this.trappedInId = null;
      this.trapProgress = 0;
      this.holdProgress = 0;
      this.audio.playTrapSnap();
      this.callbacks.onTransientMessage('trap_free');
      this.emitHud();
      return;
    }
    this.updateRaycast();
    const target = this.activePrompt;
    if (!target) return;

    if (target.kind === 'faucet') {
      const f = this.builtWorld.faucets.find((x: RunningFaucetRecord) => x.id === target.id);
      if (f && f.running) {
        f.running = false;
        f.streamMesh.visible = false;
        this.audio.updateWaterFlow(0);
        this.audio.playUiTick();
        this.callbacks.onTransientMessage('faucet_closed');
        this.emitWorldEvent({ kind: 'faucet', faucetId: f.id, running: false });
        this.emitHud();
      }
      return;
    }

    if (target.kind === 'car_trunk' || target.kind === 'car_hood') {
      const cp = this.phase3.cars.find((c) => c.id === target.id);
      if (!cp) return;
      if (cp.unlocked) {
        cp.open = !cp.open;
        this.audio.playCabinetCreak(cp.open);
        this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: true, open: cp.open, broken: cp.broken });
        return;
      }
      if (cp.requiredItem === 'car_key' && this.hasItemKind('car_key')) {
        cp.unlocked = true;
        cp.open = true;
        this.audio.playKeyTurn();
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: true, open: true, broken: cp.broken });
        return;
      }
      if (this.hasItemKind('crowbar')) {
        cp.unlocked = true;
        cp.open = true;
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: true, open: true, broken: cp.broken });
        this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 14);
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? 'مفتاح السيارة / عتلة' : 'Car Key / Crowbar',
        );
      }
      return;
    }

    if (target.kind === 'tripwire_bell') {
      const tw = this.tripwires.find((t) => t.id === target.id);
      if (tw && tw.armed) {
        if (this.hasItemKind('knife')) {
          tw.armed = false;
          tw.wireMesh.visible = false;
          this.audio.playCabinetCreak(false);
          this.emitWorldEvent({ kind: 'tripwire_cut', wireId: tw.id });
          this.emitHud();
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage(
            'need_item',
            this.introLanguage === 'ar' ? 'سكين قتال' : 'Combat Knife',
          );
        }
      }
      return;
    }

    if (target.kind === 'haunted_mirror') {
      const hm = this.hauntedMirrors.find((m) => m.id === target.id);
      if (hm && !hm.scared) {
        hm.scared = true;
        (hm.faceOverlay.material as THREE.MeshBasicMaterial).opacity = 0.85;
        this.audio.playMirrorCrack();
        this.screenShake = Math.max(this.screenShake, 0.25);
        this.knockdownAlpha = Math.max(this.knockdownAlpha, 0.55);
      }
      return;
    }

    if (target.kind === 'car_glass') {
      if (this.hasMeleeWeapon()) {
        const cp = this.phase3.cars.find((c) => c.id === target.id);
        if (cp) {
          cp.broken = true;
          if (cp.glassMesh) cp.glassMesh.visible = false;
          this.audio.playGlassShatter();
          this.screenShake = 0.08;
          this.callbacks.onTransientMessage('glass_broken');
          this.emitWorldEvent({ kind: 'car', partId: cp.id, unlocked: cp.unlocked, open: cp.open, broken: true });
          this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 30);
        }
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? 'مطرقة / عتلة' : 'Hammer / Crowbar',
        );
      }
      return;
    }

    if (target.kind === 'elec_panel' || target.kind === 'vent_grate') {
      if (this.hasItemKind('screwdriver')) {
        const pnl = this.phase3.panels.find((x) => x.id === target.id);
        if (pnl) {
          pnl.open = true;
          this.audio.playCabinetCreak(true);
          this.callbacks.onTransientMessage('door_unlocked');
          this.emitWorldEvent({ kind: 'panel', panelId: pnl.id, open: true });
        }
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? 'مفك براغي' : 'Screwdriver',
        );
      }
      return;
    }

    if (target.kind === 'safe_lock') {
      const pnl = this.phase3.panels.find((p) => p.id === target.id);
      if (!pnl) return;
      const req = pnl.requiredItem;
      if (this.hasItemKind(req)) {
        pnl.open = true;
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'panel', panelId: pnl.id, open: true });
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage(
          'need_item',
          this.introLanguage === 'ar' ? ITEM_NAMES[req].ar : ITEM_NAMES[req].en,
        );
      }
      return;
    }

    if (target.kind === 'generator') {
      const gen = this.phase3.generator;
      if (gen.running) return;
      const gIdx = this.inventory.findIndex((i) => i?.kind === 'gear');
      if (gIdx !== -1 && !gen.hasGear) {
        gen.hasGear = true;
        gen.gearVisual.visible = true;
        this.inventory[gIdx] = null;
        this.audio.playBatteryReload();
      }
      const bIdx = this.inventory.findIndex((i) => i?.kind === 'car_battery');
      if (bIdx !== -1 && !gen.hasBattery) {
        gen.hasBattery = true;
        gen.batVisual.visible = true;
        this.inventory[bIdx] = null;
        this.audio.playBatteryReload();
      }
      if (gen.hasGear && gen.hasBattery) {
        gen.running = true;
        gen.ledMat.color.setHex(0x38ff8c);
        gen.ledMat.emissive.setHex(0x1fd16a);
        gen.light.color.setHex(0x64f0a8);
        gen.light.intensity = 2.0;
        this.phase3.gate.elecLedMat.color.setHex(0x38ff8c);
        this.phase3.gate.elecLedMat.emissive.setHex(0x1fd16a);
        this.audio.playGeneratorStart();
        this.callbacks.onTransientMessage('gen_on');
        this.emitWorldEvent({ kind: 'generator', running: true, hasGear: true, hasBattery: true });
        this.alertStalker(-19.5, 10.6, BASEMENT_FLOOR_IDX, 26);
        this.updateCulling();
      } else {
        this.emitWorldEvent({ kind: 'generator', running: gen.running, hasGear: gen.hasGear, hasBattery: gen.hasBattery });
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('gen_need_parts');
      }
      this.emitHud();
      return;
    }

    if (target.kind === 'gate_lock') {
      const g = this.phase3.gate;
      if (!g.planksRemoved) {
        if (this.hasMeleeWeapon()) {
          g.planksRemoved = true;
          g.planksMesh.visible = false;
          this.audio.playWoodBreak();
          this.callbacks.onTransientMessage('planks_broken');
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
          this.alertStalker(-52.5, 5.78, COURTYARD_FLOOR_IDX, 32);
          this.emitHud();
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'مطرقة / عتلة' : 'Hammer / Crowbar');
        }
        return;
      }
      if (!g.chainCut) {
        if (this.hasItemKind('wire_cutter')) {
          g.chainCut = true;
          g.chainMesh.visible = false;
          this.audio.playChainCut();
          this.callbacks.onTransientMessage('chain_cut');
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
          this.emitHud();
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'قاطع الأسلاك' : 'Wire Cutter');
        }
        return;
      }
      if (!g.elecDisabled) {
        if (this.phase3.generator.running) {
          g.elecDisabled = true;
          this.audio.playKeypadBeep(980);
          this.callbacks.onTransientMessage('door_unlocked');
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('gen_off_gate');
        }
        this.emitHud();
        return;
      }
      if (!g.padlockRemoved) {
        if (this.hasItemKind('master_key')) {
          g.padlockRemoved = true;
          g.padlockMesh.visible = false;
          this.audio.playKeyTurn();
          g.open = true;
          this.collisions.setEnabled(g.colliderId, false);
          this.audio.playDoorCreak(true);
          this.audio.playVictoryChord();
          this.emitWorldEvent({
            kind: 'gate',
            planksRemoved: g.planksRemoved,
            chainCut: g.chainCut,
            elecDisabled: g.elecDisabled,
            padlockRemoved: g.padlockRemoved,
            open: g.open,
          });
          this.emitWorldEvent({ kind: 'escaped' });
          this.mode = 'escaped';
          this.callbacks.onEscaped(Math.round(this.playSeconds), this.getRoomsExploredCount());
        } else {
          this.audio.playLockedRattle();
          this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'المفتاح الرئيسي' : 'Master Key');
        }
      }
      return;
    }

    if (target.kind === 'pickup_item') {
      const uid = target.id.replace('item_', '');
      const ent = this.worldItems.find((w) => w.uid === uid && !w.picked);
      if (!ent) return;

      // Stack simple healing/consumable items up to 5 per slot; tools/keys/flashlights take independent slots
      if (isStackableConsumable(ent.kind)) {
        const existingIdx = this.inventory.findIndex(
          (s) => s !== null && s.kind === ent.kind && (s.quantity ?? 1) < MAX_CONSUMABLE_STACK,
        );
        if (existingIdx !== -1) {
          ent.picked = true;
          ent.falling = false;
          ent.mesh.visible = false;
          const existing = this.inventory[existingIdx]!;
          existing.quantity = (existing.quantity ?? 1) + 1;
          this.selectedSlot = existingIdx;
          this.audio.playItemPickup();
          this.callbacks.onTransientMessage(
            'picked',
            `${this.introLanguage === 'ar' ? ent.nameAr : ent.nameEn} (x${existing.quantity})`,
          );
          this.emitWorldEvent({ kind: 'item_pickup', uid: ent.uid });
          this.emitHud();
          return;
        }
      }

      // Auto-merge unique 8-piece Recall Device shards (1 per wing)
      if (ent.kind === 'recall_part') {
        ent.picked = true;
        ent.falling = false;
        ent.mesh.visible = false;
        this.recallPartsSet.add(ent.uid);
        this.audio.playItemPickup();
        this.emitWorldEvent({ kind: 'item_pickup', uid: ent.uid });
        this.emitWorldEvent({ kind: 'recall_part', uid: ent.uid, total: this.recallPartsSet.size });
        if (this.recallPartsSet.size >= 8) {
          this.hasRecallDevice = true;
          this.emitWorldEvent({ kind: 'recall_complete', carrierId: this.localPlayerId });
          this.audio.playRecallActivate();
          this.callbacks.onTransientMessage(
            'picked',
            this.introLanguage === 'ar'
              ? 'اكتمل جهاز الاستدعاء (8/8)! احمله إلى جهاز النبضات في غرفة 404'
              : 'Recall Device Assembled (8/8)! Carry to Room 404 ECG',
          );
        } else {
          this.callbacks.onTransientMessage(
            'picked',
            this.introLanguage === 'ar'
              ? `قطعة الاستدعاء (${this.recallPartsSet.size}/8)`
              : `Recall Part (${this.recallPartsSet.size}/8)`,
          );
        }
        this.emitHud();
        return;
      }

      const freeSlot = this.inventory.findIndex((s) => s === null);
      if (freeSlot === -1) {
        this.callbacks.onTransientMessage('inv_full');
        this.audio.playLockedRattle();
        return;
      }
      ent.picked = true;
      ent.falling = false;
      ent.mesh.visible = false;
      this.inventory[freeSlot] = {
        uid: ent.uid,
        kind: ent.kind,
        nameAr: ent.nameAr,
        nameEn: ent.nameEn,
        quantity: 1,
        uses: ent.uses,
        maxUses: ent.maxUses,
        noteCode: ent.noteData?.code,
        noteTitleAr: ent.noteData?.titleAr,
        noteTitleEn: ent.noteData?.titleEn,
        noteBodyAr: ent.noteData?.bodyAr,
        noteBodyEn: ent.noteData?.bodyEn,
      };
      this.selectedSlot = freeSlot;
      this.audio.playItemPickup();
      this.callbacks.onTransientMessage(
        'picked',
        this.introLanguage === 'ar' ? ent.nameAr : ent.nameEn,
      );
      this.emitWorldEvent({ kind: 'item_pickup', uid: ent.uid });
      this.emitHud();
      return;
    }

    if (target.kind === 'container_door' || target.kind === 'container_drawer') {
      const rec = this.allContainers.get(target.id);
      if (!rec) return;
      rec.open = !rec.open;
      if (rec.kind === 'drawer') this.audio.playDrawerSlide(rec.open);
      else this.audio.playCabinetCreak(rec.open);
      this.emitWorldEvent({ kind: 'container', containerId: rec.id, open: rec.open });
      return;
    }

    if (target.kind === 'patient_note') {
      this.audio.playPaperRustle();
      this.callbacks.onNoteOpen();
      return;
    }

    if (target.kind === 'ecg_monitor') {
      if (this.hasRecallDevice) {
        this.hasRecallDevice = false;
        this.audio.playRecallActivate();
        this.callbacks.onTransientMessage(
          'door_unlocked',
          this.introLanguage === 'ar' ? 'تم استدعاء الصديق إلى سريره!' : 'Banished ally recalled to bed!',
        );
        // Recall all banished slots back to their numbered beds in Room 404
        for (let sl = 1; sl <= 5; sl++) {
          this.emitWorldEvent({ kind: 'recall_revive', targetUuid: '', targetSlot: sl });
        }
        this.emitHud();
        return;
      }
      this.ecgActive = !this.ecgActive;
      this.audio.playUiTick();
      return;
    }

    if (target.kind === 'gurney_ride') {
      const gr = this.builtWorld.gurneys.find((x: GurneyRecord) => x.id === target.id);
      if (!gr) return;
      if (!gr.corpseThrown) {
        gr.corpseThrown = true;
        gr.corpseMesh.visible = false;
        this.audio.playShoveThud();
        this.emitWorldEvent({
          kind: 'gurney_state',
          gurneyId: gr.id,
          x: gr.x,
          z: gr.z,
          rotY: gr.rotY,
          floorIdx: gr.floorIdx,
          riderId: gr.riderId,
          corpseThrown: true,
        });
        this.emitHud();
        return;
      }
      if (this.pushingGurneyId === gr.id) {
        this.pushingGurneyId = null;
        this.collisions.setEnabled(gr.colliderId, true);
      } else if (this.ridingGurneyId === gr.id) {
        this.ridingGurneyId = null;
        gr.riderId = null;
        this.emitWorldEvent({
          kind: 'gurney_state',
          gurneyId: gr.id,
          x: gr.x,
          z: gr.z,
          rotY: gr.rotY,
          floorIdx: gr.floorIdx,
          riderId: null,
          corpseThrown: true,
        });
      } else if (this.crouching) {
        // Crouch + interact = hop onto gurney for teammate to push!
        this.ridingGurneyId = gr.id;
        gr.riderId = this.localPlayerId;
        this.emitWorldEvent({
          kind: 'gurney_state',
          gurneyId: gr.id,
          x: gr.x,
          z: gr.z,
          rotY: gr.rotY,
          floorIdx: gr.floorIdx,
          riderId: this.localPlayerId,
          corpseThrown: true,
        });
      } else {
        this.pushingGurneyId = gr.id;
        this.collisions.setEnabled(gr.colliderId, false);
        this.audio.playGurneyRoll();
      }
      this.emitHud();
      return;
    }

    if (target.kind === 'shared_safe') {
      const sf = this.builtWorld.sharedSafes.find((x: SharedSafeRecord) => x.id === target.id);
      if (!sf) return;
      this.openSafeBoxId = sf.id;
      this.audio.playUiTick();
      this.emitHud();
      return;
    }

    if (target.kind === 'intercom') {
      const ic = this.builtWorld.intercomMics.find((x: IntercomRecord) => x.id === target.id);
      if (!ic) return;
      this.toggleIntercomBroadcast(!this.intercomActive);
      return;
    }

    if (target.kind === 'elevator_fuel') {
      if (this.elevatorFueled) return;
      if (!this.consumeOneByKind('fuel_can')) {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('elevator_no_fuel');
        return;
      }
      this.elevatorFueled = true;
      this.elevatorFuelGen.ledMat.color.setHex(0x38ff8c);
      this.elevatorFuelGen.ledMat.emissive.setHex(0x1fd16a);
      this.audio.playFuelPour();
      this.callbacks.onTransientMessage('elevator_fueled');
      this.emitHud();
      return;
    }

    if (target.kind === 'candle_light') {
      const idx = parseInt(target.id.replace('candle_', ''), 10);
      const c = this.candles[idx];
      if (!c) return;
      c.lit = !c.lit;
      c.flame.visible = c.lit;
      c.light.intensity = c.lit ? 3.2 : 0;
      this.audio.playLighterFlick();
      return;
    }

    if (target.kind === 'cassette_slot') {
      if (this.cassetteInserted) return;
      if (!this.consumeOneByKind('cassette_tape')) {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('need_item', ITEM_NAMES.cassette_tape[this.introLanguage]);
        return;
      }
      this.cassetteInserted = true;
      this.audio.playUiTick();
      this.callbacks.onTransientMessage('cassette_inserted');
      if (!this.projector.active) {
        this.projector.toggle();
        this.audio.startProjectorMusic();
      }
      this.emitHud();
      return;
    }

    if (target.kind === 'med_cabinet') {
      const mc = this.medCabinets.find((x) => x.id === target.id);
      if (!mc || mc.looted) return;
      mc.open = true;
      mc.looted = true;
      mc.doorPivot.rotation.y = -Math.PI * 0.65;
      this.audio.playCabinetCreak(true);
      if (mc.hasToxic) {
        this.audio.playPoisonBreak();
        this.toxicX = mc.x;
        this.toxicZ = mc.z + 0.7;
        this.toxicFloorIdx = mc.floorIdx;
        this.toxicActiveTimer = 18;
        this.poisonTimer = 12;
        this.poisonTickAccum = 0;
        this.toxicCloud.group.position.set(this.toxicX, -mc.floorIdx * 4.0, this.toxicZ);
        this.toxicCloud.group.visible = true;
        this.callbacks.onTransientMessage('toxic_break');
      } else {
        this.addCraftedItem('med_bottle');
        this.audio.playUiTick();
        this.callbacks.onTransientMessage('picked', ITEM_NAMES.med_bottle[this.introLanguage]);
      }
      this.emitHud();
      return;
    }

    if (target.kind === 'landline_phone') {
      const ph = this.landlinePhones.find((x) => x.id === target.id);
      if (!ph) return;
      ph.ringing = false;
      ph.held = true;
      this.phoneHeldTimer = 3.6;
      this.audio.playPhoneWhisper();
      this.callbacks.onTransientMessage('phone_whisper');
      this.emitHud();
      return;
    }

    if (target.kind === 'piano_cursed') {
      if (this.pianoPlaying || this.pianoCooldown > 0) return;
      this.pianoPlaying = true;
      this.pianoPlayElapsed = 0;
      this.audio.playCursedPianoSequence(); // 3s loud + 2s echo, NO monster attraction!
      this.callbacks.onTransientMessage('piano_playing');
      this.emitHud();
      return;
    }

    if (target.kind === 'power_panel') {
      const order: ('balanced' | 'east' | 'west' | 'elevator')[] = ['balanced', 'east', 'west', 'elevator'];
      const next = order[(order.indexOf(this.powerRoute) + 1) % order.length];
      this.powerRoute = next;
      this.audio.playPowerBreaker();
      this.powerPanel.leds.east.emissiveIntensity = next === 'east' || next === 'balanced' ? 1.5 : 0.15;
      this.powerPanel.leds.west.emissiveIntensity = next === 'west' || next === 'balanced' ? 1.5 : 0.15;
      this.powerPanel.leds.elev.emissiveIntensity = next === 'elevator' || next === 'balanced' ? 1.5 : 0.15;
      if (next === 'elevator' && !this.elevatorFueled) {
        this.powerPanel.leds.elev.color.setHex(0xfacc15);
      } else {
        this.powerPanel.leds.elev.color.setHex(next === 'elevator' ? 0x38ff8c : 0xef4444);
      }
      this.callbacks.onTransientMessage('power_switched', next.toUpperCase());
      this.emitHud();
      return;
    }

    if (target.kind === 'corpse_search') {
      const cp = this.corpses.find((x) => x.id === target.id);
      if (!cp || cp.searched) return;
      cp.searched = true;
      this.audio.playCorpseSearch();
      this.addCraftedItem(cp.rewardKind);
      this.callbacks.onTransientMessage('corpse_looted', ITEM_NAMES[cp.rewardKind][this.introLanguage]);
      this.emitHud();
      return;
    }

    if (target.kind === 'elevator_call') {
      if (!this.elevatorFueled) {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('elevator_no_fuel');
        return;
      }
      const stopIdx = parseInt(target.id.replace('elev_call_', ''), 10);
      if (Number.isFinite(stopIdx)) this.travelElevatorTo(stopIdx);
      return;
    }

    if (target.kind === 'elevator_panel') {
      if (!this.elevatorFueled) {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('elevator_no_fuel');
        return;
      }
      this.audio.playUiTick();
      if (this.elevatorOpenCb) this.elevatorOpenCb(this.elevatorFloor);
      else this.callbacks.onElevatorOpen?.(this.elevatorFloor);
      return;
    }

    if (target.kind === 'fuse_box') {
      const fb = this.wingSys.fuseBoxes.find((x) => x.id === target.id);
      if (!fb) return;
      fb.open = true;
      if (fb.powered) {
        this.audio.playUiTick();
        return;
      }
      const fIdx = this.inventory.findIndex((i) => i?.kind === 'fuse');
      if (fIdx === -1) {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('fuse_needed');
        return;
      }
      this.inventory[fIdx] = null;
      fb.powered = true;
      fb.ledMat.color.setHex(0x38ff8c);
      fb.ledMat.emissive.setHex(0x1fd16a);
      this.audio.playFuseSnap(true);
      this.callbacks.onTransientMessage('power_on');
      this.emitWorldEvent({ kind: 'fuse_box', boxId: fb.id, powered: true });
      this.emitHud();
      return;
    }

    if (target.kind === 'fridge') {
      const fr = this.wingSys.fridges.find((x) => x.id === target.id);
      if (!fr) return;
      fr.open = !fr.open;
      this.audio.playCabinetCreak(fr.open);
      this.emitWorldEvent({ kind: 'fridge', fridgeId: fr.id, open: fr.open });
      return;
    }

    if (target.kind === 'radio') {
      const r = this.wingSys.radios.find((x) => x.id === target.id);
      if (!r) return;
      r.on = !r.on;
      r.ledMat.color.setHex(r.on ? 0xe84838 : 0x222626);
      this.audio.playUiTick();
      this.callbacks.onTransientMessage('radio_toggled', r.on ? 'ON' : 'OFF');
      return;
    }

    if (target.kind === 'projector') {
      const nowPlaying = this.projector.toggle();
      this.audio.playUiTick();
      if (nowPlaying) {
        this.audio.startProjectorMusic();
        this.callbacks.onTransientMessage('projector_on');
      } else {
        this.audio.stopProjectorMusic(true);
        this.callbacks.onTransientMessage('projector_off');
      }
      this.emitHud();
      return;
    }

    if (target.kind === 'cctv') {
      const wall = target.id === 'cctv_guard' ? this.guardCctv : this.directorCctv;
      wall.cycleFocus();
      this.audio.playUiTick();
      this.callbacks.onTransientMessage('cctv_switch', wall.getFocusLabel(this.introLanguage));
      return;
    }

    if (target.id === 'roof_heavy_door') {
      if (this.roofDoorOpened) return;
      // Count nearby remote teammates on Rooftop/landing (within 4.0m of heavy door)
      let nearbyAllies = 0;
      if (this.isMultiplayerSession) {
        this.remoteAvatars.forEach((av) => {
          if (Math.hypot(av.currentX - 16.55, av.currentZ - 4.8) < 4.5 && av.currentFloorIdx === ROOF_FLOOR_IDX) {
            nearbyAllies++;
          }
        });
      }
      this.audio.playHeavyDoorPush();
      this.screenShake = Math.max(this.screenShake, 0.12);
      if (this.isMultiplayerSession && this.remoteAvatars.size > 0 && nearbyAllies < 1) {
        this.roofDoorPushProgress = Math.min(0.45, this.roofDoorPushProgress + 0.08);
        this.callbacks.onTransientMessage('roof_coop_need2');
        this.emitWorldEvent({ kind: 'roof_door_push', progress: this.roofDoorPushProgress, opened: false });
      } else {
        const gain = nearbyAllies >= 1 ? 0.52 : 0.22; // 2 players push fast; solo requires 5 heavy pushes!
        this.roofDoorPushProgress = Math.min(1.0, this.roofDoorPushProgress + gain);
        if (this.roofDoorPushProgress >= 1.0) {
          this.roofDoorOpened = true;
          this.collisions.setEnabled(this.rooftop.heavyDoorColliderId, false);
          this.audio.playDoorCreak(true);
          this.callbacks.onTransientMessage('roof_door_opened');
        }
        this.emitWorldEvent({
          kind: 'roof_door_push',
          progress: this.roofDoorPushProgress,
          opened: this.roofDoorOpened,
        });
      }
      this.emitHud();
      return;
    }

    if (target.id === 'f4_down_gate') {
      if (this.f4DownGateUnlocked) return;
      if (this.hasItemKind('key_roof_boss')) {
        this.f4DownGateUnlocked = true;
        this.doorsUnlockedCount += 1;
        this.collisions.setEnabled(this.rooftop.downGateColliderId, false);
        this.rooftop.downGateLedMat.color.setHex(0x38ff8c);
        this.rooftop.downGateLedMat.emissive.setHex(0x1fd16a);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitHud();
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('f4_down_locked');
      }
      return;
    }

    if (target.id === 'roof_robot_door') {
      if (this.robotDoorUnlocked) return;
      if (this.gorillaDead) {
        this.robotDoorUnlocked = true;
        this.collisions.setEnabled(this.rooftop.robotDoorColliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.emitWorldEvent({ kind: 'robot_door_unlock' });
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitHud();
      } else {
        this.audio.playLockedRattle();
      }
      return;
    }

    // All Doors (Free, Key, Hold, Keypad, Planks, Courtyard Exit!)
    const door = this.allDoors.get(target.id);
    if (!door) return;

    if (door.unlocked) {
      if (this.barricadedDoors.has(door.id)) {
        this.audio.playLockedRattle();
        return;
      }
      // Begin interactive tap-to-open OR hold+pull-back-to-peek gesture
      this.doorDragId = door.id;
      this.doorHoldStartMs = performance.now();
      this.doorPeekActive = false;
      this.emitHud();
      return;
    }

    if (door.lockType === 'exit') {
      if (door.requiredItem && this.hasItemKind(door.requiredItem)) {
        door.unlocked = true;
        door.open = true;
        this.collisions.setEnabled(door.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true });
        this.updateCulling();
      } else {
        this.audio.playLockedRattle();
        const label = door.requiredItem
          ? this.introLanguage === 'ar'
            ? ITEM_NAMES[door.requiredItem].ar
            : ITEM_NAMES[door.requiredItem].en
          : '';
        this.callbacks.onTransientMessage('need_item', label);
      }
      return;
    }

    if (door.lockType === 'planks') {
      if (this.hasMeleeWeapon()) {
        if (door.planksMesh) door.planksMesh.visible = false;
        this.audio.playWoodBreak();
        this.callbacks.onTransientMessage('planks_broken');
        this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 22);
        if (door.requiredCode) {
          door.lockType = 'keypad';
          door.unlocked = false;
          door.open = false;
          this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: false, open: false, lockType: 'keypad', planksRemoved: true });
        } else {
          door.unlocked = true;
          door.open = true;
          this.collisions.setEnabled(door.colliderId, false);
          this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true, planksRemoved: true });
          this.updateCulling();
        }
      } else {
        this.audio.playLockedRattle();
        this.callbacks.onTransientMessage('need_item', this.introLanguage === 'ar' ? 'مطرقة / عتلة' : 'Hammer / Crowbar');
      }
      this.emitHud();
      return;
    }

    if (door.lockType === 'key') {
      if (door.requiredItem && this.hasItemKind(door.requiredItem)) {
        door.unlocked = true;
        door.open = true;
        this.doorsUnlockedCount += 1;
        this.collisions.setEnabled(door.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true });
        this.updateCulling();
      } else {
        // Keyed doors (non-keypad!) can be forced open with melee tools, draining durability rapidly!
        const toolIdx = this.inventory.findIndex(
          (i) => i && (i.kind === 'hammer' || i.kind === 'crowbar' || i.kind === 'axe'),
        );
        if (toolIdx !== -1) {
          const tool = this.inventory[toolIdx]!;
          const maxU = tool.maxUses ?? 2;
          const nextUses = (tool.uses ?? maxU) - 1;
          if (nextUses <= 0) {
            this.inventory[toolIdx] = null;
          } else {
            tool.uses = nextUses;
            tool.maxUses = maxU;
          }
          door.unlocked = true;
          door.open = true;
          this.doorsUnlockedCount += 1;
          this.collisions.setEnabled(door.colliderId, false);
          this.audio.playDoorBreakCrack();
          this.screenShake = 0.24;
          this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 28);
          this.callbacks.onTransientMessage('planks_broken');
          this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true });
          this.updateCulling();
        } else {
          this.audio.playLockedRattle();
          const label = door.requiredItem
            ? this.introLanguage === 'ar'
              ? ITEM_NAMES[door.requiredItem].ar
              : ITEM_NAMES[door.requiredItem].en
            : '';
          this.callbacks.onTransientMessage('need_item', label);
        }
      }
      this.emitHud();
      return;
    }

    if (door.lockType === 'keypad') {
      this.activeKeypadDoorId = door.id;
      this.audio.playKeypadBeep(520);
      this.callbacks.onKeypadOpen({
        doorId: door.id,
        titleAr: door.keypadTitleAr || door.labelNameAr,
        titleEn: door.keypadTitleEn || door.labelNameEn,
      });
      return;
    }

    if (door.lockType === 'hold') {
      if (door.requiredItem && !this.hasItemKind(door.requiredItem)) {
        this.audio.playLockedRattle();
        const label =
          this.introLanguage === 'ar'
            ? ITEM_NAMES[door.requiredItem].ar
            : ITEM_NAMES[door.requiredItem].en;
        this.callbacks.onTransientMessage('need_item', label);
      } else {
        door.unlocked = true;
        door.open = true;
        this.collisions.setEnabled(door.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.emitWorldEvent({ kind: 'door', doorId: door.id, unlocked: true, open: true });
        this.updateCulling();
        this.emitHud();
      }
    }
  }

  // === EVENTS ===
  private readonly handleResize = () => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 76 : 66;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private readonly handleKeyDown = (e: KeyboardEvent) => {
    // Allow F1-F12 customizable PC hotkeys even outside Pointer Lock
    if (F_KEYS.includes(e.code as FKeyCode)) {
      e.preventDefault();
      if (!e.repeat && this.mode === 'playing') {
        this.callbacks.onFKeyPressed?.(e.code as FKeyCode);
      }
      return;
    }
    if (e.code === 'Escape' && this.mode === 'playing') {
      this.callbacks.onPauseRequested();
      return;
    }
    this.keysHeld.add(e.code);
    if (e.key) this.arabicKeysHeld.add(e.key);
    if (this.mode !== 'playing' || this.paused) return;

    // Quick 180° turn with Q (physical KeyQ or Arabic ض)
    if ((e.code === 'KeyQ' || e.key === 'ض') && !e.repeat) {
      this.triggerQuickTurn();
      return;
    }

    if (e.code === this.moveKeyBindings.interact || e.code === 'KeyE' || e.key === 'ث') {
      this.setInteractHeld(true);
      if (!e.repeat) this.triggerInteract();
      return;
    }
    if (e.repeat) return;

    if (e.code === 'KeyF' || e.key === 'ب') this.toggleFlashlight();
    else if (e.code === 'KeyT' || e.key === 'ف') this.toggleRedFlashlight();
    else if (e.code === 'KeyB' || e.key === 'لا') this.triggerBarricadeDoor();
    else if (e.code === 'Space') this.triggerJump();
    else if (e.code === 'KeyH' || e.key === 'ا') this.triggerHide();
    else if (e.code === 'KeyV' || e.key === 'ر') this.triggerStrike();
    else if (e.code === 'KeyC' || e.key === 'ؤ' || e.code === 'ControlLeft') this.toggleCrouch();
    else if (e.code === 'KeyG' || e.key === 'ل') this.dropSelectedItem();
    else if (e.code === 'KeyU' || e.key === 'ع') this.useSelectedItem();
    else if (e.code === 'KeyR' || e.key === 'ق') {
      const batIdx = this.inventory.findIndex((i) => i && i.kind === 'battery');
      if (batIdx !== -1) {
        this.selectedSlot = batIdx;
        this.useSelectedItem();
      }
    } else if (e.code.startsWith('Digit')) {
      const n = parseInt(e.code.replace('Digit', ''), 10);
      if (n >= 1 && n <= 5) this.selectSlot(n - 1);
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
    if (e.key) this.arabicKeysHeld.delete(e.key);
    if (e.code === this.moveKeyBindings.interact || e.code === 'KeyE' || e.key === 'ث') this.setInteractHeld(false);
  };

  private readonly handleWindowBlur = () => {
    this.keysHeld.clear();
    this.arabicKeysHeld.clear();
    this.joystickX = 0;
    this.joystickY = 0;
    this.sprintHeld = false;
    this.dragLooking = false;
    this.setInteractHeld(false);
  };

  private readonly handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private readonly handleMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'playing' || this.paused) return;
    if (this.controlMode === 'keyboard') {
      // Right Click = primary interaction on PC (mouse movement controls camera only)
      if (e.button === 2) {
        e.preventDefault();
        this.setInteractHeld(true);
        this.triggerInteract();
        return;
      }
      if (document.pointerLockElement !== this.renderer.domElement) {
        this.renderer.domElement.requestPointerLock?.();
      }
      return;
    }
    if (e.button === 2) {
      e.preventDefault();
      this.setInteractHeld(true);
      this.triggerInteract();
      return;
    }
    if (e.button === 0) {
      this.dragLooking = true;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
    }
  };

  private readonly handleMouseMove = (e: MouseEvent) => {
    if ((this.mode !== 'playing' && this.mode !== 'dev_director') || this.paused) return;
    if (this.controlMode === 'keyboard' && document.pointerLockElement === this.renderer.domElement) {
      this.addLookDelta(e.movementX, e.movementY);
      return;
    }
    if (!this.dragLooking) return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.addLookDelta(dx, dy);
  };

  private readonly handleMouseUp = (e: MouseEvent) => {
    this.dragLooking = false;
    if (e.button === 2) {
      this.setInteractHeld(false);
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.handleMouseDown);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  // === MAIN LOOP ===
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private readonly loop = (nowMs: number) => {
    if (this.disposed) return;

    if (!this.isSoftwareGl) {
      // Uncapped loop for 144Hz/120Hz/90Hz smoothness; cap only when user explicitly selects <= 60 or Low-End mode
      if (this.lowEndMode || this.targetFps <= 60) {
        const effFps = this.lowEndMode ? Math.min(this.targetFps, 30) : this.targetFps;
        const minInterval = 1000 / effFps - 2.0;
        if (nowMs - this.lastRenderMs < minInterval) {
          this.frameId = requestAnimationFrame(this.loop);
          return;
        }
      }
      this.lastRenderMs = nowMs;
    }

    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    // Tight 33ms delta-time cap prevents physics spikes & keeps mobile controls silky smooth
    const dt = Math.min(Math.max(rawDt, 0.001), 0.033);

    // Rolling FPS counter & Smart Performance adaptive resolution scaling
    if (rawDt > 0.001 && rawDt < 0.25) {
      this.fpsSampleAccum += rawDt;
      this.fpsSampleFrames += 1;
      if (this.fpsSampleAccum >= 1.2) {
        this.currentFps = Math.round(this.fpsSampleFrames / this.fpsSampleAccum);
        this.fpsSampleAccum = 0;
        this.fpsSampleFrames = 0;
        if (this.smartPerformance && !this.isSoftwareGl && this.mode === 'playing') {
          if (this.currentFps < this.targetFps * 0.78 && this.smartScaleFactor > 0.75) {
            this.smartScaleFactor = Math.max(0.75, this.smartScaleFactor - 0.12);
            this.renderer.setPixelRatio(this.basePixelRatio * this.smartScaleFactor);
          } else if (this.currentFps >= this.targetFps * 0.96 && this.smartScaleFactor < 1.0) {
            this.smartScaleFactor = Math.min(1.0, this.smartScaleFactor + 0.05);
            this.renderer.setPixelRatio(this.basePixelRatio * this.smartScaleFactor);
          }
        }
      }
    }

    if (!this.paused) {
      // Anime 0.05s Hit-Stop freeze frame on legendary impacts (still ticks shake!)
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        this.camShake.apply(dt, this.camera);
        this.renderer.render(this.scene, this.camera);
        if (this.isSoftwareGl) {
          this.afterDraw(() => this.loop(performance.now()));
        } else {
          this.frameId = requestAnimationFrame(this.loop);
        }
        return;
      }

      // Guarantee 3: Cinematic slow-motion time scale on fatal/climactic moments!
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
        this.timeScale = THREE.MathUtils.damp(this.timeScale, PHYSICS_CONFIG.GORILLA_LEGENDARY_SLOW_MO, 12, dt);
      } else {
        this.timeScale = THREE.MathUtils.damp(this.timeScale, 1.0, 9, dt);
      }
      const scaledDt = dt * this.timeScale;
      this.elapsed += scaledDt;
      this.updateAtmosphereAndAnimations(scaledDt);

      if (this.mode === 'menu') {
        this.updateMenuCamera();
      } else if (this.mode === 'intro') {
        this.updateIntroCamera(dt);
      } else if (this.mode === 'awakening') {
        this.updateAwakening(dt);
      } else if (this.mode === 'playing') {
        this.updateGameplay(scaledDt);
        this.updatePhase1WorldSystems(scaledDt);
      } else if (this.mode === 'dev_director') {
        this.updateDevDirector(dt);
      }

      if (this.mode !== 'dev_director') {
        if (this.shoveShakeTimer > 0) {
          this.shoveShakeTimer = Math.max(0, this.shoveShakeTimer - dt);
          this.camShake.setMin(0.28);
        }
        this.camShake.apply(dt, this.camera);
      }
      this.updateFlashlight(scaledDt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private updateAtmosphereAndAnimations(dt: number): void {
    this.dust.update(dt);
    this.remoteAvatars.forEach((avatar) => {
      const dist = avatar.group.position.distanceTo(this.camera.position);
      avatar.update(dt, dist);
    });

    // Animate & expire Quick Ping 3D beacons
    for (let i = this.activePings.length - 1; i >= 0; i--) {
      const p = this.activePings[i];
      p.timeLeft -= dt;
      p.mesh.rotation.y += dt * 3.2;
      p.mesh.position.y = p.y + Math.sin(this.elapsed * 5 + i) * 0.1;
      if (p.timeLeft <= 0) {
        p.mesh.removeFromParent();
        this.activePings.splice(i, 1);
      }
    }

    if (this.curtainLeft && this.curtainRight && this.activeFloorIdx === 0) {
      const sway = Math.sin(this.elapsed * 0.72) * 0.05 + Math.sin(this.elapsed * 1.43) * 0.02;
      this.curtainLeft.rotation.x = 0.03 + sway;
      this.curtainRight.rotation.x = 0.025 - sway * 0.8;
      // Room 404 exterior courtyard vista (swaying dark green grass, forest, glowing monster eyes & lightning!)
      const lAlpha = this.visitorFlash ? 0.92 : Math.max(0, Math.sin(this.elapsed * 0.43) > 0.992 ? 0.72 : 0);
      this.room404WindowUpdate?.(this.elapsed, lAlpha);
    }

    // Animate wind-swaying dark green grass in courtyard & clean breeze audio near windows
    if (this.activeFloorIdx === COURTYARD_FLOOR_IDX || this.mode === 'intro') {
      this.phase3.updateGrass(this.elapsed);
    }
    if (this.mode === 'playing') {
      const winDist = this.activeFloorIdx === 0 ? Math.hypot(this.playerX - -3.2, this.playerZ - -0.1) : 99;
      const outdoorWind = this.activeFloorIdx === COURTYARD_FLOOR_IDX || this.activeFloorIdx === ROOF_FLOOR_IDX ? 0.65 : 0;
      const winProx = Math.max(outdoorWind, THREE.MathUtils.clamp(1 - winDist / 5.2, 0, 1) * 0.82);
      this.audio.updateWindowWindAmbience(winProx);
    } else {
      this.audio.updateWindowWindAmbience(0);
    }

    // Animate all doors smoothly (skipping any door currently being manually peek-dragged)
    this.allDoors.forEach((d) => {
      if (this.doorPeekActive && this.doorDragId === d.id) return;
      const target = d.open ? d.openDir : 0;
      if (Math.abs(d.angle - target) > 0.001) {
        d.angle = THREE.MathUtils.damp(d.angle, target, 5.2, dt);
        if (d.pivot2) {
          d.pivot.rotation.y = d.angle;
          d.pivot2.rotation.y = -d.angle;
        } else {
          d.pivot.rotation.y = d.angle;
        }
      }
    });

    // Animate all openable cabinets & sliding drawers smoothly
    this.allContainers.forEach((c) => {
      const target = c.open ? c.openValue : 0;
      if (Math.abs(c.current - target) > 0.001) {
        c.current = THREE.MathUtils.damp(c.current, target, 6.8, dt);
        if (c.kind === 'door') c.target.rotation.y = c.current;
        else c.target.position.z = (c.baseZ ?? 0) + c.current;
      }
    });

    // Physics drop/bounce update for dropped items (tool-specific sound!)
    for (const ent of this.worldItems) {
      if (!ent.falling) continue;
      ent.vy -= 14.0 * dt;
      ent.mesh.position.y += ent.vy * dt;
      if (ent.mesh.position.y <= ent.groundY) {
        ent.mesh.position.y = ent.groundY;
        if (Math.abs(ent.vy) > 1.2) {
          ent.vy = -ent.vy * 0.28;
          this.audio.playItemDropByType(this.getDropSoundType(ent.kind));
        } else {
          ent.vy = 0;
          ent.falling = false;
        }
      }
    }

    // Animate Car Trunks/Hoods & Service Panels & Escape Gate
    for (const cp of this.phase3.cars) {
      if (!cp.pivot) continue;
      const target = cp.open ? cp.openValue : 0;
      if (Math.abs(cp.current - target) > 0.002) {
        cp.current = THREE.MathUtils.damp(cp.current, target, 6.0, dt);
        cp.pivot.rotation.x = cp.current;
      }
    }
    for (const pnl of this.phase3.panels) {
      const target = pnl.open ? pnl.openValue : 0;
      if (Math.abs(pnl.current - target) > 0.002) {
        pnl.current = THREE.MathUtils.damp(pnl.current, target, 6.0, dt);
        pnl.pivot.rotation.y = pnl.current;
      }
    }
    if (this.phase3.gate.open && this.phase3.gate.angle < 1.35) {
      this.phase3.gate.angle = THREE.MathUtils.damp(this.phase3.gate.angle, 1.4, 3.0, dt);
      this.phase3.gate.leftPivot.rotation.y = this.phase3.gate.angle;
      this.phase3.gate.rightPivot.rotation.y = -this.phase3.gate.angle;
    }

    // Live ECG monitor inside Room 404
    if (this.activeFloorIdx === 0) {
      const beatFired = this.ecgTex.update(dt, this.ecgActive);
      this.ecgTex.bpm = 72 + Math.sin(this.elapsed * 0.35) * 4;
      if (this.ecgScreenMat) this.ecgScreenMat.emissiveIntensity = this.ecgActive ? (beatFired ? 1.3 : 0.85) : 0.06;
      if (this.ecgLight) this.ecgLight.intensity = this.ecgActive ? (beatFired ? 0.95 : 0.45) : 0.04;
      if (beatFired && (this.mode === 'awakening' || this.mode === 'playing')) {
        const dist = Math.hypot(
          this.camera.position.x - this.ecgWorldPos.x,
          this.camera.position.z - this.ecgWorldPos.z,
        );
        const factor = THREE.MathUtils.clamp(1 - dist / 7.5, 0, 1);
        this.audio.playECGBeep(factor);
      }
    }

    // Phase 5: Running water faucet shimmer + bloody transformation on approach (< 3.4m) + Stalker sound attraction!
    let closestWaterFactor = 0;
    let loudestFaucet: RunningFaucetRecord | null = null;
    for (const f of this.builtWorld.faucets) {
      if (!f.running) continue;
      if (f.floorIdx === this.activeFloorIdx) {
        const pulse = 0.88 + Math.sin(this.elapsed * 22 + f.worldPos.x) * 0.14;
        f.streamMesh.scale.set(pulse, 1, pulse);
        const wd = Math.hypot(this.playerX - f.worldPos.x, this.playerZ - f.worldPos.z);
        const wf = THREE.MathUtils.clamp(1 - wd / 11.5, 0, 1);
        if (wf > closestWaterFactor) {
          closestWaterFactor = wf;
          loudestFaucet = f;
        }
        // Clear water shifts to dark crimson blood when player approaches!
        const bloodBlend = THREE.MathUtils.clamp(1 - (wd - 1.4) / 2.2, 0, 1);
        const sm = f.streamMesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        const pm = f.puddleMesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        if (sm?.color) sm.color.lerpColors(this.waterStreamColor, this.bloodFaucetColor, bloodBlend);
        if (pm?.color) pm.color.lerpColors(this.waterStreamColor, this.bloodFaucetColor, bloodBlend);
      }
    }
    this.audio.updateWaterFlow(this.mode === 'playing' ? closestWaterFactor : 0);
    if (this.mode === 'playing' && loudestFaucet && closestWaterFactor > 0.35) {
      this.faucetAlertTimer -= dt;
      if (this.faucetAlertTimer <= 0) {
        this.faucetAlertTimer = 6.5;
        this.alertStalker(loudestFaucet.worldPos.x, loudestFaucet.worldPos.z, loudestFaucet.floorIdx, 13);
      }
    }

    // Night Weather System (NO sun! Crescent / Full / Blood Moon + 3D Rain / Snow) + Spatialized Rain Audio
    this.weather.update(dt, this.elapsed);
    if (this.mode === 'playing' && this.weather.weatherType === 'rain') {
      const rainFactor =
        this.activeFloorIdx === COURTYARD_FLOOR_IDX
          ? 1.0
          : this.activeFloorIdx === BASEMENT_FLOOR_IDX
            ? 0.08
            : Math.max(0.14, THREE.MathUtils.clamp((Math.abs(this.playerX) - 10) / 14, 0, 0.72));
      this.audio.updateRainAmbience(dt, rainFactor);
    }

    // Room 406 Projector 40s Film Update (resumes gameplay BGM when finished)
    if (this.projector.update(dt)) {
      this.audio.stopProjectorMusic(true);
      this.emitHud();
    }

    // ─── Phase 4 Live Simulation Loop ───
    // 1. Polaroid flash fade & entity stun timers
    if (this.polaroidFlashAlpha > 0) this.polaroidFlashAlpha = Math.max(0, this.polaroidFlashAlpha - dt * 2.1);
    if (this.zombieBlindedTimer > 0) this.zombieBlindedTimer = Math.max(0, this.zombieBlindedTimer - dt);
    if (this.clownBlindedTimer > 0) this.clownBlindedTimer = Math.max(0, this.clownBlindedTimer - dt);
    if (this.ghostRevealTimer > 0) this.ghostRevealTimer = Math.max(0, this.ghostRevealTimer - dt);

    // 2. Lighter warm flicker & slow fuel drain
    const nearLitCandle = this.candles.some(
      (c) => c.lit && c.floorIdx === this.activeFloorIdx && Math.hypot(this.playerX - c.x, this.playerZ - c.z) < 4.5,
    );
    if (this.mode === 'playing' && this.lighterOn && this.hasItemKind('lighter') && this.lighterFuel > 0) {
      this.lighterFuel = Math.max(0, this.lighterFuel - dt * 0.42);
      const lSlot = this.inventory.find((i) => i?.kind === 'lighter');
      if (lSlot) lSlot.uses = Math.round(this.lighterFuel);
      if (this.lighterFuel <= 0) this.lighterOn = false;
      this.lighterLight.position.set(this.playerX, this.playerFootY + 1.38, this.playerZ);
      this.lighterLight.intensity = 2.6 + Math.sin(this.elapsed * 19) * 0.35;
    } else {
      this.lighterLight.intensity = THREE.MathUtils.damp(this.lighterLight.intensity, 0, 12, dt);
    }

    // 3. Candles subtle flicker
    for (const c of this.candles) {
      if (c.lit && c.group.visible) {
        const fl = 0.88 + Math.sin(this.elapsed * 14 + c.x) * 0.14;
        c.flame.scale.set(fl, 0.9 + Math.sin(this.elapsed * 21) * 0.16, fl);
        c.light.intensity = 4.2 * fl;
      }
    }

    // Snow/blizzard slowdown permanently removed — keep coldLevel at 0!
    this.coldLevel = 0;

    // 5. EMF Danger Detector proximity scan (0..5) + beeps
    if (this.mode === 'playing' && this.hasItemKind('emf_meter')) {
      let minDist = 99;
      if (this.stalkerFloorIdx === this.activeFloorIdx) {
        minDist = Math.min(minDist, Math.hypot(this.playerX - this.stalkerX, this.playerZ - this.stalkerZ));
      }
      if (this.zombieActive && this.zombieFloorIdx === this.activeFloorIdx) {
        minDist = Math.min(minDist, Math.hypot(this.playerX - this.zombieX, this.playerZ - this.zombieZ));
      }
      if (this.clownFloorIdx === this.activeFloorIdx) {
        minDist = Math.min(minDist, Math.hypot(this.playerX - this.clownX, this.playerZ - this.clownZ));
      }
      this.allDoors.forEach((d) => {
        if (d.lockType === 'keypad' && !d.unlocked && d.floorIdx === this.activeFloorIdx) {
          minDist = Math.min(minDist, Math.hypot(this.playerX - d.pivot.position.x, this.playerZ - d.pivot.position.z) + 1.5);
        }
      });
      this.emfLevel = minDist < 3 ? 5 : minDist < 6 ? 4 : minDist < 10 ? 3 : minDist < 14 ? 2 : minDist < 18 ? 1 : 0;
      if (this.emfLevel >= 2) {
        this.emfBeepTimer -= dt;
        if (this.emfBeepTimer <= 0) {
          this.emfBeepTimer = THREE.MathUtils.lerp(0.95, 0.22, (this.emfLevel - 1) / 4);
          this.audio.playEmfBeep(this.emfLevel);
        }
      }
    } else {
      this.emfLevel = 0;
    }

    // 6. Toxic Vapor Cloud & Poison (drains 1/10 = 10 HP every 2 seconds!)
    if (this.toxicActiveTimer > 0) {
      this.toxicActiveTimer -= dt;
      this.toxicCloud.group.visible = this.toxicFloorIdx === this.activeFloorIdx;
      this.toxicCloud.mat.opacity = Math.min(0.35, this.toxicActiveTimer * 0.08);
      if (this.toxicActiveTimer <= 0) this.toxicCloud.group.visible = false;
      if (
        this.mode === 'playing' &&
        this.toxicFloorIdx === this.activeFloorIdx &&
        Math.hypot(this.playerX - this.toxicX, this.playerZ - this.toxicZ) < 2.2
      ) {
        this.poisonTimer = Math.max(this.poisonTimer, 4.0);
      }
    }
    if (this.mode === 'playing' && this.poisonTimer > 0 && !this.downed) {
      this.poisonTimer -= dt;
      this.poisonTickAccum += dt;
      if (this.poisonTickAccum >= 2.0) {
        this.poisonTickAccum = 0;
        this.health = Math.max(0, this.health - 10); // Exact 1/10 health every 2s
        if (this.health <= 0) this.triggerCaught('trap');
      }
    }

    // 7. Bleeding Blood Decals (expire after 5 minutes / 300s)
    for (const b of this.bleedPool) {
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= 300) {
        b.active = false;
        b.mesh.visible = false;
      } else {
        b.mesh.visible = b.floorIdx === this.activeFloorIdx;
      }
    }
    if (this.mode === 'playing' && this.bleeding && !this.isHiding) {
      this.bleedTickAccum += dt;
      if (this.bleedTickAccum >= 3.2) {
        this.bleedTickAccum = 0;
        const slot = this.bleedPool.find((x) => !x.active) || this.bleedPool[0];
        slot.active = true;
        slot.age = 0;
        slot.floorIdx = this.activeFloorIdx;
        slot.mesh.position.set(this.playerX, this.playerFootY + 0.015, this.playerZ);
        slot.mesh.rotation.z = Math.random() * Math.PI * 2;
        slot.mesh.visible = true;
      }
    }

    // 8. Cursed Landline Phones (periodic eerie ring + slow handset lift)
    if (this.phoneHeldTimer > 0) {
      this.phoneHeldTimer = Math.max(0, this.phoneHeldTimer - dt);
    } else {
      for (const ph of this.landlinePhones) {
        if (ph.held) {
          ph.held = false;
          ph.handset.position.lerp(new THREE.Vector3(0, 0.13, -0.025), 0.15);
        }
      }
    }
    for (const ph of this.landlinePhones) {
      const targetY = ph.held ? 0.38 : 0.13;
      ph.handset.position.y = THREE.MathUtils.damp(ph.handset.position.y, targetY, 4, dt);
    }
    if (this.mode === 'playing' && !this.isPlayerInRoom404()) {
      this.phoneRingCooldown -= dt;
      if (this.phoneRingCooldown <= 0) {
        this.phoneRingCooldown = 52 + Math.random() * 28;
        const nearPh = this.landlinePhones.find((x) => x.floorIdx === this.activeFloorIdx);
        if (nearPh) {
          nearPh.ringing = true;
          this.audio.playPhoneRing();
        }
      }
    }

    // 9. Slow tool durability decay on continuous flashlight/UV use
    if (this.mode === 'playing' && (this.flashlightOn || this.uvOn)) {
      this.toolDecayAccum += dt;
      if (this.toolDecayAccum >= 12) {
        this.toolDecayAccum = 0;
        const activeKind: ItemKind = this.uvOn ? 'uv_flashlight' : 'flashlight';
        const it = this.inventory.find((i) => i?.kind === activeKind);
        if (it && typeof it.uses === 'number' && it.uses > 1) {
          it.uses -= 1;
        }
      }
    }

    // Live CCTV Surveillance Rooms (throttled ~5 Hz inside CctvMonitorWall, ONLY when nearby!)
    const nearDirectorCctv =
      this.activeFloorIdx === 0 && Math.hypot(this.playerX - 15.6, this.playerZ - 0.85) < 8.5;
    const nearGuardCctv =
      this.activeFloorIdx === COURTYARD_FLOOR_IDX &&
      Math.hypot(this.playerX + 38.2, this.playerZ - 16.2) < 9.5;
    if (nearDirectorCctv || nearGuardCctv) {
      const players = [
        {
          x: this.playerX,
          z: this.playerZ,
          floorIdx: this.activeFloorIdx,
          color: '#7bf0c2',
          size: 5,
        },
      ];
      this.remoteAvatars.forEach((av) => {
        players.push({
          x: av.currentX,
          z: av.currentZ,
          floorIdx: av.currentFloorIdx,
          color: '#9bd8ff',
          size: 4.5,
        });
      });
      const cctvSnap = {
        elapsed: this.elapsed,
        players,
        stalker: {
          x: this.stalkerX,
          z: this.stalkerZ,
          floorIdx: this.stalkerFloorIdx,
          color: '#ff4242',
          size: 6,
        },
        zombie: this.zombieActive
          ? {
              x: this.zombieX,
              z: this.zombieZ,
              floorIdx: this.zombieFloorIdx,
              color: '#f97316',
              size: 6,
            }
          : null,
        dog: this.phase3.guardDog
          ? {
              x: this.phase3.guardDog.x,
              z: this.phase3.guardDog.z,
              floorIdx: COURTYARD_FLOOR_IDX,
              color: '#fbbf24',
              size: 4.5,
            }
          : null,
        ghosts: this.ghosts
          .filter((g) => g.model.group.visible)
          .map((g) => ({
            x: g.x,
            z: g.z,
            floorIdx: g.floorIdx,
            color: '#c4b5fd',
            size: 4,
          })),
        wingPowered: this.wingSys.fuseBoxes.map((b) => b.powered),
        moonPhase: this.weather.moonPhase,
        weatherType: this.weather.weatherType,
      };
      if (nearDirectorCctv) this.directorCctv.update(this.elapsed, cctvSnap);
      if (nearGuardCctv) this.guardCctv.update(this.elapsed, cctvSnap);
    }

    // Interior Elevator movement & cab teleportation
    if (this.elevatorMoving) {
      this.elevatorMoveTimer -= dt;
      if (this.elevatorMoveTimer <= 0) {
        const oldFloor = this.elevatorFloor;
        const playerInsideCab =
          this.activeFloorIdx === oldFloor &&
          Math.abs(this.playerX - ELEVATOR_X) <= 0.92 &&
          this.playerZ >= ELEVATOR_DOOR_Z - 1.1 &&
          this.playerZ <= ELEVATOR_DOOR_Z + 0.35;

        this.elevatorFloor = this.elevatorTargetFloor;
        this.elevatorMoving = false;
        this.applyElevatorDoorPositions();
        updateElevatorIndicator(this.elevatorStops, this.elevatorFloor);
        this.audio.playElevatorDing();

        if (playerInsideCab) {
          this.activeFloorIdx = this.elevatorFloor;
          this.playerFootY = -this.elevatorFloor * 4.0;
          this.updateCulling();
        }
        this.emitHud();
      }
    }

    // 8 Wing Fuse Boxes: mixed dead, dusty/dim, and continuously flickering bulbs + occasional random blackout!
    if (this.mode === 'playing') {
      this.blackoutEventTimer -= dt;
      if (this.blackoutEventTimer <= 0) {
        this.blackoutEventTimer = 75 + Math.random() * 60;
        const poweredBoxes = this.wingSys.fuseBoxes.filter((b) => b.powered);
        if (poweredBoxes.length > 0) {
          const victim = poweredBoxes[Math.floor(Math.random() * poweredBoxes.length)];
          victim.powered = false;
          victim.ledMat.color.setHex(0xff3b30);
          victim.ledMat.emissive.setHex(0xff2820);
          this.audio.playFuseSnap(false);
          if (victim.floorIdx === this.activeFloorIdx) {
            this.callbacks.onTransientMessage('power_out');
          }
        }
      }
    }
    for (const fb of this.wingSys.fuseBoxes) {
      const targetDoor = fb.open ? -1.45 : 0;
      if (Math.abs(fb.doorPivot.rotation.y - targetDoor) > 0.005) {
        fb.doorPivot.rotation.y = THREE.MathUtils.damp(fb.doorPivot.rotation.y, targetDoor, 7.0, dt);
      }
      const activeFloor = fb.floorIdx === this.activeFloorIdx;
      for (const bl of fb.lights) {
        if (!activeFloor || !fb.powered || bl.behavior === 'dead') {
          bl.light.intensity = 0;
          bl.tubeMat.emissiveIntensity = 0;
        } else if (bl.behavior === 'flicker') {
          const fl = Math.sin(this.elapsed * 19 + bl.phase) > -0.35 && Math.sin(this.elapsed * 47 + bl.phase) > -0.7 ? 1 : 0.08;
          bl.light.intensity = bl.baseIntensity * fl;
          bl.tubeMat.emissiveIntensity = 1.4 * fl;
        } else {
          bl.light.intensity = bl.baseIntensity;
          bl.tubeMat.emissiveIntensity = bl.behavior === 'dusty' ? 0.55 : 0.9;
        }
      }
    }

    // Fridge smooth doors
    for (const fr of this.wingSys.fridges) {
      const target = fr.open ? -1.65 : 0;
      if (Math.abs(fr.angle - target) > 0.005) {
        fr.angle = THREE.MathUtils.damp(fr.angle, target, 6.5, dt);
        fr.doorPivot.rotation.y = fr.angle;
      }
    }

    // Cursed Radios eerie pulse + subtle Stalker attraction
    if (this.mode === 'playing') {
      this.radioAlertTimer -= dt;
      for (const r of this.wingSys.radios) {
        if (!r.on || r.floorIdx !== this.activeFloorIdx) continue;
        r.pulseTimer -= dt;
        if (r.pulseTimer <= 0) {
          r.pulseTimer = 2.6 + Math.random() * 2.2;
          const rd = Math.hypot(this.playerX - r.x, this.playerZ - r.z);
          this.audio.playRadioPulse(THREE.MathUtils.clamp(1 - rd / 16, 0, 1));
          if (this.radioAlertTimer <= 0) {
            this.radioAlertTimer = 8.0;
            this.alertStalker(r.x, r.z, r.floorIdx, 18);
          }
        }
      }
    }

    // Corridor fluorescent flicker across active floor
    this.flickerTimer -= dt;
    if (this.flickerTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.16) {
        this.flickerState = 0.08;
        this.flickerTimer = 0.05 + Math.random() * 0.09;
        if (this.mode === 'playing' || this.mode === 'awakening') this.audio.playFlickerSnap();
      } else if (roll < 0.3) {
        this.flickerState = 0.5;
        this.flickerTimer = 0.08 + Math.random() * 0.14;
      } else {
        this.flickerState = 1.0;
        this.flickerTimer = 0.45 + Math.random() * 1.9;
      }
    }
    const fl = this.builtWorld.flickerLights[this.activeFloorIdx];
    if (fl) {
      fl.light.intensity = fl.base * this.flickerState;
      fl.tubeMat.emissiveIntensity = 2.2 * this.flickerState;
    }
  }

  private updateMenuCamera(): void {
    const drift = this.elapsed * 0.2;
    this.camera.position.set(
      -1.2 + Math.sin(drift) * 0.45,
      1.54 + Math.sin(drift * 0.8) * 0.04,
      5.65 + Math.cos(drift * 0.6) * 0.16,
    );
    _lookTarget.set(12.5, 1.48, 5.8);
    this.camera.lookAt(_lookTarget);
  }

  private updateIntroCamera(rawDt: number): void {
    // Master DeltaTime Accumulator (exact 19.0s cinematic timeline, ZERO teleport / pop-in!)
    // Dramatic 0.5x slow-mo during statue shatter (16.0 - 17.5s)
    const isStatueSlowMo = this.introElapsed >= PHYSICS_CONFIG.INTRO_STATUE_SHATTER_START &&
      this.introElapsed < PHYSICS_CONFIG.INTRO_STATUE_SHATTER_END;
    const step = isStatueSlowMo ? rawDt * PHYSICS_CONFIG.INTRO_SLOW_MO_SCALE : rawDt;
    this.introElapsed += step;
    this.timeScale = isStatueSlowMo ? PHYSICS_CONFIG.INTRO_SLOW_MO_SCALE : 1.0;

    const t = this.introElapsed;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    this.updateCulling();

    // Smooth 0.4s cross-fade transitions across shot cuts (3, 6, 9, 12, 16, 17.5) & fade-to-black at end
    const cuts = [3.0, 6.0, 9.0, 12.0, 16.0];
    let cf = 0;
    for (const c of cuts) {
      const dist = Math.abs(t - c);
      if (dist < 0.2) {
        cf = Math.max(cf, 1 - dist / 0.2);
      }
    }
    if (t >= 18.55) {
      cf = Math.max(cf, THREE.MathUtils.clamp((t - 18.55) / 0.45, 0, 1));
    }
    this.introCrossFade = cf;

    if (t < 3.0) {
      // Shot 1 (0.0–3.0s): Aerial wide shot outside hospital approaching facade via CatmullRomCurve3 under rain & lightning
      if (fog) { fog.color.setHex(0x0b1622); fog.density = 0.011; }
      this.introBoostHemi.intensity = 1.25;
      this.introBoostDir.intensity = 1.4;
      const u = THREE.MathUtils.smoothstep(t, 0.0, 3.0);
      this.introExteriorCurve.getPointAt(u, this.camera.position);
      this.introExteriorLook.getPointAt(u, _lookTarget);
      this.camera.lookAt(_lookTarget);
    } else if (t < 6.0) {
      // Shot 2 (3.0–6.0s): Cross-fade into corridor middle CatmullRomCurve3 + Camera Raycast Offset (zero wall clip!)
      if (fog) { fog.color.setHex(0x060b0f); fog.density = 0.048; }
      this.introBoostHemi.intensity = 0.8;
      this.introBoostDir.intensity = 0.58;
      const u = THREE.MathUtils.smoothstep(t, 3.0, 6.0);
      evaluateSafeCameraOnCurve(
        this.introCorridorCurve,
        this.introCorridorLook,
        u,
        this.collisions,
        this.camera.position,
        _lookTarget,
        { floorIdx: 0, wallRadius: 0.46, minY: 1.45 },
      );
      this.camera.lookAt(_lookTarget);
    } else if (t < 9.0) {
      // Shot 3 (6.0–9.0s): Safe distant showcase of frozen mannequin.glb & ghost.glb crossing far end of corridor
      if (fog) { fog.color.setHex(0x06090c); fog.density = 0.045; }
      this.introBoostHemi.intensity = 0.78;
      this.introBoostDir.intensity = 0.52;
      const u = (t - 6.0) / 3.0;
      this.camera.position.set(THREE.MathUtils.lerp(-1.5, 1.8, u), 1.56, 5.78);
      clampCameraAwayFromWalls(this.camera.position, new THREE.Vector3(11.0, 1.5, 5.78), this.collisions, 0);
      if (this.ghosts[0]) {
        const gh = this.ghosts[0];
        gh.model.group.visible = true;
        gh.model.group.position.set(11.5, 0, THREE.MathUtils.lerp(4.4, 7.1, u));
        gh.model.group.rotation.y = Math.PI * 0.5;
        gh.model.glbHandle?.update(rawDt, { speed: 1.2, moving: true });
      }
      if (this.mannequins[0]) {
        const mn = this.mannequins[0];
        mn.group.visible = true;
        mn.group.position.set(6.4, 0, 4.95);
        mn.group.rotation.y = -Math.PI * 0.45;
      }
      _lookTarget.set(11.0, 1.48, 5.78);
      this.camera.lookAt(_lookTarget);
    } else if (t < 12.0) {
      // Shot 4 (9.0–12.0s): Basement B1 parking garage showcasing concrete pillars, cars, & the SINGLE ghoul.glb
      if (fog) { fog.color.setHex(0x040609); fog.density = 0.052; }
      this.introBoostHemi.intensity = 0.72;
      this.introBoostDir.intensity = 0.48;
      const u = (t - 9.0) / 3.0;
      this.stalkerModel.group.visible = true;
      const gx = THREE.MathUtils.lerp(-9.5, -2.5, u);
      this.stalkerModel.group.position.set(gx, BASEMENT_Y, 5.2);
      this.stalkerModel.group.rotation.y = Math.PI * 0.5;
      this.stalkerModel.glbHandle?.update(rawDt, { speed: 1.4, moving: true });
      this.camera.position.set(THREE.MathUtils.lerp(9.5, 1.2, u), BASEMENT_Y + 2.05, 6.4);
      _lookTarget.set(gx, BASEMENT_Y + 1.25, 4.6);
      this.camera.lookAt(_lookTarget);
    } else if (t < 16.0) {
      // Shot 5 (12.0–16.0s): Open rooftop under rain — 5 fighters (player1..5.glb) battling gorilla.glb in front of locked door
      if (fog) { fog.color.setHex(0x08101c); fog.density = 0.022; }
      this.introBoostHemi.intensity = 1.08;
      this.introBoostDir.intensity = 0.92;
      const u = (t - 12.0) / 4.0;
      this.camera.position.set(THREE.MathUtils.lerp(13.5, 8.2, u), ROOF_Y + 4.3, THREE.MathUtils.lerp(8.2, 5.6, u));
      _lookTarget.set(-5.2, ROOF_Y + 1.65, 0.2);
      this.camera.lookAt(_lookTarget);
      this.gorillaModel.group.visible = true;
      this.gorillaModel.group.position.set(-6.8, ROOF_Y, 0.2);
      this.gorillaModel.group.rotation.y = Math.PI / 2;
      this.gorillaModel.leftArm.rotation.x = -0.8 + Math.sin(t * 7.5) * 0.7;
      this.gorillaModel.rightArm.rotation.x = -0.8 - Math.sin(t * 7.5) * 0.7;
      this.gorillaModel.jaw.rotation.x = 0.25 + Math.abs(Math.sin(t * 5)) * 0.22;
      this.gorillaModel.glbHandle?.update(rawDt, { speed: 2.0, moving: true, attacking: true });
      for (let i = 0; i < this.introFighters.length; i++) {
        this.introFighters[i].update(rawDt, 14);
      }
    } else if (t < 17.5) {
      // Shot 6 (16.0–17.5s): 0.5x slow-mo statue shatter — glowing cracks ignite, InstancedMesh debris falls by gravity + dust cloud!
      const u = THREE.MathUtils.clamp((t - 16.0) / 1.5, 0, 1);
      if (!this.introShatterPlayed) {
        this.introShatterPlayed = true;
        this.audio.playStatueShatterDramatic();
        this.camShake.setMin(0.62);
        this.rooftop.statueDebris.visible = true;
        triggerStatueShatterBurst(this.rooftop);
        this.combatFX?.spawnDustCloud(-14.5, ROOF_Y, 7.2, 22, 1.35);
      }
      if (fog) { fog.color.setHex(0x09131f); fog.density = 0.026; }
      this.introBoostHemi.intensity = 1.15;
      this.introBoostDir.intensity = 0.98;
      this.camera.position.set(THREE.MathUtils.lerp(-9.8, -10.8, u), ROOF_Y + 2.2, THREE.MathUtils.lerp(7.9, 8.2, u));
      _lookTarget.set(-14.5, ROOF_Y + 1.9, 7.2);
      this.camera.lookAt(_lookTarget);
      // Light up glowing stone crack seams before crust breaks away
      this.rooftop.statueCrackMat.opacity = Math.min(1, u * 2.4);
      this.rooftop.statueCrackMat.emissiveIntensity = Math.min(2.6, u * 3.8);
      this.rooftop.statueGroup.visible = u < 0.42;
      this.rooftop.statueDebris.visible = true;
      for (let i = 0; i < this.rooftop.statueRockChunks.length; i++) {
        const ch = this.rooftop.statueRockChunks[i];
        const bp = ch.userData.basePos as THREE.Vector3;
        const dir = ch.userData.dir as THREE.Vector3;
        const fall = u * u * 3.2;
        ch.position.set(bp.x + dir.x * u * 1.6, Math.max(0.16, bp.y + dir.y * u * 0.85 - fall), bp.z + dir.z * u * 1.6);
        ch.rotation.x += step * 5.0;
        ch.rotation.z += step * 3.6;
      }
      stepStatueShatterPhysics(this.rooftop, step);
      this.combatFX?.update(step);
    } else {
      // Shot 7 (17.5–19.0s): Living zombie.glb emerges ON plinth (ROOF_Y + 0.44), walks & descends STEP BY STEP onto ROOF_Y floor!
      if (!this.introZombieDescentStarted) {
        this.introZombieDescentStarted = true;
        this.audio.playZombieBrutalKill();
        this.camShake.setMin(0.48);
        this.combatFX?.spawnDustCloud(-14.5, ROOF_Y, 7.2, 16, 1.1);
      }
      if (!this.introStingPlayed && t >= 18.25) {
        this.introStingPlayed = true;
        this.audio.playZombieFootstep(0.95);
      }
      this.rooftop.statueGroup.visible = false;
      this.rooftop.statueDebris.visible = true;
      stepStatueShatterPhysics(this.rooftop, rawDt);
      this.combatFX?.update(rawDt);

      this.zombieModel.group.visible = true;
      const u = THREE.MathUtils.clamp((t - 17.5) / 1.5, 0, 1);
      // Smooth continuous step-by-step descent from statue plinth height (ROOF_Y + 0.44) down onto rooftop floor (ROOF_Y)
      const smooth = THREE.MathUtils.smoothstep(u, 0.12, 0.88);
      const stepBob = u < 0.88 ? Math.abs(Math.sin(u * Math.PI * 3)) * 0.08 : 0;
      const zy = THREE.MathUtils.lerp(ROOF_Y + 0.44, ROOF_Y, smooth) + stepBob;
      const zx = -14.5 + smooth * 1.45;
      const zz = 7.2 + smooth * 0.25;
      this.zombieModel.group.position.set(zx, zy, zz);
      this.zombieModel.group.rotation.y = Math.atan2(-10.8 - zx, 8.2 - zz);
      const walkSwing = Math.sin(u * Math.PI * 4) * 0.48 * (1 - u * 0.4);
      this.zombieModel.leftLeg.rotation.x = walkSwing;
      this.zombieModel.rightLeg.rotation.x = -walkSwing;
      this.zombieModel.leftArm.rotation.x = -0.95 + walkSwing * 0.35;
      this.zombieModel.rightArm.rotation.x = -0.95 - walkSwing * 0.35;
      this.zombieModel.glbHandle?.update(rawDt, { speed: u < 0.88 ? 1.4 : 0.2, moving: u < 0.88 });
      this.camera.position.set(THREE.MathUtils.lerp(-10.8, -11.3, u), ROOF_Y + 1.85, THREE.MathUtils.lerp(8.2, 8.05, u));
      _lookTarget.set(zx, zy + 1.72, zz);
      this.camera.lookAt(_lookTarget);
    }

    this.hudEmitTimer -= rawDt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.04;
      this.emitHud();
    }

    if (t >= PHYSICS_CONFIG.INTRO_DURATION) {
      this.audio.stopIntroSequence();
      this.timeScale = 1.0;
      this.introCrossFade = 0;
      this.beginAwakening();
    }
  }

  private updateAwakening(dt: number): void {
    // Exact 5.0-second cinematic awakening:
    // 0-1s: Sudden nightmare wake + resuscitation gasp SFX (like rescued from drowning)
    // 1-4s: Realistic slow fade from pure black opening eyelids
    // 4-5s: Stand up from bed -> hide Skip button -> unlock controls seamlessly
    this.awakeningTime += dt;
    const t = this.awakeningTime;
    const sb = START_BEDS[(this.localSlot - 1) % START_BEDS.length];
    const bx = sb.x;
    const bz = sb.z;

    if (!this.awakeningGaspPlayed && t >= 0.05) {
      this.awakeningGaspPlayed = true;
      this.audio.playResuscitationGasp();
      this.camShake.setMin(0.42);
    }

    let x = bx;
    let y = 0.94;
    let z = bz - 0.35;
    let lookX = bx;
    let lookY = 2.9;
    let lookZ = bz + 0.55;
    let roll = 0;

    if (t < 1.0) {
      // Sudden nightmare shock jolt
      const j = 1 - t;
      y = 0.94 + Math.sin(t * 22) * 0.03 * j;
      lookY = THREE.MathUtils.lerp(3.1, 2.2, t);
      roll = Math.sin(t * 18) * 0.08 * j;
      this.blackoutAlpha = 0.92 - t * 0.14;
    } else if (t < 4.0) {
      // Slow realistic opening from dark while breathing heavily
      const u = THREE.MathUtils.smoothstep(t, 1.0, 4.0);
      this.blackoutAlpha = THREE.MathUtils.lerp(0.78, 0.0, u);
      y = THREE.MathUtils.lerp(0.95, 1.18, u);
      lookX = bx + Math.sin((t - 1.0) * 1.4) * 0.65;
      lookY = THREE.MathUtils.lerp(2.5, 1.42, u);
      lookZ = bz + 0.8 + u * 0.8;
      roll = Math.sin((t - 1.0) * 1.8) * 0.03 * (1 - u);
    } else {
      // Second 5: Rise smoothly from bed and stand!
      this.blackoutAlpha = 0;
      const u = THREE.MathUtils.smoothstep(t, 4.0, 5.0);
      x = THREE.MathUtils.lerp(bx, sb.standX, u);
      y = THREE.MathUtils.lerp(1.18, STAND_EYE_HEIGHT, u);
      z = THREE.MathUtils.lerp(bz - 0.25, sb.standZ, u);
      lookX = THREE.MathUtils.lerp(bx, 0.8, u);
      lookY = THREE.MathUtils.lerp(1.38, 1.48, u);
      lookZ = THREE.MathUtils.lerp(bz + 1.2, 4.0, u);
      roll = 0;
    }

    this.camera.position.set(x, y, z);
    _lookTarget.set(lookX, lookY, lookZ);
    this.camera.lookAt(_lookTarget);
    this.camera.rotation.z += roll;

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.04;
      this.emitHud();
    }
    if (t >= this.awakeningDuration) this.finishAwakening();
  }

  private getEyelidState(): { open: number; blur: number } {
    if (this.pianoSleepActive) {
      const st = this.pianoSleepElapsed; // 0..15s sleep cycle
      if (st < 2.2) {
        const u = st / 2.2;
        return { open: THREE.MathUtils.lerp(1.0, 0.02, u), blur: THREE.MathUtils.lerp(0, 5.5, u) };
      }
      if (st < 12.2) return { open: 0.02, blur: 6.0 };
      const u = THREE.MathUtils.smoothstep(st, 12.2, 15.0);
      return { open: THREE.MathUtils.lerp(0.02, 1.0, u), blur: THREE.MathUtils.lerp(6.0, 0, u) };
    }
    if (this.mode !== 'awakening') return { open: 1, blur: 0 };
    const t = this.awakeningTime;
    if (t < 1.0) return { open: 0.04, blur: 5.5 };
    if (t < 4.0) {
      const u = THREE.MathUtils.smoothstep(t, 1.0, 4.0);
      return { open: THREE.MathUtils.lerp(0.04, 0.94, u), blur: THREE.MathUtils.lerp(5.5, 0.5, u) };
    }
    const u = THREE.MathUtils.smoothstep(t, 4.0, 5.0);
    return { open: THREE.MathUtils.lerp(0.94, 1.0, u), blur: THREE.MathUtils.lerp(0.5, 0, u) };
  }

  /**
   * Phase 5 Public Controls: Corner Peeking, Wall Writing (Blood/Chalk), and Solo Auto-Checkpoint
   */
  setPeekSide(side: -1 | 0 | 1): void {
    this.peekingSide = side;
    this.emitHud();
  }

  cycleWallWriteMode(): void {
    const order: ('off' | 'blood' | 'chalk')[] = ['off', 'blood', 'chalk'];
    this.wallWriteMode = order[(order.indexOf(this.wallWriteMode) + 1) % order.length];
    if (this.wallWriteMode !== 'off') {
      this.tryWriteOnWall();
    }
    this.emitHud();
  }

  tryWriteOnWall(): void {
    if (this.wallWriteMode === 'off' || this.mode !== 'playing') return;
    _raycaster.setFromCamera(_centerNDC, this.camera);
    const hits = _raycaster.intersectObjects(this.scene.children, true);
    const hit = hits.find(
      (h) => h.distance > 0.35 && h.distance < 3.4 && h.face && h.object instanceof THREE.Mesh && h.object.visible,
    );
    if (!hit || !hit.face) return;
    const decal = this.wallWritePool[this.wallWriteCursor % this.wallWritePool.length];
    this.wallWriteCursor += 1;
    decal.material = this.wallWriteMode === 'blood' ? this.wallBloodMat : this.wallChalkMat;
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
    decal.position.copy(hit.point).addScaledVector(normal, 0.024);
    decal.lookAt(decal.position.clone().add(normal));
    decal.visible = true;
    this.audio.playWallWrite(this.wallWriteMode);
    this.callbacks.onTransientMessage('wall_written', this.wallWriteMode === 'blood' ? 'BLOOD' : 'CHALK');
  }

  hasSoloCheckpoint(): boolean {
    return loadSoloCheckpoint() !== null;
  }

  saveCheckpointNow(): void {
    if (this.isMultiplayerSession || this.mode !== 'playing') return;
    saveSoloCheckpoint({
      savedAt: Date.now(),
      floorIdx: this.activeFloorIdx,
      x: this.playerX,
      z: this.playerZ,
      yaw: this.yaw,
      health: this.health,
      hunger: this.hunger,
      playSeconds: this.playSeconds,
      dayCount: this.dayCount,
      elevatorFueled: this.elevatorFueled,
      powerRoute: this.powerRoute,
      roomsVisited: this.builtWorld.rooms.filter((r) => r.visited).map((r) => r.roomNumber),
      unlockedDoors: Array.from(this.allDoors.values()).filter((d) => d.unlocked).map((d) => d.id),
      inventory: this.inventory.filter((x): x is InventoryItem => Boolean(x)).map((i) => ({
        uid: i.uid,
        kind: i.kind,
        nameAr: i.nameAr,
        nameEn: i.nameEn,
        quantity: i.quantity,
        uses: i.uses,
        maxUses: i.maxUses,
      })),
      revivesCount: this.revivesCount,
      doorsUnlockedCount: this.doorsUnlockedCount,
      gorillaDead: this.gorillaDead,
      f4DownGateUnlocked: this.f4DownGateUnlocked,
    });
  }

  resumeFromCheckpoint(): boolean {
    const cp = loadSoloCheckpoint();
    if (!cp) return false;
    this.resetGameplayState();
    this.activeFloorIdx = cp.floorIdx;
    this.playerX = cp.x;
    this.playerZ = cp.z;
    this.playerFootY = cp.floorIdx === ROOF_FLOOR_IDX ? ROOF_Y : cp.floorIdx === BASEMENT_FLOOR_IDX ? BASEMENT_Y : cp.floorIdx === COURTYARD_FLOOR_IDX ? COURTYARD_Y : -cp.floorIdx * 4.0;
    this.yaw = cp.yaw;
    this.targetYaw = cp.yaw;
    this.health = THREE.MathUtils.clamp(cp.health, 10, 100);
    this.hunger = THREE.MathUtils.clamp(cp.hunger, 10, 100);
    this.playSeconds = cp.playSeconds;
    this.dayCount = cp.dayCount;
    this.elevatorFueled = cp.elevatorFueled;
    this.powerRoute = cp.powerRoute;
    this.revivesCount = cp.revivesCount;
    this.doorsUnlockedCount = cp.doorsUnlockedCount;
    this.gorillaDead = cp.gorillaDead;
    this.f4DownGateUnlocked = cp.f4DownGateUnlocked;
    for (const r of this.builtWorld.rooms) {
      if (cp.roomsVisited.includes(r.roomNumber)) r.visited = true;
    }
    for (const did of cp.unlockedDoors) {
      const d = this.allDoors.get(did);
      if (d) {
        d.unlocked = true;
        this.collisions.setEnabled(d.colliderId, false);
      }
    }
    this.inventory = Array(MAX_INVENTORY_SLOTS).fill(null);
    cp.inventory.slice(0, MAX_INVENTORY_SLOTS).forEach((it, idx) => {
      this.inventory[idx] = {
        uid: it.uid,
        kind: it.kind as ItemKind,
        nameAr: it.nameAr,
        nameEn: it.nameEn,
        quantity: it.quantity,
        uses: it.uses,
        maxUses: it.maxUses,
      };
    });
    this.ensureStarterFlashlight();
    this.mode = 'playing';
    this.updateCulling();
    this.emitHud();
    return true;
  }

  private updateGameplay(dt: number): void {
    this.playSeconds += dt;
    if (this.weaponCooldown > 0) this.weaponCooldown -= dt;
    if (this.spawnGraceTimer > 0) this.spawnGraceTimer = Math.max(0, this.spawnGraceTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.4);

    // 0. Poll Gamepad API when controlMode === 'gamepad'
    const gp = this.pollGamepad(dt);

    // 1. Movement (locked cleanly in interactive/cinematic scenes: hiding, trap, downed, zombie execution, gorilla grab/throw!)
    let inputLen = 0;
    this.lastMoveForward = 0;
    const lockedByCutscene =
      this.zombieKillCutscene > 0 || this.gorillaGrabbingPlayer || this.gorillaThrowActive || this.gorillaRecoverTimer > 0;
    if (!this.isHiding && !this.trappedInId && !this.downed && !lockedByCutscene) {
      let moveForward = this.joystickY + gp.moveY;
      let moveRight = this.joystickX + gp.moveX;
      // Support customizable PC movement keys + WASD + Arrow keys + Arabic keyboard chars (ص/ش/س/ي)
      if (this.keysHeld.has(this.moveKeyBindings.forward) || this.keysHeld.has('ArrowUp') || this.arabicKeysHeld.has('ص')) moveForward += 1;
      if (this.keysHeld.has(this.moveKeyBindings.backward) || this.keysHeld.has('ArrowDown') || this.arabicKeysHeld.has('س')) moveForward -= 1;
      if (this.keysHeld.has(this.moveKeyBindings.right) || this.keysHeld.has('ArrowRight') || this.arabicKeysHeld.has('ي')) moveRight += 1;
      if (this.keysHeld.has(this.moveKeyBindings.left) || this.keysHeld.has('ArrowLeft') || this.arabicKeysHeld.has('ش')) moveRight -= 1;
      this.lastMoveForward = moveForward;

      inputLen = Math.hypot(moveForward, moveRight);
      this.lastInputLen = inputLen;
      if (inputLen > 1) {
        moveForward /= inputLen;
        moveRight /= inputLen;
      }

      // Auto-hide bottom item hint as soon as player walks forward or backward
      if (this.inspectedItemHint && Math.abs(moveForward) > 0.12) {
        this.inspectedItemHint = null;
      }

      // Realistic stamina: 15s continuous sprint (100/15 per s), 8s full recovery (100/8 per s)
      const wantsSprint =
        (this.sprintHeld || gp.sprint || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) &&
        !this.crouching &&
        !this.exhausted &&
        inputLen > 0.25;
      if (wantsSprint && this.stamina > 0) {
        this.sprinting = true;
        this.stamina = Math.max(0, this.stamina - (100 / 15) * dt);
        if (this.stamina <= 0.1) {
          this.stamina = 0;
          this.exhausted = true;
          this.sprinting = false;
        }
      } else {
        this.sprinting = false;
        this.stamina = Math.min(100, this.stamina + (100 / 8) * dt);
        if (this.exhausted && this.stamina >= 100) {
          this.exhausted = false;
        }
      }

      // Heartbeat cue when exhausted (separate from proximity danger heartbeat)
      if ((this.exhausted || this.stamina < 24) && this.dangerLevel <= 0.12) {
        this.exhaustHeartbeatTimer -= dt;
        if (this.exhaustHeartbeatTimer <= 0) {
          const fatigue = this.exhausted ? 0.65 : THREE.MathUtils.clamp((24 - this.stamina) / 24, 0.2, 0.55);
          this.exhaustHeartbeatTimer = THREE.MathUtils.lerp(0.92, 0.52, fatigue);
          this.audio.playDangerHeartbeat(fatigue);
        }
      }

      let speed = this.crouching ? 1.55 : this.sprinting ? 4.4 : this.exhausted ? 2.15 : 2.65;
      // Pushing a gurney with a friend is slightly slower than free sprint; massive Recall Device = 1/3 speed!
      if (this.pushingGurneyId) speed = this.sprinting ? 3.55 : 2.35;
      if (this.carryingTeammateId) speed *= 0.72;
      if (this.hasRecallDevice) speed = 2.65 / 3;
      if (this.ridingGurneyId) speed = 0;

      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.crossVectors(_forward, _up).normalize();

      // Unified human accel/decel locomotion (zero ice sliding!)
      const targetVx = (_forward.x * moveForward + _right.x * moveRight) * speed;
      const targetVz = (_forward.z * moveForward + _right.z * moveRight) * speed;
      stepHumanVelocity(this.playerVelState, targetVx, targetVz, dt, !this.isJumping && !this.fallingOffBuilding);
      const stepX = this.playerVelState.vx * dt;
      const stepZ = this.playerVelState.vz * dt;
      this.collisions.resolveCircle(
        this.playerX + stepX,
        this.playerZ + stepZ,
        PLAYER_RADIUS,
        _resolveOut,
        this.activeFloorIdx,
      );
      this.playerX = _resolveOut.x;
      this.playerZ = _resolveOut.z;

      // Decay crimson shove screen flash smoothly
      if (this.shoveFlashAlpha > 0) {
        this.shoveFlashAlpha = Math.max(0, this.shoveFlashAlpha - dt * 1.45);
      }

      // Smooth horizontal XZ knockback velocity (Vertical Impulse strictly = 0!)
      if (Math.abs(this.shoveVelX) > 0.02 || Math.abs(this.shoveVelZ) > 0.02) {
        this.collisions.resolveCircle(
          this.playerX + this.shoveVelX * dt,
          this.playerZ + this.shoveVelZ * dt,
          PLAYER_RADIUS,
          _resolveOut,
          this.activeFloorIdx,
        );
        this.playerX = _resolveOut.x;
        this.playerZ = _resolveOut.z;
        const dampFactor = Math.exp(-PHYSICS_CONFIG.FRIEND_SHOVE_DAMPING * dt);
        this.shoveVelX *= dampFactor;
        this.shoveVelZ *= dampFactor;
      } else {
        this.shoveVelX = 0;
        this.shoveVelZ = 0;
      }

      // Out-of-bounds building/rooftop freefall (gravity -24 m/s^2, dies ONLY on ground impact -> 1.0s fade -> bed wake!)
      if (!this.fallingOffBuilding && this.activeFloorIdx === ROOF_FLOOR_IDX) {
        if (this.playerX < -18.2 || this.playerX > 17.5 || this.playerZ < -9.3 || this.playerZ > 11.3) {
          this.fallingOffBuilding = true;
          this.fallVelY = -1.2;
          this.fallBlackoutTimer = 0;
        }
      }
      if (this.fallingOffBuilding) {
        this.fallVelY -= PHYSICS_CONFIG.GRAVITY_MAG * dt;
        this.playerFootY += this.fallVelY * dt;
        this.targetPitch = THREE.MathUtils.damp(this.targetPitch, -1.22, 6, dt);
        if (this.playerFootY <= COURTYARD_Y) {
          if (this.fallBlackoutTimer === 0) {
            this.audio.playGroundImpactThud(true);
            this.audio.playPlayerPainGrunt(true);
            this.camShake.setMin(0.85);
          }
          this.playerFootY = COURTYARD_Y;
          this.fallBlackoutTimer += dt;
          this.blackoutAlpha = Math.min(1, this.fallBlackoutTimer / PHYSICS_CONFIG.FALL_BLACKOUT_SEC);
          if (this.fallBlackoutTimer >= PHYSICS_CONFIG.FALL_BLACKOUT_SEC) {
            this.fallingOffBuilding = false;
            this.fallVelY = 0;
            this.fallBlackoutTimer = 0;
            this.blackoutAlpha = 0;
            this.beginAwakening(true);
            return;
          }
        }
      }

      if (this.pushingGurneyId) {
        const gr = this.builtWorld.gurneys.find((x: GurneyRecord) => x.id === this.pushingGurneyId);
        if (gr && gr.floorIdx === this.activeFloorIdx) {
          // Strict Swept AABB/Circle 5-substep collision check so gurney/table NEVER penetrates walls or doors
          const targetGx = this.playerX + _forward.x * 1.18;
          const targetGz = this.playerZ + _forward.z * 1.18;
          resolveSweptCircle(
            gr.x,
            gr.z,
            targetGx,
            targetGz,
            PHYSICS_CONFIG.TABLE_CARRY_RADIUS,
            this.activeFloorIdx,
            (rx, rz, rr, out, fi) => this.collisions.resolveCircle(rx, rz, rr, out, fi),
            this._gurneyOut,
          );
          gr.x = this._gurneyOut.x;
          gr.z = this._gurneyOut.z;
          gr.rotY = this.yaw;
          gr.group.position.set(gr.x, 0, gr.z);
          gr.group.rotation.y = gr.rotY;
          if (Math.abs(stepX) + Math.abs(stepZ) > 0.002 && this.peekSoundCooldown <= 0) {
            this.peekSoundCooldown = 0.42;
            this.audio.playGurneyRoll();
            this.emitWorldEvent({
              kind: 'gurney_state',
              gurneyId: gr.id,
              x: gr.x,
              z: gr.z,
              rotY: gr.rotY,
              floorIdx: gr.floorIdx,
              riderId: gr.riderId,
              corpseThrown: gr.corpseThrown,
            });
          }
        }
      }
    }

    // Auto-Healing Game Director AI (0.5s supervisor: zone enforcer, anti-stuck, dynamic FPS relief, smart hint pulse)
    this.director.update(
      dt,
      {
        elapsed: this.elapsed,
        currentFps: this.currentFps,
        playSeconds: this.playSeconds,
        activeFloorIdx: this.activeFloorIdx,
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerMovingInput: inputLen > 0.25,
        playerLockedByState: this.isHiding || Boolean(this.trappedInId) || this.downed || lockedByCutscene || Boolean(this.activePrompt && this.holdInteractActive),
        ghoulFloorIdx: this.stalkerFloorIdx,
        ghoulX: this.stalkerX,
        ghoulZ: this.stalkerZ,
        gorillaX: this.gorillaX,
        gorillaZ: this.gorillaZ,
        gorillaDead: this.gorillaDead,
        zombieActive: this.zombieActive,
        zombieTimerSeconds: ZOMBIE_TIMER_SECONDS,
        zombieFloorIdx: this.zombieFloorIdx,
        zombieX: this.zombieX,
        zombieZ: this.zombieZ,
        bacteriaVisible: this.bacteriaModel.group.visible && !this.bacteriaCutsceneOnly,
      },
      {
        fixGhoulZone: (fi, x, z) => {
          this.stalkerFloorIdx = fi;
          this.stalkerTargetFloor = fi;
          this.stalkerX = x;
          this.stalkerZ = z;
          this.stalkerModel.group.position.set(x, BASEMENT_Y, z);
        },
        fixGorillaZone: (x, z) => {
          this.gorillaX = x;
          this.gorillaZ = z;
          this.gorillaModel.group.position.set(x, ROOF_Y, z);
        },
        hideZombieBefore45: () => {
          this.zombieActive = false;
          this.zombieDescentActive = false;
          this.zombieModel.group.visible = false;
        },
        hideBacteriaInGameplay: () => {
          this.bacteriaModel.group.visible = false;
        },
        recoverStuckPlayer: (sx, sz) => {
          this.playerX = sx;
          this.playerZ = sz;
          this.playerVelState.vx = 0;
          this.playerVelState.vz = 0;
        },
        applyFpsRelief: (active) => {
          this.fpsReliefActive = active;
          this.combatFX?.setFpsRelief(active);
          this.breakableRoofWall?.setFpsRelief(active);
          if (active) {
            this.applyCharacterShadowFlag(false);
          } else if (!this.isSoftwareGl && !this.lowEndMode) {
            this.applyCharacterShadowFlag(PHYSICS_PRESETS[this.physicsLevel].heavyShadows);
          }
        },
        setSmartHintPulse: (active) => {
          this.smartHintPulse = active;
          this.emitHud();
        },
      },
    );

    // 1b. Interactive Pull-to-Peek Door Dragging (Hold Interact + pull backwards slowly!)
    if (this.peekSoundCooldown > 0) this.peekSoundCooldown -= dt;
    if (this.holdInteractActive && this.doorDragId && this.lastMoveForward < -0.15) {
      const d = this.allDoors.get(this.doorDragId);
      if (d && d.unlocked) {
        this.doorPeekActive = true;
        const step = Math.sign(d.openDir || 1) * Math.abs(this.lastMoveForward) * 0.92 * dt;
        const minA = Math.min(0, d.openDir);
        const maxA = Math.max(0, d.openDir);
        d.angle = THREE.MathUtils.clamp(d.angle + step, minA, maxA);
        if (d.pivot2) {
          d.pivot.rotation.y = d.angle;
          d.pivot2.rotation.y = -d.angle;
        } else {
          d.pivot.rotation.y = d.angle;
        }
        d.open = Math.abs(d.angle) > 0.35;
        this.collisions.setEnabled(d.colliderId, Math.abs(d.angle) < 0.45);
        if (this.peekSoundCooldown <= 0) {
          this.peekSoundCooldown = 0.35;
          this.audio.playDoorPeekSlide();
        }
      }
    }

    // 1c. Multiplayer 40s Downed Timer (0.5x drain while carried!) + 12s Blood-Bag Revive + Nearby Co-op Prompts
    if (this.shoveCooldown > 0) this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
    if (this.boostedTimer > 0) {
      this.boostedTimer -= dt;
      if (this.boostedTimer <= 0) this.boostedActive = false;
    }

    // 10-minute Blood Bag respawn timer during Gorilla boss fight or Zombie invasion
    if (this.gorillaRoared || this.zombieActive) {
      this.bloodRespawnTimer += dt;
      if (this.bloodRespawnTimer >= 600) {
        this.bloodRespawnTimer = 0;
        const respawned: string[] = [];
        for (const sp of this.builtWorld.bloodBagSpawns) {
          const ent = this.worldItems.find((w) => w.uid === sp.uid);
          if (ent && ent.picked) {
            ent.picked = false;
            ent.mesh.visible = true;
            respawned.push(sp.uid);
          }
        }
        if (respawned.length > 0) {
          this.emitWorldEvent({ kind: 'blood_respawn', uids: respawned });
        }
      }
    }

    // Update parabolic arc thrown items
    for (let i = this.thrownArcItems.length - 1; i >= 0; i--) {
      const proj = this.thrownArcItems[i];
      proj.age += dt;
      proj.vy -= 9.8 * dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.z += proj.vz * dt;
      const floorY = -proj.floorIdx * 4.0;
      if (proj.y <= floorY + 0.04 || proj.age > 3.0) {
        const dropUid = `arc_${Date.now()}_${i}`;
        this.registerWorldItem(
          dropUid,
          proj.item.kind,
          proj.floorIdx,
          this.builtWorld.floorGroups[Math.min(3, Math.max(0, proj.floorIdx))],
          new THREE.Vector3(proj.x, 0.04, proj.z),
          0,
        );
        proj.mesh.removeFromParent();
        this.thrownArcItems.splice(i, 1);
      } else {
        proj.mesh.position.set(proj.x, proj.y, proj.z);
        proj.mesh.rotation.y += dt * 4.5;
      }
    }

    // Follow riding gurney smoothly
    if (this.ridingGurneyId) {
      const gr = this.builtWorld.gurneys.find((x: GurneyRecord) => x.id === this.ridingGurneyId);
      if (gr && gr.floorIdx === this.activeFloorIdx) {
        this.playerX = gr.x;
        this.playerZ = gr.z;
      }
    }

    if (this.downed) {
      const drainRate = this.carriedById ? 0.5 : 1.0; // Carrying slows death timer by half!
      this.downedLeft = Math.max(0, this.downedLeft - dt * drainRate);
      if (this.downedLeft <= 0) {
        this.downed = false;
        this.carriedById = null;
        this.triggerCaught(this.downedPendingCause);
        return;
      }
    }
    this.nearbyReviveId = null;
    this.nearbyReviveName = null;
    this.nearbyCarryId = null;
    this.nearbyBoostId = null;
    this.nearbyShoveId = null;
    if (!this.downed && !this.banished && this.isMultiplayerSession) {
      let bestDownedDist = 2.8;
      let bestAllyDist = 2.3;
      this.remoteAvatars.forEach((av, id) => {
        if (av.currentFloorIdx !== this.activeFloorIdx) return;
        const dist = Math.hypot(av.currentX - this.playerX, av.currentZ - this.playerZ);
        if (av.isDowned && dist < bestDownedDist) {
          bestDownedDist = dist;
          this.nearbyReviveId = id;
          this.nearbyReviveName = av.displayName;
          this.nearbyCarryId = id;
        } else if (!av.isDowned && dist < bestAllyDist) {
          bestAllyDist = dist;
          this.nearbyBoostId = id;
          this.nearbyShoveId = id;
        }
      });
    }

    // 12-second Blood-Bag Hold-to-Revive with bandaging ticks
    if (this.reviveHoldActive) {
      if (!this.nearbyReviveId || this.countBloodBags() < 1) {
        this.reviveHoldActive = false;
        this.reviveHoldElapsed = 0;
      } else {
        this.reviveHoldElapsed += dt;
        this.reviveTickAccum += dt;
        if (this.reviveTickAccum >= 0.85) {
          this.reviveTickAccum = 0;
          this.audio.playBandageTick();
        }
        if (this.reviveHoldElapsed >= 12.0) {
          this.triggerReviveNearby();
        }
      }
    }

    // 2. Continuous multi-floor stairwell foot height & activeFloor update
    const floorState = evaluateFloorAndStairHeight(this.playerX, this.playerZ, this.playerFootY);
    this.playerFootY = THREE.MathUtils.damp(this.playerFootY, floorState.footY, 16, dt);
    const floorChanged = floorState.floorIdx !== this.activeFloorIdx;
    this.activeFloorIdx = floorState.floorIdx;

    const activeHideSpot = this.isHiding && this.activeHideId
      ? this.phase3.hideSpots.find((h) => h.id === this.activeHideId)
      : undefined;
    const hideEyeHeight =
      activeHideSpot?.kind === 'cabinet'
        ? 1.34
        : activeHideSpot?.id === 'hide_b1_pillar_1' || activeHideSpot?.id === 'hide_b1_pillar_2'
          ? 0.92
          : activeHideSpot?.id === 'hide_b1_crates'
            ? 0.85
            : 0.36;
    const targetEyeOffset = this.downed
      ? 0.42
      : this.isHiding
        ? hideEyeHeight
        : this.boostedActive
          ? STAND_EYE_HEIGHT + 1.35
          : this.ridingGurneyId
            ? 1.25
            : this.crouching
              ? CROUCH_EYE_HEIGHT
              : STAND_EYE_HEIGHT;
    this.eyeOffsetY = THREE.MathUtils.damp(this.eyeOffsetY, targetEyeOffset, 9.5, dt);

    let bobOffset = 0;
    if (inputLen > 0.12) {
      const bobFreq = this.crouching ? 5.6 : this.sprinting ? 12.2 : 8.2;
      const bobAmp = this.crouching ? 0.022 : this.sprinting ? 0.068 : 0.04;
      this.headBobPhase += bobFreq * dt;
      const s = Math.sin(this.headBobPhase);
      bobOffset = s * bobAmp;
      const sign = s >= 0 ? 1 : -1;
      if (this.lastBobSinSign === -1 && sign === 1) {
        let surf: 'tile' | 'wet_tile' | 'wood' | 'asphalt' | 'concrete' | 'gravel' = 'tile';
        if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
          surf = 'gravel';
        } else if (this.activeFloorIdx === BASEMENT_FLOOR_IDX) {
          surf = 'asphalt';
        } else {
          const nearWater = this.builtWorld.faucets.some(
            (f) => f.running && f.floorIdx === this.activeFloorIdx && Math.hypot(this.playerX - f.worldPos.x, this.playerZ - f.worldPos.z) < 2.8,
          );
          if (nearWater) {
            surf = 'wet_tile';
          } else {
            const inNurse = this.builtWorld.rooms.some(
              (r) =>
                r.floorIdx === this.activeFloorIdx &&
                r.archetype === 'nurse' &&
                this.playerX >= r.minX &&
                this.playerX <= r.maxX &&
                this.playerZ >= r.minZ &&
                this.playerZ <= r.maxZ,
            );
            surf = inNurse ? 'wood' : 'tile';
          }
        }
        this.audio.playFootstep(this.sprinting ? 'sprint' : this.crouching ? 'crouch' : 'walk', surf);
        if (this.sprinting) this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 16);
      }
      this.lastBobSinSign = sign;
    } else {
      bobOffset = Math.sin(this.elapsed * 1.45) * 0.008;
    }

    // Muffled nervous breathing + Hold-Breath stealth mechanic inside beds/cabinets
    if (this.isHiding) {
      if (this.breathActive && this.breathHold > 0) {
        this.breathHold = Math.max(0, this.breathHold - (this.dangerLevel > 0.2 ? 11.5 : 6.0) * dt);
        if (this.breathHold <= 0.1) {
          this.breathActive = false;
          this.audio.playHidingBreath();
          if (this.dangerLevel > 0.35) this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 7.5);
        }
      } else {
        this.breathHold = Math.min(100, this.breathHold + 15.0 * dt);
        this.hideBreathTimer -= dt;
        if (this.hideBreathTimer <= 0) {
          this.hideBreathTimer = this.dangerLevel > 0.3 ? 1.9 : 3.2;
          this.audio.playHidingBreath();
        }
      }
    } else {
      this.breathActive = false;
      this.breathHold = Math.min(100, this.breathHold + 22.0 * dt);
    }

    // Mechanical Wristwatch raise animation + 1s ticking audio + live dial update
    const targetRaise = this.watchHeld && this.mode === 'playing' ? 1 : 0;
    this.watchRaise = THREE.MathUtils.damp(this.watchRaise, targetRaise, 11, dt);
    this.wristwatch.group.visible = this.watchRaise > 0.02;
    if (this.wristwatch.group.visible) {
      this.wristwatch.group.position.set(
        THREE.MathUtils.lerp(-0.22, -0.05, this.watchRaise),
        THREE.MathUtils.lerp(-0.56, -0.15, this.watchRaise),
        THREE.MathUtils.lerp(-0.32, -0.26, this.watchRaise),
      );
      this.wristwatch.group.rotation.set(
        THREE.MathUtils.lerp(0.95, 0.22, this.watchRaise),
        THREE.MathUtils.lerp(0.25, 0.06, this.watchRaise),
        THREE.MathUtils.lerp(-0.2, 0.02, this.watchRaise),
      );
      this.wristwatch.updateCountdown(ZOMBIE_TIMER_SECONDS - this.playSeconds);
      if (this.watchHeld) {
        this.watchTickAccum += dt;
        if (this.watchTickAccum >= 1.0) {
          this.watchTickAccum -= 1.0;
          this.watchTock = !this.watchTock;
          this.audio.playWatchTick(this.watchTock);
        }
      }
    }

    // Unified -24 m/s^2 gravity jump physics
    if (this.isJumping) {
      this.jumpOffset += this.jumpVy * dt;
      this.jumpVy -= PHYSICS_CONFIG.GRAVITY_MAG * dt;
      if (this.jumpOffset > PHYSICS_CONFIG.PLAYER_MAX_JUMP_HEIGHT) {
        this.jumpOffset = PHYSICS_CONFIG.PLAYER_MAX_JUMP_HEIGHT;
        if (this.jumpVy > 0) this.jumpVy = 0;
      }
      if (this.jumpOffset <= 0) {
        this.jumpOffset = 0;
        this.jumpVy = 0;
        this.isJumping = false;
      }
    }

    // Very slow realistic hunger drain
    if (!this.eatingActive) {
      this.hunger = Math.max(0, this.hunger - 0.11 * dt);
    } else {
      // Handheld bite-by-bite food eating animation & sound!
      this.eatingElapsed += dt;
      const prog = THREE.MathUtils.clamp(this.eatingElapsed / this.eatingDuration, 0, 1);
      const scale = Math.max(0.18, 1 - prog * 0.85);
      this.eatingGroup.scale.setScalar(scale);
      this.eatingGroup.position.set(
        0.18 - prog * 0.08,
        -0.22 + Math.sin(this.eatingElapsed * 8) * 0.032,
        -0.42 + Math.sin(this.eatingElapsed * 4) * 0.04,
      );
      if (this.eatingElapsed >= this.eatingNextBite && prog < 0.96) {
        this.eatingNextBite += 0.78;
        this.audio.playChewBite(this.eatingKind === 'food_pepsi');
      }
      if (this.eatingElapsed >= this.eatingDuration) {
        this.eatingActive = false;
        this.eatingGroup.visible = false;
        if (this.eatingSlotIdx >= 0) this.consumeOneAtSlot(this.eatingSlotIdx);
        const boost = this.eatingKind === 'food_chicken' ? 50 : this.eatingKind === 'food_beans' ? 40 : 32;
        this.hunger = Math.min(100, this.hunger + boost);
        if (this.health < 100) this.health = Math.min(100, this.health + 12);
        this.audio.playSatisfiedSigh();
        this.eatingKind = null;
        this.eatingLabel = null;
        this.eatingSlotIdx = -1;
        this.emitHud();
      }
    }

    // Dynamic Human Footprints in dust & blood
    const pMoveDist = Math.hypot(this.playerX - this.playerLastPrintX, this.playerZ - this.playerLastPrintZ);
    this.playerFootprintDist += pMoveDist;
    this.playerLastPrintX = this.playerX;
    this.playerLastPrintZ = this.playerZ;
    if (this.playerFootprintDist >= 0.78 && !this.isHiding && !this.isJumping) {
      this.playerFootprintDist = 0;
      const nearBlood = BLOOD_POOL_SPOTS.some(
        ([bf, bx, bz, br]) => bf === this.activeFloorIdx && Math.hypot(this.playerX - bx, this.playerZ - bz) < br + 0.4,
      );
      if (nearBlood) this.playerBloodSteps = 8;
      this.footprints.addPrint(this.playerX, this.playerFootY, this.playerZ, this.yaw, 'human', this.playerBloodSteps > 0);
      if (this.playerBloodSteps > 0) this.playerBloodSteps--;
    }

    // Phase 5: Corner Peeking lean + Cursed Piano collapse height & final look-around!
    this.peekLeanOffset = THREE.MathUtils.damp(this.peekLeanOffset, this.peekingSide * 0.48, 12, dt);
    const peekRightX = Math.cos(this.yaw) * this.peekLeanOffset;
    const peekRightZ = -Math.sin(this.yaw) * this.peekLeanOffset;
    let sleepDropY = 0;
    let sleepYawAdd = 0;
    if (this.pianoSleepActive) {
      const st = this.pianoSleepElapsed;
      if (st < 2.2) {
        sleepDropY = -THREE.MathUtils.smoothstep(st, 0, 2.2) * 1.18;
        sleepYawAdd = Math.sin(st * 1.4) * 0.45; // slow final look-around
      } else if (st < 12.2) {
        sleepDropY = -1.18;
      } else {
        sleepDropY = -(1 - THREE.MathUtils.smoothstep(st, 12.2, 15.0)) * 1.18;
      }
    }

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    this.camera.position.set(
      this.playerX + peekRightX + shakeX,
      this.playerFootY + this.eyeOffsetY + this.jumpOffset + bobOffset + sleepDropY + shakeY,
      this.playerZ + peekRightZ,
    );
    // Smooth exponential camera damping removes micro-jitter from fast touch swipes
    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 26, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 26, dt);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + sleepYawAdd;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = THREE.MathUtils.damp(
      this.camera.rotation.z,
      this.peekingSide * -0.09 + (this.pianoSleepActive ? 0.25 * Math.min(1, -sleepDropY) : 0),
      10,
      dt,
    );

    // ─── Phase 5 Live Simulation ───
    // A. Cursed Piano 3s loud + 2s echo (5s total); sleep ONLY triggers if inside during [0..3.0s]!
    if (this.pianoCooldown > 0) this.pianoCooldown = Math.max(0, this.pianoCooldown - dt);
    if (this.pianoPlaying) {
      this.pianoPlayElapsed += dt;
      this.cursedPiano.keysGroup.position.y = 0.79 - Math.abs(Math.sin(this.pianoPlayElapsed * 18)) * 0.018;
      const inPianoRoom =
        this.activeFloorIdx === this.pianoFloorIdx &&
        this.playerX >= this.pianoRoomBounds.minX &&
        this.playerX <= this.pianoRoomBounds.maxX &&
        this.playerZ >= this.pianoRoomBounds.minZ &&
        this.playerZ <= this.pianoRoomBounds.maxZ;
      if (inPianoRoom && this.pianoPlayElapsed <= 3.0 && !this.pianoSleepActive) {
        this.pianoSleepActive = true;
        this.pianoSleepElapsed = 0;
        this.callbacks.onTransientMessage('piano_sleep');
      }
      if (this.pianoPlayElapsed >= 5.0) {
        this.pianoPlaying = false;
        this.pianoCooldown = 14;
        this.cursedPiano.keysGroup.position.y = 0.79;
      }
    }
    if (this.pianoSleepActive) {
      this.pianoSleepElapsed += dt;
      if (this.pianoSleepElapsed >= 15.0) {
        this.pianoSleepActive = false;
        this.pianoSleepElapsed = 0;
        this.callbacks.onTransientMessage('piano_wake');
      }
    }

    // B. Window Visitor Event under Lightning (vanishes instantly when hit by flashlight!)
    if (!this.windowVisitor.visible) {
      this.visitorCooldown -= dt;
      if (this.visitorCooldown <= 0 && this.activeFloorIdx === 0 && !this.isPlayerInRoom404()) {
        this.visitorCooldown = 48 + Math.random() * 35;
        this.visitorActiveTimer = 5.5;
        this.visitorFlash = true;
        this.windowVisitor.visible = true;
        this.audio.playLightningCrack();
        this.callbacks.onTransientMessage('visitor_seen');
      }
    } else {
      this.visitorActiveTimer -= dt;
      const flashDist = Math.hypot(this.playerX - this.windowVisitor.position.x, this.playerZ - this.windowVisitor.position.z);
      const lookingAtVisitor = this.flashlightOn && flashDist < 12;
      if (lookingAtVisitor || this.visitorActiveTimer <= 0 || this.activeFloorIdx !== 0) {
        this.windowVisitor.visible = false;
        this.visitorFlash = false;
      }
    }

    // C. Muffled Sound Occlusion for monsters behind walls/floors (voice chat stays 100% pure!)
    const nearestMonsterSameFloor =
      (this.stalkerFloorIdx === this.activeFloorIdx && Math.hypot(this.playerX - this.stalkerX, this.playerZ - this.stalkerZ) < 12) ||
      (this.zombieActive && this.zombieFloorIdx === this.activeFloorIdx && Math.hypot(this.playerX - this.zombieX, this.playerZ - this.zombieZ) < 12);
    this.audio.setMonsterOcclusion(!nearestMonsterSameFloor);

    // D. Remote Avatars Hiding Fear Tremble when a monster passes near them
    this.remoteAvatars.forEach((av) => {
      if (av.isHiding) {
        const md = this.stalkerFloorIdx === av.currentFloorIdx ? Math.hypot(av.currentX - this.stalkerX, av.currentZ - this.stalkerZ) : 99;
        av.setFearLevel(md < 8 ? THREE.MathUtils.clamp(1 - md / 8, 0.15, 1) : 0);
      } else {
        av.setFearLevel(0);
      }
    });

    // E. Solo Auto-Checkpoint every 20 seconds
    if (!this.isMultiplayerSession && this.mode === 'playing') {
      this.checkpointSaveTimer -= dt;
      if (this.checkpointSaveTimer <= 0) {
        this.checkpointSaveTimer = 20;
        this.saveCheckpointNow();
      }
    }

    // 3. Regular Flashlight lasts FULL 30 MINUTES (100 / 1800 = 0.0556 per second!)
    if (this.flashlightOn && this.hasItemKind('flashlight')) {
      this.flashlightBattery = Math.max(0, this.flashlightBattery - (100 / 1800) * dt);
      if (this.flashlightBattery <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlightClick();
        this.callbacks.onTransientMessage('battery_empty');
      }
    }

    // 4. Smart floor & room culling check
    this.cullTimer -= dt;
    if (floorChanged || this.cullTimer <= 0) {
      this.cullTimer = 0.22;
      this.updateCulling();
    }

    // 5. Phase 3 AI Entities: Stalker, Guard Dog, Snakes, Bear Traps, Scare Crow & Owl!
    this.updateStalkerAI(dt);
    this.updateCourtyardAndBasementHazards(dt);
    this.updateBossAndHorrorSystems(dt);

    // 6. Throttled center raycast + independent Hide proximity check
    this.raycastTimer -= dt;
    if (this.raycastTimer <= 0) {
      this.raycastTimer = 0.065;
      this.updateRaycast();
      this.updateHideProximity();
    }

    // 7. Instant-interact mode: zero hold-to-interact progress ring!
    this.holdProgress = 0;
    this.trapProgress = 0;
    this.holdTargetId = null;

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.08;
      this.emitHud();
    }
  }

  private pollGamepad(dt: number): { moveX: number; moveY: number; sprint: boolean } {
    const out = { moveX: 0, moveY: 0, sprint: false };
    if (this.controlMode !== 'gamepad' || typeof navigator === 'undefined' || !navigator.getGamepads) {
      return out;
    }
    const pads = navigator.getGamepads();
    const gp = pads.find((p) => p && p.connected);
    if (!gp) return out;

    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);
    out.moveX = dz(gp.axes[0] ?? 0);
    out.moveY = -dz(gp.axes[1] ?? 0);
    const lookX = dz(gp.axes[2] ?? 0);
    const lookY = dz(gp.axes[3] ?? 0);
    if (lookX !== 0 || lookY !== 0) {
      this.addLookDelta(lookX * 680 * dt, lookY * 520 * dt);
    }

    const pressed = (idx: number) => Boolean(gp.buttons[idx]?.pressed);
    const justPressed = (idx: number) => pressed(idx) && !this.gamepadPrevButtons[idx];

    if (justPressed(0)) this.triggerInteract(); // A / Cross
    if (justPressed(1)) this.toggleCrouch(); // B / Circle
    if (justPressed(2)) this.toggleFlashlight(); // X / Square
    if (justPressed(3)) this.triggerHide(); // Y / Triangle
    out.sprint = pressed(4); // LB / L1
    if (justPressed(5)) this.triggerStrike(); // RB / R1
    if (justPressed(14)) this.selectSlot((this.selectedSlot + MAX_INVENTORY_SLOTS - 1) % MAX_INVENTORY_SLOTS);
    if (justPressed(15)) this.selectSlot((this.selectedSlot + 1) % MAX_INVENTORY_SLOTS);
    if (justPressed(9)) this.callbacks.onPauseRequested(); // Start / Options

    this.gamepadPrevButtons = gp.buttons.map((b) => Boolean(b.pressed));
    return out;
  }

  private updateHideProximity(): void {
    if (this.isHiding || this.trappedInId) {
      this.activeHidePrompt = null;
      return;
    }
    let bestId: string | null = null;
    let bestDist = 2.35;
    let bestIsCab = true;
    this.hideSpotMeta.forEach((meta, id) => {
      if (meta.floorIdx !== this.activeFloorIdx) return;
      if (meta.isCab) {
        if (meta.requireOpenContainerId) {
          const c = this.allContainers.get(meta.requireOpenContainerId);
          if (c && !c.open) return;
        } else if (id === 'hide_cab_404') {
          const cL = this.allContainers.get('cabL_404');
          const cR = this.allContainers.get('cabR_404');
          if ((!cL || !cL.open) && (!cR || !cR.open)) return;
        }
      }
      const d = Math.hypot(this.playerX - meta.x, this.playerZ - meta.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = id;
        bestIsCab = meta.isCab;
      }
    });
    this.activeHidePrompt = bestId
      ? {
          id: bestId,
          kind: 'hide_spot',
          labelAr: '',
          labelEn: '',
        }
      : null;
  }

  private updateHoldInteraction(dt: number): void {
    const p = this.activePrompt!;
    const holdKinds = ['door_hold', 'door_planks', 'car_trunk', 'car_hood', 'car_glass', 'elec_panel', 'vent_grate', 'gate_lock'];
    if (!holdKinds.includes(p.kind) || !p.holdDuration) return;

    // Validate tool requirement before advancing circular progress ring
    let ok = true;
    if (p.kind === 'door_planks' || p.kind === 'car_glass') ok = this.hasMeleeWeapon();
    else if (p.kind === 'car_trunk' || p.kind === 'car_hood') ok = this.hasItemKind('crowbar') || (p.kind === 'car_trunk' && this.hasItemKind('car_key'));
    else if (p.kind === 'elec_panel' || p.kind === 'vent_grate' || p.kind === 'door_hold') ok = !p.requiredItem || this.hasItemKind(p.requiredItem);
    else if (p.kind === 'gate_lock') {
      const g = this.phase3.gate;
      if (!g.planksRemoved) ok = this.hasMeleeWeapon();
      else if (!g.chainCut) ok = this.hasItemKind('wire_cutter');
      else ok = false;
    }
    if (!ok) return;

    if (this.holdTargetId !== p.id) {
      this.holdTargetId = p.id;
      this.holdProgress = 0;
    }
    this.holdProgress = Math.min(1, this.holdProgress + dt / p.holdDuration);
    this.holdScrapeTimer -= dt;
    if (this.holdScrapeTimer <= 0) {
      this.holdScrapeTimer = 0.36;
      this.audio.playHoldScrape();
    }

    if (this.holdProgress < 1) return;

    this.holdProgress = 0;
    this.holdTargetId = null;
    this.holdInteractActive = false;

    if (p.kind === 'door_hold') {
      const d = this.allDoors.get(p.id);
      if (d) {
        d.unlocked = true;
        d.open = true;
        this.collisions.setEnabled(d.colliderId, false);
        this.audio.playKeyTurn();
        this.audio.playDoorCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.updateCulling();
      }
    } else if (p.kind === 'door_planks') {
      const d = this.allDoors.get(p.id);
      if (d) {
        d.unlocked = true;
        d.open = true;
        if (d.planksMesh) d.planksMesh.visible = false;
        this.collisions.setEnabled(d.colliderId, false);
        this.audio.playWoodBreak();
        this.callbacks.onTransientMessage('planks_broken');
        this.alertStalker(this.playerX, this.playerZ, this.activeFloorIdx, 22);
        this.updateCulling();
      }
    } else if (p.kind === 'car_trunk' || p.kind === 'car_hood') {
      const cp = this.phase3.cars.find((c) => c.id === p.id);
      if (cp) {
        cp.unlocked = true;
        cp.open = true;
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
        this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 14);
      }
    } else if (p.kind === 'car_glass') {
      const cp = this.phase3.cars.find((c) => c.id === p.id);
      if (cp) {
        cp.broken = true;
        if (cp.glassMesh) cp.glassMesh.visible = false;
        this.audio.playGlassShatter();
        this.screenShake = 0.08;
        this.callbacks.onTransientMessage('glass_broken');
        this.alertStalker(cp.worldPos.x, cp.worldPos.z, cp.floorIdx, 30);
      }
    } else if (p.kind === 'elec_panel' || p.kind === 'vent_grate') {
      const pnl = this.phase3.panels.find((x) => x.id === p.id);
      if (pnl) {
        pnl.open = true;
        this.audio.playCabinetCreak(true);
        this.callbacks.onTransientMessage('door_unlocked');
      }
    } else if (p.kind === 'gate_lock') {
      const g = this.phase3.gate;
      if (!g.planksRemoved) {
        g.planksRemoved = true;
        g.planksMesh.visible = false;
        this.audio.playWoodBreak();
        this.callbacks.onTransientMessage('planks_broken');
        this.alertStalker(-52.5, 5.78, COURTYARD_FLOOR_IDX, 32);
      } else if (!g.chainCut) {
        g.chainCut = true;
        g.chainMesh.visible = false;
        this.audio.playChainCut();
        this.callbacks.onTransientMessage('chain_cut');
      }
      this.emitHud();
    }
  }

  private isPlayerInRoom404(): boolean {
    return (
      this.activeFloorIdx === 0 &&
      this.playerX >= -3.65 &&
      this.playerX <= 3.65 &&
      this.playerZ >= -12.8 &&
      this.playerZ <= 4.35
    );
  }

  private getDeathCauseText(cause: DeathCause): string {
    const s = STRINGS[this.introLanguage];
    if (cause === 'stalker') return s.deathCauseStalker;
    if (cause === 'snake') return s.deathCauseSnake;
    if (cause === 'dog') return s.deathCauseDog;
    if (cause === 'gorilla') return s.deathCauseGorilla;
    if (cause === 'zombie') return s.deathCauseZombie;
    if (cause === 'ghost') return s.deathCauseGhost;
    if (cause === 'rotten_floor') return s.deathCauseRottenFloor;
    if (cause === 'bacteria') return s.deathCauseBacteria;
    if (cause === 'clown') return s.deathCauseClown;
    return s.deathCauseTrap;
  }

  setWatchHeld(held: boolean): void {
    this.watchHeld = held;
    if (held) {
      this.watchTickAccum = 0.9;
      this.audio.playWatchTick(false);
    }
    this.emitHud();
  }

  setBreathHeld(held: boolean): void {
    this.breathActive = held && this.isHiding && this.breathHold > 1;
    this.emitHud();
  }

  toggleRedFlashlight(): void {
    if (!this.hasItemKind('red_flashlight')) return;
    this.redFlashlightOn = !this.redFlashlightOn;
    this.audio.playRedFlashlightClick();
    this.emitHud();
  }

  triggerBarricadeDoor(): void {
    if (this.mode !== 'playing' || !this.nearbyBarricadeDoorId) return;
    const door = this.allDoors.get(this.nearbyBarricadeDoorId);
    if (!door || !door.unlocked) return;
    if (this.barricadedDoors.has(door.id)) {
      this.barricadedDoors.delete(door.id);
      const vis = this.barricadeVisuals.get(door.id);
      if (vis) vis.visible = false;
      this.audio.playCabinetCreak(false);
      this.emitWorldEvent({ kind: 'door_barricade', doorId: door.id, barricaded: false });
      this.emitHud();
      return;
    }
    if (door.open) {
      door.open = false;
      this.collisions.setEnabled(door.colliderId, true);
    }
    let vis = this.barricadeVisuals.get(door.id);
    if (!vis) {
      vis = createDoorBarricadeVisual();
      door.pivot.add(vis);
      this.barricadeVisuals.set(door.id, vis);
    }
    vis.visible = true;
    this.barricadedDoors.set(door.id, this.playSeconds + 22);
    this.audio.playBarricadeHammer();
    this.emitWorldEvent({ kind: 'door_barricade', doorId: door.id, barricaded: true });
    this.emitHud();
  }

  private spawnGorillaKey(x: number, z: number): void {
    if (this.gorillaKeyDropped) return;
    this.gorillaKeyDropped = true;
    const dropX = THREE.MathUtils.clamp(x, -15, 14);
    const dropZ = THREE.MathUtils.clamp(z, -7, 9);
    this.registerWorldItem(
      'key_roof_boss_drop',
      'key_roof_boss',
      ROOF_FLOOR_IDX,
      this.rooftop.group,
      new THREE.Vector3(dropX, ROOF_Y + 0.08, dropZ),
      0,
    );
  }

  private activateStatueZombie(fromRemote = false): void {
    if (this.zombieActive || this.zombieDescentActive) return;
    this.zombieActive = true;
    this.zombieRestMode = false;
    this.zombieCycleTimer = this.zombiePatrolDuration;
    // Same cinematic statue shatter & step-by-step zombie descent on Rooftop when 45:00 hits!
    this.zombieDescentActive = true;
    this.zombieDescentElapsed = 0;
    this.zombieFloorIdx = ROOF_FLOOR_IDX;
    this.zombieX = -14.5;
    this.zombieZ = 7.2;
    this.zombieYaw = Math.PI * 0.5;
    this.zombieModel.group.position.set(-14.5, ROOF_Y + 0.44, 7.2);
    this.zombieModel.group.visible = true;
    this.rooftop.statueDebris.visible = true;
    triggerStatueShatterBurst(this.rooftop);
    this.combatFX?.spawnDustCloud(-14.5, ROOF_Y, 7.2, 22, 1.35);
    this.audio.playStatueShatterDramatic();
    this.audio.startZombieTensionOST();
    this.camShake.setMin(0.52);
    this.callbacks.onTransientMessage('zombie_awakened');
    if (!fromRemote) this.emitWorldEvent({ kind: 'zombie_spawn' });
    this.emitHud();
  }

  private updateBossAndHorrorSystems(dt: number): void {
    // Decay overlay flashes smoothly
    if (this.batOverlayAlpha > 0) this.batOverlayAlpha = Math.max(0, this.batOverlayAlpha - dt * 0.42);
    if (this.knockdownAlpha > 0) this.knockdownAlpha = Math.max(0, this.knockdownAlpha - dt * 0.65);

    // Smooth heavy door & Floor 3 descent gate opening animation
    const targetRoofA = this.roofDoorOpened ? 1.55 : this.roofDoorPushProgress * 0.14;
    this.roofDoorAngle = THREE.MathUtils.damp(this.roofDoorAngle, targetRoofA, 6, dt);
    this.rooftop.heavyDoorPivot.rotation.y = this.roofDoorAngle;
    const targetDownA = this.f4DownGateUnlocked ? 1.55 : 0;
    this.f4DownGateAngle = THREE.MathUtils.damp(this.f4DownGateAngle, targetDownA, 6, dt);
    this.rooftop.downGatePivot.rotation.y = this.f4DownGateAngle;
    if (!this.roofDoorOpened && this.roofDoorPushProgress > 0 && !this.isMultiplayerSession) {
      this.roofDoorPushProgress = Math.max(0, this.roofDoorPushProgress - dt * 0.025);
    }

    // 1. Rooftop Black Gorilla Boss AI (15 hits, grab/throw 1/3 HP, ally rescue, 25% purple phase & one-time legendary throw!)
    const targetRobotDoorA = this.robotDoorUnlocked ? 1.55 : 0;
    this.robotDoorAngle = THREE.MathUtils.damp(this.robotDoorAngle, targetRobotDoorA, 6, dt);
    this.rooftop.robotDoorPivot.rotation.y = this.robotDoorAngle;
    this.breakableRoofWall?.update(dt);

    // Handle active Gorilla Throw trajectory (normal 5.5m throw OR legendary purple anime-wall smash!)
    if (this.gorillaThrowActive) {
      this.gorillaThrowElapsed += dt;
      const dur = this.gorillaThrowLegendary
        ? PHYSICS_CONFIG.GORILLA_LEGENDARY_THROW_DUR
        : PHYSICS_CONFIG.GORILLA_NORMAL_THROW_DUR;
      const u = THREE.MathUtils.clamp(this.gorillaThrowElapsed / dur, 0, 1);
      const dist = this.gorillaThrowLegendary
        ? PHYSICS_CONFIG.GORILLA_LEGENDARY_THROW_DIST
        : PHYSICS_CONFIG.GORILLA_NORMAL_THROW_DIST;
      const arcH = this.gorillaThrowLegendary ? 2.1 : 1.15;
      const tx = THREE.MathUtils.clamp(this.gorillaThrowStart.x + this.gorillaThrowDir.x * dist * u, -17.0, 15.6);
      const tz = THREE.MathUtils.clamp(this.gorillaThrowStart.z + this.gorillaThrowDir.z * dist * u, -8.2, 10.2);
      const ty = ROOF_Y + Math.sin(u * Math.PI) * arcH;
      this.playerX = tx;
      this.playerZ = tz;
      this.camera.position.set(tx, ty + 1.15, tz);
      this.camera.lookAt(this.gorillaX, ROOF_Y + 1.6, this.gorillaZ);
      this.camera.rotation.z += Math.sin(u * Math.PI * 3) * (this.gorillaThrowLegendary ? 0.35 : 0.18);

      if (this.gorillaThrowLegendary && u >= 0.62 && !this.breakableRoofWall.isBroken) {
        const wc = this.breakableRoofWall.getCenter();
        this.breakableRoofWall.shatter(wc.x, wc.z, this.gorillaThrowDir.x, this.gorillaThrowDir.z);
        this.persistentBlood.spawnSplatter(tx, ROOF_Y, tz, ROOF_FLOOR_IDX, 14, true);
        this.combatFX?.spawnImpact(wc.x, ROOF_Y, wc.z, 'legendary');
        this.combatFX?.spawnDustCloud(wc.x, ROOF_Y, wc.z, 20, 1.45);
        this.audio.playAnimeWallSmash();
        this.audio.playGroundImpactThud(true);
        this.audio.playPlayerPainGrunt(true);
        // Anime 0.05s Hit-Stop freeze frame scaled by physics preset!
        this.hitStopTimer = PHYSICS_PRESETS[this.physicsLevel].hitStopSec;
        this.camShake.setMin(0.95 * PHYSICS_PRESETS[this.physicsLevel].shakeMult);
        this.emitWorldEvent({
          kind: 'gorilla_legendary_throw',
          impactX: wc.x,
          impactZ: wc.z,
          dirX: this.gorillaThrowDir.x,
          dirZ: this.gorillaThrowDir.z,
        });
      }

      if (u >= 1.0) {
        this.gorillaThrowActive = false;
        if (this.gorillaThrowLegendary) {
          this.gorillaThrowLegendary = false;
          this.combatFX?.spawnImpact(tx, ROOF_Y, tz, 'legendary');
          this.persistentBlood.spawnSplatter(tx, ROOF_Y, tz, ROOF_FLOOR_IDX, 12, true);
          this.audio.playGroundImpactThud(true);
          this.blackoutAlpha = 1;
          this.triggerCaught('gorilla');
        } else {
          // Normal throw: 1/3 HP (or 50% in purple rage) + light blood + ground crack decal + pain/thud SFX!
          const dmg = this.gorillaPurplePhase ? 50 : 34;
          this.health = Math.max(0, this.health - dmg);
          this.gorillaRecoverTimer = 2.0;
          this.knockdownAlpha = 0.72;
          this.camShake.setMin(0.65);
          this.combatFX?.spawnImpact(tx, ROOF_Y, tz, 'normal');
          this.persistentBlood.spawnSplatter(tx, ROOF_Y, tz, ROOF_FLOOR_IDX, 4, true);
          this.audio.playGroundImpactThud(false);
          this.audio.playPlayerPainGrunt(this.gorillaPurplePhase);
          if (this.health <= 0) this.triggerCaught('gorilla');
        }
      }
      return;
    }

    if (this.gorillaRecoverTimer > 0) {
      this.gorillaRecoverTimer = Math.max(0, this.gorillaRecoverTimer - dt);
      const u = 1 - this.gorillaRecoverTimer / 2.0;
      this.eyeOffsetY = THREE.MathUtils.lerp(0.55, STAND_EYE_HEIGHT, u);
      this.camera.rotation.z += Math.sin(u * Math.PI) * 0.14;
    }

    if (!this.gorillaDead) {
      if (this.gorillaFlashTimer > 0) {
        this.gorillaFlashTimer -= dt;
        const gHex = this.gorillaPurplePhase ? 0x6212a8 : 0x8a1010;
        const gInt = this.gorillaFlashTimer > 0 ? 1.6 : 0;
        this.gorillaModel.furMat.emissive.setHex(gHex);
        this.gorillaModel.furMat.emissiveIntensity = gInt;
        this.gorillaModel.glbHandle?.setEmissiveFlash(gHex, gInt);
      } else {
        const gInt = this.gorillaPurplePhase ? 0.25 : 0;
        this.gorillaModel.furMat.emissiveIntensity = gInt;
        this.gorillaModel.glbHandle?.setEmissiveFlash(this.gorillaPurplePhase ? 0x6212a8 : 0x000000, gInt);
      }
      if (this.gorillaAttackCooldown > 0) this.gorillaAttackCooldown -= dt;

      if (this.gorillaGrabbingPlayer) {
        this.gorillaGrabTimer += dt;
        // Exact anchor hold in front of Gorilla chest (zero clipping!)
        const holdDist = 1.25;
        this.playerX = this.gorillaX + Math.sin(this.gorillaYaw) * holdDist;
        this.playerZ = this.gorillaZ + Math.cos(this.gorillaYaw) * holdDist;
        this.camera.position.set(this.playerX, ROOF_Y + 1.85, this.playerZ);
        this.camera.lookAt(this.gorillaX, ROOF_Y + 2.25, this.gorillaZ);
        this.camShake.setMin(0.32);

        if (this.gorillaGrabTimer >= 1.15) {
          this.gorillaGrabbingPlayer = false;
          this.gorillaGrabTimer = 0;
          this.gorillaThrowActive = true;
          this.gorillaThrowElapsed = 0;
          this.gorillaThrowStart.set(this.playerX, ROOF_Y, this.playerZ);
          // Legendary purple throw ONCE at 25% HP!
          if (this.gorillaPurplePhase && !this.gorillaLegendaryUsed) {
            this.gorillaLegendaryUsed = true;
            this.gorillaThrowLegendary = true;
            this.slowMoTimer = 1.5;
            const wc = this.breakableRoofWall.getCenter();
            this.gorillaThrowDir.set(wc.x - this.playerX, 0, wc.z - this.playerZ).normalize();
            this.audio.playGorillaRoarPurple();
          } else {
            this.gorillaThrowLegendary = false;
            this.gorillaThrowDir.set(Math.sin(this.gorillaYaw), 0, Math.cos(this.gorillaYaw)).normalize();
          }
          this.audio.playGorillaSlam();
          this.audio.playPlayerPainGrunt(this.gorillaThrowLegendary);
        }
      } else if (this.activeFloorIdx === ROOF_FLOOR_IDX && this.roofDoorOpened) {
        if (!this.gorillaRoared) {
          this.gorillaRoared = true;
          this.audio.playGorillaRoar();
          this.callbacks.onTransientMessage('gorilla_roar');
        }
        const dx = this.playerX - this.gorillaX;
        const dz = this.playerZ - this.gorillaZ;
        const dist = Math.hypot(dx, dz);
        const speed = this.gorillaPurplePhase ? 2.95 : dist < 8.5 ? 2.55 : 1.75;
        if (dist > 1.45) {
          // Gorilla stays strictly OUTSIDE the locked robot room door (x >= -8.1)
          this.gorillaX = THREE.MathUtils.clamp(this.gorillaX + (dx / dist) * speed * dt, ROOFTOP_OPEN_BOUNDS.minX, ROOFTOP_OPEN_BOUNDS.maxX);
          this.gorillaZ = THREE.MathUtils.clamp(this.gorillaZ + (dz / dist) * speed * dt, ROOFTOP_OPEN_BOUNDS.minZ, ROOFTOP_OPEN_BOUNDS.maxZ);
          this.gorillaYaw = Math.atan2(dx, dz);
        }
        this.gorillaPhase += speed * 2.9 * dt;
        this.gorillaModel.leftArm.rotation.x = -Math.sin(this.gorillaPhase) * 0.72 - 0.35;
        this.gorillaModel.rightArm.rotation.x = Math.sin(this.gorillaPhase) * 0.72 - 0.35;
        this.gorillaModel.leftLeg.rotation.x = Math.sin(this.gorillaPhase) * 0.35;
        this.gorillaModel.rightLeg.rotation.x = -Math.sin(this.gorillaPhase) * 0.35;
        this.gorillaModel.jaw.rotation.x = 0.22 + Math.sin(this.elapsed * 6) * 0.14;
        this.gorillaModel.group.position.set(this.gorillaX, ROOF_Y, this.gorillaZ);
        this.gorillaModel.group.rotation.y = this.gorillaYaw;
        this.gorillaModel.glbHandle?.update(dt, { speed, moving: dist > 1.45, attacking: dist < 2.3 });

        if (dist < 1.9 && this.gorillaAttackCooldown <= 0 && !this.downed && this.gorillaRecoverTimer <= 0) {
          this.gorillaAttackCooldown = 2.6;
          this.gorillaGrabbingPlayer = true;
          this.gorillaGrabTimer = 0;
          this.audio.playGorillaSlam();
          this.camShake.setMin(0.42);
        }
      }
    } else {
      // Collapsed defeated pose
      this.gorillaModel.group.rotation.x = THREE.MathUtils.damp(this.gorillaModel.group.rotation.x, -Math.PI * 0.48, 3.5, dt);
      this.gorillaModel.group.position.y = THREE.MathUtils.damp(this.gorillaModel.group.position.y, ROOF_Y + 0.38, 3.5, dt);
    }

    // 2. 45-Minute Statue Timer -> Shatter + Step-by-Step Descent -> 3m Patrol / 5m Rest in Room 409!
    if (!this.zombieActive && this.playSeconds >= ZOMBIE_TIMER_SECONDS) {
      this.activateStatueZombie(false);
    }

    if (this.zombieDescentActive) {
      this.zombieDescentElapsed += dt;
      const e = this.zombieDescentElapsed;
      stepStatueShatterPhysics(this.rooftop, dt);
      if (e < 1.5) {
        const u = e / 1.5;
        this.rooftop.statueCrackMat.opacity = Math.min(1, u * 2.2);
        this.rooftop.statueCrackMat.emissiveIntensity = Math.min(2.6, u * 3.5);
        this.rooftop.statueGroup.visible = u < 0.42;
      } else if (e < 3.4) {
        this.rooftop.statueGroup.visible = false;
        const u = THREE.MathUtils.clamp((e - 1.5) / 1.9, 0, 1);
        const smooth = THREE.MathUtils.smoothstep(u, 0.05, 0.92);
        const stepBob = Math.abs(Math.sin(u * Math.PI * 3)) * 0.08;
        this.zombieModel.group.visible = true;
        this.zombieModel.group.position.set(-14.5 + smooth * 1.45, THREE.MathUtils.lerp(ROOF_Y + 0.44, ROOF_Y, smooth) + stepBob, 7.2 + smooth * 0.25);
        const walkSwing = Math.sin(u * Math.PI * 4) * 0.48;
        this.zombieModel.leftLeg.rotation.x = walkSwing;
        this.zombieModel.rightLeg.rotation.x = -walkSwing;
        this.zombieModel.glbHandle?.update(dt, { speed: 1.4, moving: true });
      } else {
        this.zombieDescentActive = false;
        this.rooftop.statueGroup.visible = false;
        const floorCounts = [0, 0, 0, 0];
        if (this.activeFloorIdx >= 0 && this.activeFloorIdx <= 3) floorCounts[this.activeFloorIdx] += 1;
        this.remoteAvatars.forEach((av) => {
          if (av.currentFloorIdx >= 0 && av.currentFloorIdx <= 3) floorCounts[av.currentFloorIdx] += 1;
        });
        let bestF = 0;
        for (let f = 1; f < 4; f++) if (floorCounts[f] > floorCounts[bestF]) bestF = f;
        this.zombieFloorIdx = bestF;
        this.zombieX = -16.5;
        this.zombieZ = 5.78;
        this.zombieTargetX = 14.5;
        this.zombieTargetZ = 5.78;
        this.zombieModel.group.position.set(this.zombieX, -bestF * 4.0, this.zombieZ);
      }
      return;
    }

    // Exact 7-Second Anchored Execution Cutscene (Guarantee 2: Lock controls & fixed anchor points!)
    if (this.zombieKillCutscene > 0) {
      this.zombieKillCutscene -= dt;
      this.zombieKillElapsed += dt;
      const e = this.zombieKillElapsed;
      const zy = this.zombieFloorIdx === ROOF_FLOOR_IDX ? ROOF_Y : -this.zombieFloorIdx * 4.0;
      const ax = this.zombieKillAnchorX;
      const az = this.zombieKillAnchorZ;
      this.zombieModel.group.visible = true;
      this.zombieModel.group.position.set(ax, zy, az);
      this.zombieModel.group.rotation.y = this.zombieYaw;
      this.zombieModel.glbHandle?.update(dt, { speed: 1.5, moving: false, attacking: true });

      const fx = Math.sin(this.zombieYaw);
      const fz = Math.cos(this.zombieYaw);
      if (e < 2.0) {
        // 0-2s: Grab & pin player
        this.camera.position.set(ax + fx * 0.95, zy + 1.55, az + fz * 0.95);
        this.camera.lookAt(ax, zy + 1.85, az);
        this.camShake.setMin(0.35);
      } else if (e < 4.0) {
        // 2-4s: Lift player into air to Zombie head level
        const u = (e - 2.0) / 2.0;
        this.zombieModel.leftArm.rotation.x = -1.65;
        this.zombieModel.rightArm.rotation.x = -1.65;
        this.camera.position.set(ax + fx * 0.9, zy + THREE.MathUtils.lerp(1.55, 2.25, u), az + fz * 0.9);
        this.camera.lookAt(ax, zy + 2.2, az);
      } else if (e < 5.0) {
        // 4-5s: External close-up pulling player slowly toward Zombie mouth
        const u = (e - 4.0) / 1.0;
        const dist = THREE.MathUtils.lerp(1.55, 0.72, u);
        this.camera.position.set(ax + fx * dist + fz * 0.65, zy + 2.24, az + fz * dist - fx * 0.65);
        this.camera.lookAt(ax, zy + 2.18, az);
      } else if (e < 6.0) {
        // 5-6s: Bite & swallow head with loud crunch & heavy blood splatter!
        if (!this.zombieKillCrunchPlayed) {
          this.zombieKillCrunchPlayed = true;
          this.audio.playZombieCrunch();
          this.audio.playPlayerPainGrunt(true);
          this.audio.playGroundImpactThud(false);
          this.persistentBlood.spawnSplatter(ax, zy, az, this.zombieFloorIdx, 12, true);
          this.combatFX?.spawnImpact(ax, zy, az, 'normal');
          this.emitWorldEvent({ kind: 'blood_splat', x: ax, y: zy, z: az, floorIdx: this.zombieFloorIdx });
        }
        this.zombieKillAlpha = Math.min(0.88, this.zombieKillAlpha + dt * 2.2);
        this.camShake.setMin(0.85);
      } else {
        // 6-7s: Fade to pure black & respawn awakening
        this.zombieKillAlpha = Math.min(1, this.zombieKillAlpha + dt * 1.8);
        this.blackoutAlpha = Math.min(1, (e - 6.0) / 0.9);
      }

      if (this.zombieKillCutscene <= 0) {
        this.zombieKillAlpha = 0;
        this.zombieKillElapsed = 0;
        this.zombieKillCrunchPlayed = false;
        this.triggerCaught('zombie');
      }
      return;
    }

    if (this.zombieActive) {
      // 3-min patrol / 5-min rest cycle
      this.zombieCycleTimer -= dt;
      if (this.zombieCycleTimer <= 0) {
        this.zombieRestMode = !this.zombieRestMode;
        this.zombieCycleTimer = this.zombieRestMode ? this.zombieRestDuration : this.zombiePatrolDuration;
        if (this.zombieRestMode) {
          // Teleport/retreat to locked private rest Room 409 on Floor 4
          this.zombieFloorIdx = 0;
          this.zombieX = -19.75;
          this.zombieZ = 2.0;
          this.zombieModel.group.visible = false;
        } else {
          // Resume patrol in most populated floor corridor!
          const floorCounts = [0, 0, 0, 0];
          if (this.activeFloorIdx >= 0 && this.activeFloorIdx <= 3) floorCounts[this.activeFloorIdx] += 1;
          this.remoteAvatars.forEach((av) => {
            if (av.currentFloorIdx >= 0 && av.currentFloorIdx <= 3) floorCounts[av.currentFloorIdx] += 1;
          });
          let bestF = 0;
          for (let f = 1; f < 4; f++) if (floorCounts[f] > floorCounts[bestF]) bestF = f;
          this.zombieFloorIdx = bestF;
          this.zombieX = -16.5;
          this.zombieZ = 5.78;
        }
        this.emitWorldEvent({
          kind: 'zombie_phase',
          active: this.zombieActive,
          resting: this.zombieRestMode,
          restLeft: this.zombieCycleTimer,
        });
      }

      if (!this.zombieRestMode) {
        const sameFloor = this.zombieFloorIdx === this.activeFloorIdx;
        const playerInCorridor = this.playerZ >= 4.2 && this.playerZ <= 7.45;
        const toPx = this.playerX - this.zombieX;
        const toPz = this.playerZ - this.zombieZ;
        const zDist = Math.hypot(toPx, toPz);
        const fwdX = Math.sin(this.zombieYaw);
        const fwdZ = Math.cos(this.zombieYaw);
        const dot = zDist > 0.01 ? (toPx * fwdX + toPz * fwdZ) / zDist : 1;
        const canSee =
          playerInCorridor &&
          sameFloor &&
          zDist < (this.flashlightOn ? 18 : 11) &&
          (dot > 0.22 || zDist < 2.4) &&
          (!this.isHiding || this.hideSawWarning);

        let tx = this.zombieTargetX;
        let tz = 5.78; // Strictly confined to hospital corridors — NEVER enters rooms!
        let speed = 1.65;
        if (this.zombieBlindedTimer > 0) {
          speed = 0;
        } else if (canSee) {
          tx = this.playerX;
          tz = THREE.MathUtils.clamp(this.playerZ, 4.65, 6.95);
          this.zombieTargetFloor = this.activeFloorIdx;
          speed = 3.15; // Slightly slower than player sprint so skilled players can outrun!
        } else if (Math.hypot(this.zombieX - tx, this.zombieZ - tz) < 1.0) {
          // Pick another floor with players or patrol corridor end-to-end
          this.zombieTargetX = this.zombieX > 0 ? -16.5 : 14.5;
          this.zombieTargetZ = 5.78;
        }

        const zdx = tx - this.zombieX;
        const zdz = tz - this.zombieZ;
        const zLen = Math.hypot(zdx, zdz);
        if (zLen > 0.3) {
          this.zombieX += (zdx / zLen) * speed * dt;
          this.zombieZ = THREE.MathUtils.clamp(this.zombieZ + (zdz / zLen) * speed * dt, 4.65, 6.95);
          this.zombieYaw = Math.atan2(zdx, zdz);
          this.zombiePhase += speed * 3.1 * dt;
          this.zombieModel.leftLeg.rotation.x = Math.sin(this.zombiePhase) * 0.52;
          this.zombieModel.rightLeg.rotation.x = -Math.sin(this.zombiePhase) * 0.52;
          this.zombieModel.leftArm.rotation.x = -1.1 + Math.sin(this.zombiePhase) * 0.25;
          this.zombieModel.rightArm.rotation.x = -1.25 - Math.sin(this.zombiePhase) * 0.32;
          this.zombieStepTimer -= dt;
          if (this.zombieStepTimer <= 0) {
            this.zombieStepTimer = canSee ? 0.38 : 0.72;
            const factor = sameFloor ? THREE.MathUtils.clamp(1 - zDist / 26, 0, 1) : 0.12;
            if (factor > 0.05) this.audio.playZombieFootstep(factor);
            const zyPrint = this.zombieFloorIdx === ROOF_FLOOR_IDX ? ROOF_Y : -this.zombieFloorIdx * 4.0;
            this.footprints.addPrint(this.zombieX, zyPrint, this.zombieZ, this.zombieYaw, 'creature', true);
          }
        }
        const zy = this.zombieFloorIdx === ROOF_FLOOR_IDX ? ROOF_Y : -this.zombieFloorIdx * 4.0;
        this.zombieModel.group.position.set(this.zombieX, zy, this.zombieZ);
        this.zombieModel.group.rotation.y = this.zombieYaw;
        this.zombieModel.glbHandle?.update(dt, { speed, moving: zLen > 0.3 && speed > 0.05, attacking: canSee && zDist < 2.1 });

        if (sameFloor && this.isHiding && !this.hideSawWarning && zDist < 7.5) {
          this.heartbeatTimer -= dt;
          if (this.heartbeatTimer <= 0) {
            this.heartbeatTimer = 0.42;
            this.audio.playDangerHeartbeat(0.92);
          }
        }
        if (playerInCorridor && sameFloor && zDist < 1.25 && (!this.isHiding || this.hideSawWarning) && !this.downed) {
          this.isHiding = false;
          this.zombieKillCutscene = 7.0; // exact 7-second anchored execution!
          this.zombieKillElapsed = 0;
          this.zombieKillCrunchPlayed = false;
          this.zombieKillAnchorX = this.zombieX;
          this.zombieKillAnchorZ = this.zombieZ;
          this.audio.playZombieBrutalKill();
        }
      }
    }

    // 3. Corridor Ghosts (SCARE ONLY unless attacked!)
    for (const gh of this.ghosts) {
      if (gh.cooldown > 0) gh.cooldown -= dt;
      if (gh.floorIdx !== this.activeFloorIdx) {
        gh.model.group.visible = false;
        continue;
      }
      const gd = Math.hypot(gh.x - this.playerX, gh.z - this.playerZ);
      if (gh.hostile && gh.activeTimer > 0) {
        gh.activeTimer -= dt;
        gh.model.group.visible = true;
        if (gd > 0.6) {
          gh.x += ((this.playerX - gh.x) / gd) * 3.8 * dt;
          gh.z += ((this.playerZ - gh.z) / gd) * 3.8 * dt;
        }
        gh.model.group.position.set(gh.x, -gh.floorIdx * 4.0, gh.z);
        gh.model.group.lookAt(this.playerX, -gh.floorIdx * 4.0 + 1.4, this.playerZ);
        gh.model.glbHandle?.update(dt, { speed: 3.8, moving: true, attacking: true });
        if (gd < 1.05 && !this.downed) {
          gh.hostile = false;
          gh.activeTimer = 0;
          this.triggerCaught('ghost');
        }
      } else if (gh.cooldown <= 0 && gd < 7.5 && !this.isPlayerInRoom404()) {
        gh.model.group.visible = true;
        gh.activeTimer = 2.6;
        gh.cooldown = 32;
        this.audio.playGhostJumpScare();
        this.callbacks.onTransientMessage('ghost_scare');
        if (gd < 3.8) {
          this.knockdownAlpha = 0.72;
          this.screenShake = Math.max(this.screenShake, 0.25);
        }
      } else if (gh.activeTimer > 0) {
        gh.activeTimer -= dt;
        gh.x += Math.sin(this.elapsed * 3) * 1.4 * dt;
        gh.model.group.position.set(gh.x, -gh.floorIdx * 4.0 + Math.sin(this.elapsed * 6) * 0.12, gh.z);
        gh.model.group.lookAt(this.playerX, -gh.floorIdx * 4.0 + 1.4, this.playerZ);
        gh.model.glbHandle?.update(dt, { speed: 1.2, moving: false });
        if (gh.activeTimer <= 0) gh.model.group.visible = false;
      } else {
        gh.model.group.visible = false;
      }
    }

    // 4. Haunted Wheelchairs with corpses charging into closed doors & vanishing
    for (const wc of this.hauntedWheelchairs) {
      if (wc.state === 'vanished' || wc.floorIdx !== this.activeFloorIdx) continue;
      if (wc.state === 'idle') {
        if (Math.hypot(wc.x - this.playerX, wc.z - this.playerZ) < 8.5) {
          wc.state = 'charging';
          this.audio.playWheelchairScare();
          this.screenShake = Math.max(this.screenShake, 0.14);
        }
      } else if (wc.state === 'charging') {
        const dx = wc.targetX - wc.x;
        const dz = wc.targetZ - wc.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.65) {
          wc.state = 'vanished';
          wc.group.visible = false;
        } else {
          wc.x += (dx / d) * wc.speed * dt;
          wc.z += (dz / d) * wc.speed * dt;
          wc.group.position.set(wc.x, -wc.floorIdx * 4.0, wc.z);
          wc.wheelL.rotation.x += wc.speed * 4 * dt;
          wc.wheelR.rotation.x += wc.speed * 4 * dt;
        }
      }
    }

    // 5. Instanced Bat Swarms obscuring vision briefly
    for (const bs of this.batSwarms) {
      if (!bs.triggered && bs.floorIdx === this.activeFloorIdx && Math.hypot(bs.triggerX - this.playerX, bs.triggerZ - this.playerZ) < 5.5) {
        bs.triggered = true;
        bs.active = true;
        bs.elapsed = 0;
        bs.mesh.visible = true;
        this.batOverlayAlpha = 0.88;
        this.audio.playBatSwarmSound();
      }
      if (bs.active) {
        bs.elapsed += dt;
        const baseY = bs.floorIdx === ROOF_FLOOR_IDX ? ROOF_Y : -bs.floorIdx * 4.0;
        for (let i = 0; i < bs.origins.length; i++) {
          const o = bs.origins[i];
          const p = bs.phases[i];
          _batDummy.position.set(
            o.x + Math.cos(p + bs.elapsed * 4.2) * 1.4 + bs.elapsed * 1.8 * Math.sign(Math.sin(p)),
            Math.max(baseY + 0.8, o.y + Math.sin(p + bs.elapsed * 9) * 0.55),
            o.z + Math.sin(p + bs.elapsed * 5.0) * 1.5,
          );
          _batDummy.rotation.set(0, p + bs.elapsed * 6, Math.sin(bs.elapsed * 26 + p) * 0.75);
          _batDummy.scale.set(1, 1, 1);
          _batDummy.updateMatrix();
          bs.mesh.setMatrixAt(i, _batDummy.matrix);
        }
        bs.mesh.instanceMatrix.needsUpdate = true;
        if (bs.elapsed > 3.2) {
          bs.active = false;
          bs.mesh.visible = false;
        }
      }
    }

    // 6. Moving Mannequins (Operating & Storage Rooms only — Weeping Angel mechanic!)
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    for (const mn of this.mannequins) {
      if (mn.attackCooldown > 0) mn.attackCooldown -= dt;
      if (mn.floorIdx !== this.activeFloorIdx) continue;
      const dx = this.playerX - mn.x;
      const dz = this.playerZ - mn.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 13.5 || dist < 0.01) continue;
      const lookDot = (-dx * _forward.x - dz * _forward.z) / dist;
      // Weeping Angel rule: freeze immediately when looked at OR hit by flashlight beam!
      const playerLookingOrLit = (lookDot > 0.38 && this.flashlightOn) || (lookDot > 0.55 && dist < 11.5);
      mn.frozen = playerLookingOrLit;
      if (!mn.frozen && !this.downed) {
        const stepSpd = 1.45;
        if (dist > 1.05) {
          mn.x = THREE.MathUtils.clamp(mn.x + (dx / dist) * stepSpd * dt, mn.roomMinX, mn.roomMaxX);
          mn.z = THREE.MathUtils.clamp(mn.z + (dz / dist) * stepSpd * dt, mn.roomMinZ, mn.roomMaxZ);
          mn.yaw = Math.atan2(dx, dz);
          mn.group.position.set(mn.x, -mn.floorIdx * 4.0, mn.z);
          mn.group.rotation.y = mn.yaw;
          mn.glbHandle?.update(dt, { speed: stepSpd, moving: true });
          mn.stepTimer -= dt;
          if (mn.stepTimer <= 0) {
            mn.stepTimer = 0.55;
            this.audio.playMannequinStep();
          }
        } else if (mn.attackCooldown <= 0) {
          // Scare-only jumpscare — mannequins NEVER kill or down the player!
          mn.attackCooldown = 4.5;
          this.knockdownAlpha = 0.72;
          this.screenShake = Math.max(this.screenShake, 0.28);
          this.callbacks.onTransientMessage('mannequin_hit');
        }
      }
    }

    // 7. Expire temporary door barricades & track nearest barricadable door
    for (const [dId, expiry] of this.barricadedDoors) {
      if (this.playSeconds >= expiry) {
        this.barricadedDoors.delete(dId);
        const vis = this.barricadeVisuals.get(dId);
        if (vis) vis.visible = false;
      }
    }
    this.nearbyBarricadeDoorId = null;
    if (this.activePrompt && (this.activePrompt.kind === 'door_open' || this.activePrompt.kind === 'door_key')) {
      const d = this.allDoors.get(this.activePrompt.id);
      if (d && d.unlocked) this.nearbyBarricadeDoorId = d.id;
    }

    // 8. Tripwire Alarm Bells (jumpable OR cuttable with knife!)
    for (const tw of this.tripwires) {
      if (!tw.armed || tw.floorIdx !== this.activeFloorIdx) continue;
      if (Math.abs(this.playerX - tw.x) < 0.34 && Math.abs(this.playerZ - tw.z) < tw.spanZ * 0.5 && this.jumpOffset < 0.32) {
        tw.armed = false;
        tw.wireMesh.visible = false;
        this.audio.playTripwireBell();
        this.screenShake = Math.max(this.screenShake, 0.16);
        this.alertStalker(tw.x, tw.z, tw.floorIdx, 22);
        if (this.zombieActive) {
          this.zombieTargetFloor = tw.floorIdx;
          this.zombieTargetX = tw.x;
          this.zombieTargetZ = tw.z;
        }
      }
    }

    // 9. Collapsing Rotten Wooden Floors (instant death if target lower floor locked, 50 HP if opened!)
    for (const rf of this.rottenFloors) {
      if (rf.collapsed || rf.floorIdx !== this.activeFloorIdx || this.jumpOffset > 0.25) continue;
      if (Math.hypot(this.playerX - rf.x, this.playerZ - rf.z) < rf.radius) {
        rf.collapsed = true;
        rf.plankMesh.visible = false;
        rf.holeMesh.visible = true;
        this.audio.playFloorCollapse();
        this.screenShake = Math.max(this.screenShake, 0.45);
        this.emitWorldEvent({ kind: 'floor_collapse', floorHoleId: rf.id });
        const lowerUnlocked =
          rf.targetFloorIdx === 2
            ? this.allDoors.get('stair_door_1')?.unlocked || this.f4DownGateUnlocked
            : rf.targetFloorIdx === 3
            ? Boolean(this.allDoors.get('stair_door_2')?.unlocked)
            : Boolean(this.allDoors.get('stair_door_3')?.unlocked);
        if (!lowerUnlocked && !this.isPlayerInRoom404()) {
          this.triggerCaught('rotten_floor');
          return;
        }
        // Drop down cleanly to lower floor & deal half health damage!
        this.activeFloorIdx = rf.targetFloorIdx;
        this.health = Math.max(10, this.health - 50);
        this.knockdownAlpha = 0.72;
        if (this.health <= 10) this.triggerCaught('rotten_floor');
      }
    }

    // 10. Backrooms Bacteria — REMOVED from SP & MP hospital corridors!
    // Appears exclusively in the dedicated two-children cutscene when bacteriaCutsceneOnly is true.
    if (!this.bacteriaCutsceneOnly) {
      this.bacteriaModel.group.visible = false;
    }

    // 11. Distorted Clown (Floor 1 corridor — Red Flashlight does NOT attract it!)
    if (this.clownAttackCd > 0) this.clownAttackCd -= dt;
    if (this.clownFloorIdx === this.activeFloorIdx && !this.isPlayerInRoom404() && !this.downed) {
      const cdx = this.playerX - this.clownX;
      const cdz = this.playerZ - this.clownZ;
      const cDist = Math.hypot(cdx, cdz);
      const cSight = this.flashlightOn ? 14.5 : 8.0; // Red flashlight stays invisible!
      if (this.clownBlindedTimer > 0) {
        this.clownYaw += dt * 0.6;
      } else if (cDist < cSight && (!this.isHiding || this.hideSawWarning) && Math.abs(cdz) < 4.5) {
        const cSpd = 2.05;
        if (cDist > 1.05) {
          this.clownX = THREE.MathUtils.clamp(this.clownX + (cdx / cDist) * cSpd * dt, -16, 15.5);
          this.clownZ = THREE.MathUtils.clamp(this.clownZ + (cdz / cDist) * cSpd * dt, 4.3, 7.2);
          this.clownYaw = Math.atan2(cdx, cdz);
        } else if (this.clownAttackCd <= 0) {
          this.clownAttackCd = 2.6;
          this.triggerCaught('clown');
        }
      } else {
        this.clownX += Math.cos(this.elapsed * 0.35) * 0.85 * dt;
        this.clownYaw = Math.cos(this.elapsed * 0.35) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      this.clownPhase += dt * 4.2;
      this.clownModel.head.rotation.z = Math.sin(this.elapsed * 2.4) * 0.24;
      this.clownModel.leftArm.rotation.x = Math.sin(this.clownPhase) * 0.48;
      this.clownModel.rightArm.rotation.x = -Math.sin(this.clownPhase) * 0.48;
      this.clownModel.leftLeg.rotation.x = -Math.sin(this.clownPhase) * 0.36;
      this.clownModel.rightLeg.rotation.x = Math.sin(this.clownPhase) * 0.36;
      this.clownModel.group.position.set(this.clownX, -this.clownFloorIdx * 4.0, this.clownZ);
      this.clownModel.group.rotation.y = this.clownYaw;
    }

    // 12. Mimic Shadow (NO solid body, slides on ceiling/wall/floor, unkillable, laughs & fades away!)
    if (!this.mimicActive) {
      this.mimicCooldown -= dt;
      if (this.mimicCooldown <= 0 && !this.isPlayerInRoom404() && this.activeFloorIdx >= 0 && this.activeFloorIdx <= 3) {
        this.mimicActive = true;
        this.mimicTimer = 4.6;
        this.mimicCooldown = 55 + Math.random() * 35;
        this.mimicFloorIdx = this.activeFloorIdx;
        this.mimicX = this.playerX + Math.sin(this.yaw) * -4.2;
        this.mimicZ = 5.78;
        this.mimicShadow.group.visible = true;
        this.audio.playMimicLaughFade();
        this.emitWorldEvent({ kind: 'mimic_laugh' });
      }
    } else {
      this.mimicTimer -= dt;
      const slide = (4.6 - this.mimicTimer) * 2.3;
      this.mimicShadow.group.position.set(this.mimicX + slide * 0.65, -this.mimicFloorIdx * 4.0, this.mimicZ);
      this.mimicShadow.mat.opacity = THREE.MathUtils.clamp(Math.sin((this.mimicTimer / 4.6) * Math.PI) * 0.85, 0, 0.85);
      if (this.mimicTimer <= 0) {
        this.mimicActive = false;
        this.mimicShadow.group.visible = false;
        this.mimicShadow.mat.opacity = 0;
      }
    }
  }

  private damagePlayer(amount: number, msg: 'snake_bite' | 'dog_bite' | 'trapped'): void {
    // No random damage inside the safe starting room or while already downed
    if (this.isPlayerInRoom404() || this.downed) return;
    this.health = Math.max(0, this.health - amount);
    if (amount >= 8) this.bleeding = true;
    this.screenShake = 0.22;
    this.callbacks.onTransientMessage(msg);
    if (this.health <= 0) {
      const cause: DeathCause =
        msg === 'snake_bite' ? 'snake' : msg === 'dog_bite' ? 'dog' : 'trap';
      this.triggerCaught(cause);
    }
  }

  /**
   * 5-Day / 5-Attempt Survival System (Granny-style) + Multiplayer 60s Revive Window:
   * - In Multiplayer with teammates present, falling triggers a 60s Downed state for rescue.
   * - Otherwise deaths 1..4 show exact death reason + "اليوم X / 5", wake up on own bed.
   */
  private triggerCaught(cause: DeathCause): void {
    if (this.mode === 'caught') return;
    if (this.isMultiplayerSession && this.remoteAvatars.size > 0 && !this.downed && this.downedLeft > 0) {
      this.downed = true;
      this.downedLeft = 40; // Phase 2: 40-second revive window!
      this.downedPendingCause = cause;
      this.health = 1;
      this.isHiding = false;
      this.activeHideId = null;
      this.sprinting = false;
      this.audio.playCaughtJumpscare();
      this.emitHud();
      return;
    }

    // Multiplayer Death Rules:
    // Auto-respawn directly at player bed for deaths 1..8; banish after 9th death until team activates 8-piece Recall Device!
    if (this.isMultiplayerSession) {
      this.downed = false;
      this.carriedById = null;
      this.mpDeaths += 1;
      this.audio.playCaughtJumpscare();
      this.isHiding = false;
      this.activeHideId = null;
      this.trappedInId = null;
      this.health = 100;
      this.stamina = 100;
      if (this.mpDeaths >= 9) {
        this.banished = true;
        this.emitWorldEvent({
          kind: 'player_banished',
          deviceUuid: '',
          slot: this.localSlot,
          banished: true,
          deaths: this.mpDeaths,
        });
        this.callbacks.onTransientMessage(
          'caught_warn',
          this.introLanguage === 'ar'
            ? 'طُردت مؤقتًا بعد 9 وفيات — انتظر فريقك لتجميع جهاز الاستدعاء (8 قطع)'
            : 'Banished after 9 deaths — wait for your team to assemble the Recall Device (8 parts)',
        );
        this.emitHud();
        return;
      }
      const bed = START_BEDS[(this.localSlot - 1) % START_BEDS.length];
      this.playerX = bed.standX;
      this.playerZ = bed.standZ;
      this.playerFootY = 0;
      this.activeFloorIdx = 0;
      this.yaw = bed.yaw;
      this.downedLeft = 40;
      this.spawnGraceTimer = 10;
      this.robotBandageElapsed = 0;
      this.robotBandageActiveId = null;
      for (const rb of this.robots) {
        if (rb.ownerId === this.localPlayerId && rb.poweredOn) {
          rb.headingToSpawnRoom = true;
          rb.followPaused = false;
        }
      }
      this.emitHud();
      return;
    }

    this.mode = 'caught';
    this.downed = false;
    this.deathCause = cause;
    this.deathMessage = this.getDeathCauseText(cause);
    this.screenShake = 0.35;
    this.audio.playCaughtJumpscare();

    this.isHiding = false;
    this.activeHideId = null;
    this.trappedInId = null;
    this.trapProgress = 0;
    this.activePrompt = null;
    this.activeHidePrompt = null;
    this.health = 100;
    this.stamina = 100;
    this.crouching = false;
    this.sprinting = false;
    this.flashlightOn = false;
    this.robotBandageElapsed = 0;
    this.robotBandageActiveId = null;
    for (const rb of this.robots) {
      if (rb.ownerId === this.localPlayerId && rb.poweredOn) {
        rb.headingToSpawnRoom = true;
        rb.followPaused = false;
      }
    }
    this.blackoutAlpha = 1;

    // Move Stalker safely away so player isn't spawn-killed in Room 404
    this.stalkerFloorIdx = 2;
    this.stalkerTargetFloor = 2;
    this.stalkerX = -12.0;
    this.stalkerZ = 5.78;
    this.stalkerState = 'patrol';
    this.dangerLevel = 0;
    this.lastSawPlayerAt = -999;
    this.stalkerModel.group.position.set(this.stalkerX, -this.stalkerFloorIdx * 4.0, this.stalkerZ);

    if (this.dayCount >= MAX_SURVIVAL_DAYS) {
      this.respawnText = null;
      this.callbacks.onCaught(Math.round(this.playSeconds), this.getRoomsExploredCount());
      this.emitHud();
      return;
    }

    this.dayCount += 1;
    const phrase =
      this.introLanguage === 'ar'
        ? `اليوم ${this.dayCount} / ${MAX_SURVIVAL_DAYS}`
        : `Day ${this.dayCount} / ${MAX_SURVIVAL_DAYS}`;
    this.respawnText = phrase;
    this.callbacks.onRespawnStart?.(this.dayCount, phrase);
    this.emitHud();

    if (this.respawnTimerId !== null) window.clearTimeout(this.respawnTimerId);
    this.respawnTimerId = window.setTimeout(() => {
      this.respawnTimerId = null;
      if (this.disposed || this.mode !== 'caught') return;
      this.beginAwakening(true);
    }, 3100);
  }

  private updateStalkerAI(dt: number): void {
    if (this.mode !== 'playing') return;

    if (this.stalkerState === 'stunned') {
      this.stalkerStunTimer -= dt;
      this.stalkerModel.head.rotation.x = 0.45;
      this.stalkerModel.eyeMat.emissiveIntensity = 0.3;
      if (this.stalkerStunTimer <= 0) {
        this.stalkerState = 'patrol';
        this.stalkerModel.head.rotation.x = 0;
        this.stalkerModel.eyeMat.emissiveIntensity = 2.2;
      }
      return;
    }

    // Room 404 is strictly safe while door is closed OR during start/respawn grace window!
    const playerSafeInStartRoom =
      this.isPlayerInRoom404() && (!this.door404Ref.open || this.spawnGraceTimer > 0);

    // STRICT RULE: Single Ghoul (ghoul.glb) is EXCLUSIVELY confined to Basement B1 parking garage!
    this.stalkerFloorIdx = BASEMENT_FLOOR_IDX;
    this.stalkerTargetFloor = BASEMENT_FLOOR_IDX;
    const sameFloor = this.activeFloorIdx === BASEMENT_FLOOR_IDX;
    const toPlayerX = this.playerX - this.stalkerX;
    const toPlayerZ = this.playerZ - this.stalkerZ;
    const dist = Math.hypot(toPlayerX, toPlayerZ);
    const forwardX = Math.sin(this.stalkerYaw);
    const forwardZ = Math.cos(this.stalkerYaw);
    const dot = dist > 0.01 ? (toPlayerX * forwardX + toPlayerZ * forwardZ) / dist : 1;
    const maxSight = this.flashlightOn ? 16.0 : this.crouching ? 5.5 : 9.0;
    const inVisionCone = dot > 0.3 || dist < 2.0;

    // Entering ANY of the 4 Basement B1 hiding spots immediately cancels chase and makes Ghoul walk away!
    const canSee =
      sameFloor &&
      dist < maxSight &&
      inVisionCone &&
      !this.isHiding;

    if (canSee) {
      this.lastSawPlayerAt = this.elapsed;
      this.stalkerState = 'chase';
      this.stalkerTargetX = THREE.MathUtils.clamp(this.playerX, BASEMENT_B1_BOUNDS.minX, BASEMENT_B1_BOUNDS.maxX);
      this.stalkerTargetZ = THREE.MathUtils.clamp(this.playerZ, BASEMENT_B1_BOUNDS.minZ, BASEMENT_B1_BOUNDS.maxZ);
    } else if (this.stalkerState === 'chase' && (!sameFloor || dist > 16 || this.isHiding)) {
      this.stalkerState = 'patrol';
      // Explicitly walk AWAY from the player's hiding spot
      this.stalkerTargetX = this.playerX < 0 ? 8.5 : -12.0;
      this.stalkerTargetZ = this.playerZ > 5.0 ? 2.2 : 8.5;
    }

    // Movement strictly inside Basement B1 parking garage (ZERO stairwell climbing!)
    const speed = this.stalkerState === 'chase' ? 2.35 : this.stalkerState === 'investigate' ? 1.7 : 1.15;
    const dx = this.stalkerTargetX - this.stalkerX;
    const dz = this.stalkerTargetZ - this.stalkerZ;
    const dLen = Math.hypot(dx, dz);
    if (dLen > 0.38) {
      this.stalkerX = THREE.MathUtils.clamp(this.stalkerX + (dx / dLen) * speed * dt, BASEMENT_B1_BOUNDS.minX, BASEMENT_B1_BOUNDS.maxX);
      this.stalkerZ = THREE.MathUtils.clamp(this.stalkerZ + (dz / dLen) * speed * dt, BASEMENT_B1_BOUNDS.minZ, BASEMENT_B1_BOUNDS.maxZ);
      this.stalkerYaw = Math.atan2(dx, dz);
      this.stalkerPhase += speed * 2.8 * dt;
      this.stalkerModel.leftLeg.rotation.x = Math.sin(this.stalkerPhase) * 0.45;
      this.stalkerModel.rightLeg.rotation.x = -Math.sin(this.stalkerPhase) * 0.45;
      this.stalkerModel.leftArm.rotation.x = -Math.sin(this.stalkerPhase) * 0.25 + (this.stalkerState === 'chase' ? -0.9 : 0);
      this.stalkerModel.rightArm.rotation.x = Math.sin(this.stalkerPhase) * 0.25 + (this.stalkerState === 'chase' ? -0.9 : 0);

      this.stalkerStepTimer -= dt;
      if (this.stalkerStepTimer <= 0) {
        this.stalkerStepTimer = this.stalkerState === 'chase' ? 0.42 : 0.78;
        const factor = sameFloor ? THREE.MathUtils.clamp(1 - dist / 22, 0, 1) : 0;
        if (factor > 0.05) this.audio.playEnemyFootstep(factor);
      }
    } else if (this.stalkerState === 'patrol' || this.stalkerState === 'investigate') {
      this.stalkerState = 'patrol';
      // Patrol cleanly between the concrete pillars inside Basement B1
      const waypoints: [number, number][] = [
        [-14.0, 5.2],
        [-4.0, 5.2],
        [6.0, 5.2],
        [10.0, 2.0],
        [-8.0, 2.0],
        [-16.0, 8.2],
      ];
      const pick = waypoints[Math.floor(Math.random() * waypoints.length)];
      this.stalkerTargetX = pick[0];
      this.stalkerTargetZ = pick[1];
    }

    const stalkerBaseY = BASEMENT_Y;
    this.stalkerModel.group.position.set(this.stalkerX, stalkerBaseY, this.stalkerZ);
    this.stalkerModel.group.rotation.y = this.stalkerYaw;
    this.stalkerModel.glbHandle?.update(dt, { speed, moving: dLen > 0.38, attacking: this.stalkerState === 'chase' && dist < 2.2 });

    // Large Clawed Creature Footprints
    const sMove = Math.hypot(this.stalkerX - this.stalkerLastPrintX, this.stalkerZ - this.stalkerLastPrintZ);
    this.stalkerPrintDist += sMove;
    this.stalkerLastPrintX = this.stalkerX;
    this.stalkerLastPrintZ = this.stalkerZ;
    if (this.stalkerPrintDist >= 1.15) {
      this.stalkerPrintDist = 0;
      this.footprints.addPrint(this.stalkerX, stalkerBaseY, this.stalkerZ, this.stalkerYaw, 'creature', true);
    }

    // Proximity Heartbeat & Danger Vignette
    this.dangerLevel =
      sameFloor && !playerSafeInStartRoom ? THREE.MathUtils.clamp(1 - dist / 14, 0, 1) : 0;
    if (this.dangerLevel > 0.12) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = THREE.MathUtils.lerp(1.1, 0.36, this.dangerLevel);
        this.audio.playDangerHeartbeat(this.dangerLevel);
      }
    }

    // Grab / Caught check! (Strictly forbidden inside safe Room 404!)
    if (
      !playerSafeInStartRoom &&
      sameFloor &&
      dist < 1.05 &&
      (!this.isHiding || this.hideSawWarning)
    ) {
      this.triggerCaught('stalker');
    }
  }

  private updateCourtyardAndBasementHazards(dt: number): void {
    // 1. Bear Traps
    for (const tr of this.phase3.traps) {
      if (!tr.armed || tr.sprung || tr.floorIdx !== this.activeFloorIdx || this.isHiding) continue;
      if (Math.hypot(this.playerX - tr.x, this.playerZ - tr.z) < 0.52) {
        tr.sprung = true;
        tr.jawL.rotation.z = 0.85;
        tr.jawR.rotation.z = -0.85;
        this.trappedInId = tr.id;
        this.trapProgress = 0;
        this.audio.playTrapSnap();
        this.damagePlayer(15, 'trapped');
        this.alertStalker(tr.x, tr.z, tr.floorIdx, 26);
      }
    }

    // 2. Basement Snakes
    if (this.activeFloorIdx === BASEMENT_FLOOR_IDX) {
      for (const sn of this.phase3.snakes) {
        if (sn.repelTimer > 0) {
          sn.repelTimer -= dt;
          if (sn.repelTimer <= 0) sn.group.visible = true;
          continue;
        }
        if (sn.biteCooldown > 0) sn.biteCooldown -= dt;
        sn.group.rotation.y = Math.sin(this.elapsed * 2.4) * 0.28;
        const sd = Math.hypot(this.playerX - sn.x, this.playerZ - sn.z);
        if (sd < 2.2 && sn.biteCooldown <= 0) {
          this.audio.playSnakeHiss();
          if (sd < 1.35) {
            sn.biteCooldown = 3.2;
            this.damagePlayer(25, 'snake_bite');
          } else {
            sn.biteCooldown = 2.6;
          }
        }
      }
    }

    // 3. Courtyard Guard Dog & Owl
    if (this.activeFloorIdx === COURTYARD_FLOOR_IDX) {
      const dog = this.phase3.guardDog;
      if (dog.barkCooldown > 0) dog.barkCooldown -= dt;
      if (dog.biteCooldown > 0) dog.biteCooldown -= dt;

      let tx = dog.homeX + Math.sin(this.elapsed * 0.35) * 4.0;
      let tz = dog.homeZ + Math.cos(this.elapsed * 0.28) * 2.4;
      let speed = 1.4;

      if (dog.scaredTimer > 0) {
        dog.scaredTimer -= dt;
        tx = -28.0;
        tz = 20.0;
        speed = 3.2;
      } else if (dog.distractTimer > 0 && dog.meatPos) {
        dog.distractTimer -= dt;
        tx = dog.meatPos.x;
        tz = dog.meatPos.z;
        speed = 2.6;
      } else {
        const pd = Math.hypot(this.playerX - dog.x, this.playerZ - dog.z);
        if (pd < 11.5) {
          tx = this.playerX;
          tz = this.playerZ;
          speed = 2.75;
          if (dog.barkCooldown <= 0) {
            dog.barkCooldown = 2.8;
            this.audio.playDogBark(THREE.MathUtils.clamp(1 - pd / 18, 0.2, 1));
            this.alertStalker(dog.x, dog.z, COURTYARD_FLOOR_IDX, 32);
          }
          if (pd < 1.15 && dog.biteCooldown <= 0) {
            dog.biteCooldown = 2.4;
            this.damagePlayer(20, 'dog_bite');
          }
        }
      }

      const dx = tx - dog.x;
      const dz = tz - dog.z;
      const dl = Math.hypot(dx, dz);
      if (dl > 0.35) {
        dog.x += (dx / dl) * speed * dt;
        dog.z += (dz / dl) * speed * dt;
        dog.yaw = Math.atan2(dx, dz);
        dog.group.position.set(dog.x, 0, dog.z);
        dog.group.rotation.y = dog.yaw;
        dog.glbHandle?.update(dt, { speed, moving: true, attacking: speed > 2.5 });
        dog.legs.forEach((leg, i) => {
          leg.rotation.x = Math.sin(this.elapsed * 10 + (i % 2) * Math.PI) * 0.45;
        });
      }

      // Haunting Courtyard Owl hoot
      this.owlTimer -= dt;
      if (this.owlTimer <= 0) {
        this.owlTimer = 11 + Math.random() * 12;
        this.audio.playOwlHoot();
      }
    }

    // 4. Floor 3 Corridor Scare Crow
    if (!this.crowTriggered && this.activeFloorIdx === 1 && Math.hypot(this.playerX - 8.2, this.playerZ - 5.5) < 4.5) {
      this.crowTriggered = true;
      this.crowTimer = 0;
      this.audio.playCrowScare();
    }
    if (this.crowTriggered && this.crowTimer < 1.8) {
      this.crowTimer += dt;
      this.crowObj.group.position.x -= 9.5 * dt;
      this.crowObj.group.position.y += Math.sin(this.crowTimer * 10) * 0.6 * dt;
      const flap = Math.sin(this.crowTimer * 28) * 0.7;
      this.crowObj.wingL.rotation.z = flap;
      this.crowObj.wingR.rotation.z = -flap;
      this.crowObj.glbHandle?.update(dt, { flying: true, speed: 6.5 });
      if (this.crowTimer >= 1.8) this.crowObj.group.visible = false;
    }

    // 5. Snakes GLB slither animation
    if (this.activeFloorIdx === BASEMENT_FLOOR_IDX) {
      for (const sn of this.phase3.snakes) {
        if (sn.repelTimer <= 0) {
          sn.glbHandle?.update(dt, { slithering: true, moving: true, speed: 0.9 });
        }
      }
    }

    // 6. Scorpions patrol & bite (Basement & Courtyard using real scorpion.glb)
    for (const sc of this.phase3.scorpions) {
      if (sc.floorIdx !== this.activeFloorIdx) continue;
      if (sc.biteCooldown > 0) sc.biteCooldown -= dt;
      const t = this.elapsed * 0.65 + sc.phaseOffset;
      const nx = sc.homeX + Math.sin(t) * 1.4;
      const nz = sc.homeZ + Math.cos(t * 0.85) * 1.1;
      sc.yaw = Math.atan2(nx - sc.x, nz - sc.z);
      sc.x = nx;
      sc.z = nz;
      sc.group.position.set(sc.x, 0, sc.z);
      sc.group.rotation.y = sc.yaw;
      sc.glbHandle?.update(dt, { slithering: true, moving: true, speed: 1.0, phaseOffset: sc.phaseOffset });
      if (Math.hypot(this.playerX - sc.x, this.playerZ - sc.z) < 0.82 && sc.biteCooldown <= 0) {
        sc.biteCooldown = 3.5;
        this.damagePlayer(15, 'snake_bite');
      }
    }

    // 7. Ambient circling crows (Rooftop & Courtyard forest using crow.glb)
    for (const ac of this.ambientCrows) {
      const vis = ac.floorIdx === this.activeFloorIdx || this.mode === 'intro';
      ac.handle.group.visible = vis;
      if (!vis) continue;
      ac.angle += ac.speed * dt;
      const ax = ac.cx + Math.cos(ac.angle) * ac.radius;
      const az = ac.cz + Math.sin(ac.angle) * ac.radius;
      const ay = ac.cy + Math.sin(ac.angle * 2.1) * 0.45;
      ac.handle.group.position.set(ax, ay, az);
      ac.handle.group.rotation.y = ac.speed >= 0 ? -ac.angle : -ac.angle + Math.PI;
      ac.handle.update(dt, { flying: true, speed: 4.5, phaseOffset: ac.radius });
    }
  }

  private isEffectivelyVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private updateRaycast(): void {
    if (this.isHiding || this.trappedInId) {
      this.activePrompt = null;
      return;
    }
    _raycaster.setFromCamera(_centerNDC, this.camera);
    let found: InteractPrompt | null = null;
    let bestDist = Infinity;

    for (let i = 0; i < this.interactables.length; i++) {
      const entry = this.interactables[i];
      if (entry.floorIdx !== -1 && entry.floorIdx !== this.activeFloorIdx) continue;
      if (!entry.active()) continue;
      if (!this.isEffectivelyVisible(entry.mesh)) continue;
      const hits = _raycaster.intersectObject(entry.mesh, true);
      if (hits.length > 0 && hits[0].distance <= entry.maxDist && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        found = entry.prompt();
      }
    }
    this.activePrompt = found;
  }

  // === DEV DIRECTOR & FREE-CAM STUDIO METHODS ===
  private loadSavedDevCctvPlacements(): void {
    try {
      const raw = window.localStorage.getItem(HospitalEngine.DEV_CCTV_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as (CctvCameraPlacement | null)[];
      if (!Array.isArray(parsed)) return;
      for (let i = 0; i < 4; i++) {
        const p = parsed[i];
        if (p && typeof p.x === 'number' && typeof p.y === 'number' && typeof p.z === 'number') {
          this.devCctvPlacements[i] = p;
          this.directorCctv.setCameraPlacement(i as 0 | 1 | 2 | 3, p, null);
        }
      }
    } catch {
      // ignore storage parse error
    }
  }

  enterDevDirectorMode(): void {
    this.clearIntroFallbackTimers();
    this.audio.stopIntroSequence();
    this.audio.stopGameplayBGM();
    this.audio.stopBossOST(true);
    this.mode = 'dev_director';
    this.paused = false;
    this.devPreviewActive = false;
    this.devVerticalInput = 0;
    this.joystickX = 0;
    this.joystickY = 0;
    this.keysHeld.clear();
    this.blackoutAlpha = 0;
    this.hudReady = false;
    this.dangerLevel = 0;
    this.shoveShakeTimer = 0;
    this.introBoostHemi.intensity = 0.92;
    this.introBoostDir.intensity = 1.05;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.setHex(0x0b151e);
      fog.density = 0.011;
    }
    this.teleportDevCamera('exterior');
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  exitDevDirectorMode(): void {
    this.stopDevPreview();
    this.devVerticalInput = 0;
    this.joystickX = 0;
    this.joystickY = 0;
    this.keysHeld.clear();
    this.setMode('menu');
  }

  setDevFlySpeed(speed: DevFlySpeed): void {
    this.devFlySpeed = speed;
  }

  setDevVerticalInput(v: number): void {
    this.devVerticalInput = Math.max(-1, Math.min(1, v));
  }

  teleportDevCamera(spot: DevTeleportId): void {
    this.stopDevPreview();
    switch (spot) {
      case 'exterior':
        this.devPos.set(-22, 13.5, -34);
        this.devYaw = -0.52;
        this.devPitch = -0.18;
        break;
      case 'f1_entrance':
        this.devPos.set(-14.5, -12.0 + 1.85, 5.78);
        this.devYaw = -Math.PI / 2;
        this.devPitch = -0.04;
        break;
      case 'f3_corridor':
        this.devPos.set(-11.0, -4.0 + 1.85, 5.78);
        this.devYaw = -Math.PI / 2;
        this.devPitch = -0.05;
        break;
      case 'room_406':
        this.devPos.set(13.6, 1.82, 0.85);
        this.devYaw = -Math.PI / 2;
        this.devPitch = -0.04;
        break;
      case 'basement':
        this.devPos.set(8.5, BASEMENT_Y + 2.35, 6.8);
        this.devYaw = Math.PI * 0.62;
        this.devPitch = -0.12;
        break;
      case 'rooftop':
        this.devPos.set(11.5, ROOF_Y + 3.6, 7.6);
        this.devYaw = 0.92;
        this.devPitch = -0.16;
        break;
      case 'courtyard':
        this.devPos.set(-34.0, COURTYARD_Y + 2.4, -7.8);
        this.devYaw = 0.64;
        this.devPitch = -0.08;
        break;
    }
    this.camera.position.copy(this.devPos);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.devPitch, this.devYaw, 0);
    this.updateCulling();
  }

  getDevCameraReadout(): DevDirectorCameraReadout {
    this.camera.getWorldDirection(this.devForward);
    this.devTargetVec.copy(this.camera.position).addScaledVector(this.devForward, 10);
    return {
      x: Number(this.camera.position.x.toFixed(2)),
      y: Number(this.camera.position.y.toFixed(2)),
      z: Number(this.camera.position.z.toFixed(2)),
      yaw: Number(this.devYaw.toFixed(3)),
      pitch: Number(this.devPitch.toFixed(3)),
      targetX: Number(this.devTargetVec.x.toFixed(2)),
      targetY: Number(this.devTargetVec.y.toFixed(2)),
      targetZ: Number(this.devTargetVec.z.toFixed(2)),
      previewActive: this.devPreviewActive,
    };
  }

  getDirectorCctvPlacements(): (CctvCameraPlacement | null)[] {
    return this.devCctvPlacements.slice();
  }

  placeDirectorCctvCamera(slot: 0 | 1 | 2 | 3): CctvCameraPlacement {
    const labels: [string, string][] = [
      ['كاميرا 1 (الطابق 3)', 'CAM 1 (Floor 3)'],
      ['كاميرا 2 (السطح)', 'CAM 2 (Rooftop)'],
      ['كاميرا 3 (المواقف)', 'CAM 3 (Basement)'],
      ['كاميرا 4 (الحوش)', 'CAM 4 (Courtyard)'],
    ];
    this.camera.getWorldDirection(this.devForward);
    this.devTargetVec.copy(this.camera.position).addScaledVector(this.devForward, 10);
    const placement: CctvCameraPlacement = {
      slot,
      labelAr: labels[slot][0],
      labelEn: labels[slot][1],
      x: Number(this.camera.position.x.toFixed(2)),
      y: Number(this.camera.position.y.toFixed(2)),
      z: Number(this.camera.position.z.toFixed(2)),
      yaw: Number(this.devYaw.toFixed(3)),
      pitch: Number(this.devPitch.toFixed(3)),
      targetX: Number(this.devTargetVec.x.toFixed(2)),
      targetY: Number(this.devTargetVec.y.toFixed(2)),
      targetZ: Number(this.devTargetVec.z.toFixed(2)),
    };
    this.devCctvPlacements[slot] = placement;

    // Capture a lightweight one-shot 192x108 real 3D snapshot onto a pooled 2D canvas
    // so Room 406's monitor shows the exact live angle immediately at zero ongoing FPS cost!
    let snapCanvas = this.devCctvSnapshots[slot];
    if (!snapCanvas) {
      snapCanvas = document.createElement('canvas');
      snapCanvas.width = 192;
      snapCanvas.height = 108;
      this.devCctvSnapshots[slot] = snapCanvas;
    }
    const sCtx = snapCanvas.getContext('2d');
    if (sCtx) {
      this.renderer.render(this.scene, this.camera);
      sCtx.drawImage(this.renderer.domElement, 0, 0, snapCanvas.width, snapCanvas.height);
    }

    this.directorCctv.setCameraPlacement(slot, placement, snapCanvas);
    try {
      window.localStorage.setItem(
        HospitalEngine.DEV_CCTV_STORAGE_KEY,
        JSON.stringify(this.devCctvPlacements),
      );
    } catch {
      // ignore quota errors
    }
    return placement;
  }

  startDevPreview(keyframes: DevCameraKeyframe[], onEnd?: () => void): boolean {
    if (keyframes.length < 2) return false;
    this.devPreviewKeyframes = keyframes.slice();
    this.devPreviewElapsed = 0;
    this.devPreviewOnEnd = onEnd ?? null;
    const pts = keyframes.map((k) => new THREE.Vector3(k.x, k.y, k.z));
    this.devPreviewCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
    this.devPreviewCumTimes = [0];
    let total = 0;
    for (let i = 0; i < keyframes.length - 1; i++) {
      total += Math.max(0.5, keyframes[i].duration);
      this.devPreviewCumTimes.push(total);
    }
    this.devPreviewTotal = Math.max(0.5, total);
    this.devPreviewActive = true;
    return true;
  }

  stopDevPreview(): void {
    if (!this.devPreviewActive) return;
    this.devPreviewActive = false;
    this.devPreviewCurve = null;
    const cb = this.devPreviewOnEnd;
    this.devPreviewOnEnd = null;
    cb?.();
  }

  private updateDevDirector(dt: number): void {
    if (this.devPreviewActive && this.devPreviewCurve && this.devPreviewKeyframes.length >= 2) {
      this.devPreviewElapsed += dt;
      if (this.devPreviewElapsed >= this.devPreviewTotal) {
        const last = this.devPreviewKeyframes[this.devPreviewKeyframes.length - 1];
        this.devPos.set(last.x, last.y, last.z);
        this.devYaw = last.yaw;
        this.devPitch = last.pitch;
        this.camera.position.copy(this.devPos);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.set(this.devPitch, this.devYaw, 0);
        this.updateCulling();
        this.stopDevPreview();
        return;
      }

      // Segment interpolation respecting each keyframe's custom Duration in seconds
      let seg = 0;
      while (
        seg < this.devPreviewCumTimes.length - 2 &&
        this.devPreviewElapsed > this.devPreviewCumTimes[seg + 1]
      ) {
        seg++;
      }
      const t0 = this.devPreviewCumTimes[seg];
      const t1 = this.devPreviewCumTimes[seg + 1];
      const localU = THREE.MathUtils.clamp((this.devPreviewElapsed - t0) / Math.max(0.01, t1 - t0), 0, 1);
      const smoothU = localU * localU * (3 - 2 * localU);
      const globalU = (seg + smoothU) / Math.max(1, this.devPreviewKeyframes.length - 1);
      this.devPreviewCurve.getPointAt(THREE.MathUtils.clamp(globalU, 0, 1), this.devPos);

      const kfA = this.devPreviewKeyframes[seg];
      const kfB = this.devPreviewKeyframes[seg + 1];
      // Shortest-angle yaw lerp
      let dyaw = kfB.yaw - kfA.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      this.devYaw = kfA.yaw + dyaw * smoothU;
      this.devPitch = THREE.MathUtils.lerp(kfA.pitch, kfB.pitch, smoothU);
      this.camera.position.copy(this.devPos);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.devPitch, this.devYaw, 0);
      this.updateCulling();
      return;
    }

    // No-Clip Free-Cam manual flight (virtual joystick + WASD/Arrows + vertical buttons)
    let moveFwd = -this.joystickY;
    let moveRight = this.joystickX;
    let moveUp = this.devVerticalInput;

    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveFwd += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveFwd -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveRight += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveRight -= 1;
    if (this.keysHeld.has('Space') || this.keysHeld.has('KeyE')) moveUp += 1;
    if (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('KeyQ') || this.keysHeld.has('KeyC')) moveUp -= 1;

    moveFwd = THREE.MathUtils.clamp(moveFwd, -1, 1);
    moveRight = THREE.MathUtils.clamp(moveRight, -1, 1);
    moveUp = THREE.MathUtils.clamp(moveUp, -1, 1);

    const speed =
      this.devFlySpeed === 'slow' ? 2.8 : this.devFlySpeed === 'fast' ? 18.0 : 7.5;

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.devPitch, this.devYaw, 0);
    this.camera.getWorldDirection(this.devForward);
    _right.crossVectors(this.devForward, _up).normalize();

    if (Math.abs(moveFwd) > 0.01) {
      this.devPos.addScaledVector(this.devForward, moveFwd * speed * dt);
    }
    if (Math.abs(moveRight) > 0.01) {
      this.devPos.addScaledVector(_right, moveRight * speed * dt);
    }
    if (Math.abs(moveUp) > 0.01) {
      this.devPos.y += moveUp * speed * dt;
    }

    this.camera.position.copy(this.devPos);
    // Keep culling responsive across floors/basement/rooftop/exterior as the director flies
    this.updateCulling();
    // Refresh Room 406 monitor when flying near it
    if (this.camera.position.distanceTo(this.directorCctv.group.position) < 9.5) {
      this.directorCctv.update(this.elapsed, {
        elapsed: this.elapsed,
        players: [],
        stalker: { x: this.stalkerX, z: this.stalkerZ, floorIdx: this.stalkerFloorIdx, color: '#ff4242', size: 6 },
        zombie: this.zombieActive
          ? { x: this.zombieX, z: this.zombieZ, floorIdx: this.zombieFloorIdx, color: '#f97316', size: 6 }
          : null,
        dog: this.phase3.guardDog
          ? { x: this.phase3.guardDog.x, z: this.phase3.guardDog.z, floorIdx: COURTYARD_FLOOR_IDX, color: '#fbbf24', size: 4.5 }
          : null,
        ghosts: [],
        wingPowered: this.wingSys.fuseBoxes.map((b) => b.powered),
        moonPhase: this.weather.moonPhase,
        weatherType: this.weather.weatherType,
      });
    }
  }

  private updateFlashlight(dt: number): void {
    const canShine =
      this.mode === 'playing' &&
      this.flashlightOn &&
      this.hasItemKind('flashlight') &&
      this.flashlightBattery > 0;
    const lowFlicker = this.flashlightBattery < 15 && canShine && Math.random() < 0.09 ? 0.25 : 1.0;
    const targetIntensity = canShine ? 19.0 * lowFlicker : 0;
    this.flashlight.intensity = THREE.MathUtils.damp(this.flashlight.intensity, targetIntensity, 18, dt);

    _flashPos.copy(this.camera.position);
    this.camera.getWorldDirection(_flashDir);
    _right.crossVectors(_flashDir, _up).normalize();
    _flashPos.addScaledVector(_right, 0.14);
    _flashPos.y -= 0.11;
    this.flashlight.position.copy(_flashPos);

    _lookTarget.copy(this.camera.position).addScaledVector(_flashDir, 8);
    this.flashlightTarget.position.lerp(_lookTarget, 1 - Math.exp(-15 * dt));

    // UV Purple Flashlight beam & hidden purple wall clues!
    const uvActive = this.mode === 'playing' && this.uvOn && this.hasItemKind('uv_flashlight');
    this.uvLight.intensity = THREE.MathUtils.damp(this.uvLight.intensity, uvActive ? 11.5 : 0, 16, dt);
    this.uvLight.position.copy(_flashPos);
    this.uvLightTarget.position.copy(this.flashlightTarget.position);
    for (const c of this.wingSys.uvClues) {
      let targetAlpha = 0;
      if (uvActive && c.floorIdx === this.activeFloorIdx) {
        const dist = this.camera.position.distanceTo(c.worldPos);
        if (dist < 7.5) {
          targetAlpha = THREE.MathUtils.clamp(1 - dist / 7.5, 0.2, 0.95);
        }
      }
      c.mat.opacity = THREE.MathUtils.damp(c.mat.opacity, targetAlpha, 10, dt);
    }

    // Rare Stealth Red Flashlight beam (ZERO monster attraction!)
    const redActive = this.mode === 'playing' && this.redFlashlightOn && this.hasItemKind('red_flashlight');
    this.redLight.intensity = THREE.MathUtils.damp(this.redLight.intensity, redActive ? 9.5 : 0, 18, dt);
    this.redLight.position.copy(_flashPos);
    this.redLightTarget.position.copy(this.flashlightTarget.position);

    // Phase 5 Volumetric Dust Motes inside Flashlight Cone + Secret UV Footprint Trails!
    this.dustMotes.update(dt, this.elapsed, canShine || uvActive || redActive);
    for (const tr of this.uvTrails) {
      const targetOp = uvActive && tr.floorIdx === this.activeFloorIdx ? 0.85 : 0;
      tr.mat.opacity = THREE.MathUtils.damp(tr.mat.opacity, targetOp, 10, dt);
    }
  }

  private emitHud(): void {
    const eye = this.getEyelidState();
    const isCourtyard = this.activeFloorIdx === COURTYARD_FLOOR_IDX;
    const isBasement = this.activeFloorIdx === BASEMENT_FLOOR_IDX;
    const isRooftop = this.activeFloorIdx === ROOF_FLOOR_IDX;
    const currentFloorNum = isCourtyard ? -1 : isBasement ? 0 : isRooftop ? 5 : 4 - this.activeFloorIdx;
    const isWest = this.playerX < WING_DIVIDER_X;
    const inStair = this.playerX > 16.5;

    this.callbacks.onHudUpdate({
      hasFlashlight: this.hasItemKind('flashlight'),
      flashlightOn: this.flashlightOn,
      flashlightBattery: Math.round(this.flashlightBattery),
      health: Math.round(this.health),
      crouching: this.crouching,
      sprinting: this.sprinting,
      stamina: Math.round(this.stamina),
      exhausted: this.exhausted,
      isHiding: this.isHiding,
      inTrap: Boolean(this.trappedInId),
      trapProgress: this.trapProgress,
      dangerLevel: this.dangerLevel,
      inspectedItemHint: this.inspectedItemHint,
      generatorOn: this.phase3.generator.running,
      gateLocksLeft: this.getGateLocksLeft(),
      hasWeapon: this.hasMeleeWeapon(),
      prompt: this.activePrompt,
      hidePrompt: this.activeHidePrompt,
      holdProgress: this.holdProgress,
      eyelidOpen: eye.open,
      awakeningBlur: eye.blur,
      blackoutAlpha: this.blackoutAlpha,
      hudReady: this.hudReady,
      introElapsed: this.introElapsed,
      dayCount: this.dayCount,
      respawnText: this.respawnText,
      deathCause: this.deathCause,
      deathMessage: this.deathMessage,
      inventory: [...this.inventory],
      selectedSlot: this.selectedSlot,
      currentFloor: currentFloorNum,
      currentWingAr: isRooftop
        ? 'السطح'
        : isCourtyard
          ? 'الحوش الخارجي'
          : isBasement
            ? 'مواقف السيارات والمخازن'
            : inStair
              ? 'الدرج الشرقي'
              : isWest
                ? 'الجناح الغربي'
                : 'الجناح الشرقي',
      currentWingEn: isRooftop
        ? 'Rooftop'
        : isCourtyard
          ? 'Courtyard'
          : isBasement
            ? 'Parking & Storage'
            : inStair
              ? 'East Stairwell'
              : isWest
                ? 'West Wing'
                : 'East Wing',
      roomsExplored: this.getRoomsExploredCount(),
      totalRooms: 48,
      playSeconds: Math.round(this.playSeconds),
      hunger: Math.round(this.hunger),
      uvOn: this.uvOn,
      hasUvFlashlight: this.hasItemKind('uv_flashlight'),
      eatingActive: this.eatingActive,
      eatingProgress: this.eatingActive ? THREE.MathUtils.clamp(this.eatingElapsed / this.eatingDuration, 0, 1) : 0,
      eatingLabel: this.eatingLabel,
      elevatorFloor: this.elevatorFloor,
      elevatorMoving: this.elevatorMoving,
      moonPhase: this.weather.moonPhase,
      weatherType: this.weather.weatherType,
      projectorActive: this.projector.active,
      projectorElapsed: this.projector.elapsed,
      sprayUsesLeft:
        this.inventory[this.selectedSlot]?.kind === 'spray_paint'
          ? (this.inventory[this.selectedSlot]?.uses ?? 0)
          : null,
      downed: this.downed,
      downedLeft: Math.ceil(this.downedLeft),
      nearbyReviveId: this.nearbyReviveId,
      nearbyReviveName: this.nearbyReviveName,
      activePings: this.activePings.map((p): QuickPingMarker => {
        _pingProj.set(p.x, p.y, p.z).project(this.camera);
        const inFront = _pingProj.z < 1;
        let sx = (_pingProj.x * 0.5 + 0.5) * 100;
        let sy = (-_pingProj.y * 0.5 + 0.5) * 100;
        if (!inFront) {
          sx = 100 - sx;
          sy = 88;
        }
        return {
          id: p.id,
          x: p.x,
          y: p.y,
          z: p.z,
          floorIdx: p.floorIdx,
          category: p.category,
          color: p.color,
          senderName: p.senderName,
          screenX: THREE.MathUtils.clamp(sx, 6, 94),
          screenY: THREE.MathUtils.clamp(sy, 10, 90),
          inFront,
          dist: Math.round(Math.hypot(p.x - this.playerX, p.z - this.playerZ, (p.floorIdx - this.activeFloorIdx) * 4)),
          timeLeft: p.timeLeft,
        };
      }),
      doorPeeking: this.doorPeekActive,
      currentFps: this.currentFps,
      bossActive:
        !this.gorillaDead &&
        (this.activeFloorIdx === ROOF_FLOOR_IDX || (this.isMultiplayerSession && this.gorillaRoared)),
      bossHp: Math.round(this.gorillaHp),
      bossMaxHp: GORILLA_MAX_HP,
      bossNameAr: 'الغوريلا السوداء',
      bossNameEn: 'BLACK GORILLA',
      roofDoorPushProgress: this.roofDoorPushProgress,
      zombieActive: this.zombieActive,
      zombieSecondsLeft: Math.max(0, Math.ceil(ZOMBIE_TIMER_SECONDS - this.playSeconds)),
      batOverlayAlpha: this.batOverlayAlpha,
      knockdownAlpha: this.knockdownAlpha,
      zombieKillAlpha: this.zombieKillAlpha,
      stats: {
        seconds: Math.round(this.playSeconds),
        roomsExplored: this.getRoomsExploredCount(),
        revives: this.revivesCount,
        doorsUnlocked: this.doorsUnlockedCount,
        pingsSent: this.pingsSentCount,
        emotesUsed: this.emotesUsedCount,
        dayCount: this.dayCount,
      },
      bloodBagsCount: this.countBloodBags(),
      reviveHoldProgress: THREE.MathUtils.clamp(this.reviveHoldElapsed / 12.0, 0, 1),
      revivingTargetId: this.reviveHoldActive ? this.nearbyReviveId : null,
      carryingTeammateId: this.carryingTeammateId,
      ridingGurneyId: this.ridingGurneyId,
      pushingGurneyId: this.pushingGurneyId,
      mpDeaths: this.mpDeaths,
      banished: this.banished,
      recallPartsCollected: this.recallPartsSet.size,
      hasRecallDevice: this.hasRecallDevice,
      nearbyCarryId: this.nearbyCarryId,
      nearbyBoostId: this.nearbyBoostId,
      nearbyShoveId: this.nearbyShoveId,
      intercomActive: this.intercomActive,
      micMode: this.micMode,
      boostedActive: this.boostedActive,
      safeBoxOpenItems: this.openSafeBoxId
        ? { boxId: this.openSafeBoxId, items: [...(this.safeBoxContents.get(this.openSafeBoxId) ?? [])] }
        : null,
      hasRedFlashlight: this.hasItemKind('red_flashlight'),
      redFlashlightOn: this.redFlashlightOn,
      breathHold: Math.round(this.breathHold),
      breathActive: this.breathActive,
      watchHeld: this.watchHeld,
      watchSecondsLeft: Math.ceil(ZOMBIE_TIMER_SECONDS - this.playSeconds), // allows negative -00:01, -00:02...
      whisperMode: this.crouching || this.isHiding,
      cabinetCapacity: this.activeHideId
        ? this.hideSpotMeta.get(this.activeHideId)?.isCab
          ? this.activeHideId.includes('quad')
            ? 4
            : 2
          : 1
        : 0,
      nearbyBarricadeDoorId: this.nearbyBarricadeDoorId,
      mimicShadowActive: this.mimicActive,
      elevatorFueled: this.elevatorFueled,
      hasPolaroid: this.hasItemKind('polaroid_cam'),
      polaroidFlashes: this.polaroidFlashes,
      polaroidFlashAlpha: this.polaroidFlashAlpha,
      hasLighter: this.hasItemKind('lighter'),
      lighterOn: this.lighterOn,
      lighterFuel: Math.round(this.lighterFuel),
      hasEmf: this.hasItemKind('emf_meter'),
      emfLevel: this.emfLevel,
      hasWinterSuit: this.hasWinterSuit,
      coldLevel: Math.round(this.coldLevel),
      bleeding: this.bleeding,
      poisoned: this.poisonTimer > 0,
      canCraftBandage: this.hasItemKind('cloth') && this.hasItemKind('alcohol'),
      canCraftWeapon: this.hasItemKind('pipe') && this.hasItemKind('duct_tape'),
      phoneHeld: this.phoneHeldTimer > 0,
      frozenDoorProgress: this.frozenDoorProgress,
      peekingSide: this.peekingSide,
      wallWriteMode: this.wallWriteMode,
      pianoPlaying: this.pianoPlaying,
      pianoSleepActive: this.pianoSleepActive,
      powerRoute: this.powerRoute,
      hasCheckpoint: this.hasSoloCheckpoint(),
      visitorFlash: this.visitorFlash,
      introCrossFade: this.introCrossFade,
      awakeningSkipVisible: this.mode === 'awakening' && this.awakeningTime < 4.95,
      zombieRestMode: this.zombieActive && this.zombieRestMode,
      zombieRestSecondsLeft: Math.max(0, Math.ceil(this.zombieCycleTimer)),
      bossPurplePhase: this.gorillaPurplePhase,
      slowMoActive: this.timeScale < 0.85,
      nearbyRobot: (() => {
        const rb = this.robots.find((r) => r.id === this.nearbyRobotId);
        if (!rb) return null;
        return {
          id: rb.id,
          nameAr: rb.nameAr,
          nameEn: rb.nameEn,
          poweredOn: rb.poweredOn,
          ownedByMe: rb.ownerId === this.localPlayerId,
          ownerName: rb.ownerName,
          followPaused: rb.followPaused,
          hasTape: rb.hasTape,
          tapePlaying: rb.tapePlaying,
          canInsertTape: !rb.hasTape && this.hasItemKind('cassette_tape'),
          storageCount: rb.storage.length,
          hasHealReady: robotHasHealingItem(rb),
        };
      })(),
      robotStorageOpen: (() => {
        if (!this.openRobotStorageId) return null;
        const rb = this.robots.find((r) => r.id === this.openRobotStorageId);
        if (!rb) return null;
        return {
          robotId: rb.id,
          nameAr: rb.nameAr,
          nameEn: rb.nameEn,
          items: [...rb.storage],
        };
      })(),
      robotBandagingProgress: THREE.MathUtils.clamp(this.robotBandageElapsed / 3.0, 0, 1),
      nearbyGiveTargetId: this.nearbyGiveTargetId,
      nearbyGiveTargetName: this.nearbyGiveTargetName,
      shoveFlashAlpha: this.shoveFlashAlpha,
      smartCrosshairTarget: this.nearbyRobotId
        ? 'robot'
        : this.nearbyGiveTargetId || this.nearbyReviveId || this.nearbyShoveId
          ? 'ally'
          : this.activePrompt?.kind === 'pickup_item'
            ? 'item'
            : this.activePrompt?.kind === 'door_open' || this.activePrompt?.kind === 'door_key'
              ? 'door'
              : 'none',
      smartHintPulse: this.smartHintPulse,
      physicsLevel: this.physicsLevel,
    });
  }

  private spawnDroppedInventoryItem(item: InventoryItem, x: number, z: number, floorIdx: number): void {
    const floorY = floorIdx === ROOF_FLOOR_IDX ? ROOF_Y : floorIdx === BASEMENT_FLOOR_IDX ? BASEMENT_Y : -floorIdx * 4.0;
    this.collisions.resolveCircle(x, z, 0.14, _resolveOut, floorIdx);
    const mesh = createPhase2ItemMesh(item.kind, this.palette);
    const cloneUid = `${item.uid}_${Math.random().toString(36).slice(2, 6)}`;
    mesh.position.set(_resolveOut.x, floorY + 0.65, _resolveOut.z);
    mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    mesh.visible = floorIdx === this.activeFloorIdx;
    this.scene.add(mesh);

    const dropEnt: WorldItemEntity = {
      uid: cloneUid,
      kind: item.kind,
      floorIdx,
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      noteData: item.noteCode ? CLUE_NOTES[`note_${item.noteCode}`] : undefined,
      uses: item.uses,
      maxUses: item.maxUses,
      mesh,
      picked: false,
      falling: true,
      vy: 0,
      groundY: floorY + 0.015,
      origParent: this.scene,
      origFloorIdx: floorIdx,
      origLocalPos: new THREE.Vector3(_resolveOut.x, floorY + 0.015, _resolveOut.z),
      origRotY: mesh.rotation.y,
    };
    this.worldItems.push(dropEnt);
    this.interactables.push({
      id: `item_${cloneUid}`,
      floorIdx: -1,
      mesh,
      maxDist: 2.45,
      active: () =>
        !dropEnt.picked &&
        dropEnt.floorIdx === this.activeFloorIdx &&
        this.isItemAccessible(dropEnt),
      prompt: () => ({
        id: `item_${cloneUid}`,
        kind: 'pickup_item',
        labelAr: `التقاط: ${dropEnt.nameAr}`,
        labelEn: `Take: ${dropEnt.nameEn}`,
      }),
    });
  }

  private addItemToInventoryOrDrop(item: InventoryItem): void {
    const qtyToAdd = Math.max(1, item.quantity ?? 1);
    if (isStackableConsumable(item.kind)) {
      const existing = this.inventory.find(
        (s) => s !== null && s.kind === item.kind && (s.quantity ?? 1) < MAX_CONSUMABLE_STACK,
      );
      if (existing) {
        const nextQty = (existing.quantity ?? 1) + qtyToAdd;
        if (nextQty <= MAX_CONSUMABLE_STACK) {
          existing.quantity = nextQty;
          this.emitHud();
          return;
        }
        existing.quantity = MAX_CONSUMABLE_STACK;
      }
    }
    const freeIdx = this.inventory.findIndex((s) => s === null);
    if (freeIdx !== -1) {
      this.inventory[freeIdx] = { ...item, quantity: qtyToAdd };
      this.emitHud();
      return;
    }
    // Inventory full -> drop cleanly 1.0m in front of player
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.spawnDroppedInventoryItem(
      { ...item, quantity: 1 },
      this.playerX + _forward.x * 1.0,
      this.playerZ + _forward.z * 1.0,
      this.activeFloorIdx,
    );
  }

  private broadcastRobotState(rb: CompanionRobotEntity): void {
    this.emitWorldEvent({
      kind: 'robot_state',
      robotId: rb.id,
      ownerId: rb.ownerId,
      ownerName: rb.ownerName,
      ownerColor: rb.ownerColor,
      poweredOn: rb.poweredOn,
      followPaused: rb.followPaused,
      storage: [...rb.storage],
      hasTape: rb.hasTape,
      tapePlaying: rb.tapePlaying,
    });
  }

  private ejectRobotTapeToFloor(rb: CompanionRobotEntity): void {
    rb.hasTape = false;
    rb.tapePlaying = false;
    rb.tapeElapsed = 0;
    const tapeItem: InventoryItem = {
      uid: `tape_${Date.now().toString(36)}`,
      kind: 'cassette_tape',
      nameAr: ITEM_NAMES.cassette_tape.ar,
      nameEn: ITEM_NAMES.cassette_tape.en,
      quantity: 1,
    };
    const dropX = rb.x + Math.sin(rb.yaw) * 0.75;
    const dropZ = rb.z + Math.cos(rb.yaw) * 0.75;
    this.spawnDroppedInventoryItem(tapeItem, dropX, dropZ, rb.floorIdx);
    this.audio.playRobotChime('eject');
    drawRobotChestScreen(rb, this.elapsed);
    this.broadcastRobotState(rb);
  }

  toggleRobotFollow(robotId: string): void {
    const rb = this.robots.find((r) => r.id === robotId);
    if (!rb) return;
    if (!rb.poweredOn) {
      rb.poweredOn = true;
      rb.ownerId = this.localPlayerId;
      rb.ownerName = this.localPlayerName;
      rb.ownerColor = this.localPlayerColor;
      rb.followPaused = false;
      rb.headingToSpawnRoom = false;
      rb.ownerBeacon.visible = true;
      rb.ownerBeaconMat.color.set(rb.ownerColor);
      this.handReachAnim = 1.0;
      this.audio.playRobotChime('power');
    } else if (rb.ownerId && rb.ownerId !== this.localPlayerId) {
      return;
    } else {
      rb.followPaused = !rb.followPaused;
      rb.headingToSpawnRoom = false;
      this.handReachAnim = 0.7;
      this.audio.playRobotChime('tape');
    }
    drawRobotChestScreen(rb, this.elapsed);
    this.broadcastRobotState(rb);
    this.emitHud();
  }

  toggleRobotTape(robotId: string): void {
    const rb = this.robots.find((r) => r.id === robotId);
    if (!rb) return;
    if (rb.ownerId && rb.ownerId !== this.localPlayerId) return;
    if (rb.hasTape) {
      rb.hasTape = false;
      rb.tapePlaying = false;
      rb.tapeElapsed = 0;
      const tapeItem: InventoryItem = {
        uid: `tape_${Date.now().toString(36)}`,
        kind: 'cassette_tape',
        nameAr: ITEM_NAMES.cassette_tape.ar,
        nameEn: ITEM_NAMES.cassette_tape.en,
        quantity: 1,
      };
      this.addItemToInventoryOrDrop(tapeItem);
      this.handReachAnim = 1.0;
      this.audio.playRobotChime('eject');
    } else {
      const idx = this.inventory.findIndex((s) => s !== null && s.kind === 'cassette_tape');
      if (idx === -1) return;
      this.consumeOneAtSlot(idx);
      if (!rb.poweredOn) {
        rb.poweredOn = true;
        rb.ownerId = this.localPlayerId;
        rb.ownerName = this.localPlayerName;
        rb.ownerColor = this.localPlayerColor;
        rb.ownerBeacon.visible = true;
        rb.ownerBeaconMat.color.set(rb.ownerColor);
      }
      rb.hasTape = true;
      rb.tapePlaying = true;
      rb.tapeElapsed = 0;
      this.handReachAnim = 1.0;
      this.audio.playRobotChime('tape');
    }
    drawRobotChestScreen(rb, this.elapsed);
    this.broadcastRobotState(rb);
    this.emitHud();
  }

  openRobotStorage(robotId: string): void {
    const rb = this.robots.find((r) => r.id === robotId);
    if (!rb) return;
    if (rb.ownerId && rb.ownerId !== this.localPlayerId) return;
    this.openRobotStorageId = robotId;
    this.audio.playUiTick();
    this.emitHud();
  }

  closeRobotStorage(): void {
    this.openRobotStorageId = null;
    this.emitHud();
  }

  robotStorageDeposit(): void {
    if (!this.openRobotStorageId) return;
    const rb = this.robots.find((r) => r.id === this.openRobotStorageId);
    if (!rb || rb.storage.length >= ROBOT_MAX_STORAGE) return;
    const item = this.inventory[this.selectedSlot];
    if (!item || item.kind === 'recall_device') return;
    rb.storage.push({ ...item, quantity: 1 });
    this.consumeOneAtSlot(this.selectedSlot);
    if (!rb.poweredOn) {
      rb.poweredOn = true;
      rb.ownerId = this.localPlayerId;
      rb.ownerName = this.localPlayerName;
      rb.ownerColor = this.localPlayerColor;
      rb.ownerBeacon.visible = true;
      rb.ownerBeaconMat.color.set(rb.ownerColor);
    }
    this.audio.playItemPickup();
    drawRobotChestScreen(rb, this.elapsed);
    this.broadcastRobotState(rb);
    this.emitHud();
  }

  robotStorageWithdraw(idx: number): void {
    if (!this.openRobotStorageId) return;
    const rb = this.robots.find((r) => r.id === this.openRobotStorageId);
    if (!rb) return;
    const item = rb.storage[idx];
    if (!item) return;
    rb.storage.splice(idx, 1);
    this.addItemToInventoryOrDrop(item);
    this.audio.playItemPickup();
    drawRobotChestScreen(rb, this.elapsed);
    this.broadcastRobotState(rb);
    this.emitHud();
  }

  private updatePhase1WorldSystems(dt: number): void {
    // 1. Update 3-minute persistent blood decals & anime ground crack/fire/smoke FX
    this.persistentBlood.update(dt, this.activeFloorIdx);
    this.combatFX?.update(dt);
    this.handReachAnim = Math.max(0, this.handReachAnim - dt * 3.2);

    // 2. Direct 1m teammate handoff target detection (switches Drop button -> Give!)
    this.nearbyGiveTargetId = null;
    this.nearbyGiveTargetName = null;
    const heldItem = this.inventory[this.selectedSlot];
    if (heldItem && !this.downed && !this.isHiding) {
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      let bestDist = 1.25;
      this.remoteAvatars.forEach((av) => {
        if (av.currentFloorIdx !== this.activeFloorIdx) return;
        const dx = av.currentX - this.playerX;
        const dz = av.currentZ - this.playerZ;
        const d = Math.hypot(dx, dz);
        if (d < bestDist && d > 0.05) {
          const dot = (dx * _forward.x + dz * _forward.z) / d;
          if (dot > 0.45) {
            bestDist = d;
            this.nearbyGiveTargetId = av.id;
            this.nearbyGiveTargetName = av.displayName;
          }
        }
      });
    }

    // 3. Nearest companion robot within 1.65m for 1m interactive buttons
    this.nearbyRobotId = null;
    if (!this.downed && !this.isHiding) {
      let bestRobotDist = 1.65;
      for (const rb of this.robots) {
        if (rb.floorIdx !== this.activeFloorIdx) continue;
        const d = Math.hypot(rb.x - this.playerX, rb.z - this.playerZ);
        if (d < bestRobotDist) {
          bestRobotDist = d;
          this.nearbyRobotId = rb.id;
        }
      }
    }

    // Close robot storage modal if player walked too far away
    if (this.openRobotStorageId) {
      const openRb = this.robots.find((r) => r.id === this.openRobotStorageId);
      if (!openRb || openRb.floorIdx !== this.activeFloorIdx || Math.hypot(openRb.x - this.playerX, openRb.z - this.playerZ) > 3.2) {
        this.openRobotStorageId = null;
      }
    }

    // 4. Update all 3 Companion Robots (LEDs, chest screen, VHS tape, follow, auto-bandage 3s, auto-revive)
    this.robotScreenTick += dt;
    const refreshScreens = this.robotScreenTick >= 0.16;
    if (refreshScreens) this.robotScreenTick = 0;

    let anyBandaging = false;
    const pulse = 0.5 + Math.sin(this.elapsed * 3.8) * 0.5;

    for (const rb of this.robots) {
      // Smart Chest LED
      const hasHeal = robotHasHealingItem(rb);
      if (!rb.poweredOn) {
        rb.ledMat.color.setHex(0x3a4a4e);
        rb.ledMat.emissive.setHex(0x12181a);
        rb.ledMat.emissiveIntensity = 0.25;
      } else if (hasHeal) {
        rb.ledMat.color.setHex(0x28f08a);
        rb.ledMat.emissive.setHex(0x16c269);
        rb.ledMat.emissiveIntensity = 1.25;
      } else if (rb.storage.length === 0) {
        rb.ledMat.color.setHex(0xffa438);
        rb.ledMat.emissive.setHex(0xff7414);
        rb.ledMat.emissiveIntensity = 0.28 + pulse * 0.95;
      } else {
        rb.ledMat.color.setHex(0x66e0d2);
        rb.ledMat.emissive.setHex(0x18a89a);
        rb.ledMat.emissiveIntensity = 0.72;
      }

      if (rb.ownerBeacon.visible) {
        rb.ownerBeacon.rotation.y += dt * 1.9;
        rb.ownerBeacon.position.y = 1.82 + Math.sin(this.elapsed * 2.8) * 0.06;
      }

      // VHS/Cassette playback -> auto eject to floor when finished
      if (rb.hasTape && rb.tapePlaying) {
        rb.tapeElapsed += dt;
        if (rb.tapeElapsed >= rb.tapeDuration) {
          this.ejectRobotTapeToFloor(rb);
        }
      }

      // Follow logic (or walk back to spawn Room 404 on owner death)
      let moveSpeed = 0;
      if (rb.headingToSpawnRoom) {
        const targetX = 0.5;
        const targetZ = 2.0;
        if (rb.floorIdx !== 0) {
          // Head to stairwell then hop up toward F4 Room 404
          const distStair = Math.hypot(16.2 - rb.x, 5.78 - rb.z);
          if (distStair < 1.2) {
            rb.floorIdx = 0;
            rb.x = 16.0;
            rb.z = 5.78;
            rb.y = 0;
          } else {
            const ang = Math.atan2(16.2 - rb.x, 5.78 - rb.z);
            moveSpeed = 2.5;
            rb.x += Math.sin(ang) * moveSpeed * dt;
            rb.z += Math.cos(ang) * moveSpeed * dt;
            rb.yaw = ang;
          }
        } else {
          const dx = targetX - rb.x;
          const dz = targetZ - rb.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.65) {
            moveSpeed = 2.5;
            const ang = Math.atan2(dx, dz);
            rb.x += Math.sin(ang) * moveSpeed * dt;
            rb.z += Math.cos(ang) * moveSpeed * dt;
            rb.yaw = ang;
          } else {
            rb.headingToSpawnRoom = false;
            rb.followPaused = true;
          }
        }
      } else if (rb.poweredOn && !rb.followPaused && rb.ownerId) {
        let tx = rb.x;
        let tz = rb.z;
        let targetFloor = rb.floorIdx;
        if (rb.ownerId === this.localPlayerId) {
          tx = this.playerX;
          tz = this.playerZ;
          targetFloor = this.activeFloorIdx;
        } else {
          const ownerAv = this.remoteAvatars.get(rb.ownerId);
          if (ownerAv) {
            tx = ownerAv.currentX;
            tz = ownerAv.currentZ;
            targetFloor = ownerAv.currentFloorIdx;
          }
        }

        if (rb.floorIdx !== targetFloor) {
          // Smoothly catch up when owner changes floor
          rb.floorIdx = targetFloor;
          rb.y = targetFloor === ROOF_FLOOR_IDX ? ROOF_Y : targetFloor === BASEMENT_FLOOR_IDX ? BASEMENT_Y : -targetFloor * 4.0;
          rb.x = tx - 1.25;
          rb.z = tz;
        } else {
          const dx = tx - rb.x;
          const dz = tz - rb.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.65) {
            moveSpeed = Math.min(3.55, 1.5 + (dist - 1.65) * 1.4);
            const ang = Math.atan2(dx, dz);
            rb.x += Math.sin(ang) * moveSpeed * dt;
            rb.z += Math.cos(ang) * moveSpeed * dt;
            this.collisions.resolveCircle(rb.x, rb.z, 0.36, _resolveOut, rb.floorIdx);
            rb.x = _resolveOut.x;
            rb.z = _resolveOut.z;
            rb.yaw = ang;
          }
        }
      }

      if (moveSpeed > 0.05) {
        rb.wheelL.rotation.z -= moveSpeed * dt * 5.2;
        rb.wheelR.rotation.z -= moveSpeed * dt * 5.2;
      }
      rb.group.position.set(rb.x, rb.y, rb.z);
      rb.group.rotation.y = rb.yaw;
      rb.headGroup.rotation.y = Math.sin(this.elapsed * 0.9 + rb.homeX) * 0.14;
      rb.glbHandle?.update(dt, { speed: moveSpeed, moving: moveSpeed > 0.05, phaseOffset: rb.homeX });

      if (refreshScreens && rb.floorIdx === this.activeFloorIdx) {
        drawRobotChestScreen(rb, this.elapsed);
      }

      // Auto-Revive & 3s Auto-Bandage for local owner
      if (rb.poweredOn && rb.ownerId === this.localPlayerId && rb.floorIdx === this.activeFloorIdx) {
        const ownerDist = Math.hypot(rb.x - this.playerX, rb.z - this.playerZ);
        if (this.downed && ownerDist < 2.6 && robotHasBloodBag(rb)) {
          const bloodIdx = rb.storage.findIndex((it) => it.kind === 'blood_bag');
          if (bloodIdx !== -1) {
            rb.storage.splice(bloodIdx, 1);
            this.downed = false;
            this.health = 65;
            this.bleeding = false;
            this.audio.playRobotChime('heal');
            drawRobotChestScreen(rb, this.elapsed);
            this.broadcastRobotState(rb);
          }
        } else if (!this.downed && this.health < 100 && ownerDist < 2.5 && hasHeal) {
          anyBandaging = true;
          if (this.lastInputLen < 0.08) {
            this.robotBandageActiveId = rb.id;
            this.robotBandageElapsed += dt;
            if (this.robotBandageElapsed >= 3.0) {
              const healIdx = rb.storage.findIndex((it) => it.kind === 'med_bottle' || it.kind === 'crafted_bandage');
              if (healIdx !== -1) {
                rb.storage.splice(healIdx, 1);
                this.health = Math.min(100, this.health + 45);
                this.bleeding = false;
                this.poisonTimer = 0;
                this.audio.playRobotChime('heal');
                drawRobotChestScreen(rb, this.elapsed);
                this.broadcastRobotState(rb);
              }
              this.robotBandageElapsed = 0;
              this.robotBandageActiveId = null;
            }
          } else {
            // Cancel if owner moves; retries automatically when owner stops!
            this.robotBandageElapsed = 0;
          }
        }
      }
    }

    if (!anyBandaging) {
      this.robotBandageElapsed = 0;
      this.robotBandageActiveId = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.clearIntroFallbackTimers();
    if (this.respawnTimerId !== null) {
      window.clearTimeout(this.respawnTimerId);
      this.respawnTimerId = null;
    }
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);

    this.clearRemotePlayers();
    this.rooftop.dispose();
    this.gorillaModel.glbHandle?.dispose();
    this.gorillaModel.dispose();
    this.zombieModel.glbHandle?.dispose();
    this.zombieModel.dispose();
    this.stalkerModel.glbHandle?.dispose();
    for (const ac of this.ambientCrows) ac.handle.dispose();
    for (const sc of this.phase3.scorpions) sc.glbHandle?.dispose();
    for (const sn of this.phase3.snakes) sn.glbHandle?.dispose();
    this.phase3.guardDog.glbHandle?.dispose();
    this.crowObj.glbHandle?.dispose();
    for (const gh of this.ghosts) { gh.model.glbHandle?.dispose(); gh.model.dispose(); }
    for (const wc of this.hauntedWheelchairs) { wc.glbHandle?.dispose(); wc.dispose(); }
    for (const bs of this.batSwarms) bs.dispose();
    for (const mn of this.mannequins) { mn.glbHandle?.dispose(); mn.dispose(); }
    this.bacteriaModel.glbHandle?.dispose();
    this.bacteriaModel.dispose();
    this.clownModel.dispose();
    this.mimicShadow.dispose();
    this.breakableRoofWall.dispose();
    this.persistentBlood.dispose();
    this.combatFX?.dispose();
    for (const av of this.introFighters) av.dispose();
    for (const rb of this.robots) rb.dispose();
    this.wristwatch.dispose();
    for (const tw of this.tripwires) tw.dispose();
    for (const rf of this.rottenFloors) rf.dispose();
    for (const hm of this.hauntedMirrors) hm.dispose();
    this.wallMatPool.forEach((m) => m.dispose());
    this.wallGeoPool.forEach((g) => g.dispose());
    for (const t of this.pooledWallTexs) t.dispose();
    this.weather.dispose();
    this.projector.dispose();
    this.directorCctv.dispose();
    this.guardCctv.dispose();
    this.footprints.dispose();
    this.sprayGeo.dispose();
    this.sprayMat.dispose();
    this.sprayTex.dispose();
    this.bleedGeo.dispose();
    this.bleedMat.dispose();
    this.wallWriteGeo.dispose();
    this.wallBloodMat.dispose();
    this.wallChalkMat.dispose();
    this.dustMotes.dispose();
    this.exterior.dispose();
    this.dust.dispose();
    this.ecgTex.dispose();
    this.codeNoteTex.dispose();
    for (const tex of this.extraTextures) tex.dispose();
    this.palette.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
