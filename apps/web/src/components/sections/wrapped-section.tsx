"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { WRAPPED_STATS } from "@/lib/data/marketing-data";
import { WrappedActivityChart } from "@/components/product-mockups/wrapped-activity-chart";
import { ArrowRight, BarChart3, Calendar, Heart, MessageSquare, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function WrappedSection() {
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
            Relationship Wrapped
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            Your relationship,{" "}
            <span className="italic text-primary-accent">in numbers.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            Discover the hidden communication patterns, late-night peak hours, and favorite emojis inside your shared history.
          </p>
        </motion.div>

        {/* Wrapped Layout */}
        <div className="mt-14 grid gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Hero Stat Card */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="lg:col-span-6"
          >
            <div className="rounded-3xl border border-primary-accent/20 bg-white p-8 md:p-10 shadow-medium relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <span className="text-xs font-bold uppercase tracking-widest text-primary-accent">
                  Hero Metric
                </span>
                <span className="rounded-full bg-primary-accent/10 px-3 py-1 text-xs font-bold text-primary">
                  2024 Wrapped
                </span>
              </div>

              <div className="my-6">
                <p className="font-serif text-6xl sm:text-7xl font-bold text-primary tracking-tight">
                  {WRAPPED_STATS.daysTogether}
                </p>
                <p className="mt-1 text-xs font-bold uppercase tracking-widest text-text-muted">
                  Days Together Exchanging Stories
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-gray-100">
                <div className="rounded-2xl bg-warm-ivory p-4 border border-gray-200/60">
                  <div className="flex items-center gap-2 text-primary-accent mb-1">
                    <MessageSquare className="h-4 w-4" />
                    <span className="text-[11px] font-bold text-text-muted">Messages</span>
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink">{WRAPPED_STATS.totalMessages}</p>
                </div>

                <div className="rounded-2xl bg-warm-ivory p-4 border border-gray-200/60">
                  <div className="flex items-center gap-2 text-primary-accent mb-1">
                    <Clock className="h-4 w-4" />
                    <span className="text-[11px] font-bold text-text-muted">Peak Hours</span>
                  </div>
                  <p className="font-serif text-xl font-bold text-ink">{WRAPPED_STATS.peakTime}</p>
                </div>

                <div className="rounded-2xl bg-warm-ivory p-4 border border-gray-200/60">
                  <div className="flex items-center gap-2 text-primary-accent mb-1">
                    <Heart className="h-4 w-4" />
                    <span className="text-[11px] font-bold text-text-muted">Top Emoji</span>
                  </div>
                  <p className="font-serif text-2xl font-bold text-ink flex items-center gap-1.5">
                    {WRAPPED_STATS.topEmoji}
                    <span className="text-xs text-text-muted font-sans font-medium">({WRAPPED_STATS.topEmojiCount})</span>
                  </p>
                </div>

                <div className="rounded-2xl bg-warm-ivory p-4 border border-gray-200/60">
                  <div className="flex items-center gap-2 text-primary-accent mb-1">
                    <Calendar className="h-4 w-4" />
                    <span className="text-[11px] font-bold text-text-muted">Most Active</span>
                  </div>
                  <p className="font-serif text-lg font-bold text-ink">{WRAPPED_STATS.mostActiveMonth}</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Interactive SVG Activity Chart */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="lg:col-span-6"
          >
            <WrappedActivityChart />
          </motion.div>
        </div>

        <div className="mt-12 text-center">
          <Button href="https://app.memoryos.com" size="lg" className="shadow-glow">
            Create Our Wrapped
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
