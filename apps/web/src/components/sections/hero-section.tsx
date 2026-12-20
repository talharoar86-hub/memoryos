"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HERO_DATA } from "@/lib/data/marketing-data";
import { ChatTransformationMockup } from "@/components/product-mockups/chat-transformation-mockup";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-28 pb-16 md:pt-36 md:pb-24 lg:pt-40 lg:pb-32">
      {/* Cinematic Background Atmosphere */}
      <div className="absolute inset-0 -z-10 pointer-events-none">
        <div className="absolute left-1/2 top-0 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/3 rounded-full bg-gradient-to-tr from-primary-accent/15 via-muted-lavender/20 to-soft-peach/25 blur-3xl opacity-80" />
        <div className="absolute bottom-10 left-10 h-[350px] w-[350px] rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute top-1/3 right-10 h-[400px] w-[400px] rounded-full bg-soft-peach/30 blur-3xl" />
      </div>

      <div className="container-custom section-padding text-center">
        {/* Main Header Content */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="mx-auto max-w-4xl"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-primary-accent/20 bg-white/80 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary shadow-subtle backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-primary-accent" />
            {HERO_DATA.label}
          </div>

          <h1 className="mt-6 font-serif text-4xl font-medium leading-[1.1] tracking-tight text-ink sm:text-5xl md:text-6xl lg:text-7xl">
            {HERO_DATA.headlinePre}{" "}
            <span className="relative inline-block">
              <span className="italic text-primary-accent">{HERO_DATA.headlineEmphasized}</span>
              <span className="absolute -bottom-1 md:-bottom-2 left-0 h-2.5 md:h-3 w-full rounded-full bg-primary-accent/20 -z-10" />
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-text-secondary md:text-xl">
            {HERO_DATA.subheadline}
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row md:mt-10">
            <Button
              href={HERO_DATA.ctaDestination}
              size="lg"
              className="w-full sm:w-auto shadow-glow transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              {HERO_DATA.ctaPrimary}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              href="#example-story"
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto border-gray-200/80 bg-white/80 hover:bg-white"
            >
              {HERO_DATA.ctaSecondary}
            </Button>
          </div>
        </motion.div>

        {/* Hero Interactive Visualization */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.9, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="mt-14 md:mt-20"
        >
          <ChatTransformationMockup />
        </motion.div>
      </div>
    </section>
  );
}
