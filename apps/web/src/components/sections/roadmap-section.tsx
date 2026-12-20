"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { ROADMAP_MILESTONES, RoadmapMilestone } from "@/lib/data/marketing-data";
import { CheckCircle2, Circle, Sparkles, Map, Wand2, Users, Network } from "lucide-react";
import { cn } from "@/lib/utils";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function RoadmapSection() {
  const { ref, isInView } = useReveal();

  return (
    <section ref={ref} className="py-20 md:py-32 relative overflow-hidden">
      <div className="container-custom section-padding">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Product Roadmap
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            This is just the{" "}
            <span className="italic text-primary-accent">beginning.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            Our vision for MemoryOS expands from WhatsApp stories into full memory maps, print studios, and AI relationship insights.
          </p>
        </motion.div>

        {/* Timeline Layout */}
        <div className="mt-16 relative max-w-4xl mx-auto">
          {/* Vertical Connecting Line */}
          <div className="absolute left-4 md:left-1/2 top-0 bottom-0 w-0.5 bg-gradient-to-b from-primary via-primary-accent/50 to-gray-200 md:-translate-x-1/2" />

          <div className="space-y-10">
            {ROADMAP_MILESTONES.map((item, idx) => {
              const isCurrent = item.status === "current";
              const isEven = idx % 2 === 0;

              return (
                <motion.div
                  key={item.phase}
                  initial={{ opacity: 0, y: 24 }}
                  animate={isInView ? { opacity: 1, y: 0 } : {}}
                  transition={{ duration: 0.6, delay: 0.1 * idx }}
                  className={cn(
                    "relative flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-0",
                    isEven ? "md:flex-row" : "md:flex-row-reverse"
                  )}
                >
                  {/* Left/Right Empty Space Balance */}
                  <div className="hidden md:block md:w-1/2" />

                  {/* Timeline Circle Node */}
                  <div className="absolute left-4 md:left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white border-2 border-primary-accent shadow-medium z-10">
                    {isCurrent ? (
                      <div className="h-3 w-3 rounded-full bg-primary animate-pulse" />
                    ) : (
                      <div className="h-2 w-2 rounded-full bg-primary-accent/40" />
                    )}
                  </div>

                  {/* Milestone Card */}
                  <div className="ml-12 md:ml-0 md:w-1/2 px-0 md:px-6">
                    <div
                      className={cn(
                        "rounded-3xl border p-6 shadow-soft transition-all duration-300 hover:shadow-medium",
                        isCurrent
                          ? "border-primary-accent/40 bg-white shadow-medium relative overflow-hidden"
                          : "border-gray-200/60 bg-white/70 opacity-90"
                      )}
                    >
                      {isCurrent && (
                        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-primary-accent" />
                      )}

                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider",
                            isCurrent
                              ? "bg-primary text-white"
                              : "bg-gray-100 text-text-muted"
                          )}
                        >
                          {item.phase}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-bold text-primary-accent flex items-center gap-1">
                            <Sparkles className="h-3.5 w-3.5" /> Now Live
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 font-serif text-xl font-bold text-ink">{item.title}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-text-secondary">{item.description}</p>

                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-gray-100 pt-3">
                        {item.highlights.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-warm-ivory border border-gray-200/60 px-2.5 py-1 text-[10px] font-semibold text-text-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
