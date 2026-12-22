'use client';

import { useEffect } from 'react';

export function PageTitleSync({ title }) {
  useEffect(() => {
    if (!title) return undefined;
    const nextTitle = String(title);
    document.title = nextTitle;
    const timer = window.setTimeout(() => {
      if (document.title !== nextTitle) {
        document.title = nextTitle;
      }
    }, 40);
    return () => window.clearTimeout(timer);
  }, [title]);

  return null;
}
