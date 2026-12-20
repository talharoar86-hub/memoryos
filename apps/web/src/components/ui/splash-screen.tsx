"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import Image from "next/image";

const SplashContext = createContext<{
  showSplash: () => void;
  hideSplash: () => void;
  splashVisible: boolean;
} | null>(null);

export function SplashProvider({ children }: { children: React.ReactNode }) {
  const [splashVisible, setSplashVisible] = useState(true);

  useEffect(() => {
    if (splashVisible) {
      const timer = setTimeout(() => {
        setSplashVisible(false);
      }, 4100);
      return () => clearTimeout(timer);
    }
  }, [splashVisible]);

  const showSplash = useCallback(() => setSplashVisible(true), []);
  const hideSplash = useCallback(() => setSplashVisible(false), []);

  return (
    <SplashContext.Provider value={{ showSplash, hideSplash, splashVisible }}>
      {children}
    </SplashContext.Provider>
  );
}

export function useSplash() {
  const ctx = useContext(SplashContext);
  if (!ctx) throw new Error("useSplash must be used within SplashProvider");
  return ctx;
}

export function SplashScreen() {
  const { splashVisible } = useSplash();

  if (!splashVisible) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white splash-fade-out">
      <div className="flex items-center gap-0">
        <div className="splash-logo-appear">
          <Image
            src="/assets/images/logo-sm.png"
            alt="MemoryOS"
            width={60}
            height={40}
            priority
          />
        </div>
        <span className="typing-text text-3xl font-bold text-ink">
          emory<span className="text-primary-accent">OS</span>
        </span>
      </div>
    </div>
  );
}
