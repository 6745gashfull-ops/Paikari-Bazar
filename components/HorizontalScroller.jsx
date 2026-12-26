'use client';

import { useRef } from 'react';

/**
 * Reusable horizontal swipe/drag slider wrapper with native touch scroll
 * and desktop mouse click-and-drag support. Prevents accidental link/tab
 * clicks when the user drags horizontally past a small threshold.
 */
export function HorizontalScroller({ className = '', role, ariaLabel, style, children }) {
  const trackRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = trackRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const onPointerMove = (e) => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const el = trackRef.current;
    if (!el) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 5) {
      state.moved = true;
      el.classList.add('is-dragging');
    }
    if (state.moved) {
      el.scrollLeft = state.startScrollLeft - dx;
    }
  };

  const endDrag = () => {
    const state = dragStateRef.current;
    const el = trackRef.current;
    if (el) {
      el.classList.remove('is-dragging');
    }
    state.active = false;
    if (state.moved) {
      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 0);
    }
  };

  const onClickCapture = (e) => {
    if (dragStateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragStateRef.current.moved = false;
    }
  };

  return (
    <div
      ref={trackRef}
      className={`h-slider ${className}`.trim()}
      role={role}
      aria-label={ariaLabel}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={endDrag}
      onClickCapture={onClickCapture}
    >
      {children}
    </div>
  );
}
