"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { DEMO_MEMORIES, MemoryItem } from "@/lib/data/marketing-data";
import { Sparkles, Shield, Heart, Check, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function AiMemoriesSection() {
  const { ref, isInView } = useReveal();
  const heroMemory: MemoryItem = DEMO_MEMORIES[0];
  const supportingMemories: MemoryItem[] = DEMO_MEMORIES.slice(1);

  const [memoryStatus, setMemoryStatus] = React.useState<Record<string, "keep" | "hide">>({
    "mem-1": "keep",
    "mem-2": "keep",
    "mem-3": "keep",
    "mem-4": "keep",
    "mem-5": "keep",
  });

  const toggleMemory = (id: string, status: "keep" | "hide") => {
    setMemoryStatus((prev) => ({ ...prev, [id]: status }));
  };

  return (
    <section ref={ref} className="py-20 md:py-32 relative overflow-hidden">
      <div className="container-custom section-padding">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            AI Memory Engine
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            Your chat remembers{" "}
            <span className="italic text-primary-accent">more than you think.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            MemoryOS surfaces important emotional milestones, inside jokes, and late-night calls hidden inside thousands of messages.
          </p>
        </motion.div>

        {/* DOMINANT HERO MEMORY CARD */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={isInView ? { opacity: 1, y: 0, scale: 1 } : {}}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-14 mx-auto max-w-3xl"
        >
          <div className="relative rounded-3xl border border-primary-accent/30 bg-white shadow-floating overflow-hidden p-6 md:p-10">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-primary-accent to-soft-peach" />

            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary-accent/10 px-3.5 py-1 text-xs font-bold text-primary">
                <Sparkles className="h-4 w-4 text-primary-accent" />
                Featured Hero Memory
              </span>
              <span className="text-xs font-semibold text-text-muted">{heroMemory.date}</span>
            </div>

            <div className="my-6 rounded-2xl bg-gradient-to-br from-primary/5 via-primary-accent/5 to-soft-peach/20 p-6 border border-primary-accent/15">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{heroMemory.emoji}</span>
                <div>
                  <h3 className="font-serif text-2xl font-bold text-ink">{heroMemory.title}</h3>
                  <p className="text-xs font-semibold text-primary-accent mt-0.5">{heroMemory.location}</p>
                </div>
              </div>
              <p className="mt-4 font-serif text-base leading-relaxed text-ink/90 italic">
                "{heroMemory.quote}"
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-text-muted">
                <Shield className="h-4 w-4 text-emerald-600" />
                You control what stays in your story
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleMemory(heroMemory.id, "keep")}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all",
                    memoryStatus[heroMemory.id] === "keep"
                      ? "bg-primary text-white shadow-soft"
                      : "bg-gray-100 text-text-secondary hover:bg-gray-200"
                  )}
                >
                  <Check className="h-3.5 w-3.5" /> Keep
                </button>
                <button
                  onClick={() => toggleMemory(heroMemory.id, "hide")}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all",
                    memoryStatus[heroMemory.id] === "hide"
                      ? "bg-ink text-white"
                      : "bg-gray-100 text-text-secondary hover:bg-gray-200"
                  )}
                >
                  <EyeOff className="h-3.5 w-3.5" /> Hide
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* SUPPORTING MEMORY CARDS */}
        <motion.div
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          variants={{ visible: { transition: { staggerChildren: 0.1, delayChildren: 0.4 } } }}
          className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {supportingMemories.map((mem) => {
            const isHidden = memoryStatus[mem.id] === "hide";
            return (
              <motion.div
                key={mem.id}
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
                }}
                className={cn(
                  "group relative rounded-2xl border bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-medium flex flex-col justify-between",
                  isHidden ? "opacity-40 border-dashed border-gray-300" : "border-gray-200/60"
                )}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-serif text-base font-bold text-ink">{mem.title}</h4>
                      <p className="mt-0.5 text-xs text-text-muted">{mem.date}</p>
                    </div>
                    <span className="text-2xl">{mem.emoji}</span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-text-secondary italic">
                    "{mem.quote}"
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-primary-accent">
                    {mem.category}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleMemory(mem.id, "keep")}
                      className={cn(
                        "rounded-full p-1 transition-colors",
                        !isHidden ? "bg-primary-accent/20 text-primary" : "text-text-muted hover:text-ink"
                      )}
                      title="Keep Memory"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => toggleMemory(mem.id, "hide")}
                      className={cn(
                        "rounded-full p-1 transition-colors",
                        isHidden ? "bg-ink text-white" : "text-text-muted hover:text-ink"
                      )}
                      title="Hide Memory"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
