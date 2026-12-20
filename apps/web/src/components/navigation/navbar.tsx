"use client";

import * as React from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useSplash } from "@/components/ui/splash-screen";

const navLinks = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

export function Navbar() {
  const [isOpen, setIsOpen] = React.useState(false);
  const pathname = usePathname();
  const { scrollY } = useScroll();
  const { showSplash } = useSplash();

  const backgroundColor = useTransform(
    scrollY,
    [0, 100],
    ["rgba(255, 249, 247, 0.75)", "rgba(255, 255, 255, 0.92)"]
  );
  const backdropBlur = useTransform(
    scrollY,
    [0, 100],
    ["blur(12px)", "blur(20px)"]
  );
  const borderColor = useTransform(
    scrollY,
    [0, 100],
    ["rgba(255, 255, 255, 0.6)", "rgba(59, 31, 56, 0.08)"]
  );
  const shadow = useTransform(
    scrollY,
    [0, 100],
    [
      "0 4px 20px rgba(23, 19, 24, 0.04)",
      "0 12px 35px rgba(23, 19, 24, 0.09)",
    ]
  );
  const pySize = useTransform(scrollY, [0, 100], ["0.75rem", "0.5rem"]);

  const handleNavClick = () => {
    setIsOpen(false);
    showSplash();
  };

  return (
    <>
      <motion.nav
        style={{
          backgroundColor,
          backdropFilter: backdropBlur,
          borderColor,
          boxShadow: shadow,
        }}
        className="fixed top-4 left-4 right-4 z-50 mx-auto max-w-5xl rounded-full border transition-all duration-300 md:left-6 md:right-6"
      >
        <motion.div
          style={{ paddingTop: pySize, paddingBottom: pySize }}
          className="flex items-center justify-between px-5 md:px-7"
        >
          <Link
            href="/"
            onClick={() => setIsOpen(false)}
            className="group flex items-center gap-1.5 transition-transform hover:scale-[1.02]"
          >
            <Image
              src="/assets/images/logo-sm.png"
              alt="MemoryOS"
              width={34}
              height={22}
              priority
              className="transition-transform group-hover:rotate-[-6deg]"
            />
            <span className="text-lg font-bold tracking-tight text-ink md:text-xl">
              emory<span className="text-primary-accent">OS</span>
            </span>
          </Link>

          <div className="hidden items-center gap-7 md:flex">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={handleNavClick}
                  className={cn(
                    "relative text-sm font-medium transition-colors hover:text-ink",
                    isActive ? "text-primary font-semibold" : "text-text-secondary"
                  )}
                >
                  {link.label}
                  {isActive && (
                    <motion.span
                      layoutId="activeNavIndicator"
                      className="absolute -bottom-1 left-0 right-0 h-0.5 rounded-full bg-primary-accent"
                    />
                  )}
                </Link>
              );
            })}
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <Button
              href="https://app.memoryos.com"
              size="sm"
              className="shadow-glow transition-all hover:scale-[1.03] active:scale-[0.98]"
            >
              Create Our Story
            </Button>
          </div>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/60 backdrop-blur-md border border-white/60 text-ink transition-all hover:bg-white md:hidden"
            aria-label="Toggle navigation menu"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </motion.div>
      </motion.nav>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-40 bg-ink/20 backdrop-blur-sm md:hidden"
            />
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 350, damping: 25 }}
              className="fixed inset-x-4 top-20 z-50 mx-auto max-w-lg rounded-3xl border border-white/60 bg-white/95 p-6 shadow-floating backdrop-blur-2xl md:hidden"
            >
              <div className="flex flex-col gap-2">
                <div className="mb-2 border-b border-gray-100 pb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Navigation
                </div>
                {navLinks.map((link) => {
                  const isActive = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={handleNavClick}
                      className={cn(
                        "flex items-center justify-between rounded-2xl px-4 py-3 text-base font-medium transition-all",
                        isActive
                          ? "bg-primary/5 font-semibold text-primary"
                          : "text-text-secondary hover:bg-gray-50 hover:text-ink"
                      )}
                    >
                      <span>{link.label}</span>
                      <ArrowRight className="h-4 w-4 opacity-40" />
                    </Link>
                  );
                })}

                <div className="mt-4 pt-2">
                  <Button href="https://app.memoryos.com" className="w-full justify-center">
                    Create Our Story
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
