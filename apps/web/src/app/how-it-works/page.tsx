"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useInView } from "framer-motion";
import {
  ArrowRight,
  Upload,
  Search,
  BarChart3,
  Sparkles,
  ShieldCheck,
  Palette,
  BookOpen,
  PieChart,
  Image as ImageIcon,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const steps = [
  { num: "01", title: "Export your WhatsApp chat", desc: "Export your conversation directly from WhatsApp. It is yours, and it belongs in your story.", icon: Upload },
  { num: "02", title: "Upload your file", desc: "Securely drop your chat file (.txt or .zip). MemoryOS protects your privacy from the start.", icon: ShieldCheck },
  { num: "03", title: "MemoryOS parses the conversation", desc: "We read the messages and understand the people, places, and moments inside them.", icon: Search },
  { num: "04", title: "Statistics are calculated", desc: "Days together, message counts, active hours, and the little patterns that make your bond unique.", icon: BarChart3 },
  { num: "05", title: "AI identifies meaningful moments", desc: "Important messages, firsts, trips, laughs, and quiet moments are surfaced automatically.", icon: Sparkles },
  { num: "06", title: "You review the memories", desc: "You remain in total control. Keep the ones that matter. Hide the ones that do not.", icon: ShieldCheck },
  { num: "07", title: "Choose your story style", desc: "Pick a visual theme that feels like your relationship — Minimal, Cinematic, or Polaroid.", icon: Palette },
  { num: "08", title: "Generate your story", desc: "Watch your conversation become chapters, covers, and moments you can revisit forever.", icon: BookOpen },
  { num: "09", title: "Explore Wrapped", desc: "See your relationship in numbers — the stats, trends, and highlights you never noticed.", icon: PieChart },
  { num: "10", title: "Create visual keepsakes", desc: "Turn memories into posters, wallpapers, and cards you can keep or print.", icon: ImageIcon },
  { num: "11", title: "Share with your person", desc: "Share your finished story with the person who made it worth telling.", icon: Share2 },
];

function useReveal(threshold = 0.1) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

function StepRow({ step, index }: { step: typeof steps[0]; index: number }) {
  const { ref, isInView } = useReveal();
  const isEven = index % 2 === 0;
  const IconComp = step.icon;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay: 0.05 }}
      className={cn("flex flex-col gap-4 md:flex-row md:items-center", isEven ? "md:flex-row" : "md:flex-row-reverse")}
    >
      <div className="flex-1 rounded-3xl border border-gray-200/60 bg-white p-6 shadow-soft hover:shadow-medium transition-all md:p-8">
        <div className="flex items-center justify-between">
          <span className="font-serif text-2xl font-bold text-primary">{step.num}</span>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/5 text-primary">
            <IconComp className="h-5 w-5" />
          </div>
        </div>
        <h3 className="mt-4 font-serif text-xl font-bold text-ink">{step.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">{step.desc}</p>
      </div>

      <div className="hidden md:block md:w-20 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-primary-accent/30 bg-white text-xs font-bold font-serif text-primary-accent shadow-subtle">
          {step.num}
        </div>
      </div>

      <div className="flex-1" />
    </motion.div>
  );
}

export default function HowItWorksPage() {
  return (
    <div className="pt-32 pb-24 bg-warm-ivory">
      <div className="container-custom section-padding">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Step-by-Step Guide
          </span>
          <h1 className="mt-6 font-serif text-4xl font-medium tracking-tight text-ink md:text-6xl">
            How your conversation{" "}
            <span className="italic text-primary-accent">becomes a memory.</span>
          </h1>
          <p className="mt-4 text-base text-text-secondary md:text-xl">
            From a simple export to a story you will keep forever. Here is how it works.
          </p>
        </div>

        <div className="mt-16 flex flex-col gap-6 max-w-5xl mx-auto">
          {steps.map((step, i) => (
            <StepRow key={step.num} step={step} index={i} />
          ))}
        </div>

        <div className="mt-20 text-center">
          <Button href="https://app.memoryos.com" size="lg" className="shadow-glow">
            Create Our Story
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
