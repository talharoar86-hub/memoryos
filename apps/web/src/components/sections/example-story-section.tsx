"use client";

import * as React from "react";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { StoryReaderMockup } from "@/components/product-mockups/story-reader-mockup";
import { WrappedActivityChart } from "@/components/product-mockups/wrapped-activity-chart";
import { DEMO_MEMORIES } from "@/lib/data/marketing-data";
import { Button } from "@/components/ui/button";
import { BookOpen, Sparkles, BarChart3, ArrowRight, Heart } from "lucide-react";
import { cn } from "@/lib/utils";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function ExampleStorySection() {
  const { ref, isInView } = useReveal();
  const [activeTab, setActiveTab] = React.useState<"story" | "memories" | "wrapped">("story");

  return (
    <section id="example-story" ref={ref} className="py-20 md:py-32 bg-white/50 relative overflow-hidden">
      <div className="container-custom section-padding">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-accent/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Interactive Product Demo
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            See what your story{" "}
            <span className="italic text-primary-accent">could look like.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            Experience the interactive MemoryOS demo for <strong className="text-ink font-semibold">Alex & Sara</strong> — created directly from 28,421 WhatsApp messages.
          </p>
        </motion.div>

        {/* Demo State Tabs */}
        <div className="mt-10 flex justify-center">
          <div className="inline-flex items-center rounded-full bg-white/90 p-1.5 shadow-soft border border-gray-200/80 backdrop-blur-xl">
            {[
              { id: "story", label: "Story Book", icon: BookOpen },
              { id: "memories", label: "AI Memories", icon: Sparkles },
              { id: "wrapped", label: "Wrapped Stats", icon: BarChart3 },
            ].map((tab) => {
              const IconComponent = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-all duration-300",
                    isActive
                      ? "bg-primary text-white shadow-soft"
                      : "text-text-secondary hover:text-ink hover:bg-gray-100/60"
                  )}
                >
                  <IconComponent className={cn("h-4 w-4", isActive ? "text-primary-accent" : "text-text-muted")} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Tab Content */}
        <div className="mt-10">
          <AnimatePresence mode="wait">
            {activeTab === "story" && (
              <motion.div
                key="tab-story"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.4 }}
              >
                <StoryReaderMockup />
              </motion.div>
            )}

            {activeTab === "memories" && (
              <motion.div
                key="tab-memories"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.4 }}
                className="mx-auto max-w-4xl grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {DEMO_MEMORIES.map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-2xl border border-gray-200/60 bg-white p-6 shadow-soft hover:shadow-medium transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{mem.emoji}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary-accent">
                        {mem.category}
                      </span>
                    </div>
                    <h4 className="mt-3 font-serif text-lg font-bold text-ink">{mem.title}</h4>
                    <p className="text-xs text-text-muted mt-0.5">{mem.date}</p>
                    <p className="mt-3 text-xs leading-relaxed text-text-secondary italic">
                      "{mem.quote}"
                    </p>
                  </div>
                ))}
              </motion.div>
            )}

            {activeTab === "wrapped" && (
              <motion.div
                key="tab-wrapped"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.4 }}
                className="mx-auto max-w-4xl"
              >
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-center">
                  <div className="rounded-3xl border border-gray-200/60 bg-white p-8 shadow-soft">
                    <span className="text-xs font-bold uppercase tracking-widest text-primary-accent">
                      Alex & Sara Wrapped
                    </span>
                    <p className="font-serif text-5xl font-bold text-primary mt-2">732</p>
                    <p className="text-xs font-bold uppercase tracking-widest text-text-muted mt-0.5">
                      Days Together
                    </p>

                    <div className="mt-6 space-y-2 text-xs">
                      <div className="flex justify-between border-b border-gray-100 pb-2">
                        <span className="text-text-secondary">Total Messages</span>
                        <span className="font-bold text-ink">28,421</span>
                      </div>
                      <div className="flex justify-between border-b border-gray-100 pb-2">
                        <span className="text-text-secondary">Peak Hours</span>
                        <span className="font-bold text-ink">11 PM – 1 AM</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Favorite Emoji</span>
                        <span className="font-bold text-ink">❤️ (3,412)</span>
                      </div>
                    </div>
                  </div>

                  <WrappedActivityChart />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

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
