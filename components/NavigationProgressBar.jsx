'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export function NavigationProgressBar() {
  const pathname = usePathname();
  const [state, setState] = useState({ visible: false, progress: 0 });
  const activeRef = useRef(false);
  const trickleRef = useRef(null);
  const hideRef = useRef(null);
  const safetyRef = useRef(null);
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    function clearTimers() {
      if (trickleRef.current) {
        window.clearInterval(trickleRef.current);
        trickleRef.current = null;
      }
      if (hideRef.current) {
        window.clearTimeout(hideRef.current);
        hideRef.current = null;
      }
      if (safetyRef.current) {
        window.clearTimeout(safetyRef.current);
        safetyRef.current = null;
      }
    }

    function finish() {
      if (!activeRef.current) return;
      activeRef.current = false;
      clearTimers();
      setState({ visible: true, progress: 100 });
      hideRef.current = window.setTimeout(() => {
        setState({ visible: false, progress: 0 });
      }, 240);
    }

    function start() {
      clearTimers();
      activeRef.current = true;
      setState({ visible: true, progress: 18 });

      trickleRef.current = window.setInterval(() => {
        setState((prev) => {
          if (!prev.visible || prev.progress >= 90) return prev;
          const remaining = 90 - prev.progress;
          const step = Math.max(1.5, remaining * 0.22);
          return { visible: true, progress: Math.min(90, prev.progress + step) };
        });
      }, 180);

      // Safety fallback so bar can never stay stuck if a navigation is cancelled
      safetyRef.current = window.setTimeout(finish, 10000);
    }

    function handleClick(event) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = event.target?.closest?.('a[href]');
      if (!anchor) return;
      if (anchor.hasAttribute('download')) return;

      const targetAttr = anchor.getAttribute('target');
      if (targetAttr && targetAttr !== '_self') return;

      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:')
      ) {
        return;
      }

      let nextUrl;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) return;
      if (nextUrl.pathname === window.location.pathname) return;

      const usesBrandLoader =
        nextUrl.pathname === '/checkout' ||
        nextUrl.pathname === '/track-order' ||
        nextUrl.pathname === '/referral-check' ||
        nextUrl.pathname === '/offers-guide' ||
        nextUrl.pathname === '/privacy-policy' ||
        nextUrl.pathname === '/admin' ||
        nextUrl.pathname.startsWith('/admin/');
      if (usesBrandLoader) return;

      start();
    }

    document.addEventListener('click', handleClick, true);
    window.addEventListener('pagehide', finish);

    return () => {
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('pagehide', finish);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    if (!activeRef.current) return;
    activeRef.current = false;

    if (trickleRef.current) {
      window.clearInterval(trickleRef.current);
      trickleRef.current = null;
    }
    if (safetyRef.current) {
      window.clearTimeout(safetyRef.current);
      safetyRef.current = null;
    }

    const doneTimer = window.setTimeout(() => {
      setState({ visible: true, progress: 100 });
      hideRef.current = window.setTimeout(() => {
        setState({ visible: false, progress: 0 });
      }, 240);
    }, 0);

    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [pathname]);

  return (
    <div
      className={`nav-progress-track ${state.visible ? 'is-visible' : ''}`}
      aria-hidden="true"
    >
      <div
        className="nav-progress-fill"
        style={{ width: `${state.progress}%` }}
      />
    </div>
  );
}
