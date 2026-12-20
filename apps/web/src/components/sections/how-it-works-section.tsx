"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { Upload, Sparkles, BookOpen, ArrowRight, ShieldCheck, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function HowItWorksSection() {
  const { ref, isInView } = useReveal();

  return (
    <section ref={ref} className="py-20 md:py-32 bg-white/60 relative overflow-hidden">
      <div className="container-custom section-padding">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            How It Works
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            Three steps.{" "}
            <span className="italic text-primary-accent">One unforgettable story.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            No complex setup. Just your exported WhatsApp chat turned into a beautiful digital keepsake.
          </p>
        </motion.div>

        {/* 3 Step Cards */}
        <div className="mt-16 grid gap-8 lg:grid-cols-3">
          {/* Step 01 */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="flex flex-col justify-between rounded-3xl border border-gray-200/60 bg-white p-8 shadow-soft hover:shadow-medium transition-all"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-serif text-3xl font-bold text-primary">01</span>
                <span className="rounded-full bg-primary/5 px-3 py-1 text-[11px] font-bold text-primary">
                  Upload Chat
                </span>
              </div>
              <h3 className="mt-6 font-serif text-xl font-bold text-ink">Upload Your Conversation</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Export your WhatsApp conversation as a .txt or .zip file and drop it securely into MemoryOS.
              </p>
            </div>

            {/* Visual Step 01 Mockup */}
            <div className="mt-8 rounded-2xl border-2 border-dashed border-primary-accent/30 bg-warm-ivory/80 p-6 text-center shadow-subtle">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-soft text-primary-accent mb-3">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-xs font-bold text-ink">Drop your WhatsApp export here</p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-text-muted border border-gray-200">
                  .TXT
                </span>
                <span className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-text-muted border border-gray-200">
                  .ZIP
                </span>
              </div>
              <p className="mt-3 text-[10px] text-emerald-700 font-medium flex items-center justify-center gap-1">
                <ShieldCheck className="h-3 w-3" /> Private local processing
              </p>
            </div>
          </motion.div>

          {/* Step 02 */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.35 }}
            className="flex flex-col justify-between rounded-3xl border border-gray-200/60 bg-white p-8 shadow-soft hover:shadow-medium transition-all"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-serif text-3xl font-bold text-primary-accent">02</span>
                <span className="rounded-full bg-primary-accent/10 px-3 py-1 text-[11px] font-bold text-primary">
                  AI Discovery
                </span>
              </div>
              <h3 className="mt-6 font-serif text-xl font-bold text-ink">AI Surfacing Memories</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                MemoryOS scans your conversation to discover first dates, inside jokes, trips, and late-night calls.
              </p>
            </div>

            {/* Visual Step 02 Mockup */}
            <div className="mt-8 space-y-2.5">
              {[
                { label: "Your First Trip (Lahore)", icon: "✈️" },
                { label: "7-Hour Late Night Call", icon: "🌙" },
                { label: "First 'I Love You'", icon: "💖" },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl bg-warm-ivory border border-gray-200/60 p-3 text-xs shadow-subtle"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">{item.icon}</span>
                    <span className="font-semibold text-ink">{item.label}</span>
                  </div>
                  <Sparkles className="h-3.5 w-3.5 text-primary-accent" />
                </div>
              ))}
            </div>
          </motion.div>

          {/* Step 03 */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 0.5 }}
            className="flex flex-col justify-between rounded-3xl border border-gray-200/60 bg-white p-8 shadow-soft hover:shadow-medium transition-all"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-serif text-3xl font-bold text-primary">03</span>
                <span className="rounded-full bg-soft-sage/40 px-3 py-1 text-[11px] font-bold text-ink">
                  Relive & Keep
                </span>
              </div>
              <h3 className="mt-6 font-serif text-xl font-bold text-ink">Relive Your Story</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Explore your relationship chapters, view Wrapped stats, and generate printable studio keepsakes.
              </p>
            </div>

            {/* Visual Step 03 Mockup */}
            <div className="mt-8 rounded-2xl bg-gradient-to-br from-primary/10 to-primary-accent/15 p-5 text-center shadow-subtle border border-primary/10">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-primary font-serif font-bold text-base shadow-soft mb-2">
                📖
              </div>
              <p className="font-serif text-sm font-bold text-ink">Chapter Book & Wrapped</p>
              <p className="text-[11px] text-text-secondary mt-1">732 Days • 28,421 Messages</p>
              <span className="mt-3 inline-block rounded-full bg-primary px-3 py-1 text-[10px] font-bold text-white shadow-soft">
                Ready to Export →
              </span>
            </div>
          </motion.div>
        </div>

        {/* CTA */}
        <div className="mt-14 text-center">
          <Button href="https://app.memoryos.com" size="lg" className="shadow-glow">
            Create Our Story
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
