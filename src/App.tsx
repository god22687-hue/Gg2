import React, { useEffect, useRef, useState } from 'react';
import { CloudRain, Flag, Headphones, HeartPulse, Mic, MicOff, Moon, Pause, Snowflake, Users, Volume2, VolumeX } from 'lucide-react';
import { HorrorAudioEngine } from './game/audio';
import { HospitalEngine } from './game/HospitalEngine';
import { ModelLoadProgress } from './game/ModelRegistry';
import { MultiplayerManager, MultiplayerMember } from './game/multiplayer';
import {
  ActiveKeypadData,
  CLUE_NOTES,
  ClueNoteData,
  DEFAULT_F_KEY_BINDINGS,
  DEFAULT_MOVE_KEY_BINDINGS,
  detectDevicePerformanceTier,
  F_KEYS,
  FKeyAction,
  FKeyCode,
  GameSettings,
  HudSnapshot,
  Language,
  MAX_INVENTORY_SLOTS,
  MAX_SURVIVAL_DAYS,
  MoveKeyBindings,
  OrientationMode,
  PhysicsQualityLevel,
  ScreenMode,
  STRINGS,
} from './game/types';
import {
  CaughtOverlay,
  CodeNoteModal,
  ControlModeModal,
  ControlsModal,
  ElevatorPanelModal,
  EscapeVictoryOverlay,
  EyelidOverlay,
  IntroOverlay,
  KeypadModal,
  MainMenuOverlay,
  NoteReaderModal,
  PauseModal,
  SettingsModal,
} from './components/Overlays';
import { TouchControls } from './components/TouchControls';
import { MultiplayerModal, MultiplayerStatus } from './components/MultiplayerModal';
import { HudCustomizer } from './components/HudCustomizer';
import { DraggableScrollArea } from './components/DraggableScrollArea';
import { DevDirectorStudio } from './components/DevDirectorStudio';
import { HudLayoutConfig, loadHudLayout, resetHudLayout, saveHudLayout } from './game/hudLayout';

const FKEY_STORAGE_KEY = 'lastward_fkey_bindings_v1';

function loadFKeyBindings(): Record<FKeyCode, FKeyAction> {
  try {
    const raw = window.localStorage.getItem(FKEY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_F_KEY_BINDINGS };
    const parsed = JSON.parse(raw) as Partial<Record<FKeyCode, FKeyAction>>;
    const out = { ...DEFAULT_F_KEY_BINDINGS };
    for (const k of F_KEYS) {
      if (parsed[k]) out[k] = parsed[k]!;
    }
    return out;
  } catch {
    return { ...DEFAULT_F_KEY_BINDINGS };
  }
}

const AUTO_TIER = detectDevicePerformanceTier();

const SETTINGS_STORAGE_KEY = 'lastward_phase3_settings_v1';

function loadSavedMoveKeys(): MoveKeyBindings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MOVE_KEY_BINDINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    if (parsed.moveKeyBindings) return { ...DEFAULT_MOVE_KEY_BINDINGS, ...parsed.moveKeyBindings };
    return { ...DEFAULT_MOVE_KEY_BINDINGS };
  } catch {
    return { ...DEFAULT_MOVE_KEY_BINDINGS };
  }
}

function loadSavedPhysicsLevel(): PhysicsQualityLevel {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return 'excellent';
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    if (parsed.physicsLevel === 'good' || parsed.physicsLevel === 'excellent' || parsed.physicsLevel === 'legendary') {
      return parsed.physicsLevel;
    }
    return 'excellent';
  } catch {
    return 'excellent';
  }
}

function loadSavedCrosshair(): { crosshairShape: GameSettings['crosshairShape']; crosshairSize: number } {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { crosshairShape: 'dot', crosshairSize: 20 };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      crosshairShape: parsed.crosshairShape ?? 'dot',
      crosshairSize: typeof parsed.crosshairSize === 'number' ? parsed.crosshairSize : 20,
    };
  } catch {
    return { crosshairShape: 'dot', crosshairSize: 20 };
  }
}

const SAVED_CROSSHAIR = loadSavedCrosshair();

const DEFAULT_SETTINGS: GameSettings = {
  language: 'ar',
  sensitivity: 1.0,
  masterVolume: 0.85,
  musicVolume: 0.85,
  micVolume: 0.9,
  reactionsVolume: 0.85,
  muted: false,
  graphics: AUTO_TIER.graphics,
  targetFps: AUTO_TIER.targetFps,
  smartPerformance: true,
  lowEndMode: AUTO_TIER.lowEndMode,
  autoQuality: true,
  orientation: 'landscape',
  controlMode: 'touch',
  showTouchControls: true,
  customIntroName: null,
  customBgmName: null,
  fKeyBindings: loadFKeyBindings(),
  crosshairShape: SAVED_CROSSHAIR.crosshairShape,
  crosshairSize: SAVED_CROSSHAIR.crosshairSize,
  moveKeyBindings: loadSavedMoveKeys(),
  physicsLevel: loadSavedPhysicsLevel(),
};

const INITIAL_HUD: HudSnapshot = {
  hasFlashlight: false,
  flashlightOn: false,
  flashlightBattery: 100,
  health: 100,
  crouching: false,
  sprinting: false,
  stamina: 100,
  exhausted: false,
  isHiding: false,
  inTrap: false,
  trapProgress: 0,
  dangerLevel: 0,
  inspectedItemHint: null,
  generatorOn: false,
  gateLocksLeft: 4,
  hasWeapon: false,
  prompt: null,
  hidePrompt: null,
  holdProgress: 0,
  eyelidOpen: 0,
  awakeningBlur: 0,
  blackoutAlpha: 0,
  hudReady: false,
  introElapsed: 0,
  dayCount: 1,
  respawnText: null,
  deathCause: null,
  deathMessage: null,
  inventory: Array(MAX_INVENTORY_SLOTS).fill(null),
  selectedSlot: 0,
  currentFloor: 4,
  currentWingAr: 'الجناح الشرقي',
  currentWingEn: 'East Wing',
  roomsExplored: 1,
  totalRooms: 48,
  playSeconds: 0,
  hunger: 100,
  uvOn: false,
  hasUvFlashlight: false,
  eatingActive: false,
  eatingProgress: 0,
  eatingLabel: null,
  elevatorFloor: 0,
  elevatorMoving: false,
  moonPhase: 'full',
  weatherType: 'rain',
  projectorActive: false,
  projectorElapsed: 0,
  sprayUsesLeft: null,
  downed: false,
  downedLeft: 40,
  nearbyReviveId: null,
  nearbyReviveName: null,
  activePings: [],
  doorPeeking: false,
  currentFps: 60,
  bossActive: false,
  bossHp: 0,
  bossMaxHp: 15,
  bossNameAr: 'الغوريلا السوداء',
  bossNameEn: 'BLACK GORILLA',
  roofDoorPushProgress: 0,
  zombieActive: false,
  zombieSecondsLeft: 2700,
  batOverlayAlpha: 0,
  knockdownAlpha: 0,
  zombieKillAlpha: 0,
  stats: {
    seconds: 0,
    roomsExplored: 1,
    revives: 0,
    doorsUnlocked: 0,
    pingsSent: 0,
    emotesUsed: 0,
    dayCount: 1,
  },
  bloodBagsCount: 0,
  reviveHoldProgress: 0,
  revivingTargetId: null,
  carryingTeammateId: null,
  ridingGurneyId: null,
  pushingGurneyId: null,
  mpDeaths: 0,
  banished: false,
  recallPartsCollected: 0,
  hasRecallDevice: false,
  nearbyCarryId: null,
  nearbyBoostId: null,
  nearbyShoveId: null,
  intercomActive: false,
  micMode: 'team',
  boostedActive: false,
  safeBoxOpenItems: null,
  hasRedFlashlight: false,
  redFlashlightOn: false,
  breathHold: 100,
  breathActive: false,
  watchHeld: false,
  watchSecondsLeft: 2700,
  whisperMode: false,
  cabinetCapacity: 0,
  nearbyBarricadeDoorId: null,
  mimicShadowActive: false,
  elevatorFueled: false,
  hasPolaroid: false,
  polaroidFlashes: 5,
  polaroidFlashAlpha: 0,
  hasLighter: false,
  lighterOn: false,
  lighterFuel: 100,
  hasEmf: false,
  emfLevel: 0,
  hasWinterSuit: false,
  coldLevel: 0,
  bleeding: false,
  poisoned: false,
  canCraftBandage: false,
  canCraftWeapon: false,
  phoneHeld: false,
  frozenDoorProgress: 0,
  peekingSide: 0,
  wallWriteMode: 'off',
  pianoPlaying: false,
  pianoSleepActive: false,
  powerRoute: 'balanced',
  hasCheckpoint: false,
  visitorFlash: false,
  introCrossFade: 0,
  awakeningSkipVisible: false,
  zombieRestMode: false,
  zombieRestSecondsLeft: 300,
  bossPurplePhase: false,
  slowMoActive: false,
  nearbyRobot: null,
  robotStorageOpen: null,
  robotBandagingProgress: 0,
  nearbyGiveTargetId: null,
  nearbyGiveTargetName: null,
  shoveFlashAlpha: 0,
  smartCrosshairTarget: 'none',
  smartHintPulse: false,
  physicsLevel: DEFAULT_SETTINGS.physicsLevel,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HospitalEngine | null>(null);
  const audioRef = useRef<HorrorAudioEngine | null>(null);
  const mpRef = useRef<MultiplayerManager | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return window.localStorage.getItem('lastward_player_name_v1') || '';
    } catch {
      return '';
    }
  });
  const [nameInputDraft, setNameInputDraft] = useState<string>(() => {
    try {
      return window.localStorage.getItem('lastward_player_name_v1') || '';
    } catch {
      return '';
    }
  });
  const [playerNameConfirmed, setPlayerNameConfirmed] = useState<boolean>(() => {
    try {
      return Boolean((window.localStorage.getItem('lastward_player_name_v1') || '').trim());
    } catch {
      return false;
    }
  });
  const [devUnlocked, setDevUnlocked] = useState<boolean>(() => {
    try {
      const saved = (window.localStorage.getItem('lastward_player_name_v1') || '').trim().toUpperCase();
      return saved === 'DEV_ADMIN';
    } catch {
      return false;
    }
  });
  const devTapTimesRef = useRef<number[]>([]);
  const [screen, setScreen] = useState<ScreenMode>('menu');
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [paused, setPaused] = useState(false);
  const [activeModal, setActiveModal] = useState<
    'none' | 'settings' | 'control_mode' | 'controls' | 'note' | 'code_note' | 'keypad' | 'elevator' | 'multiplayer' | 'hud_customize'
  >('none');
  const [mpStatus, setMpStatus] = useState<MultiplayerStatus>('idle');
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpRoomCode, setMpRoomCode] = useState('');
  const [mpMembers, setMpMembers] = useState<MultiplayerMember[]>([]);
  const [mpSelfId, setMpSelfId] = useState('');
  const [mpIsHost, setMpIsHost] = useState(false);
  const [mpMicOn, setMpMicOn] = useState(false);
  const [mpMicMode, setMpMicMode] = useState<'team' | 'radio'>('team');
  const [mpIntercomOn, setMpIntercomOn] = useState(false);
  const [mpSpeakerOn, setMpSpeakerOn] = useState(true);
  const [mpWeakNet, setMpWeakNet] = useState<{ weak: boolean; left: number }>({ weak: false, left: 60 });
  const [activeNote, setActiveNote] = useState<ClueNoteData>(CLUE_NOTES.note_406);
  const [activeKeypad, setActiveKeypad] = useState<ActiveKeypadData>({
    doorId: 'door_406',
    titleAr: 'لوحة الرمز السري — غرفة 406',
    titleEn: 'Door 406 Keypad',
  });
  const [escapeStats, setEscapeStats] = useState({ seconds: 0, rooms: 1 });
  const [toastText, setToastText] = useState<string | null>(null);
  const [warming, setWarming] = useState(false);
  const [warmProgress, setWarmProgress] = useState(0);
  const [modelProgress, setModelProgress] = useState<ModelLoadProgress>({
    loaded: 0,
    total: 17,
    percent: 0,
    currentId: null,
    currentLabelAr: 'جارٍ تحضير المجسمات ثلاثية الأبعاد...',
    currentLabelEn: 'Preparing 3D models...',
    done: false,
    loadedIds: [],
    failedIds: [],
  });
  const [isPortrait, setIsPortrait] = useState(() => window.innerHeight > window.innerWidth);
  const [hudLayout, setHudLayout] = useState<HudLayoutConfig>(() =>
    loadHudLayout(window.innerHeight > window.innerWidth),
  );

  const strings = STRINGS[settings.language];
  const langRef = useRef<Language>(settings.language);
  langRef.current = settings.language;
  const fKeysRef = useRef<Record<FKeyCode, FKeyAction>>(settings.fKeyBindings);
  fKeysRef.current = settings.fKeyBindings;
  const micOnRef = useRef(mpMicOn);
  micOnRef.current = mpMicOn;
  const speakerOnRef = useRef(mpSpeakerOn);
  speakerOnRef.current = mpSpeakerOn;

  useEffect(() => {
    document.documentElement.lang = settings.language;
    document.documentElement.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    engineRef.current?.setLanguage(settings.language);
  }, [settings.language]);

  // Zero-reload Portrait vs Landscape detection + instant WebGL resize
  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      setHudLayout(loadHudLayout(portrait));
      engineRef.current?.triggerResize();
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    document.addEventListener('fullscreenchange', check);
    document.addEventListener('webkitfullscreenchange', check);
    document.addEventListener('msfullscreenchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
      document.removeEventListener('fullscreenchange', check);
      document.removeEventListener('webkitfullscreenchange', check);
      document.removeEventListener('msfullscreenchange', check);
    };
  }, []);

  // Auto-enter immersive fullscreen on first touch/pointer gesture on mobile
  useEffect(() => {
    const onFirstTouch = () => {
      requestImmersiveFullscreen();
    };
    window.addEventListener('pointerdown', onFirstTouch, { once: true, passive: true });
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstTouch);
      window.removeEventListener('touchstart', onFirstTouch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyOrientationPreference = (mode: OrientationMode) => {
    try {
      const scr = window.screen as unknown as {
        orientation?: {
          lock?: (mode: string) => Promise<void>;
          unlock?: () => void;
        };
      };
      if (!scr.orientation) return;
      if (mode === 'auto') {
        scr.orientation.unlock?.();
      } else {
        scr.orientation.lock?.(mode).catch(() => {});
      }
    } catch {
      // Orientation lock API not supported in desktop/embedded browsers
    }
  };

  // Initialize isolated Three.js & Web Audio engines once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new HorrorAudioEngine();
    audioRef.current = audio;

    const engine = new HospitalEngine(mount, audio, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onNoteOpen: () => {
        setPaused(true);
        engine.setPaused(true);
        setActiveModal('note');
      },
      onCodeNoteOpen: (note) => {
        setActiveNote(note);
        setPaused(true);
        engine.setPaused(true);
        setActiveModal('code_note');
      },
      onKeypadOpen: (keypad) => {
        setActiveKeypad(keypad);
        setPaused(true);
        engine.setPaused(true);
        setActiveModal('keypad');
      },
      onTransientMessage: (kind, extra) => {
        const s = STRINGS[langRef.current];
        let msg = '';
        if (kind === 'need_item') msg = `${s.msgNeedItem}${extra ?? ''}`;
        else if (kind === 'inv_full') msg = s.msgInventoryFull;
        else if (kind === 'no_flashlight') msg = s.msgNoFlashlight;
        else if (kind === 'battery_empty') msg = s.msgBatteryEmpty;
        else if (kind === 'battery_loaded') msg = s.msgBatteryLoaded;
        else if (kind === 'door_unlocked') msg = s.msgDoorUnlocked;
        else if (kind === 'hold_hint') msg = s.msgHoldHint;
        else if (kind === 'picked') msg = `${s.msgPickedUp}${extra ?? ''}`;
        else if (kind === 'glass_broken') msg = s.msgGlassBroken;
        else if (kind === 'planks_broken') msg = s.msgPlanksBroken;
        else if (kind === 'chain_cut') msg = s.msgChainCut;
        else if (kind === 'gen_need_parts') msg = s.msgGenNeedParts;
        else if (kind === 'gen_on') msg = s.msgGenOn;
        else if (kind === 'gen_off_gate') msg = s.msgGenOffGate;
        else if (kind === 'stalker_stunned') msg = s.msgStalkerStunned;
        else if (kind === 'dog_distracted') msg = s.msgDogDistracted;
        else if (kind === 'dog_scared') msg = s.msgDogScared;
        else if (kind === 'snake_repelled') msg = s.msgSnakeRepelled;
        else if (kind === 'snake_bite') msg = s.msgSnakeBite;
        else if (kind === 'dog_bite') msg = s.msgDogBite;
        else if (kind === 'trapped') msg = s.msgTrapped;
        else if (kind === 'trap_free') msg = s.msgTrapFree;
        else if (kind === 'hiding') msg = s.msgHiding;
        else if (kind === 'caught_warn') msg = s.msgCaughtWarn;
        else if (kind === 'faucet_closed') msg = s.msgFaucetClosed;
        else if (kind === 'fuse_needed')
          msg = langRef.current === 'ar' ? 'تحتاج فيوز كهربائي لإصلاح صندوق الجناح' : 'A fuse is needed to repair this wing box';
        else if (kind === 'power_on')
          msg = langRef.current === 'ar' ? 'عادت الكهرباء إلى هذا الجناح' : 'Power restored to this wing';
        else if (kind === 'power_out')
          msg = langRef.current === 'ar' ? 'انقطعت الكهرباء عن أحد الأجنحة!' : 'Power went out in a wing!';
        else if (kind === 'spray_used')
          msg = langRef.current === 'ar' ? `تم رش علامة حمراء (${extra ?? ''})` : `Red mark sprayed (${extra ?? ''})`;
        else if (kind === 'spray_empty')
          msg = langRef.current === 'ar' ? 'نفد طلاء البخاخ' : 'Spray paint is empty';
        else if (kind === 'elevator_moving')
          msg = langRef.current === 'ar' ? `المصعد يتحرك إلى الطابق ${extra ?? ''}` : `Elevator moving to floor ${extra ?? ''}`;
        else if (kind === 'food_full')
          msg = langRef.current === 'ar' ? 'لست جائعًا الآن' : 'You are not hungry right now';
        else if (kind === 'uv_on')
          msg = langRef.current === 'ar' ? 'تم تشغيل كشاف الأشعة فوق البنفسجية' : 'UV light turned on';
        else if (kind === 'uv_off')
          msg = langRef.current === 'ar' ? 'تم إطفاء كشاف الأشعة فوق البنفسجية' : 'UV light turned off';
        else if (kind === 'projector_on')
          msg = langRef.current === 'ar' ? 'بدأ عرض الشريط على الجدار' : 'Projector reel started';
        else if (kind === 'projector_off')
          msg = langRef.current === 'ar' ? 'توقف جهاز العرض' : 'Projector stopped';
        else if (kind === 'bottle_thrown')
          msg = langRef.current === 'ar' ? 'تم رمي الزجاجة لتشتيت الانتباه' : 'Bottle thrown as a distraction';
        else if (kind === 'radio_toggled')
          msg =
            langRef.current === 'ar'
              ? extra === 'ON'
                ? 'تم تشغيل الراديو الملعون (قد يسمعك!)'
                : 'تم إطفاء الراديو'
              : extra === 'ON'
                ? 'Cursed radio turned on (it may hear this!)'
                : 'Radio turned off';
        else if (kind === 'roof_coop_need2')
          msg =
            langRef.current === 'ar'
              ? 'باب السطح ثقيل جدًا — يحتاج تعاون لاعبين اثنين على الأقل!'
              : 'Heavy rooftop door — requires at least 2 players pushing together!';
        else if (kind === 'roof_door_opened')
          msg =
            langRef.current === 'ar'
              ? 'تم فتح باب السطح الثقيل!'
              : 'The heavy rooftop door has been forced open!';
        else if (kind === 'f4_down_locked')
          msg =
            langRef.current === 'ar'
              ? 'النزول إلى الطابق الثالث مغلق — اصعد إلى السطح أولًا واهزم الغوريلا'
              : 'Descent to Floor 3 is locked — defeat the Rooftop Gorilla first';
        else if (kind === 'gorilla_roar')
          msg =
            langRef.current === 'ar'
              ? 'الغوريلا السوداء تحرس السطح! استعد للقتال!'
              : 'The Black Gorilla guards the rooftop! Prepare to fight!';
        else if (kind === 'gorilla_defeated')
          msg =
            langRef.current === 'ar'
              ? 'سقطت الغوريلا! التقط مفتاح النزول إلى الطابق الثالث'
              : 'Gorilla defeated! Pick up the Floor 3 descent key';
        else if (kind === 'zombie_awakened')
          msg =
            langRef.current === 'ar'
              ? 'تحطم تمثال السطح! الزومبي يطاردكم في جميع الطوابق الآن!'
              : 'The rooftop statue shattered! The Zombie now hunts across all floors!';
        else if (kind === 'ghost_scare')
          msg =
            langRef.current === 'ar'
              ? 'شبح مرعب أسقطك أرضًا!'
              : 'A corridor ghost knocked you down!';
        else if (kind === 'mannequin_hit')
          msg =
            langRef.current === 'ar'
              ? 'مانيكان متحرك ضربك من الخلف!'
              : 'A moving mannequin struck you from behind!';
        else if (kind === 'cctv_switch')
          msg =
            langRef.current === 'ar'
              ? `شاشة المراقبة: ${extra ?? ''}`
              : `CCTV Feed: ${extra ?? ''}`;
        else if (kind === 'elevator_no_fuel')
          msg =
            langRef.current === 'ar'
              ? 'المصعد معطّل — ابحث عن جالون وقود واملأ المولد في المواقف (P)'
              : 'Elevator disabled — find a Fuel Can and fill the generator in Parking (P)';
        else if (kind === 'elevator_fueled')
          msg =
            langRef.current === 'ar'
              ? 'تم تشغيل المصعد بالوقود!'
              : 'Elevator generator fueled and running!';
        else if (kind === 'polaroid_flash')
          msg =
            langRef.current === 'ar'
              ? `ومضة بولارويد! (${extra ?? ''})`
              : `Polaroid flash! (${extra ?? ''})`;
        else if (kind === 'polaroid_empty')
          msg =
            langRef.current === 'ar' ? 'نفدت ومضات الكاميرا' : 'No camera flashes left';
        else if (kind === 'lighter_on')
          msg = langRef.current === 'ar' ? 'تم إشعال الولاعة' : 'Lighter lit';
        else if (kind === 'lighter_off')
          msg = langRef.current === 'ar' ? 'تم إطفاء الولاعة' : 'Lighter extinguished';
        else if (kind === 'lighter_empty')
          msg = langRef.current === 'ar' ? 'نفد وقود الولاعة' : 'Lighter out of fuel';
        else if (kind === 'med_healed')
          msg =
            langRef.current === 'ar'
              ? 'تحسنت حالتك وتوقف النزيف'
              : 'Treated wounds and stopped bleeding';
        else if (kind === 'toxic_break')
          msg =
            langRef.current === 'ar'
              ? 'تحطمت قارورة سم! ابتعد عن الغاز السام!'
              : 'Toxic vial shattered! Leave the poison vapor!';
        else if (kind === 'crafted_bandage')
          msg = langRef.current === 'ar' ? 'تم صنع ضمادة علاجية' : 'Crafted a bandage';
        else if (kind === 'crafted_weapon')
          msg = langRef.current === 'ar' ? 'تم تركيب سلاح من الماسورة' : 'Crafted a pipe weapon';
        else if (kind === 'cassette_inserted')
          msg =
            langRef.current === 'ar'
              ? 'تم إدخال شريط الكاسيت وتشغيل جهاز العرض'
              : 'Cassette inserted — projector started';
        else if (kind === 'winter_suit_on')
          msg =
            langRef.current === 'ar'
              ? 'ارتديت البدلة الشتوية الثقيلة (حماية من البرد)'
              : 'Wearing heavy winter suit (blizzard protection)';
        else if (kind === 'frozen_cracked')
          msg =
            langRef.current === 'ar' ? 'انكسر الجليد عن الباب!' : 'Ice cracked open on the door!';
        else if (kind === 'phone_whisper')
          msg =
            langRef.current === 'ar' ? 'همس غريب عبر الهاتف الملعون...' : 'A strange whisper on the line...';
        else if (kind === 'piano_playing')
          msg =
            langRef.current === 'ar'
              ? 'البيانو الملعون يعزف! غادر الغرفة فورًا!'
              : 'The cursed piano is playing! Leave the room now!';
        else if (kind === 'piano_sleep')
          msg =
            langRef.current === 'ar'
              ? 'ثَقُلت أجفانك... تغرق في النوم لمدة 15 ثانية!'
              : 'Your eyelids grow heavy... drifting to sleep for 15 seconds!';
        else if (kind === 'piano_wake')
          msg =
            langRef.current === 'ar' ? 'استيقظت ببطء من أثر البيانو.' : 'You slowly wake from the piano trance.';
        else if (kind === 'power_switched')
          msg =
            langRef.current === 'ar'
              ? `تم توجيه الطاقة إلى: ${extra ?? ''}`
              : `Power routed to: ${extra ?? ''}`;
        else if (kind === 'corpse_looted')
          msg =
            langRef.current === 'ar'
              ? `عُثر في الجثة على: ${extra ?? ''}`
              : `Found on corpse: ${extra ?? ''}`;
        else if (kind === 'wall_written')
          msg =
            langRef.current === 'ar'
              ? extra === 'BLOOD'
                ? 'تمت الكتابة بالدم على الجدار'
                : 'تمت الكتابة بالطباشير على الجدار'
              : `Wrote on wall (${extra ?? ''})`;
        else if (kind === 'checkpoint_saved')
          msg =
            langRef.current === 'ar' ? 'تم حفظ نقطة التوقف' : 'Checkpoint saved';
        else if (kind === 'visitor_seen')
          msg =
            langRef.current === 'ar'
              ? 'شخص ما يراقبك خلف النافذة!'
              : 'Someone is watching behind the window!';

        setToastText(msg);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToastText(null), 3400);
      },
      onIntroFinished: () => {
        setScreen('awakening');
      },
      onAwakeningDone: () => {
        setScreen('playing');
      },
      onEscaped: (seconds, rooms) => {
        setEscapeStats({ seconds, rooms });
        setScreen('escaped');
      },
      onCaught: (seconds, rooms) => {
        setEscapeStats({ seconds, rooms });
        setPaused(false);
        setActiveModal('none');
        setToastText(null);
        setScreen('caught');
      },
      onRespawnStart: () => {
        setPaused(false);
        setActiveModal('none');
        setToastText(null);
        setScreen('caught');
      },
      onModelProgress: (progress) => {
        setModelProgress(progress);
      },
      onFKeyPressed: (code) => {
        const action = fKeysRef.current[code];
        const eng = engineRef.current;
        const aud = audioRef.current;
        const mp = mpRef.current;
        if (!eng || !aud) return;
        aud.unlock();
        if (action === 'mic_toggle') {
          void mp?.setMicEnabled(!micOnRef.current);
        } else if (action === 'chat_mute') {
          mp?.setChatSpeakerEnabled(!speakerOnRef.current);
        } else if (action === 'ping') {
          eng.triggerQuickPing();
        } else if (action === 'emote_wave') {
          eng.triggerEmote('wave');
        } else if (action === 'emote_dance') {
          eng.triggerEmote('dance');
        } else if (action === 'emote_clap') {
          eng.triggerEmote('clap');
        } else if (action === 'emote_salute') {
          eng.triggerEmote('salute');
        } else if (action === 'emote_laugh') {
          eng.triggerEmote('laugh');
        } else if (action === 'react_shock') {
          aud.playReactionSound('shock');
        } else if (action === 'react_gasp') {
          aud.playReactionSound('gasp');
        } else if (action === 'react_fail') {
          aud.playReactionSound('fail');
        } else if (action === 'react_cheer') {
          aud.playReactionSound('cheer');
        }
      },
      onPauseRequested: () => {
        setActiveModal((curr) => {
          // No-Pause Anti-Cheat: closing Settings/HUD Customizer never pauses the world
          if (curr !== 'none') {
            setPaused(false);
            engine.setPaused(false);
            return 'none';
          }
          setPaused((prev) => {
            const next = !prev;
            engine.setPaused(next);
            return next;
          });
          return 'none';
        });
      },
    });
    engineRef.current = engine;
    engine.setLowEndMode(DEFAULT_SETTINGS.lowEndMode);
    engine.setGraphics(DEFAULT_SETTINGS.graphics);
    engine.setPhysicsLevel(DEFAULT_SETTINGS.physicsLevel);
    engine.setPerformanceProfile(DEFAULT_SETTINGS.targetFps, DEFAULT_SETTINGS.smartPerformance);
    engine.setMoveKeyBindings(DEFAULT_SETTINGS.moveKeyBindings);
    audio.setMusicVolume(DEFAULT_SETTINGS.musicVolume);
    audio.setReactionsVolume(DEFAULT_SETTINGS.reactionsVolume);

    const mp = new MultiplayerManager({
      onStatusChange: (status, err) => {
        setMpStatus(status);
        setMpError(err ?? null);
        if (status === 'idle' || status === 'error') {
          setMpWeakNet({ weak: false, left: 60 });
          engine.clearRemotePlayers();
          if (err === 'network_timeout' || err === 'kicked') {
            setScreen('menu');
            setPaused(false);
            setActiveModal(err === 'kicked' ? 'multiplayer' : 'none');
            setToastText(
              err === 'kicked'
                ? langRef.current === 'ar'
                  ? 'تمت إزالتك من الغرفة بواسطة المضيف'
                  : 'You were removed from the room by the host'
                : langRef.current === 'ar'
                  ? 'انقطع الاتصال لمدة دقيقة — تم إخراجك للقائمة'
                  : 'Disconnected for 1 min — returned to menu',
            );
            if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
            toastTimerRef.current = window.setTimeout(() => setToastText(null), 4000);
          }
        }
      },
      onWeakNetworkChange: (weak, secondsLeft) => {
        setMpWeakNet({ weak, left: secondsLeft });
      },
      onMembersChange: (members, selfId, code, isHost) => {
        setMpMembers(members);
        setMpSelfId(selfId);
        setMpRoomCode(code);
        setMpIsHost(isHost);
      },
      onGameStarted: (isDropIn, selfSlot, restoredState) => {
        audioRef.current?.unlock();
        setPaused(false);
        setActiveModal('none');
        setToastText(null);
        engine.clearRemotePlayers();
        engine.setLanguage(langRef.current);
        engine.setMultiplayerContext(
          true,
          selfSlot,
          mp.localMemberId,
          mp.localMemberName,
          mp.localMemberColor,
        );
        if (isDropIn) {
          engine.startDropInAtBed(selfSlot, restoredState);
          setScreen(restoredState?.pose ? 'playing' : 'awakening');
        } else {
          void runPrewarmAndStart(() => {
            setScreen('intro');
            engine.startIntroCutscene();
          });
        }
      },
      onVoiceStateChange: (micOn, speakerOn, mode, intercomOn) => {
        setMpMicOn(micOn);
        setMpSpeakerOn(speakerOn);
        if (mode) {
          setMpMicMode(mode);
          engine.setLocalMicMode(mode);
        }
        if (typeof intercomOn === 'boolean') setMpIntercomOn(intercomOn);
      },
      onRemotePoses: (poses) => {
        engine.applyRemotePlayers(poses);
      },
      onRemoteWorldEvent: (ev) => {
        engine.applyRemoteWorldEvent(ev);
      },
    });
    mpRef.current = mp;
    engine.setWorldEventEmitter((ev) => {
      if (mp.active) mp.sendWorldEvent(ev);
    });
    engine.setElevatorOpenCallback(() => {
      setPaused(true);
      engine.setPaused(true);
      setActiveModal('elevator');
    });

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.setWorldEventEmitter(null);
      mp.dispose();
      engine.dispose();
      audio.dispose();
      mpRef.current = null;
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  // Broadcast local player pose, voice distances, and periodic UUID persistent snapshots
  useEffect(() => {
    if (mpStatus !== 'playing' || screen !== 'playing') return;
    let tick = 0;
    const id = window.setInterval(() => {
      const eng = engineRef.current;
      const mp = mpRef.current;
      if (!eng || !mp || !mp.active) return;
      mp.sendLocalPose(eng.getLocalPlayerPose());
      mp.updateVoiceDistances(eng.getRemotePlayerDistances());
      tick += 1;
      if (tick % 30 === 0) {
        const snap = eng.getLocalSnapshotForSave();
        mp.saveLocalSnapshot(snap.inventory, snap.deaths, snap.banished, snap.pose);
      }
    }, 66);
    return () => window.clearInterval(id);
  }, [mpStatus, screen]);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      audioRef.current?.setVolume(next.masterVolume);
      audioRef.current?.setMusicVolume(next.musicVolume);
      audioRef.current?.setReactionsVolume(next.reactionsVolume);
      audioRef.current?.setMuted(next.muted);
      mpRef.current?.setVoiceVolume(next.muted ? 0 : next.micVolume);
      engineRef.current?.setSensitivity(next.sensitivity);
      engineRef.current?.setLowEndMode(next.lowEndMode);
      engineRef.current?.setGraphics(next.graphics);
      engineRef.current?.setPhysicsLevel(next.physicsLevel);
      engineRef.current?.setPerformanceProfile(next.targetFps, next.smartPerformance);
      if (patch.moveKeyBindings) engineRef.current?.setMoveKeyBindings(next.moveKeyBindings);
      if (patch.controlMode) engineRef.current?.setControlMode(patch.controlMode);
      if (patch.orientation) applyOrientationPreference(patch.orientation);
      if (patch.fKeyBindings) {
        try {
          window.localStorage.setItem(FKEY_STORAGE_KEY, JSON.stringify(next.fKeyBindings));
        } catch {
          // ignore storage quota errors
        }
      }
      if (
        patch.moveKeyBindings ||
        patch.crosshairShape ||
        patch.crosshairSize !== undefined ||
        patch.physicsLevel !== undefined
      ) {
        try {
          window.localStorage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify({
              moveKeyBindings: next.moveKeyBindings,
              crosshairShape: next.crosshairShape,
              crosshairSize: next.crosshairSize,
              physicsLevel: next.physicsLevel,
            }),
          );
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const requestImmersiveFullscreen = () => {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        msFullscreenElement?: Element | null;
      };
      const docEl = document.documentElement as HTMLElement & {
        requestFullscreen?: (opts?: FullscreenOptions) => Promise<void> | void;
        webkitRequestFullscreen?: () => Promise<void> | void;
        msRequestFullscreen?: () => Promise<void> | void;
      };
      const isFs = Boolean(
        doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement,
      );
      if (!isFs) {
        if (docEl.requestFullscreen) {
          try {
            const res = docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
            if (res && typeof (res as Promise<void>).catch === 'function') {
              (res as Promise<void>).catch(() => {
                try {
                  const fallback = docEl.requestFullscreen?.();
                  if (fallback && typeof (fallback as Promise<void>).catch === 'function') {
                    (fallback as Promise<void>).catch(() => {});
                  }
                } catch {
                  // ignore
                }
              });
            }
          } catch {
            try {
              const fallback = docEl.requestFullscreen();
              if (fallback && typeof (fallback as Promise<void>).catch === 'function') {
                (fallback as Promise<void>).catch(() => {});
              }
            } catch {
              // ignore
            }
          }
        } else if (docEl.webkitRequestFullscreen) {
          const res = docEl.webkitRequestFullscreen();
          if (res && typeof (res as Promise<void>).catch === 'function') {
            (res as Promise<void>).catch(() => {});
          }
        } else if (docEl.msRequestFullscreen) {
          const res = docEl.msRequestFullscreen();
          if (res && typeof (res as Promise<void>).catch === 'function') {
            (res as Promise<void>).catch(() => {});
          }
        }
      }
      if (settings.orientation === 'landscape' || settings.orientation === 'auto') {
        const scr = window.screen as unknown as {
          orientation?: { lock?: (mode: string) => Promise<void> };
        };
        if (scr?.orientation?.lock) {
          scr.orientation.lock('landscape').catch(() => {});
        }
      }
      engineRef.current?.triggerResize();
      window.setTimeout(() => engineRef.current?.triggerResize(), 120);
      window.setTimeout(() => engineRef.current?.triggerResize(), 350);
    } catch {
      // Ignore fullscreen denial in restricted browsers
    }
  };

  const runPrewarmAndStart = async (onReady: () => void) => {
    setWarming(true);
    setWarmProgress(12);
    const startMs = performance.now();
    const minDurationMs = 2100; // Smart 2-3s pre-warming loader to eliminate intro/awakening stutter
    let rafId = 0;
    const tick = () => {
      const elapsed = performance.now() - startMs;
      setWarmProgress(Math.min(92, 12 + (elapsed / minDurationMs) * 80));
      if (elapsed < minDurationMs) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    try {
      await engineRef.current?.warmUpScene();
    } catch {
      // Continue safely
    }
    const remaining = Math.max(0, minDurationMs - (performance.now() - startMs));
    await new Promise((r) => window.setTimeout(r, remaining));
    window.cancelAnimationFrame(rafId);
    setWarmProgress(100);
    await new Promise((r) => window.setTimeout(r, 140));
    setWarming(false);
    onReady();
  };

  const handleUploadIntroAudio = async (file: File) => {
    const ok = await audioRef.current?.setCustomIntroFile(file);
    if (ok) {
      updateSettings({ customIntroName: file.name });
    }
  };

  const handleUploadBgmAudio = async (file: File) => {
    const ok = await audioRef.current?.setCustomBgmFile(file);
    if (ok) {
      updateSettings({ customBgmName: file.name });
    }
  };

  const handleStartNewGame = (keepMpSession = false) => {
    if (!keepMpSession && mpRef.current?.active) {
      mpRef.current.leaveRoom(true);
      setMpRoomCode('');
      setMpMembers([]);
      setMpIsHost(false);
      engineRef.current?.setMultiplayerContext(false, 1, '', '', '#8ef0c8');
    }
    requestImmersiveFullscreen();
    if (settings.orientation !== 'auto') applyOrientationPreference(settings.orientation);
    audioRef.current?.unlock();
    setPaused(false);
    setActiveModal('none');
    setToastText(null);
    engineRef.current?.clearRemotePlayers();
    engineRef.current?.setLanguage(settings.language);
    void runPrewarmAndStart(() => {
      setScreen('intro');
      engineRef.current?.startIntroCutscene();
    });
  };

  const handlePauseToggle = () => {
    audioRef.current?.playUiTick();
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
    if (!next) setActiveModal('none');
  };

  const handleCloseModal = () => {
    audioRef.current?.playUiTick();
    if (
      activeModal === 'note' ||
      activeModal === 'code_note' ||
      activeModal === 'keypad' ||
      activeModal === 'elevator'
    ) {
      setActiveModal('none');
      setPaused(false);
      engineRef.current?.setPaused(false);
    } else {
      setActiveModal('none');
    }
  };

  const handleReturnMainMenu = () => {
    audioRef.current?.playUiTick();
    if (mpRef.current?.active) {
      mpRef.current.leaveRoom(true);
      setMpRoomCode('');
      setMpMembers([]);
      setMpIsHost(false);
      engineRef.current?.setMultiplayerContext(false, 1, '', '', '#8ef0c8');
    }
    setPaused(false);
    setActiveModal('none');
    setToastText(null);
    engineRef.current?.clearRemotePlayers();
    engineRef.current?.setPaused(false);
    engineRef.current?.setMode('menu');
    setScreen('menu');
  };

  const handleDevSecretTap = () => {
    const now = Date.now();
    const recent = devTapTimesRef.current.filter((t) => now - t < 2400);
    recent.push(now);
    devTapTimesRef.current = recent;
    if (recent.length >= 5) {
      devTapTimesRef.current = [];
      setDevUnlocked(true);
      audioRef.current?.playUiTick();
      setToastText(
        settings.language === 'ar'
          ? 'تم فتح وضع المطوّر والمخرج 🎬'
          : 'Dev Director Mode Unlocked 🎬',
      );
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToastText(null), 2800);
    }
  };

  const handleEnterDevDirector = () => {
    requestImmersiveFullscreen();
    audioRef.current?.unlock();
    audioRef.current?.playUiTick();
    setPaused(false);
    setActiveModal('none');
    setToastText(null);
    engineRef.current?.enterDevDirectorMode();
    setScreen('dev_director');
  };

  const isPlayingActive = screen === 'playing' && !paused && activeModal === 'none';

  return (
    <div
      className="fixed top-0 left-0 w-[100vw] h-[100dvh] overflow-hidden bg-[#000000] select-none touch-none overscroll-none"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100dvh',
        overflow: 'hidden',
        backgroundColor: '#000000',
        touchAction: 'none',
        overscrollBehavior: 'none',
      }}
      onPointerDown={() => {
        requestImmersiveFullscreen();
        if (screen === 'menu') {
          audioRef.current?.unlock();
          audioRef.current?.startAmbience(true);
        }
      }}
    >
      {/* Isolated Full-Viewport WebGL Canvas */}
      <div
        ref={canvasMountRef}
        className="fixed top-0 left-0 w-[100vw] h-[100dvh] overflow-hidden touch-none overscroll-none"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100dvh',
          overflow: 'hidden',
          touchAction: 'none',
          overscrollBehavior: 'none',
          filter:
            screen === 'awakening' && hud.awakeningBlur > 0.2
              ? `blur(${hud.awakeningBlur.toFixed(1)}px)`
              : 'none',
        }}
      />

      {/* Stalker Danger / Exhaustion / Low-Health Pulsing Corner Vignette */}
      {screen === 'playing' && (hud.dangerLevel > 0.04 || hud.health < 65 || hud.exhausted || hud.stamina < 25) && (
        <div
          className={`fixed inset-0 z-15 pointer-events-none transition-opacity duration-200 ${
            hud.exhausted || hud.dangerLevel > 0.18 || hud.stamina < 22 ? 'ward-heartbeat-pulse' : ''
          }`}
          style={{
            background: `radial-gradient(circle at center, transparent 40%, rgba(${
              hud.dangerLevel > 0.12 || hud.health < 65 ? '145,14,14' : '118,32,28'
            },${Math.min(
              0.74,
              hud.dangerLevel * 0.58 +
                (hud.health < 65 ? (65 - hud.health) / 140 : 0) +
                (hud.exhausted ? 0.34 : hud.stamina < 25 ? ((25 - hud.stamina) / 25) * 0.26 : 0),
            ).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Hiding Claustrophobic Dark Vignette Framing */}
      {screen === 'playing' && hud.isHiding && (
        <div
          className="fixed inset-0 z-16 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 28%, rgba(2,4,5,0.88) 72%, rgba(0,0,0,0.97) 100%)',
          }}
        />
      )}

      {/* Bat Swarm Vision Obstruction Overlay */}
      {screen === 'playing' && hud.batOverlayAlpha > 0.02 && (
        <div
          className="fixed inset-0 z-24 pointer-events-none transition-opacity duration-75"
          style={{
            opacity: Math.min(0.92, hud.batOverlayAlpha),
            background:
              'radial-gradient(ellipse at 32% 40%, rgba(4,4,6,0.92) 0%, rgba(0,0,0,0.86) 38%, rgba(6,5,8,0.72) 65%, rgba(0,0,0,0.96) 100%)',
          }}
        />
      )}

      {/* Ghost / Mannequin Knockdown Impact Flash */}
      {screen === 'playing' && hud.knockdownAlpha > 0.02 && (
        <div
          className="fixed inset-0 z-26 pointer-events-none"
          style={{
            opacity: Math.min(0.85, hud.knockdownAlpha),
            background:
              'radial-gradient(circle at center, rgba(16,4,8,0.35) 18%, rgba(92,8,14,0.85) 100%)',
          }}
        />
      )}

      {/* Zombie Brutal Kill Crimson Cutscene Overlay */}
      {hud.zombieKillAlpha > 0.02 && (
        <div
          className="fixed inset-0 z-35 pointer-events-none"
          style={{
            opacity: Math.min(0.96, hud.zombieKillAlpha),
            background:
              'radial-gradient(circle at center, rgba(120,6,6,0.48) 12%, rgba(72,2,2,0.92) 62%, rgba(18,0,0,0.98) 100%)',
          }}
        />
      )}

      {/* Synchronized Pure Black Screen (Cymbal impact + 2.0s total silence) */}
      <div
        className="fixed inset-0 z-40 pointer-events-none bg-black transition-opacity"
        style={{
          opacity: hud.blackoutAlpha,
          transitionDuration: hud.blackoutAlpha > 0.5 ? '70ms' : '900ms',
        }}
      />

      {/* Smart 2-3s Pre-Warming Loader (prevents lag spikes in intro & awakening!) */}
      {warming && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#000000] px-6 text-center"
        >
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#eef4f1] mb-2">
            {strings.titleAr}
          </h2>
          <p className="text-xs text-[#8da59d] mb-5">
            {settings.language === 'ar'
              ? 'جارٍ تهيئة الإضاءة والصوت لأداء ثابت 60 إطارًا...'
              : 'Warming shaders & audio for steady 60 FPS...'}
          </p>
          <div className="w-56 sm:w-72 h-1.5 rounded-full bg-[rgba(182,200,194,0.16)] overflow-hidden">
            <div
              className="h-full bg-[#7ef0ce] transition-all duration-100"
              style={{ width: `${Math.round(warmProgress)}%` }}
            />
          </div>
          <span className="mt-2 font-mono-num text-[11px] text-[#7ef0ce]">
            {Math.round(warmProgress)}%
          </span>
        </div>
      )}

      {/* 18-Second Cinematic Intro Overlay (Karaoke Sync) + Smooth Cross-Fade */}
      {screen === 'intro' && (
        <>
          <div
            className="fixed inset-0 z-[28] pointer-events-none bg-black"
            style={{ opacity: Math.max(0, Math.min(1, hud.introCrossFade)) }}
          />
          <IntroOverlay
            strings={strings}
            language={settings.language}
            onSkip={() => engineRef.current?.skipIntro()}
          />
        </>
      )}

      {/* Awakening Eyelid Shutter Vignette */}
      {screen === 'awakening' && <EyelidOverlay openAmount={hud.eyelidOpen} />}

      {screen === 'awakening' && hud.awakeningSkipVisible && (
        <button
          type="button"
          onClick={() => engineRef.current?.skipAwakening()}
          className="fixed top-4 left-4 z-30 px-4 py-1.5 rounded border border-[rgba(192,210,204,0.3)] bg-[rgba(8,14,15,0.68)] text-xs font-semibold text-[#c9d7d2] cursor-pointer whitespace-nowrap"
        >
          {strings.skipWake}
        </button>
      )}

      {/* Real 3D GLB Models Loading Progress Overlay (shown cleanly until all 17 models finish) */}
      {!modelProgress.done && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#040708] px-6 text-center"
        >
          <div className="w-full max-w-md rounded-xl border border-[rgba(126,240,206,0.28)] bg-[#081012] p-6 shadow-2xl space-y-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#eef4f1]">
                {strings.titleAr}
              </h1>
              <p className="font-mono-num text-[11px] tracking-[0.28em] text-[#7ef0ce]">
                {strings.subtitleEn}
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-[#cde2db]">
                <span>
                  {settings.language === 'ar'
                    ? `جارٍ تحميل: ${modelProgress.currentLabelAr}`
                    : `Loading: ${modelProgress.currentLabelEn}`}
                </span>
                <span className="font-mono-num text-[#7ef0ce] font-semibold">
                  {modelProgress.loaded} / {modelProgress.total}
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-[#101c1f] overflow-hidden border border-[rgba(126,240,206,0.2)]">
                <div
                  className="h-full bg-gradient-to-r from-[#2fa889] to-[#7ef0ce] transition-all duration-150"
                  style={{ width: `${Math.max(4, modelProgress.percent)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#7e9a92]">
                <span>
                  {settings.language === 'ar'
                    ? 'ضبط المقاسات والإضاءة والحركات...'
                    : 'Normalizing scale, lighting & animations...'}
                </span>
                <span className="font-mono-num text-[#d8ece5]">{modelProgress.percent}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Player Name Entry Gate (shown FIRST before Single Player / Multiplayer menu!) */}
      {modelProgress.done && screen === 'menu' && !playerNameConfirmed && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000]/96 px-4 text-center"
        >
          <div className="w-full max-w-sm rounded-xl border border-[rgba(156,214,196,0.34)] bg-[#0b1213] p-6 shadow-2xl space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#eef4f1]">
                {strings.titleAr}
              </h1>
              <p className="font-mono-num text-[11px] tracking-[0.28em] text-[#7ef0ce]">
                {strings.subtitleEn}
              </p>
            </div>
            <div className="space-y-2 text-start">
              <label className="text-xs sm:text-sm font-bold text-[#dcebe6] block">
                {settings.language === 'ar'
                  ? 'أدخل اسمك للمتابعة (مطلوب)'
                  : 'Enter Your Name to Continue (Required)'}
              </label>
              <input
                type="text"
                maxLength={14}
                autoFocus
                value={nameInputDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setNameInputDraft(val);
                  if (val.trim().toUpperCase() === 'DEV_ADMIN') {
                    setDevUnlocked(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && nameInputDraft.trim().length > 0) {
                    const clean = nameInputDraft.trim().slice(0, 14);
                    if (clean.toUpperCase() === 'DEV_ADMIN') setDevUnlocked(true);
                    setPlayerName(clean);
                    setPlayerNameConfirmed(true);
                    try {
                      window.localStorage.setItem('lastward_player_name_v1', clean);
                    } catch {
                      // ignore
                    }
                    audioRef.current?.unlock();
                    audioRef.current?.playUiTick();
                  }
                }}
                placeholder={settings.language === 'ar' ? 'مثال: أحمد' : 'e.g. Alex'}
                className="w-full h-11 px-3.5 rounded border border-[rgba(126,240,206,0.45)] bg-[#060b0c] text-sm text-[#eef6f3] placeholder-[#526660] outline-none focus:border-[#7ef0ce]"
              />
            </div>
            {devUnlocked && (
              <button
                type="button"
                onClick={() => {
                  const clean = (nameInputDraft.trim() || 'DEV_ADMIN').slice(0, 14);
                  setPlayerName(clean);
                  setPlayerNameConfirmed(true);
                  try {
                    window.localStorage.setItem('lastward_player_name_v1', clean);
                  } catch {
                    // ignore
                  }
                  handleEnterDevDirector();
                }}
                className="w-full h-11 rounded border-2 border-[#facc15] bg-gradient-to-r from-[#120d02] via-[#2b1f04] to-[#120d02] hover:brightness-115 active:scale-[0.98] text-[#fef08a] font-bold text-sm shadow-[0_0_20px_rgba(250,204,21,0.35)] cursor-pointer transition-all"
              >
                {settings.language === 'ar' ? 'وضع المطوّر والمخرج 🎬' : 'Dev Director Mode 🎬'}
              </button>
            )}
            <button
              type="button"
              disabled={nameInputDraft.trim().length === 0}
              onClick={() => {
                const clean = nameInputDraft.trim().slice(0, 14);
                if (!clean) return;
                if (clean.toUpperCase() === 'DEV_ADMIN') setDevUnlocked(true);
                setPlayerName(clean);
                setPlayerNameConfirmed(true);
                try {
                  window.localStorage.setItem('lastward_player_name_v1', clean);
                } catch {
                  // ignore
                }
                audioRef.current?.unlock();
                audioRef.current?.playUiTick();
              }}
              className="w-full h-11 rounded border border-[rgba(126,240,206,0.68)] bg-[rgba(26,92,72,0.72)] hover:bg-[rgba(34,116,92,0.85)] disabled:opacity-40 text-[#f2fff9] font-bold text-sm cursor-pointer transition-all"
            >
              {settings.language === 'ar' ? 'متابعة إلى القائمة' : 'Continue to Menu'}
            </button>
          </div>
        </div>
      )}

      {/* Main Menu (RTL Arabic, SPA) */}
      {screen === 'menu' && playerNameConfirmed && (
        <>
          <button
            type="button"
            onClick={() => {
              setNameInputDraft(playerName);
              setPlayerNameConfirmed(false);
            }}
            className={`fixed top-3 ${settings.language === 'ar' ? 'right-3 sm:right-4' : 'left-3 sm:left-4'} z-40 px-3 py-1.5 rounded-full border border-[rgba(156,214,196,0.34)] bg-[rgba(8,14,15,0.78)] hover:bg-[rgba(18,30,29,0.92)] text-xs font-semibold text-[#dceee8] cursor-pointer`}
          >
            {settings.language === 'ar' ? `اللاعب: ${playerName}` : `Player: ${playerName}`}
          </button>
          <MainMenuOverlay
            strings={strings}
            language={settings.language}
            muted={settings.muted}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
            onStartGame={() => handleStartNewGame(false)}
            hasCheckpoint={hud.hasCheckpoint}
            onContinueGame={() => {
              requestImmersiveFullscreen();
              audioRef.current?.unlock();
              if (engineRef.current?.resumeFromCheckpoint()) {
                setScreen('playing');
              }
            }}
            onOpenMultiplayer={() => {
              requestImmersiveFullscreen();
              audioRef.current?.unlock();
              audioRef.current?.playUiTick();
              setMpError(null);
              setActiveModal('multiplayer');
            }}
            onOpenSettings={() => {
              audioRef.current?.playUiTick();
              setActiveModal('settings');
            }}
            onOpenControlMode={() => {
              audioRef.current?.playUiTick();
              setActiveModal('control_mode');
            }}
            onOpenControls={() => {
              audioRef.current?.playUiTick();
              setActiveModal('controls');
            }}
            onToggleFullscreen={requestImmersiveFullscreen}
            devUnlocked={devUnlocked}
            onDevTitleTap={handleDevSecretTap}
            onEnterDevDirector={handleEnterDevDirector}
          />
        </>
      )}

      {/* Secret Dev Director & Free-Cam Studio */}
      {screen === 'dev_director' && (
        <DevDirectorStudio
          language={settings.language}
          onMoveInput={(x, y) => engineRef.current?.setJoystick(x, y)}
          onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onVerticalInput={(v) => engineRef.current?.setDevVerticalInput(v)}
          onSpeedChange={(spd) => engineRef.current?.setDevFlySpeed(spd)}
          onTeleport={(spot) => engineRef.current?.teleportDevCamera(spot)}
          onPlaceCctv={(slot) => engineRef.current!.placeDirectorCctvCamera(slot)}
          getCctvPlacements={() =>
            engineRef.current ? engineRef.current.getDirectorCctvPlacements() : [null, null, null, null]
          }
          getCameraReadout={() =>
            engineRef.current
              ? engineRef.current.getDevCameraReadout()
              : { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, targetX: 0, targetY: 0, targetZ: 0, previewActive: false }
          }
          onStartPreview={(kfs, onEnd) =>
            engineRef.current ? engineRef.current.startDevPreview(kfs, onEnd) : false
          }
          onStopPreview={() => engineRef.current?.stopDevPreview()}
          onExit={() => {
            engineRef.current?.exitDevDirectorMode();
            setScreen('menu');
          }}
        />
      )}

      {/* Minimal Top HUD + Diegetic Floor/Wing Plaque */}
      {screen === 'playing' && (
        <div
          dir="ltr"
          className="fixed top-3 left-3 right-3 sm:top-3.5 sm:left-4 sm:right-4 z-30 flex items-center justify-between gap-2 pointer-events-none"
        >
          <button
            type="button"
            onClick={handlePauseToggle}
            aria-label={strings.pause}
            className="pointer-events-auto w-10 h-10 shrink-0 rounded-full border border-[rgba(182,200,194,0.26)] bg-[rgba(8,14,15,0.56)] hover:bg-[rgba(16,26,25,0.78)] flex items-center justify-center text-[#dce8e4] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>

          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              <div
                dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
                className="px-2.5 py-1 rounded border border-[rgba(220,120,110,0.3)] bg-[rgba(24,8,8,0.64)] text-[10px] sm:text-xs font-bold text-[#f2cbc6] whitespace-nowrap"
              >
                {strings.dayLabel} {hud.dayCount} / {MAX_SURVIVAL_DAYS}
              </div>
              {mpStatus === 'playing' && mpRoomCode && (
                <div
                  dir="ltr"
                  className="px-2 py-1 rounded border border-[rgba(116,220,192,0.38)] bg-[rgba(10,32,28,0.68)] text-[10px] sm:text-xs font-mono-num font-bold text-[#a4f2d8] whitespace-nowrap flex items-center gap-1"
                >
                  <Users className="w-3 h-3" />
                  <span>
                    {mpMembers.length}/5 · #{mpRoomCode}
                  </span>
                </div>
              )}
              <div
                dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
                className="px-3 py-1 rounded border border-[rgba(182,200,194,0.2)] bg-[rgba(6,11,12,0.56)] text-[11px] sm:text-xs font-semibold text-[#d2e0db] whitespace-nowrap"
              >
                {hud.currentFloor === -1
                  ? `${strings.courtyardLabel} · ${4 - hud.gateLocksLeft}/4`
                  : hud.currentFloor === 0
                    ? `${strings.basementLabel} · ${settings.language === 'ar' ? hud.currentWingAr : hud.currentWingEn}`
                    : hud.currentFloor === 5
                      ? `${settings.language === 'ar' ? 'السطح' : 'Rooftop'}`
                      : `${strings.floorLabel} ${hud.currentFloor} · ${settings.language === 'ar' ? hud.currentWingAr : hud.currentWingEn}`}
              </div>
              <div
                dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
                className="hidden sm:flex items-center gap-1 px-2 py-1 rounded border border-[rgba(154,174,198,0.24)] bg-[rgba(6,10,16,0.58)] text-[10px] font-semibold whitespace-nowrap"
                style={{
                  color: hud.moonPhase === 'blood' ? '#f59088' : '#c6d6ea',
                }}
              >
                <Moon className="w-3 h-3 shrink-0" />
                <span>
                  {settings.language === 'ar'
                    ? hud.moonPhase === 'blood'
                      ? 'دموي'
                      : hud.moonPhase === 'crescent'
                        ? 'هلال'
                        : 'بدر'
                    : hud.moonPhase === 'blood'
                      ? 'Blood'
                      : hud.moonPhase === 'crescent'
                        ? 'Crescent'
                        : 'Full'}
                </span>
                {hud.weatherType === 'rain' ? (
                  <CloudRain className="w-3 h-3 text-[#8bbef0] shrink-0" />
                ) : hud.weatherType === 'snow' ? (
                  <Snowflake className="w-3 h-3 text-[#dbeafe] shrink-0" />
                ) : null}
              </div>
            </div>
            {(hud.health < 100 || hud.hunger < 96 || hud.bleeding || hud.poisoned) && (
              <div className="flex items-center gap-1.5">
                {(hud.health < 100 || hud.bleeding || hud.poisoned) && (
                  <div className="w-20 h-1.5 rounded-full bg-[rgba(20,6,6,0.75)] border border-[rgba(220,112,102,0.3)] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${hud.bleeding || hud.poisoned ? 'animate-pulse' : ''}`}
                      style={{
                        width: `${Math.max(0, hud.health)}%`,
                        backgroundColor: hud.poisoned ? '#99cc2a' : hud.health < 35 ? '#e84840' : '#d96e62',
                      }}
                    />
                  </div>
                )}
                {hud.hunger < 96 && (
                  <div className="w-16 h-1.5 rounded-full bg-[rgba(22,16,6,0.75)] border border-[rgba(228,182,102,0.28)] overflow-hidden">
                    <div
                      className="h-full transition-all duration-150"
                      style={{
                        width: `${Math.max(0, hud.hunger)}%`,
                        backgroundColor: hud.hunger < 25 ? '#e67c3a' : '#d9b162',
                      }}
                    />
                  </div>
                )}
              </div>
            )}
            {/* Sky-Blue 5:00 Zombie Safe Rest Countdown ONLY (45-min timer lives strictly on the wristwatch!) */}
            {hud.zombieRestMode && (
              <div
                dir="ltr"
                className="px-2.5 py-0.5 rounded border border-[rgba(56,189,248,0.65)] bg-[rgba(8,47,73,0.78)] text-[10px] sm:text-[11px] font-mono-num font-bold tracking-wider text-[#bae6fd] whitespace-nowrap"
              >
                {`${String(Math.floor(hud.zombieRestSecondsLeft / 60)).padStart(2, '0')}:${String(hud.zombieRestSecondsLeft % 60).padStart(2, '0')}`}
              </div>
            )}
            {/* Gorilla Boss HP Bar (Red -> Purple at <= 25% HP / <= 4 hits) */}
            {hud.bossActive && (
              <div
                dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
                className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded border transition-colors"
                style={{
                  borderColor: hud.bossPurplePhase ? 'rgba(192,132,252,0.78)' : 'rgba(220,56,56,0.55)',
                  backgroundColor: hud.bossPurplePhase ? 'rgba(46,12,72,0.82)' : 'rgba(18,4,4,0.78)',
                }}
              >
                <div
                  className="w-40 sm:w-52 flex items-center justify-between text-[9px] sm:text-[10px] font-bold"
                  style={{ color: hud.bossPurplePhase ? '#f3e8ff' : '#ffd2ce' }}
                >
                  <span>{settings.language === 'ar' ? hud.bossNameAr : hud.bossNameEn}</span>
                  <span className="font-mono-num">
                    {Math.max(0, hud.bossHp)}/{hud.bossMaxHp}
                  </span>
                </div>
                <div
                  className="w-40 sm:w-52 h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: hud.bossPurplePhase ? 'rgba(28,6,48,0.92)' : 'rgba(40,6,6,0.92)' }}
                >
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100))}%`,
                      backgroundColor: hud.bossPurplePhase ? '#a855f7' : '#dc2626',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mpStatus === 'playing' && (
              <>
                {(hud.recallPartsCollected > 0 || hud.hasRecallDevice || hud.banished) && (
                  <div className="px-2 py-0.5 rounded border border-[rgba(82,240,200,0.5)] bg-[rgba(10,36,30,0.72)] text-[9px] font-mono-num font-bold text-[#9cf7de]">
                    {hud.hasRecallDevice ? '8/8 ✓' : `${hud.recallPartsCollected}/8`}
                  </div>
                )}
                {mpIntercomOn && (
                  <div className="px-2 py-0.5 rounded border border-[rgba(255,96,96,0.75)] bg-[rgba(90,14,14,0.82)] text-[9px] font-bold text-[#ffd4d4] animate-pulse">
                    {settings.language === 'ar' ? 'بث' : 'PA'}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlock();
                    void mpRef.current?.setMicEnabled(!mpMicOn);
                  }}
                  aria-label={mpMicOn ? (settings.language === 'ar' ? 'كتم المايك' : 'Mute Mic') : (settings.language === 'ar' ? 'تشغيل المايك' : 'Enable Mic')}
                  className="pointer-events-auto w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition-colors"
                  style={{
                    background: mpMicOn ? 'rgba(24, 118, 86, 0.72)' : 'rgba(8, 14, 15, 0.58)',
                    borderColor: mpMicOn ? 'rgba(116, 240, 194, 0.78)' : 'rgba(182, 200, 194, 0.26)',
                    color: mpMicOn ? '#e8fff6' : '#c0cec9',
                  }}
                >
                  {mpMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = mpMicMode === 'team' ? 'radio' : 'team';
                    setMpMicMode(next);
                    mpRef.current?.setMicMode(next);
                    engineRef.current?.setLocalMicMode(next);
                  }}
                  aria-label={settings.language === 'ar' ? 'تبديل وضع المايك' : 'Toggle Mic Mode'}
                  className="pointer-events-auto h-9 px-2 rounded-full border text-[9px] font-bold cursor-pointer transition-colors"
                  style={{
                    background: mpMicMode === 'radio' ? 'rgba(92, 58, 18, 0.72)' : 'rgba(14, 42, 38, 0.65)',
                    borderColor: mpMicMode === 'radio' ? 'rgba(248, 196, 98, 0.75)' : 'rgba(112, 224, 196, 0.55)',
                    color: mpMicMode === 'radio' ? '#ffebbd' : '#c8f8eb',
                  }}
                >
                  {mpMicMode === 'radio'
                    ? settings.language === 'ar' ? 'مكبر' : 'PA'
                    : settings.language === 'ar' ? 'فريق' : 'Team'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioRef.current?.unlock();
                    mpRef.current?.setChatSpeakerEnabled(!mpSpeakerOn);
                  }}
                  aria-label={mpSpeakerOn ? (settings.language === 'ar' ? 'كتم صوت الأصدقاء' : 'Mute Friends Voice') : (settings.language === 'ar' ? 'سماع الأصدقاء' : 'Unmute Friends Voice')}
                  className="pointer-events-auto w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition-colors"
                  style={{
                    background: mpSpeakerOn ? 'rgba(22, 68, 92, 0.68)' : 'rgba(48, 18, 18, 0.62)',
                    borderColor: mpSpeakerOn ? 'rgba(128, 210, 248, 0.7)' : 'rgba(232, 112, 102, 0.55)',
                    color: mpSpeakerOn ? '#e2f6ff' : '#f2c0bc',
                  }}
                >
                  {mpSpeakerOn ? <Headphones className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => updateSettings({ muted: !settings.muted })}
              aria-label={settings.muted ? strings.soundOff : strings.soundOn}
              className="pointer-events-auto w-10 h-10 shrink-0 rounded-full border border-[rgba(182,200,194,0.26)] bg-[rgba(8,14,15,0.56)] hover:bg-[rgba(16,26,25,0.78)] flex items-center justify-center text-[#dce8e4] cursor-pointer"
            >
              {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Crimson Screen Flash on Friend Shove / Hit */}
      {isPlayingActive && hud.shoveFlashAlpha > 0.01 && (
        <div
          className="fixed inset-0 z-25 pointer-events-none transition-opacity duration-75"
          style={{
            background: `radial-gradient(circle, transparent 42%, rgba(220,28,28,${(hud.shoveFlashAlpha * 0.95).toFixed(3)}) 100%)`,
          }}
        />
      )}

      {/* Weak Network Small Auto-Reconnect Badge (60s Countdown) */}
      {mpWeakNet.weak && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed top-2 left-1/2 -translate-x-1/2 z-[60] pointer-events-none flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-[rgba(255,190,92,0.55)] bg-[rgba(24,14,4,0.86)] text-[10px] font-semibold text-[#ffd894] whitespace-nowrap"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#ffb84d] animate-pulse shrink-0" />
          <span>
            {settings.language === 'ar'
              ? `النت ضعيف... (${mpWeakNet.left}ث)`
              : `Weak network... (${mpWeakNet.left}s)`}
          </span>
        </div>
      )}

      {/* Smart Reactive Center Crosshair (5 shapes + customizable size 1..100, default 20) */}
      {isPlayingActive && (() => {
        const px = Math.max(4, Math.round(4 + (settings.crosshairSize / 100) * 44));
        const activeTarget = hud.smartCrosshairTarget !== 'none' || Boolean(hud.prompt);
        const hintPulse = Boolean(hud.smartHintPulse);
        const color =
          hud.smartCrosshairTarget === 'ally'
            ? '#7ce6ff'
            : hud.smartCrosshairTarget === 'robot'
              ? '#ffd26a'
              : activeTarget
                ? '#8af0be'
                : hintPulse
                  ? '#fde68a'
                  : 'rgba(232,242,238,0.72)';
        const glow = activeTarget || hintPulse ? `drop-shadow(0 0 8px ${color})` : 'drop-shadow(0 0 2px rgba(0,0,0,0.9))';
        const shape = settings.crosshairShape;
        return (
          <div
            className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none transition-transform duration-100 ${hintPulse && !activeTarget ? 'animate-pulse' : ''}`}
            style={{ transform: `translate(-50%, -50%) scale(${activeTarget ? 1.18 : 1.0})`, filter: glow }}
          >
            <svg width={px} height={px} viewBox="0 0 40 40" fill="none">
              {shape === 'dot' && <circle cx="20" cy="20" r="6" fill={color} />}
              {shape === 'circle' && <circle cx="20" cy="20" r="14" stroke={color} strokeWidth="3.5" />}
              {shape === 'triangle' && (
                <polygon points="20,5 35,33 5,33" stroke={color} strokeWidth="3.2" fill="none" strokeLinejoin="round" />
              )}
              {shape === 'half_triangle' && (
                <polyline points="6,28 20,10 34,28" stroke={color} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              )}
              {shape === 'cross' && (
                <>
                  <line x1="20" y1="4" x2="20" y2="36" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
                  <line x1="4" y1="20" x2="36" y2="20" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
                </>
              )}
            </svg>
          </div>
        );
      })()}

      {/* Transient Notification Message */}
      {toastText && (screen === 'playing' || screen === 'menu') && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed top-15 left-1/2 -translate-x-1/2 z-[60] pointer-events-none px-4 py-1.5 rounded bg-[rgba(6,11,12,0.92)] border border-[rgba(250,204,21,0.55)] text-[#fef08a] text-xs sm:text-sm font-semibold whitespace-nowrap max-w-[92vw] truncate shadow-xl"
        >
          {toastText}
        </div>
      )}

      {/* Timed Handheld Eating Progress Bar */}
      {hud.eatingActive && screen === 'playing' && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center gap-1 px-3 py-1.5 rounded bg-[rgba(10,12,8,0.82)] border border-[rgba(234,186,98,0.42)]"
        >
          <span className="text-[11px] font-semibold text-[#fce7be] whitespace-nowrap">
            {hud.eatingLabel || (settings.language === 'ar' ? 'جارٍ تناول الطعام...' : 'Eating...')}
          </span>
          <div className="w-36 h-1.5 rounded-full bg-[rgba(38,28,12,0.85)] overflow-hidden">
            <div
              className="h-full bg-[#e8b85a] transition-all duration-100"
              style={{ width: `${Math.min(100, Math.round(hud.eatingProgress * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Silent Visual Quick Ping Markers (projected from teammates & self) */}
      {screen === 'playing' && hud.activePings.map((ping) => (
        <div
          key={ping.id}
          className="fixed z-22 pointer-events-none flex flex-col items-center -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${Math.max(5, Math.min(95, ping.screenX))}%`,
            top: `${Math.max(10, Math.min(88, ping.screenY))}%`,
            opacity: ping.inFront ? Math.min(1, ping.timeLeft * 0.65 + 0.35) : 0.45,
          }}
        >
          <div
            className="w-7 h-7 rounded-full border-2 flex items-center justify-center animate-pulse shadow-lg"
            style={{
              borderColor: ping.color,
              backgroundColor: 'rgba(8, 16, 18, 0.72)',
              color: ping.color,
              boxShadow: `0 0 14px ${ping.color}`,
            }}
          >
            <Flag className="w-3.5 h-3.5" />
          </div>
          <span
            className="mt-0.5 px-1.5 py-0.2 rounded bg-[rgba(5,10,12,0.82)] text-[9px] font-mono-num font-bold whitespace-nowrap"
            style={{ color: ping.color }}
          >
            {Math.round(ping.dist)}m
          </span>
        </div>
      ))}

      {/* 40-Second Multiplayer Downed Overlay */}
      {screen === 'playing' && hud.downed && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-28 pointer-events-none flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(90,10,10,0.22)_0%,rgba(50,4,4,0.72)_100%)]"
        >
          <div className="flex flex-col items-center gap-2 px-6 py-4 rounded-xl border border-[rgba(255,104,104,0.55)] bg-[rgba(20,4,4,0.8)]">
            <HeartPulse className="w-9 h-9 text-[#ff6c6c] animate-pulse" />
            <span className="font-mono-num text-3xl font-bold text-[#ffd6d6]">
              {Math.max(0, Math.ceil(hud.downedLeft))}s
            </span>
          </div>
        </div>
      )}

      {/* Banished After 9 Deaths Waiting Overlay */}
      {screen === 'playing' && hud.banished && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-29 pointer-events-none flex flex-col items-center justify-center bg-[rgba(4,6,8,0.84)]"
        >
          <div className="flex flex-col items-center gap-2 px-6 py-5 rounded-xl border border-[rgba(82,240,200,0.5)] bg-[rgba(8,22,20,0.9)]">
            <span className="text-base font-bold text-[#dffbf2]">
              {settings.language === 'ar'
                ? `طُردت مؤقتًا (${Math.min(9, hud.mpDeaths)}/9 وفيات)`
                : `Temporarily Banished (${Math.min(9, hud.mpDeaths)}/9 Deaths)`}
            </span>
            <span className="text-xs text-[#9de6d1] font-mono-num">
              {settings.language === 'ar'
                ? `جهاز الاستدعاء: ${hud.recallPartsCollected}/8`
                : `Recall Device: ${hud.recallPartsCollected}/8`}
            </span>
          </div>
        </div>
      )}

      {/* Shared Team Safe Box Modal */}
      {screen === 'playing' && hud.safeBoxOpenItems && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 pointer-events-auto">
          <DraggableScrollArea
            dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
            maxHeightClassName="max-h-[85dvh]"
            className="w-[310px] rounded-xl border border-[rgba(92,228,196,0.48)] bg-[rgba(8,18,20,0.95)]"
            contentClassName="p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#dcfaf0]">
                {settings.language === 'ar' ? 'خزنة الفريق المشتركة' : 'Team Safe Box'}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.closeSafeBox()}
                className="w-7 h-7 rounded-full border border-white/25 text-white text-xs font-bold cursor-pointer"
              >
                X
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 6 }).map((_, idx) => {
                const it = hud.safeBoxOpenItems!.items[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!it}
                    onClick={() => engineRef.current?.safeBoxWithdraw(idx)}
                    className="h-14 rounded-lg border border-[rgba(150,200,190,0.28)] bg-[rgba(16,32,34,0.8)] flex flex-col items-center justify-center text-[10px] text-[#e2f2ee] px-1 cursor-pointer disabled:opacity-35"
                  >
                    {it ? (settings.language === 'ar' ? it.nameAr : it.nameEn) : '—'}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.safeBoxDeposit()}
              className="w-full py-2 rounded-lg bg-[#1d6e5a] hover:bg-[#23856d] text-white text-xs font-bold cursor-pointer"
            >
              {settings.language === 'ar' ? 'إيداع الأداة المحددة' : 'Deposit Selected Item'}
            </button>
          </DraggableScrollArea>
        </div>
      )}

      {/* Companion Robot 3s Auto-Bandage Progress Bar */}
      {screen === 'playing' && hud.robotBandagingProgress > 0 && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed bottom-32 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center gap-1 px-3 py-1.5 rounded bg-[rgba(8,36,24,0.86)] border border-[rgba(56,245,150,0.55)]"
        >
          <span className="text-[11px] font-bold text-[#a7f3d0] whitespace-nowrap">
            {settings.language === 'ar' ? 'الروبوت يضمّد جروحك...' : 'Robot bandaging you...'}
          </span>
          <div className="w-36 h-1.5 rounded-full bg-[rgba(6,24,16,0.9)] overflow-hidden">
            <div
              className="h-full bg-[#34d399] transition-all duration-100"
              style={{ width: `${Math.min(100, Math.round(hud.robotBandagingProgress * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* 1m Interactive Companion Robot Controls */}
      {isPlayingActive && hud.nearbyRobot && !hud.robotStorageOpen && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[rgba(110,218,210,0.42)] bg-[rgba(6,16,20,0.86)]"
        >
          <span className="text-[10px] font-bold text-[#d8f6f2] px-1 whitespace-nowrap">
            {settings.language === 'ar' ? hud.nearbyRobot.nameAr : hud.nearbyRobot.nameEn}
          </span>
          {hud.nearbyRobot.poweredOn && !hud.nearbyRobot.ownedByMe ? (
            <span className="text-[10px] text-[#fbbf24] px-1 whitespace-nowrap">
              {settings.language === 'ar' ? `مملوك: ${hud.nearbyRobot.ownerName ?? ''}` : `Owner: ${hud.nearbyRobot.ownerName ?? ''}`}
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleRobotFollow(hud.nearbyRobot!.id)}
                className="px-2 py-1 rounded border border-[rgba(94,234,212,0.55)] bg-[rgba(16,62,56,0.8)] text-[10px] font-bold text-[#ccfbf1] cursor-pointer whitespace-nowrap"
              >
                {!hud.nearbyRobot.poweredOn
                  ? settings.language === 'ar' ? 'تشغيل' : 'Power On'
                  : hud.nearbyRobot.followPaused
                    ? settings.language === 'ar' ? 'فك القيد' : 'Follow'
                    : settings.language === 'ar' ? 'إيقاف الملاحقة' : 'Stay'}
              </button>
              <button
                type="button"
                disabled={!hud.nearbyRobot.hasTape && !hud.nearbyRobot.canInsertTape}
                onClick={() => engineRef.current?.toggleRobotTape(hud.nearbyRobot!.id)}
                className="px-2 py-1 rounded border border-[rgba(250,204,21,0.5)] bg-[rgba(66,48,12,0.8)] text-[10px] font-bold text-[#fef08a] cursor-pointer whitespace-nowrap disabled:opacity-40"
              >
                {hud.nearbyRobot.hasTape
                  ? settings.language === 'ar' ? 'سحب الشريط' : 'Eject Tape'
                  : settings.language === 'ar' ? 'إدخال الشريط' : 'Insert Tape'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.openRobotStorage(hud.nearbyRobot!.id)}
                className="px-2 py-1 rounded border border-[rgba(56,189,248,0.55)] bg-[rgba(12,50,74,0.8)] text-[10px] font-bold text-[#bae6fd] cursor-pointer whitespace-nowrap"
              >
                {settings.language === 'ar'
                  ? `تخزين (${hud.nearbyRobot.storageCount}/10)`
                  : `Storage (${hud.nearbyRobot.storageCount}/10)`}
              </button>
            </>
          )}
        </div>
      )}

      {/* Companion Robot 10-Slot Storage Modal */}
      {screen === 'playing' && hud.robotStorageOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 pointer-events-auto">
          <DraggableScrollArea
            dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
            maxHeightClassName="max-h-[85dvh]"
            className="w-[330px] rounded-xl border border-[rgba(94,234,212,0.48)] bg-[rgba(8,18,22,0.95)]"
            contentClassName="p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#dcfaf0]">
                {settings.language === 'ar'
                  ? `${hud.robotStorageOpen.nameAr} (${hud.robotStorageOpen.items.length}/10)`
                  : `${hud.robotStorageOpen.nameEn} (${hud.robotStorageOpen.items.length}/10)`}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.closeRobotStorage()}
                className="w-7 h-7 rounded-full border border-white/25 text-white text-xs font-bold cursor-pointer"
              >
                X
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 10 }).map((_, idx) => {
                const it = hud.robotStorageOpen!.items[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!it}
                    onClick={() => engineRef.current?.robotStorageWithdraw(idx)}
                    title={it ? (settings.language === 'ar' ? it.nameAr : it.nameEn) : undefined}
                    className="h-12 rounded-lg border border-[rgba(150,200,190,0.28)] bg-[rgba(16,32,36,0.84)] flex items-center justify-center text-[9px] leading-tight text-center text-[#e2f2ee] px-0.5 cursor-pointer disabled:opacity-30"
                  >
                    {it ? (settings.language === 'ar' ? it.nameAr : it.nameEn) : '—'}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.robotStorageDeposit()}
              disabled={hud.robotStorageOpen.items.length >= 10}
              className="w-full py-2 rounded-lg bg-[#0e7490] hover:bg-[#0891b2] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
            >
              {settings.language === 'ar' ? 'إيداع الأداة المحددة' : 'Deposit Selected Item'}
            </button>
          </DraggableScrollArea>
        </div>
      )}

      {/* Subtle Spray Paint Counter */}
      {hud.sprayUsesLeft !== null && isPlayingActive && (
        <div className="fixed bottom-20 right-4 z-25 pointer-events-none px-2 py-0.5 rounded bg-[rgba(48,14,14,0.72)] border border-[rgba(248,113,113,0.42)] text-[10px] font-mono-num font-bold text-[#fecaca]">
          {hud.sprayUsesLeft}/25
        </div>
      )}

      {/* Touch / Inventory Controls (Responsive Portrait & Landscape + Control Mode Aware!) */}
      <TouchControls
        visible={isPlayingActive && hud.hudReady && (settings.showTouchControls || settings.controlMode !== 'touch')}
        controlMode={settings.controlMode}
        isPortrait={isPortrait}
        hudLayout={hudLayout}
        strings={strings}
        language={settings.language}
        hasFlashlight={hud.hasFlashlight}
        flashlightOn={hud.flashlightOn}
        flashlightBattery={hud.flashlightBattery}
        crouching={hud.crouching}
        sprinting={hud.sprinting}
        stamina={hud.stamina}
        hasWeapon={hud.hasWeapon}
        isHiding={hud.isHiding}
        inTrap={hud.inTrap}
        prompt={hud.prompt}
        hidePrompt={hud.hidePrompt}
        holdProgress={hud.inTrap ? hud.trapProgress : hud.holdProgress}
        inventory={hud.inventory}
        selectedSlot={hud.selectedSlot}
        onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
        onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
        onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
        onToggleCrouch={() => engineRef.current?.toggleCrouch()}
        onSprintHeld={(held) => engineRef.current?.setSprintHeld(held)}
        onInteractDown={() => {
          engineRef.current?.setInteractHeld(true);
          engineRef.current?.triggerInteract();
        }}
        onInteractUp={() => engineRef.current?.setInteractHeld(false)}
        onHide={() => engineRef.current?.triggerHide()}
        onStrike={() => engineRef.current?.triggerStrike()}
        onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
        onDropSelected={() => engineRef.current?.dropSelectedItem()}
        onUseSelected={() => engineRef.current?.useSelectedItem()}
        onJump={() => engineRef.current?.triggerJump()}
        nearbyReviveId={hud.nearbyReviveId}
        nearbyReviveName={hud.nearbyReviveName}
        reviveHoldProgress={hud.reviveHoldProgress}
        bloodBagsCount={hud.bloodBagsCount}
        carryingTeammateId={hud.carryingTeammateId}
        nearbyCarryId={hud.nearbyCarryId}
        nearbyBoostId={hud.nearbyBoostId}
        nearbyShoveId={hud.nearbyShoveId}
        doorPeeking={hud.doorPeeking}
        onRevive={() => engineRef.current?.triggerReviveNearby()}
        onReviveHoldStart={() => engineRef.current?.setReviveHold(true)}
        onReviveHoldEnd={() => engineRef.current?.setReviveHold(false)}
        onCarryToggle={() => engineRef.current?.toggleCarryTeammate()}
        onBoost={() => engineRef.current?.triggerShoulderBoost()}
        onShove={() => engineRef.current?.triggerShoveFriend()}
        onThrowArc={() => engineRef.current?.triggerThrowArcItem()}
        onEmote={(emote) => engineRef.current?.triggerEmote(emote)}
        onQuickPing={() => engineRef.current?.triggerQuickPing()}
        onTurn180={() => engineRef.current?.triggerQuickTurn()}
        inspectedItemHint={hud.inspectedItemHint}
        hasRedFlashlight={hud.hasRedFlashlight}
        redFlashlightOn={hud.redFlashlightOn}
        onToggleRedFlashlight={() => engineRef.current?.toggleRedFlashlight()}
        breathHold={hud.breathHold}
        breathActive={hud.breathActive}
        onBreathHoldStart={() => engineRef.current?.setBreathHeld(true)}
        onBreathHoldEnd={() => engineRef.current?.setBreathHeld(false)}
        cabinetCapacity={hud.cabinetCapacity}
        onWatchHoldStart={() => engineRef.current?.setWatchHeld(true)}
        onWatchHoldEnd={() => engineRef.current?.setWatchHeld(false)}
        nearbyBarricadeDoorId={hud.nearbyBarricadeDoorId}
        onBarricadeDoor={() => engineRef.current?.triggerBarricadeDoor()}
        hasPolaroid={hud.hasPolaroid}
        polaroidFlashes={hud.polaroidFlashes}
        onPolaroidFlash={() => engineRef.current?.triggerPolaroidFlash()}
        hasLighter={hud.hasLighter}
        lighterOn={hud.lighterOn}
        lighterFuel={hud.lighterFuel}
        onToggleLighter={() => engineRef.current?.toggleLighter()}
        hasEmf={hud.hasEmf}
        emfLevel={hud.emfLevel}
        canCraftBandage={hud.canCraftBandage}
        canCraftWeapon={hud.canCraftWeapon}
        onCraftBandage={() => engineRef.current?.craftBandage()}
        onCraftWeapon={() => engineRef.current?.craftWeapon()}
        peekingSide={hud.peekingSide}
        onPeekSide={(side) => engineRef.current?.setPeekSide(side)}
        wallWriteMode={hud.wallWriteMode}
        onCycleWallWrite={() => engineRef.current?.cycleWallWriteMode()}
        nearbyGiveTargetName={hud.nearbyGiveTargetName}
      />

      {/* Phase 5 Velvety Corner Shading (lightweight SSAO feel) + Window Visitor Lightning Flash */}
      {screen === 'playing' && (
        <div
          className="fixed inset-0 z-[5] pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0) 58%, rgba(2,4,5,0.46) 100%)',
          }}
        />
      )}
      {screen === 'playing' && hud.visitorFlash && (
        <div
          className="fixed inset-0 z-30 pointer-events-none bg-[#dbeafe]"
          style={{ opacity: 0.24 }}
        />
      )}

      {/* Phase 4 Atmospheric Overlays: Polaroid Flash, Toxic Poison Vapor, Blizzard Frost */}
      {screen === 'playing' && hud.polaroidFlashAlpha > 0.02 && (
        <div
          className="fixed inset-0 z-40 pointer-events-none bg-white"
          style={{ opacity: hud.polaroidFlashAlpha * 0.9 }}
        />
      )}
      {screen === 'playing' && hud.poisoned && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0) 45%, rgba(132,204,22,0.28) 100%)',
          }}
        />
      )}
      {screen === 'playing' && hud.coldLevel > 30 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, rgba(0,0,0,0) 48%, rgba(186,230,253,${Math.min(0.36, ((hud.coldLevel - 30) / 70) * 0.36)}) 100%)`,
          }}
        />
      )}

      {/* Modals (No-Pause Anti-Cheat: Settings & HUD Customizer run live while world stays active!) */}
      {paused && activeModal === 'none' && (
        <PauseModal
          strings={strings}
          language={settings.language}
          onResume={handlePauseToggle}
          onSettings={() => {
            // No-Pause Anti-Cheat: resume live world when opening Settings
            setPaused(false);
            engineRef.current?.setPaused(false);
            setActiveModal('settings');
          }}
          onControlMode={() => {
            setPaused(false);
            engineRef.current?.setPaused(false);
            setActiveModal('control_mode');
          }}
          onControls={() => {
            setPaused(false);
            engineRef.current?.setPaused(false);
            setActiveModal('controls');
          }}
          onRestart={() => handleStartNewGame(mpStatus === 'playing')}
          onMainMenu={handleReturnMainMenu}
        />
      )}

      {activeModal === 'multiplayer' && (
        <MultiplayerModal
          language={settings.language}
          status={mpStatus}
          errorCode={mpError}
          roomCode={mpRoomCode}
          members={mpMembers}
          selfId={mpSelfId}
          isHost={mpIsHost}
          defaultPlayerName={playerName}
          micOn={mpMicOn}
          onToggleMic={() => {
            audioRef.current?.playUiTick();
            void mpRef.current?.setMicEnabled(!mpMicOn);
          }}
          onCreateRoom={(name) => {
            const clean = (name.trim() || playerName.trim()).slice(0, 14);
            if (clean && clean !== playerName) {
              setPlayerName(clean);
              try {
                window.localStorage.setItem('lastward_player_name_v1', clean);
              } catch {
                // ignore
              }
            }
            audioRef.current?.playUiTick();
            mpRef.current?.createRoom(clean);
          }}
          onJoinRoom={(code, name) => {
            const clean = (name.trim() || playerName.trim()).slice(0, 14);
            if (clean && clean !== playerName) {
              setPlayerName(clean);
              try {
                window.localStorage.setItem('lastward_player_name_v1', clean);
              } catch {
                // ignore
              }
            }
            audioRef.current?.playUiTick();
            mpRef.current?.joinRoom(code, clean);
          }}
          onKickMember={(memberId) => {
            audioRef.current?.playUiTick();
            mpRef.current?.kickMember(memberId);
          }}
          onStartGame={() => {
            audioRef.current?.playUiTick();
            mpRef.current?.startGameForAll();
          }}
          onLeave={() => {
            audioRef.current?.playUiTick();
            mpRef.current?.leaveRoom(true);
            setMpRoomCode('');
            setMpMembers([]);
            setMpIsHost(false);
            engineRef.current?.clearRemotePlayers();
          }}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          strings={strings}
          settings={settings}
          onChange={updateSettings}
          onOpenHudCustomizer={() => {
            audioRef.current?.playUiTick();
            setActiveModal('hud_customize');
          }}
          onUploadIntroAudio={handleUploadIntroAudio}
          onUploadBgmAudio={handleUploadBgmAudio}
          onClose={handleCloseModal}
          devUnlocked={devUnlocked}
          onDevTitleTap={handleDevSecretTap}
          onEnterDevDirector={handleEnterDevDirector}
        />
      )}

      {activeModal === 'hud_customize' && (
        <HudCustomizer
          language={settings.language}
          isPortrait={isPortrait}
          initialLayout={hudLayout}
          onSave={(layout) => {
            audioRef.current?.playUiTick();
            saveHudLayout(isPortrait, layout);
            setHudLayout(layout);
            setActiveModal('settings');
          }}
          onReset={() => {
            audioRef.current?.playUiTick();
            const fresh = resetHudLayout(isPortrait);
            setHudLayout(fresh);
          }}
          onClose={() => {
            audioRef.current?.playUiTick();
            setActiveModal('settings');
          }}
        />
      )}

      {activeModal === 'control_mode' && (
        <ControlModeModal
          strings={strings}
          language={settings.language}
          controlMode={settings.controlMode}
          onSelect={(mode) => {
            audioRef.current?.playUiTick();
            updateSettings({ controlMode: mode });
          }}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'controls' && (
        <ControlsModal strings={strings} language={settings.language} onClose={handleCloseModal} />
      )}

      {activeModal === 'note' && (
        <NoteReaderModal strings={strings} language={settings.language} onClose={handleCloseModal} />
      )}

      {activeModal === 'code_note' && (
        <CodeNoteModal
          strings={strings}
          language={settings.language}
          note={activeNote}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'keypad' && (
        <KeypadModal
          strings={strings}
          language={settings.language}
          keypad={activeKeypad}
          onSubmit={(code) => engineRef.current?.submitDoorCode(code) ?? false}
          onBeep={() => audioRef.current?.playKeypadBeep()}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'elevator' && (
        <ElevatorPanelModal
          language={settings.language}
          currentFloor={hud.elevatorFloor}
          moving={hud.elevatorMoving}
          onSelectFloor={(idx) => {
            audioRef.current?.playUiTick();
            engineRef.current?.travelElevatorTo(idx);
            setActiveModal('none');
            setPaused(false);
            engineRef.current?.setPaused(false);
          }}
          onClose={handleCloseModal}
        />
      )}

      {screen === 'escaped' && (
        <EscapeVictoryOverlay
          strings={strings}
          language={settings.language}
          seconds={escapeStats.seconds}
          roomsExplored={escapeStats.rooms}
          stats={hud.stats}
          onPlayAgain={() => handleStartNewGame(mpStatus === 'playing')}
          onMainMenu={handleReturnMainMenu}
        />
      )}

      {/* Granny-Style Respawn Blackout Phrase (Exact Death Cause + Day X / 5 before bed awakening!) */}
      {screen === 'caught' && hud.respawnText && (
        <div
          dir={settings.language === 'ar' ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(54,6,6,0.75)_0%,rgba(0,0,0,0.98)_72%)] px-6 text-center pointer-events-none gap-3"
        >
          {hud.deathMessage && (
            <p className="font-display text-xl sm:text-3xl font-bold text-[#ff867c] drop-shadow-[0_0_20px_rgba(200,32,32,0.65)]">
              {hud.deathMessage}
            </p>
          )}
          <p className="font-display text-3xl sm:text-5xl font-bold text-[#f2dedb] tracking-wide">
            {hud.respawnText}
          </p>
          <p className="text-xs sm:text-sm text-[#b99692]">
            {strings.attemptsLeftLabel} {Math.max(0, MAX_SURVIVAL_DAYS - hud.dayCount + 1)} / {MAX_SURVIVAL_DAYS}
          </p>
        </div>
      )}

      {screen === 'caught' && !hud.respawnText && (
        <CaughtOverlay
          strings={strings}
          language={settings.language}
          deathMessage={hud.deathMessage}
          seconds={escapeStats.seconds}
          roomsExplored={escapeStats.rooms}
          stats={hud.stats}
          onRetry={() => handleStartNewGame(mpStatus === 'playing')}
          onMainMenu={handleReturnMainMenu}
        />
      )}
    </div>
  );
}
