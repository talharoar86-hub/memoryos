"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { TRANSFORMATION_METRICS } from "@/lib/data/marketing-data";
import { MessageSquare, Clock, Heart, Users, Sparkles, ArrowRight } from "lucide-react";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function TransformationSection() {
  const { ref, isInView } = useReveal();

  const flowSteps = [
    { label: "Messages", detail: "28,421 chat lines", icon: MessageSquare },
    { label: "Moments", detail: "Highlighted events", icon: Clock },
    { label: "Memories", detail: "156 AI discoveries", icon: Heart },
    { label: "One Story", detail: "Keepsake chapters", icon: Sparkles },
  ];

  return (
    <section ref={ref} className="py-20 md:py-32 relative overflow-hidden bg-gradient-to-b from-transparent via-white/50 to-transparent">
      <div className="container-custom section-padding">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Data Storytelling
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl lg:text-6xl">
            From thousands of messages to{" "}
            <span className="italic text-primary-accent">one beautiful story.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            MemoryOS turns your everyday WhatsApp conversations into meaningful chapters you will treasure forever.
          </p>
        </motion.div>

        {/* Large Editorial Metrics Grid */}
        <motion.div
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          variants={{ visible: { transition: { staggerChildren: 0.12, delayChildren: 0.2 } } }}
          className="mt-14 grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6"
        >
          {TRANSFORMATION_METRICS.map((stat, idx) => (
            <motion.div
              key={stat.label}
              variants={{
                hidden: { opacity: 0, y: 24 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
              }}
              className="group relative rounded-3xl border border-white/80 bg-white/90 p-6 md:p-8 text-center shadow-soft hover:shadow-medium transition-all"
            >
              <p className="font-serif text-4xl sm:text-5xl md:text-6xl font-semibold text-primary transition-transform group-hover:scale-[1.03]">
                {stat.value}
              </p>
              <p className="mt-2 text-xs font-bold uppercase tracking-widest text-primary-accent">
                {stat.label}
              </p>
              <p className="mt-1 text-[11px] font-medium text-text-muted">{stat.detail}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Visual Transformation Flow Line */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="mt-16 rounded-3xl border border-primary-accent/15 bg-gradient-to-r from-primary/5 via-primary-accent/5 to-soft-peach/20 p-6 md:p-10 shadow-soft"
        >
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:items-center">
            {flowSteps.map((step, idx) => {
              const IconComp = step.icon;
              return (
                <React.Fragment key={step.label}>
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-soft text-primary font-bold">
                      <IconComp className="h-6 w-6 text-primary-accent" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                        Step 0{idx + 1}
                      </span>
                      <h4 className="font-serif text-lg font-bold text-ink">{step.label}</h4>
                      <p className="text-xs text-text-secondary">{step.detail}</p>
                    </div>
                  </div>

                  {idx < flowSteps.length - 1 && (
                    <div className="hidden lg:flex justify-center">
                      <ArrowRight className="h-5 w-5 text-primary-accent/40" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
