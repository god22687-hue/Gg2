import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  ClipboardCheck,
  Copy,
  Eye,
  LogOut,
  MapPin,
  Navigation,
  Play,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  CctvCameraPlacement,
  DevCameraKeyframe,
  DevDirectorCameraReadout,
  DevFlySpeed,
  DevTeleportId,
  Language,
} from '../game/types';
import { DraggableScrollArea } from './DraggableScrollArea';

interface DevDirectorStudioProps {
  language: Language;
  onMoveInput: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onVerticalInput: (v: number) => void;
  onSpeedChange: (speed: DevFlySpeed) => void;
  onTeleport: (spot: DevTeleportId) => void;
  onPlaceCctv: (slot: 0 | 1 | 2 | 3) => CctvCameraPlacement;
  getCctvPlacements: () => (CctvCameraPlacement | null)[];
  getCameraReadout: () => DevDirectorCameraReadout;
  onStartPreview: (keyframes: DevCameraKeyframe[], onEnd: () => void) => boolean;
  onStopPreview: () => void;
  onExit: () => void;
}

const TELEPORT_SPOTS: { id: DevTeleportId; ar: string; en: string }[] = [
  { id: 'exterior', ar: 'خارج المستشفى', en: 'Hospital Exterior' },
  { id: 'f1_entrance', ar: 'مدخل الطابق الأول', en: 'F1 Entrance' },
  { id: 'f3_corridor', ar: 'ممر الطابق الثالث', en: 'F3 Corridor' },
  { id: 'room_406', ar: 'غرفة المراقبة 406', en: 'CCTV Room 406' },
  { id: 'basement', ar: 'قبو مواقف السيارات', en: 'Basement Parking' },
  { id: 'rooftop', ar: 'ساحة السطح', en: 'Rooftop Arena' },
  { id: 'courtyard', ar: 'الحوش (السياج والشجرة)', en: 'Courtyard (Fence & Tree)' },
];

const CCTV_BUTTONS: { slot: 0 | 1 | 2 | 3; ar: string; en: string }[] = [
  { slot: 0, ar: 'ثبّت كاميرا 1 هنا (الطابق 3)', en: 'Set CAM 1 Here (Floor 3)' },
  { slot: 1, ar: 'ثبّت كاميرا 2 هنا (السطح)', en: 'Set CAM 2 Here (Rooftop)' },
  { slot: 2, ar: 'ثبّت كاميرا 3 هنا (المواقف)', en: 'Set CAM 3 Here (Basement)' },
  { slot: 3, ar: 'ثبّت كاميرا 4 هنا (الحوش)', en: 'Set CAM 4 Here (Courtyard)' },
];

const KEYFRAMES_STORAGE_KEY = 'lastward_dev_keyframes_v1';

function loadKeyframes(): DevCameraKeyframe[] {
  try {
    const raw = window.localStorage.getItem(KEYFRAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DevCameraKeyframe[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const DevDirectorStudio: React.FC<DevDirectorStudioProps> = ({
  language,
  onMoveInput,
  onLookDelta,
  onVerticalInput,
  onSpeedChange,
  onTeleport,
  onPlaceCctv,
  getCctvPlacements,
  getCameraReadout,
  onStartPreview,
  onStopPreview,
  onExit,
}) => {
  const isAr = language === 'ar';
  const [speed, setSpeed] = useState<DevFlySpeed>('normal');
  const [cleanMode, setCleanMode] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [shotDuration, setShotDuration] = useState(3.0);
  const [keyframes, setKeyframes] = useState<DevCameraKeyframe[]>(loadKeyframes);
  const [cctvList, setCctvList] = useState<(CctvCameraPlacement | null)[]>(() => getCctvPlacements());
  const [readout, setReadout] = useState<DevDirectorCameraReadout>(() => getCameraReadout());
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  const lookRef = useRef<{ active: boolean; pointerId: number; lastX: number; lastY: number }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  });
  const joyRef = useRef<{ active: boolean; pointerId: number; cx: number; cy: number }>({
    active: false,
    pointerId: -1,
    cx: 0,
    cy: 0,
  });
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      const r = getCameraReadout();
      setReadout(r);
      if (!r.previewActive && previewPlaying) {
        setPreviewPlaying(false);
      }
    }, 120);
    return () => {
      window.clearInterval(id);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      onMoveInput(0, 0);
      onVerticalInput(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewPlaying]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KEYFRAMES_STORAGE_KEY, JSON.stringify(keyframes));
    } catch {
      // ignore storage errors
    }
  }, [keyframes]);

  const handleSpeed = (s: DevFlySpeed) => {
    setSpeed(s);
    onSpeedChange(s);
  };

  // === Touch Look Handlers (360° Free-Cam Drag) ===
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    lookRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookRef.current.active || lookRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - lookRef.current.lastX;
    const dy = e.clientY - lookRef.current.lastY;
    lookRef.current.lastX = e.clientX;
    lookRef.current.lastY = e.clientY;
    onLookDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookRef.current.pointerId !== e.pointerId) return;
    lookRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // === Left Virtual Joystick (No-Clip Horizontal Flight) ===
  const JOY_RADIUS = 40;
  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyRef.current.cx;
    const dy = clientY - joyRef.current.cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setJoyKnob({ x: kx, y: ky });
    onMoveInput(kx / JOY_RADIUS, ky / JOY_RADIUS);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    joyRef.current = {
      active: true,
      pointerId: e.pointerId,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyRef.current.active || joyRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyRef.current.pointerId !== e.pointerId) return;
    joyRef.current.active = false;
    setJoyKnob({ x: 0, y: 0 });
    onMoveInput(0, 0);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // === CCTV Camera Placement ===
  const handlePlaceCctv = (slot: 0 | 1 | 2 | 3) => {
    const placed = onPlaceCctv(slot);
    setCctvList(getCctvPlacements());
    showToast(
      isAr
        ? `تم تثبيت ${placed.labelAr} وتحديث شاشة 406 (${placed.x}, ${placed.y}, ${placed.z})`
        : `${placed.labelEn} locked to 406 (${placed.x}, ${placed.y}, ${placed.z})`,
    );
  };

  // === Keyframe Recorder ===
  const handleCaptureKeyframe = () => {
    const cam = getCameraReadout();
    const kf: DevCameraKeyframe = {
      id: `kf_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      x: cam.x,
      y: cam.y,
      z: cam.z,
      yaw: cam.yaw,
      pitch: cam.pitch,
      targetX: cam.targetX,
      targetY: cam.targetY,
      targetZ: cam.targetZ,
      duration: Math.max(0.5, Number(shotDuration.toFixed(1))),
    };
    setKeyframes((prev) => [...prev, kf]);
    showToast(
      isAr
        ? `تم التقاط اللقطة #${keyframes.length + 1} (${kf.duration}ث)`
        : `Captured shot #${keyframes.length + 1} (${kf.duration}s)`,
    );
  };

  const handleTogglePreview = () => {
    if (previewPlaying) {
      onStopPreview();
      setPreviewPlaying(false);
      return;
    }
    if (keyframes.length < 2) {
      showToast(isAr ? 'التقط لقطتين على الأقل لتشغيل الحركة' : 'Capture at least 2 shots to preview');
      return;
    }
    const ok = onStartPreview(keyframes, () => {
      setPreviewPlaying(false);
    });
    if (ok) {
      setPreviewPlaying(true);
      setPanelOpen(false);
    }
  };

  const handleCopyAllCoords = async () => {
    const latestCctv = getCctvPlacements();
    const lines: string[] = [
      '=== THE LAST WARD // DEV DIRECTOR EXPORT ===',
      `Generated: ${new Date().toISOString()}`,
      '',
      '--- ROOM 406 CCTV CAMERAS (4 SLOTS) ---',
    ];
    for (let i = 0; i < 4; i++) {
      const c = latestCctv[i];
      if (c) {
        lines.push(
          `CAM_${i + 1} (${c.labelEn}): pos=(${c.x}, ${c.y}, ${c.z}) | rot=(yaw:${c.yaw}, pitch:${c.pitch}) | target=(${c.targetX}, ${c.targetY}, ${c.targetZ})`,
        );
      } else {
        lines.push(`CAM_${i + 1}: [NOT PLACED YET]`);
      }
    }
    lines.push('');
    lines.push(`--- CINEMATIC KEYFRAMES (${keyframes.length}) ---`);
    keyframes.forEach((k, idx) => {
      lines.push(
        `SHOT_${idx + 1} (${k.duration}s): pos=(${k.x}, ${k.y}, ${k.z}) | rot=(yaw:${k.yaw}, pitch:${k.pitch}) | target=(${k.targetX}, ${k.targetY}, ${k.targetZ})`,
      );
    });
    lines.push('');
    lines.push('--- JSON EXPORT ---');
    lines.push(JSON.stringify({ cctv: latestCctv, keyframes }, null, 2));

    const text = lines.join('\n');
    let success = false;
    try {
      await navigator.clipboard.writeText(text);
      success = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        success = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        success = false;
      }
    }
    if (success) {
      setCopied(true);
      showToast(isAr ? 'تم نسخ جميع إحداثيات الكاميرات والمشاهد!' : 'All camera & shot coordinates copied!');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      showToast(isAr ? 'تعذر النسخ التلقائي — تحقق من صلاحية الحافظة' : 'Clipboard copy unavailable');
    }
  };

  // === CLEAN PHOTO MODE (100% Pure 3D Screenshot Canvas!) ===
  if (cleanMode) {
    return (
      <div className="fixed inset-0 z-40 pointer-events-none">
        {/* Invisible drag-look remains active? Keep pure touch zones in top corners to restore HUD */}
        <button
          type="button"
          aria-label={isAr ? 'إظهار الواجهة' : 'Restore UI'}
          onClick={() => setCleanMode(false)}
          className="fixed top-0 left-0 w-24 h-24 pointer-events-auto opacity-0 cursor-pointer"
        />
        <button
          type="button"
          aria-label={isAr ? 'إظهار الواجهة' : 'Restore UI'}
          onClick={() => setCleanMode(false)}
          className="fixed top-0 right-0 w-24 h-24 pointer-events-auto opacity-0 cursor-pointer"
        />
      </div>
    );
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden">
      {/* Full-viewport Touch/Mouse 360° Look Layer */}
      <div
        data-allow-touch="true"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="fixed inset-0 pointer-events-auto touch-none"
        style={{ zIndex: 1 }}
      />

      {/* Top Studio Bar (Gold & Black Director Theme) */}
      <div
        dir="ltr"
        className="fixed top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
        style={{ zIndex: 20 }}
      >
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="px-2.5 py-1.5 rounded border border-[#f5c84c]/80 bg-[#0b0905]/92 text-[#fde68a] text-[11px] sm:text-xs font-bold flex items-center gap-1.5 shadow-lg">
            <Clapperboard className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            <span>{isAr ? 'وضع المطوّر والمخرج' : 'DEV DIRECTOR'}</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded border border-[#f5c84c]/35 bg-[#090805]/85 font-mono-num text-[10px] text-[#fef3c7]">
            <span>X:{readout.x.toFixed(1)}</span>
            <span>Y:{readout.y.toFixed(1)}</span>
            <span>Z:{readout.z.toFixed(1)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setCleanMode(true)}
            className="h-9 px-2.5 rounded border border-[#f5c84c]/65 bg-[#0b0905]/90 hover:bg-[#1f1808] text-[#fde68a] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{isAr ? 'إخفاء الواجهة' : 'Hide HUD'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            className={`h-9 px-2.5 rounded border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              panelOpen
                ? 'border-[#facc15] bg-[#2a1f06]/95 text-[#fef08a]'
                : 'border-[#f5c84c]/45 bg-[#0b0905]/90 text-[#e8d9a8]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'أدوات المخرج' : 'Studio Tools'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onStopPreview();
              onExit();
            }}
            className="h-9 px-2.5 rounded border border-red-400/55 bg-[#200909]/92 hover:bg-[#361010] text-red-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isAr ? 'خروج' : 'Exit'}</span>
          </button>
        </div>
      </div>

      {/* Transient Studio Toast */}
      {toast && (
        <div
          className="fixed top-14 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded border border-[#facc15]/80 bg-[#120d03]/95 text-[#fef08a] text-xs font-bold shadow-xl pointer-events-none whitespace-nowrap max-w-[92vw] truncate"
          style={{ zIndex: 35 }}
        >
          {toast}
        </div>
      )}

      {/* Left Virtual Joystick (No-Clip Horizontal Flight) */}
      <div
        dir="ltr"
        data-allow-touch="true"
        data-hud-drag="true"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="fixed bottom-5 left-4 w-28 h-28 rounded-full border-2 border-[#f5c84c]/55 bg-[#0a0804]/55 flex items-center justify-center pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
        style={{ zIndex: 20 }}
      >
        <div
          className="w-11 h-11 rounded-full border-2 border-[#fde047] bg-[#f5c84c]/30 shadow-lg pointer-events-none"
          style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
        />
      </div>

      {/* Right Side Vertical Flight (▲ / ▼) & Speed Switcher (Slow / Normal / Fast) */}
      <div
        dir="ltr"
        className="fixed bottom-5 right-4 flex flex-col items-end gap-2 pointer-events-auto"
        style={{ zIndex: 20 }}
      >
        <div className="flex items-center gap-1 p-1 rounded border border-[#f5c84c]/45 bg-[#0b0905]/85">
          {(
            [
              ['slow', isAr ? 'بطيء' : 'Slow'],
              ['normal', isAr ? 'عادي' : 'Normal'],
              ['fast', isAr ? 'سريع' : 'Fast'],
            ] as [DevFlySpeed, string][]
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => handleSpeed(val)}
              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                speed === val
                  ? 'bg-[#facc15] text-[#120d02]'
                  : 'text-[#e5d5a3] hover:bg-[#1e1706]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-allow-touch="true"
            onPointerDown={(e) => {
              e.stopPropagation();
              onVerticalInput(1);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onVerticalInput(0);
            }}
            onPointerLeave={() => onVerticalInput(0)}
            onPointerCancel={() => onVerticalInput(0)}
            className="w-16 h-12 rounded-lg border-2 border-[#f5c84c]/70 bg-[#0b0905]/65 active:bg-[#facc15]/35 text-[#fef08a] font-bold text-xs flex flex-col items-center justify-center touch-none cursor-pointer"
          >
            <ChevronUp className="w-5 h-5 leading-none" />
            <span className="text-[9px] leading-none">{isAr ? 'صعود' : 'UP'}</span>
          </button>

          <button
            type="button"
            data-allow-touch="true"
            onPointerDown={(e) => {
              e.stopPropagation();
              onVerticalInput(-1);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onVerticalInput(0);
            }}
            onPointerLeave={() => onVerticalInput(0)}
            onPointerCancel={() => onVerticalInput(0)}
            className="w-16 h-12 rounded-lg border-2 border-[#f5c84c]/70 bg-[#0b0905]/65 active:bg-[#facc15]/35 text-[#fef08a] font-bold text-xs flex flex-col items-center justify-center touch-none cursor-pointer"
          >
            <ChevronDown className="w-5 h-5 leading-none" />
            <span className="text-[9px] leading-none">{isAr ? 'نزول' : 'DOWN'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Gold & Black Director Tools Drawer */}
      {panelOpen && (
        <div
          className="fixed top-14 right-2.5 w-[290px] sm:w-[320px] pointer-events-auto"
          style={{ zIndex: 25 }}
        >
          <DraggableScrollArea
            dir={isAr ? 'rtl' : 'ltr'}
            maxHeightClassName="max-h-[68dvh]"
            className="w-full rounded-xl border border-[#f5c84c]/65 bg-[#090703]/92 shadow-2xl"
            contentClassName="p-3 space-y-3"
          >
          <div className="flex items-center justify-between pb-1.5 border-b border-[#f5c84c]/25">
            <span className="text-xs font-bold text-[#fde68a] flex items-center gap-1.5">
              <Clapperboard className="w-3.5 h-3.5 text-[#facc15]" />
              {isAr ? 'استوديو المخرج والفيزياء الحرة' : 'Director Free-Cam Studio'}
            </span>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="w-6 h-6 rounded flex items-center justify-center text-[#d8c896] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Coordinate Readout */}
          <div className="sm:hidden flex items-center justify-between px-2 py-1 rounded bg-[#141005] border border-[#f5c84c]/25 font-mono-num text-[10px] text-[#fef3c7]">
            <span>X: {readout.x.toFixed(1)}</span>
            <span>Y: {readout.y.toFixed(1)}</span>
            <span>Z: {readout.z.toFixed(1)}</span>
          </div>

          {/* 1. Quick Teleport Menu */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-[#facc15] flex items-center gap-1">
              <Navigation className="w-3 h-3" />
              {isAr ? 'الانتقال الفوري (Quick Teleport)' : 'Quick Teleport'}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {TELEPORT_SPOTS.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => {
                    onTeleport(spot.id);
                    showToast(isAr ? `تم الانتقال: ${spot.ar}` : `Teleported: ${spot.en}`);
                  }}
                  className="px-2 py-1.5 rounded border border-[#f5c84c]/30 bg-[#141006] hover:bg-[#241b08] text-[10px] font-semibold text-[#fef3c7] text-start truncate cursor-pointer"
                >
                  {isAr ? spot.ar : spot.en}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Interactive Room 406 CCTV Camera Placer (4 Slots) */}
          <div className="space-y-1.5 pt-2 border-t border-[#f5c84c]/20">
            <span className="text-[11px] font-bold text-[#facc15] flex items-center gap-1">
              <Camera className="w-3 h-3" />
              {isAr ? 'تثبيت كاميرات المراقبة (غرفة 406)' : 'Room 406 CCTV Placers'}
            </span>
            <div className="space-y-1.5">
              {CCTV_BUTTONS.map((btn) => {
                const saved = cctvList[btn.slot];
                return (
                  <button
                    key={btn.slot}
                    type="button"
                    onClick={() => handlePlaceCctv(btn.slot)}
                    className={`w-full px-2.5 py-2 rounded border text-[10px] font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      saved
                        ? 'border-emerald-400/60 bg-[#0b1f17] hover:bg-[#103023] text-emerald-100'
                        : 'border-[#f5c84c]/40 bg-[#161206] hover:bg-[#261d09] text-[#fef08a]'
                    }`}
                  >
                    <span className="truncate">{isAr ? btn.ar : btn.en}</span>
                    {saved && (
                      <span className="font-mono-num text-[9px] text-emerald-300 shrink-0">
                        {saved.x.toFixed(0)},{saved.y.toFixed(0)},{saved.z.toFixed(0)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Cinematic Camera Keyframe Recorder */}
          <div className="space-y-2 pt-2 border-t border-[#f5c84c]/20">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#facc15] flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {isAr ? `مسجل اللقطات (${keyframes.length})` : `Keyframe Recorder (${keyframes.length})`}
              </span>
              <div className="flex items-center gap-1 text-[10px] text-[#e5d5a3]">
                <span>{isAr ? 'المدة:' : 'Dur:'}</span>
                <input
                  type="number"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={shotDuration}
                  onChange={(e) => setShotDuration(Math.max(0.5, Math.min(20, Number(e.target.value) || 3)))}
                  className="w-12 h-6 px-1 rounded border border-[#f5c84c]/40 bg-[#060502] text-center font-mono-num text-[#fef08a] outline-none"
                />
                <span>{isAr ? 'ث' : 's'}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleCaptureKeyframe}
                className="h-9 rounded border border-[#facc15] bg-[#2a1f05] hover:bg-[#3d2d07] text-[#fef08a] text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{isAr ? 'التقط زاوية/لقطة' : 'Capture Shot'}</span>
              </button>
              <button
                type="button"
                onClick={handleTogglePreview}
                className={`h-9 rounded border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                  previewPlaying
                    ? 'border-red-400 bg-red-950/80 text-red-100'
                    : 'border-emerald-400/70 bg-emerald-950/75 hover:bg-emerald-900/80 text-emerald-100'
                }`}
              >
                {previewPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {previewPlaying
                    ? isAr ? 'إيقاف المعاينة' : 'Stop'
                    : isAr ? 'تشغيل ومعاينة' : 'Play Preview'}
                </span>
              </button>
            </div>

            {keyframes.length > 0 && (
              <div className="space-y-1 max-h-32 overflow-y-auto modal-scroll pe-0.5">
                {keyframes.map((kf, idx) => (
                  <div
                    key={kf.id}
                    className="flex items-center justify-between gap-1 px-2 py-1 rounded border border-[#f5c84c]/25 bg-[#120e04] text-[9px] text-[#f5e7be]"
                  >
                    <span className="font-mono-num truncate">
                      #{idx + 1} ({kf.x.toFixed(1)},{kf.y.toFixed(1)},{kf.z.toFixed(1)})
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setKeyframes((prev) =>
                            prev.map((item) =>
                              item.id === kf.id ? { ...item, duration: Math.max(0.5, item.duration - 0.5) } : item,
                            ),
                          )
                        }
                        className="w-4 h-4 rounded bg-[#2a2007] text-[#fde68a] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="font-mono-num w-6 text-center">{kf.duration.toFixed(1)}s</span>
                      <button
                        type="button"
                        onClick={() =>
                          setKeyframes((prev) =>
                            prev.map((item) =>
                              item.id === kf.id ? { ...item, duration: Math.min(20, item.duration + 0.5) } : item,
                            ),
                          )
                        }
                        className="w-4 h-4 rounded bg-[#2a2007] text-[#fde68a] cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => setKeyframes((prev) => prev.filter((item) => item.id !== kf.id))}
                        className="w-4 h-4 rounded flex items-center justify-center text-red-300 hover:text-red-200 cursor-pointer"
                        aria-label="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleCopyAllCoords}
              className="w-full h-9 rounded border border-[#f5c84c]/75 bg-gradient-to-r from-[#291e04] via-[#3c2b06] to-[#291e04] hover:brightness-110 text-[#fef08a] text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <ClipboardCheck className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {isAr ? 'نسخ إحداثيات الكاميرات والمشاهد' : 'Copy All Camera & Shot Coords'}
              </span>
            </button>
          </div>
        </DraggableScrollArea>
        </div>
      )}
    </div>
  );
};
