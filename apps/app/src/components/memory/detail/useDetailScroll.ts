'use client';

import { useEffect } from 'react';

/** Remembers window scroll for a screen so child routes can return to the same place. */
export function useDetailScroll(key: string) {
  useEffect(() => {
    const storageKey = `memoryos.scroll.${key}`;
    const raw = sessionStorage.getItem(storageKey);
    const y = raw == null ? NaN : Number(raw);
    if (Number.isFinite(y) && y > 0) window.scrollTo(0, y);
    return () => {
      sessionStorage.setItem(storageKey, String(window.scrollY));
    };
  }, [key]);
}
