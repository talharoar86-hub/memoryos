"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { STUDIO_ASSETS } from "@/lib/data/marketing-data";
import { Sparkles, Heart, Smartphone, Image as ImageIcon, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";

export function StudioCollageMockup() {
  const [activeTab, setActiveTab] = React.useState<"all" | "poster" | "wallpaper" | "card">("all");

  return (
    <div className="mx-auto w-full max-w-5xl">
      {/* Category Filter Pills */}
      <div className="mb-8 flex flex-wrap items-center justify-center gap-2">
        {[
          { id: "all", label: "All Keepsakes" },
          { id: "poster", label: "Posters" },
          { id: "wallpaper", label: "Phone Wallpapers" },
          { id: "card", label: "Memory Cards" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "rounded-full px-4 py-2 text-xs font-semibold transition-all duration-300",
              activeTab === tab.id
                ? "bg-primary text-white shadow-soft"
                : "bg-white/80 text-text-secondary border border-gray-200/60 hover:bg-white hover:text-ink"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Keepsakes Visual Showcase */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Poster Showcase */}
        {(activeTab === "all" || activeTab === "poster") && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -6 }}
            transition={{ duration: 0.4 }}
            className="group relative rounded-3xl border border-white/70 bg-white/90 p-6 shadow-soft hover:shadow-floating backdrop-blur-xl transition-all"
          >
            <div className="absolute top-4 right-4 z-10">
              <span className="rounded-full bg-primary-accent px-3 py-1 text-[10px] font-bold text-white uppercase tracking-wider">
                Popular
              </span>
            </div>

            <div className="mx-auto aspect-[3/4] w-full max-w-[210px] rounded-2xl border border-gray-200/60 bg-gradient-to-br from-primary/10 via-soft-peach/20 to-primary-accent/15 p-4 shadow-medium flex flex-col justify-between overflow-hidden">
              <div className="flex items-center justify-between border-b border-primary/10 pb-2">
                <span className="font-serif text-[10px] font-bold tracking-widest text-primary uppercase">
                  MemoryOS Keepsake
                </span>
                <span className="text-[10px] text-text-muted">2024</span>
              </div>

              <div className="my-auto text-center">
                <div className="text-4xl mb-2">✈️</div>
                <h4 className="font-serif text-lg font-bold text-ink">OUR FIRST TRIP</h4>
                <p className="text-xs text-primary-accent font-medium mt-0.5">Lahore • 12 March 2024</p>
                <p className="mt-3 text-[10px] leading-relaxed text-text-secondary italic">
                  "Packing bags at 2 AM after agreeing we should just leave right now."
                </p>
              </div>

              <div className="border-t border-primary/10 pt-2 text-center text-[9px] text-text-muted">
                28,421 Messages • 732 Days Together
              </div>
            </div>

            <div className="mt-5 text-center">
              <h3 className="font-serif text-lg font-bold text-ink">Minimal Poster</h3>
              <p className="text-xs text-text-secondary mt-1">High-res printable wall art export</p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {["Minimal", "Cinematic", "Polaroid"].map((style) => (
                  <span
                    key={style}
                    className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                  >
                    {style}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Wallpaper Showcase */}
        {(activeTab === "all" || activeTab === "wallpaper") && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -6 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="group relative rounded-3xl border border-white/70 bg-white/90 p-6 shadow-soft hover:shadow-floating backdrop-blur-xl transition-all"
          >
            <div className="mx-auto aspect-[9/16] w-full max-w-[190px] rounded-[32px] border-4 border-ink bg-ink p-2 shadow-floating">
              <div className="h-full w-full rounded-[24px] bg-gradient-to-b from-primary via-primary/90 to-primary-accent/40 p-4 text-white flex flex-col justify-between relative overflow-hidden">
                <div className="text-center pt-2">
                  <p className="text-[10px] uppercase tracking-widest text-primary-accent font-semibold">
                    Lock Screen
                  </p>
                  <p className="text-3xl font-light tracking-tight mt-1">09:41</p>
                  <p className="text-[10px] text-white/70">Saturday, March 14</p>
                </div>

                <div className="my-auto rounded-xl bg-white/10 backdrop-blur-md p-3 border border-white/20 text-center">
                  <div className="text-2xl mb-1">💖</div>
                  <p className="font-serif text-xs font-bold">732 Days</p>
                  <p className="text-[9px] text-white/80 mt-0.5">"Your conversations have a story."</p>
                </div>

                <div className="text-center pb-2 text-[9px] text-white/60">MemoryOS Keepsake</div>
              </div>
            </div>

            <div className="mt-5 text-center">
              <h3 className="font-serif text-lg font-bold text-ink">Phone Wallpaper</h3>
              <p className="text-xs text-text-secondary mt-1">Lock screen memory widgets & quotes</p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {["Minimal Quote", "Aesthetic Date", "Photo Memory"].map((style) => (
                  <span
                    key={style}
                    className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                  >
                    {style}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Card Showcase */}
        {(activeTab === "all" || activeTab === "card") && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -6 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="group relative rounded-3xl border border-white/70 bg-white/90 p-6 shadow-soft hover:shadow-floating backdrop-blur-xl transition-all"
          >
            <div className="absolute top-4 right-4 z-10">
              <span className="rounded-full bg-soft-sage px-3 py-1 text-[10px] font-bold text-ink uppercase tracking-wider">
                New
              </span>
            </div>

            <div className="mx-auto aspect-[3/4] w-full max-w-[210px] rounded-2xl border border-gray-200/60 bg-gradient-to-br from-soft-peach/30 via-white to-muted-lavender/20 p-4 shadow-medium flex flex-col justify-between">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-full bg-primary-accent/20 flex items-center justify-center text-xs">
                  💌
                </div>
                <span className="font-serif text-xs font-bold text-ink">Anniversary Card</span>
              </div>

              <div className="my-auto text-center p-2 rounded-xl bg-white/80 border border-primary-accent/15">
                <p className="font-serif text-3xl font-bold text-primary">732</p>
                <p className="text-[10px] uppercase font-bold tracking-widest text-text-muted mt-0.5">
                  Days Together
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-text-secondary italic">
                  "28,421 messages later, you are still my favorite notification."
                </p>
              </div>

              <div className="flex items-center justify-between text-[9px] text-text-muted border-t border-gray-100 pt-2">
                <span>Alex & Sara</span>
                <span>2024</span>
              </div>
            </div>

            <div className="mt-5 text-center">
              <h3 className="font-serif text-lg font-bold text-ink">Memory Card</h3>
              <p className="text-xs text-text-secondary mt-1">Digital & physical greeting keepsakes</p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {["Gold Foil Accent", "Matte Rose", "Classic Serif"].map((style) => (
                  <span
                    key={style}
                    className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                  >
                    {style}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
