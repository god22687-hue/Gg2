import React, { useEffect, useState } from 'react';
import { Check, Copy, Crown, LogIn, Mic, MicOff, Play, PlusCircle, User, UserMinus, Users, X } from 'lucide-react';
import { Language } from '../game/types';
import { MAX_MP_PLAYERS, MultiplayerMember } from '../game/multiplayer';
import { DraggableScrollArea } from './DraggableScrollArea';

export type MultiplayerStatus = 'idle' | 'creating' | 'joining' | 'lobby' | 'playing' | 'error';

interface MultiplayerModalProps {
  language: Language;
  status: MultiplayerStatus;
  errorCode: string | null;
  roomCode: string;
  members: MultiplayerMember[];
  selfId: string;
  isHost: boolean;
  defaultPlayerName: string;
  micOn: boolean;
  onToggleMic: () => void;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onKickMember: (memberId: string) => void;
  onStartGame: () => void;
  onLeave: () => void;
  onClose: () => void;
}

const SURVIVOR_LABELS_AR = ['سارة', 'مارك', 'ديفيد', 'دانيال', 'إيميلي'];
const SURVIVOR_LABELS_EN = ['Sarah', 'Mark', 'David', 'Daniel', 'Emily'];

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  language,
  status,
  errorCode,
  roomCode,
  members,
  selfId,
  isHost,
  defaultPlayerName,
  micOn,
  onToggleMic,
  onCreateRoom,
  onJoinRoom,
  onKickMember,
  onStartGame,
  onLeave,
  onClose,
}) => {
  const isAr = language === 'ar';
  const [tab, setTab] = useState<'host' | 'join'>('host');
  const [joinCode, setJoinCode] = useState('');
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (defaultPlayerName && !playerName) {
      setPlayerName(defaultPlayerName);
    }
  }, [defaultPlayerName, playerName]);

  const errorText = (code: string | null) => {
    if (!code) return null;
    if (isAr) {
      if (code === 'invalid_code') return 'أدخل كود غرفة صحيحًا مكوّنًا من 3 أرقام.';
      if (code === 'not_found') return 'تعذّر العثور على الغرفة. تأكد من الكود وأن المضيف متصل.';
      if (code === 'room_full') return 'الغرفة ممتلئة (الحد الأقصى 5 لاعبين).';
      if (code === 'host_left') return 'غادر المضيف الغرفة.';
      if (code === 'kicked') return 'تمت إزالتك من الغرفة بواسطة المضيف.';
      if (code === 'network_timeout') return 'انقطع الاتصال لمدة دقيقة — تم إخراجك للقائمة.';
      if (code === 'code_busy') return 'تعذّر حجز كود الغرفة، حاول مرة أخرى.';
      return 'حدث خطأ في الاتصال بالشبكة السحابية.';
    }
    if (code === 'invalid_code') return 'Enter a valid 3-digit room code.';
    if (code === 'not_found') return 'Room not found. Check the code and ensure host is online.';
    if (code === 'room_full') return 'Room is full (max 5 players).';
    if (code === 'host_left') return 'The host left the room.';
    if (code === 'kicked') return 'You were removed from the room by the host.';
    if (code === 'network_timeout') return 'Disconnected for 1 min — returned to menu.';
    if (code === 'code_busy') return 'Room code unavailable, try again.';
    return 'Network connection error.';
  };

  const handleCopy = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const inLobby = status === 'lobby' && roomCode.length === 3;
  const isBusy = status === 'creating' || status === 'joining';
  const effectiveName = (playerName.trim() || defaultPlayerName.trim()).slice(0, 14);

  // Build 5 PUBG-style squad slots (filled or waiting)
  const squadSlots = Array.from({ length: MAX_MP_PLAYERS }, (_, idx) => {
    const slotNum = idx + 1;
    return members.find((m) => m.slot === slotNum) ?? null;
  });

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(0,0,0,0.9)] px-3 py-2"
      onClick={onClose}
    >
      <DraggableScrollArea
        dir={isAr ? 'rtl' : 'ltr'}
        maxHeightClassName="max-h-[85dvh]"
        className={`w-full ${inLobby ? 'max-w-2xl' : 'max-w-md'} rounded border border-[rgba(156,214,196,0.28)] bg-[#0b1213] shadow-2xl`}
        contentClassName="p-3.5 sm:p-5 [@media(max-height:460px)]:p-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[rgba(182,200,194,0.14)]">
          <div className="flex items-center gap-2 text-[#e8f4f0]">
            <Users className="w-5 h-5 text-[#6ad4ba]" />
            <h2 className="text-base sm:text-lg font-bold">
              {inLobby
                ? isAr
                  ? 'ردهة الفريق (Squad Lobby)'
                  : 'Squad Lobby'
                : isAr
                  ? 'لعب جماعي (2 - 5 لاعبين)'
                  : 'Multiplayer (2 - 5 Players)'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {inLobby && (
              <button
                type="button"
                onClick={onToggleMic}
                className={`h-8 px-2.5 rounded border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  micOn
                    ? 'border-[rgba(126,240,206,0.7)] bg-[rgba(22,72,58,0.72)] text-[#eafff8]'
                    : 'border-[rgba(182,200,194,0.24)] bg-[#0a1112] text-[#9fb2ac] hover:text-white'
                }`}
                aria-label={isAr ? 'المايك' : 'Mic'}
              >
                {micOn ? <Mic className="w-3.5 h-3.5 text-[#7ef0ce]" /> : <MicOff className="w-3.5 h-3.5" />}
                <span>{micOn ? (isAr ? 'المايك مفتوح' : 'Mic ON') : isAr ? 'المايك' : 'Mic'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="w-8 h-8 rounded flex items-center justify-center text-[#9fb2ac] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PUBG-Style Squad Lobby View */}
        {inLobby ? (
          <div className="mt-3.5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[rgba(106,212,186,0.34)] bg-[#071011] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#9cbab2]">{isAr ? 'كود الغرفة:' : 'Room Code:'}</span>
                <span className="font-mono-num text-2xl sm:text-3xl font-bold tracking-[0.22em] text-[#eefaf6]">
                  {roomCode}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-xs font-bold text-[#7ef0ce]">
                  {members.length}/{MAX_MP_PLAYERS}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded border border-[rgba(156,214,196,0.34)] bg-[#142422] hover:bg-[#1b302d] text-xs font-semibold text-[#dff2ec] flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#7ef0c2]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              </div>
            </div>

            {/* 5 Character Squad Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {squadSlots.map((m, idx) => {
                const slotNum = idx + 1;
                const charLabel = isAr ? SURVIVOR_LABELS_AR[idx] : SURVIVOR_LABELS_EN[idx];
                if (!m) {
                  return (
                    <div
                      key={`empty_${slotNum}`}
                      className="rounded-lg border border-dashed border-[rgba(182,200,194,0.18)] bg-[#070b0c] p-2.5 flex flex-col items-center justify-center min-h-[146px] text-center gap-1.5"
                    >
                      <div className="w-11 h-11 rounded-full border border-[rgba(182,200,194,0.16)] flex items-center justify-center text-[#3d4f4a]">
                        <User className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-medium text-[#546862]">
                        {isAr ? `مكان ${slotNum}` : `Slot ${slotNum}`}
                      </span>
                      <span className="text-[10px] text-[#3d4f4a]">{charLabel}</span>
                    </div>
                  );
                }

                const canKick = isHost && !m.isHost && m.id !== selfId;
                return (
                  <div
                    key={m.id}
                    className="relative rounded-lg border bg-gradient-to-b from-[#111e1f] to-[#070d0e] p-2.5 flex flex-col items-center justify-between min-h-[146px] text-center"
                    style={{ borderColor: `${m.color}88` }}
                  >
                    <div className="w-full flex items-center justify-between text-[10px]">
                      <span className="font-mono-num font-bold" style={{ color: m.color }}>
                        #{m.slot}
                      </span>
                      {m.isHost && <Crown className="w-3.5 h-3.5 text-[#f5c85b]" />}
                    </div>

                    {/* Stylized Survivor Character Pedestal */}
                    <div className="flex flex-col items-center gap-1 my-1">
                      <svg width="46" height="58" viewBox="0 0 46 58" fill="none" aria-hidden="true">
                        <ellipse cx="23" cy="54" rx="14" ry="3.5" fill={m.color} fillOpacity="0.28" />
                        <circle cx="23" cy="14" r="7.5" fill="#d9c6b4" stroke={m.color} strokeWidth="1.6" />
                        <path d="M13 13 C13 6, 33 6, 33 13 C31 10, 15 10, 13 13 Z" fill="#1e2226" />
                        <path d="M13 24 C13 21, 33 21, 33 24 L35 41 L11 41 Z" fill={m.color} fillOpacity="0.82" stroke="#111" strokeWidth="1.2" />
                        <rect x="15" y="40" width="6.5" height="13" rx="2" fill="#1e2529" />
                        <rect x="24.5" y="40" width="6.5" height="13" rx="2" fill="#1e2529" />
                      </svg>
                      <span className="text-xs font-bold text-[#eef6f3] max-w-full truncate px-1">
                        {m.name}
                      </span>
                      <span className="text-[10px] text-[#8ba59e]">
                        {m.id === selfId ? (isAr ? `${charLabel} (أنت)` : `${charLabel} (You)`) : charLabel}
                      </span>
                    </div>

                    {canKick ? (
                      <button
                        type="button"
                        onClick={() => onKickMember(m.id)}
                        className="mt-1 w-full h-7 rounded border border-[rgba(232,96,86,0.52)] bg-[rgba(56,16,16,0.72)] hover:bg-[rgba(88,24,24,0.85)] text-[#ffbdb8] text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <UserMinus className="w-3 h-3 shrink-0" />
                        <span>{isAr ? 'إزالة اللاعب' : 'Remove'}</span>
                      </button>
                    ) : (
                      <span className="mt-1 text-[10px] font-semibold text-[#78928b]">
                        {m.isHost ? (isAr ? 'المضيف' : 'Host') : isAr ? 'جاهز' : 'Ready'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              {isHost ? (
                <button
                  type="button"
                  onClick={onStartGame}
                  className="flex-1 h-11 rounded border border-[rgba(128,232,196,0.62)] bg-[rgba(38,112,92,0.58)] hover:bg-[rgba(48,136,112,0.72)] text-[#f2fff9] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {isAr ? 'بدء اللعب للجميع' : 'Start for Everyone'}
                </button>
              ) : (
                <div className="flex-1 h-11 rounded border border-[rgba(182,200,194,0.18)] bg-[#080e0f] flex items-center justify-center text-xs text-[#b6cac4]">
                  {isAr ? 'بانتظار المضيف لبدء اللعبة...' : 'Waiting for host to start...'}
                </div>
              )}
              <button
                type="button"
                onClick={onLeave}
                className="px-4 h-11 rounded border border-[rgba(220,120,110,0.38)] bg-[#221010] hover:bg-[#311616] text-[#f0cbc6] font-semibold text-xs cursor-pointer"
              >
                {isAr ? 'خروج' : 'Leave'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Mandatory Player Name (pre-filled from entry gate) */}
            <div className="space-y-1">
              <label className="text-xs text-[#aac0b9] block">
                {isAr ? 'اسم اللاعب' : 'Player Name'}
              </label>
              <input
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder={isAr ? 'مثال: أحمد' : 'e.g. Alex'}
                className="w-full h-10 px-3 rounded border border-[rgba(182,200,194,0.2)] bg-[#070b0c] text-sm text-[#eef6f3] placeholder-[#5e726c] outline-none focus:border-[rgba(128,232,196,0.55)]"
              />
            </div>

            {/* Host / Join Tabs */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTab('host')}
                className={`h-10 rounded border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  tab === 'host'
                    ? 'border-[rgba(128,232,196,0.58)] bg-[#142a26] text-[#effff8]'
                    : 'border-[rgba(182,200,194,0.16)] bg-[#080d0e] text-[#94a8a2]'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                {isAr ? 'إنشاء غرفة (Host)' : 'Create Room (Host)'}
              </button>
              <button
                type="button"
                onClick={() => setTab('join')}
                className={`h-10 rounded border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  tab === 'join'
                    ? 'border-[rgba(128,232,196,0.58)] bg-[#142a26] text-[#effff8]'
                    : 'border-[rgba(182,200,194,0.16)] bg-[#080d0e] text-[#94a8a2]'
                }`}
              >
                <LogIn className="w-4 h-4" />
                {isAr ? 'انضمام إلى غرفة' : 'Join Room'}
              </button>
            </div>

            {tab === 'host' ? (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-[#9cb2ab] leading-relaxed">
                  {isAr
                    ? 'ينشئ غرفة أونلاين بكود من 3 أرقام فقط لمشاركة الدخول مع أصدقائك (من 2 إلى 5 لاعبين) عبر PeerJS.'
                    : 'Creates an online room with a 3-digit code so 2–5 players can join via PeerJS.'}
                </p>
                <button
                  type="button"
                  disabled={isBusy || !effectiveName}
                  onClick={() => onCreateRoom(effectiveName)}
                  className="w-full h-11 rounded border border-[rgba(128,232,196,0.58)] bg-[rgba(34,98,82,0.5)] hover:bg-[rgba(44,124,104,0.65)] disabled:opacity-50 text-[#f2fff9] font-bold text-sm cursor-pointer"
                >
                  {isBusy
                    ? isAr
                      ? 'جارٍ إنشاء الغرفة...'
                      : 'Creating room...'
                    : isAr
                      ? 'إنشاء غرفة الآن'
                      : 'Create Room Now'}
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs text-[#aac0b9] block">
                    {isAr ? 'أدخل كود الغرفة (3 أرقام)' : 'Enter 3-Digit Room Code'}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={3}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    placeholder="482"
                    className="w-full h-12 px-3 rounded border border-[rgba(182,200,194,0.24)] bg-[#070b0c] text-center font-mono-num text-2xl font-bold tracking-[0.35em] text-[#eef6f3] placeholder-[#43534e] outline-none focus:border-[rgba(128,232,196,0.62)]"
                  />
                </div>
                <button
                  type="button"
                  disabled={isBusy || joinCode.length !== 3 || !effectiveName}
                  onClick={() => onJoinRoom(joinCode, effectiveName)}
                  className="w-full h-11 rounded border border-[rgba(128,232,196,0.58)] bg-[rgba(34,98,82,0.5)] hover:bg-[rgba(44,124,104,0.65)] disabled:opacity-40 text-[#f2fff9] font-bold text-sm cursor-pointer"
                >
                  {isBusy
                    ? isAr
                      ? 'جارٍ الاتصال...'
                      : 'Connecting...'
                    : isAr
                      ? 'انضمام للغرفة'
                      : 'Join Room'}
                </button>
              </div>
            )}

            {status === 'error' && errorText(errorCode) && (
              <div className="rounded border border-[rgba(232,102,92,0.45)] bg-[rgba(46,14,14,0.75)] px-3 py-2 text-xs text-[#ffbcb6]">
                {errorText(errorCode)}
              </div>
            )}
          </div>
        )}
      </DraggableScrollArea>
    </div>
  );
};
