import React, { useCallback, useEffect, useRef, useState } from 'react';

interface DraggableScrollAreaProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  dir?: 'rtl' | 'ltr';
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  maxHeightClassName?: string;
}

/**
 * Scrollable container with a thick 26px square-cornered vertical scrollbar thumb
 * supporting continuous finger drag-to-scroll via Pointer Events + setPointerCapture,
 * alongside direct touch pan-y scrolling inside the list itself.
 */
export const DraggableScrollArea: React.FC<DraggableScrollAreaProps> = ({
  children,
  className = '',
  contentClassName = '',
  dir = 'rtl',
  onClick,
  maxHeightClassName = 'max-h-[85dvh]',
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    startScrollTop: number;
  }>({ active: false, pointerId: -1, startY: 0, startScrollTop: 0 });

  const [thumb, setThumb] = useState<{ topPct: number; heightPct: number; scrollable: boolean }>({
    topPct: 0,
    heightPct: 100,
    scrollable: false,
  });

  const syncThumb = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const maxScroll = Math.max(0, scrollHeight - clientHeight);
    if (maxScroll <= 2) {
      setThumb({ topPct: 0, heightPct: 100, scrollable: false });
      return;
    }
    const heightPct = Math.max(14, (clientHeight / scrollHeight) * 100);
    const availPct = 100 - heightPct;
    const topPct = (scrollTop / maxScroll) * availPct;
    setThumb({ topPct, heightPct, scrollable: true });
  }, []);

  useEffect(() => {
    syncThumb();
    const el = scrollRef.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncThumb) : null;
    if (ro) {
      ro.observe(el);
      if (el.firstElementChild) ro.observe(el.firstElementChild);
    }
    window.addEventListener('resize', syncThumb);
    const t = window.setTimeout(syncThumb, 120);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncThumb);
      window.clearTimeout(t);
    };
  }, [syncThumb, children]);

  const applyThumbPointerY = (clientY: number, relativeToStart: boolean) => {
    const el = scrollRef.current;
    const track = trackRef.current;
    if (!el || !track) return;
    const rect = track.getBoundingClientRect();
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 0 || rect.height <= 0) return;

    const thumbHeightPx = (thumb.heightPct / 100) * rect.height;
    const usableTrack = Math.max(1, rect.height - thumbHeightPx);

    if (relativeToStart) {
      const deltaY = clientY - dragStateRef.current.startY;
      const ratio = deltaY / usableTrack;
      el.scrollTop = Math.max(0, Math.min(maxScroll, dragStateRef.current.startScrollTop + ratio * maxScroll));
    } else {
      const localY = clientY - rect.top - thumbHeightPx * 0.5;
      const ratio = Math.max(0, Math.min(1, localY / usableTrack));
      el.scrollTop = ratio * maxScroll;
    }
    syncThumb();
  };

  const handleThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startScrollTop: el.scrollTop,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture denial
    }
  };

  const handleThumbPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || dragStateRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    applyThumbPointerY(e.clientY, true);
  };

  const handleThumbPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || dragStateRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragStateRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    applyThumbPointerY(e.clientY, false);
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startScrollTop: el.scrollTop,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div
      dir={dir}
      onClick={onClick}
      className={`relative flex items-stretch overflow-hidden ${maxHeightClassName} ${className}`}
    >
      <div
        ref={scrollRef}
        onScroll={syncThumb}
        data-allow-touch="true"
        className={`modal-scroll modal-scroll-hide-native flex-1 min-w-0 overflow-y-auto ${contentClassName}`}
        style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
      >
        {children}
      </div>

      {/* Custom 26px-wide draggable square vertical scrollbar track */}
      {thumb.scrollable && (
        <div
          ref={trackRef}
          data-allow-touch="true"
          data-hud-drag="true"
          onPointerDown={handleTrackPointerDown}
          onPointerMove={handleThumbPointerMove}
          onPointerUp={handleThumbPointerUp}
          onPointerCancel={handleThumbPointerUp}
          className="relative shrink-0 bg-[rgba(10,18,18,0.95)] border-s border-[rgba(164,214,198,0.28)] select-none cursor-grab active:cursor-grabbing"
          style={{ width: '26px', touchAction: 'none' }}
          aria-hidden="true"
        >
          <div
            data-allow-touch="true"
            data-hud-drag="true"
            onPointerDown={handleThumbPointerDown}
            onPointerMove={handleThumbPointerMove}
            onPointerUp={handleThumbPointerUp}
            onPointerCancel={handleThumbPointerUp}
            className="absolute inset-x-[2px] bg-[rgba(136,216,194,0.88)] hover:bg-[rgba(176,242,224,0.96)] active:bg-[#b8ffe9] border border-[rgba(232,255,248,0.65)] shadow-md flex flex-col items-center justify-center gap-1"
            style={{
              top: `${thumb.topPct}%`,
              height: `${thumb.heightPct}%`,
              borderRadius: '2px',
              touchAction: 'none',
            }}
          >
            <span className="w-3.5 h-[2px] bg-[#0a1414]/80 block" />
            <span className="w-3.5 h-[2px] bg-[#0a1414]/80 block" />
            <span className="w-3.5 h-[2px] bg-[#0a1414]/80 block" />
          </div>
        </div>
      )}
    </div>
  );
};
