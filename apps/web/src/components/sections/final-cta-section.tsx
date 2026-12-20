"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { ArrowRight, Heart, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function FinalCtaSection() {
  const { ref, isInView } = useReveal();

  return (
    <section ref={ref} className="relative overflow-hidden py-24 md:py-36 bg-gradient-to-b from-transparent via-primary-accent/5 to-soft-peach/20">
      {/* Background Soft Floating Fragments */}
      <div className="absolute inset-0 pointer-events-none -z-10 opacity-30">
        <div className="absolute top-1/4 left-1/6 text-4xl animate-float">✈️</div>
        <div className="absolute top-1/3 right-1/6 text-4xl animate-float" style={{ animationDelay: "2s" }}>💖</div>
        <div className="absolute bottom-1/4 left-1/4 text-3xl animate-float" style={{ animationDelay: "4s" }}>🌙</div>
        <div className="absolute bottom-1/3 right-1/4 text-3xl animate-float" style={{ animationDelay: "1.5s" }}>☕</div>
      </div>

      <div className="container-custom section-padding text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="mx-auto max-w-3xl"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary mb-6">
            <Heart className="h-3.5 w-3.5 fill-primary-accent text-primary-accent" />
            Your Memories Await
          </div>

          <h2 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl md:text-6xl lg:text-7xl leading-[1.1]">
            Your story is already{" "}
            <span className="italic text-primary-accent">there.</span>
          </h2>

          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-text-secondary md:text-xl">
            You lived it. You remember parts of it. MemoryOS helps you see it all together, beautifully packaged into moments you can revisit forever.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button
              href="https://app.memoryos.com"
              size="lg"
              className="w-full sm:w-auto shadow-glow transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              Create Our Story
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              href="#example-story"
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto border-gray-200/80 bg-white"
            >
              Explore the Example
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
