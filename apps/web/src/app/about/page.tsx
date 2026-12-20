"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { Heart, MessageCircle, BookOpen, Sparkles, Shield, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

function useReveal(threshold = 0.1) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

const values = [
  { title: "Conversations are records", desc: "Our everyday chats have become the most honest, authentic record of our relationships. They deserve to be remembered.", icon: MessageCircle },
  { title: "Moments matter most", desc: "Important emotional moments get buried inside thousands of messages. MemoryOS surfaces what truly matters.", icon: Heart },
  { title: "Keep it deeply human", desc: "Our goal is not to replace real memories with generic tech. The goal is to help people revisit their shared history.", icon: BookOpen },
  { title: "Beautiful by default", desc: "Digital products should feel warm, calm, and emotional — like a physical keepsake rather than a cold dashboard.", icon: Sparkles },
];

export default function AboutPage() {
  return (
    <div className="pt-32 pb-24 bg-warm-ivory">
      <div className="container-custom section-padding">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Our Brand Purpose
          </span>
          <h1 className="mt-6 font-serif text-4xl font-medium tracking-tight text-ink md:text-6xl leading-tight">
            We believe the best memories are the{" "}
            <span className="italic text-primary-accent">ones you already lived.</span>
          </h1>
          <p className="mt-6 text-base leading-relaxed text-text-secondary md:text-xl">
            MemoryOS exists to transform digital WhatsApp conversations into meaningful stories. We noticed that the most important moments of our relationships were hiding inside thousands of messages, waiting to be rediscovered.
          </p>
        </div>

        {/* Brand Values Cards */}
        <div className="mt-20 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((value, i) => (
            <ValueCard key={value.title} value={value} index={i} />
          ))}
        </div>

        {/* Brand Story Manifesto Box */}
        <div className="mt-20 rounded-3xl border border-primary-accent/20 bg-gradient-to-br from-white via-warm-ivory to-primary-accent/10 p-8 shadow-medium md:p-14 text-center max-w-4xl mx-auto">
          <div className="mx-auto max-w-2xl">
            <span className="rounded-full bg-primary-accent/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-primary">
              Made With Care
            </span>
            <h2 className="mt-4 font-serif text-3xl font-bold text-ink md:text-4xl">
              Built for the moments that matter.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-text-secondary">
              MemoryOS is designed to feel like a digital keepsake, not another SaaS dashboard.
              Warm editorial typography, calm color palettes, and thoughtful motion guide you through your own story — gently, privately, and beautifully.
            </p>
            <div className="mt-8">
              <Button href="https://app.memoryos.com" size="lg" className="shadow-glow">
                Create Our Story
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ValueCard({ value, index }: { value: typeof values[0]; index: number }) {
  const { ref, isInView } = useReveal();
  const IconComp = value.icon;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay: index * 0.1 }}
      className="group rounded-3xl border border-gray-200/60 bg-white p-7 shadow-soft hover:shadow-medium transition-all duration-300"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/5 text-primary-accent group-hover:bg-primary-accent group-hover:text-white transition-colors shadow-subtle">
        <IconComp className="h-6 w-6" />
      </div>
      <h3 className="mt-5 font-serif text-lg font-bold text-ink">{value.title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">{value.desc}</p>
    </motion.div>
  );
}
