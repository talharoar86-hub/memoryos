"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useInView } from "framer-motion";
import {
  ArrowRight,
  MessageCircle,
  BarChart3,
  BookOpen,
  Palette,
  Sparkles,
  Heart,
  Map,
  Clock,
  Users,
  Wand2,
  Image as ImageIcon,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const groups = [
  {
    title: "Discover",
    subtitle: "Uncover buried moments inside your chats",
    features: [
      { title: "AI Memory Engine", desc: "Automatically surface dates, trips, firsts, and inside jokes.", icon: Sparkles },
      { title: "Relationship Statistics", desc: "Days together, total messages, active hours, and top emojis.", icon: BarChart3 },
      { title: "Emotional Milestones", desc: "The first 'I love you', late-night calls, and rainy voice notes.", icon: Heart },
      { title: "Conversation Highlights", desc: "The messages that defined your relationship curated in one view.", icon: MessageCircle },
    ],
  },
  {
    title: "Relive",
    subtitle: "Experience your journey in rich digital formats",
    features: [
      { title: "Chapter Stories", desc: "Beautiful digital books organized into relationship chapters.", icon: BookOpen },
      { title: "Spotify-Style Wrapped", desc: "Explore your bond in data storytelling, charts, and trends.", icon: BarChart3 },
      { title: "Visual Story Themes", desc: "Minimal, Cinematic, or Vintage Polaroid design themes.", icon: Palette },
    ],
  },
  {
    title: "Create",
    subtitle: "Transform digital memories into physical keepsakes",
    features: [
      { title: "Printable Posters", desc: "High-resolution wall art posters for your home.", icon: ImageIcon },
      { title: "Phone Wallpapers", desc: "Keep your favorite moments close on your lock screen.", icon: Heart },
      { title: "Keepsake Cards", desc: "Digital & physical anniversary greeting cards.", icon: Sparkles },
    ],
  },
];

const comingSoon = [
  { title: "Memory Map", desc: "Explore your shared history geographically on an interactive map.", icon: Map },
  { title: "Chronological Timeline", desc: "Slide across time to revisit past anniversaries.", icon: Clock },
  { title: "Manual Memories", desc: "Add personal notes and off-chat memories into your story.", icon: Users },
  { title: "Advanced Studio", desc: "More custom print templates, video slideshows, and theme styles.", icon: Wand2 },
];

function useReveal(threshold = 0.1) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export default function FeaturesPage() {
  return (
    <div className="pt-32 pb-24 bg-warm-ivory">
      <div className="container-custom section-padding">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Platform Capabilities
          </span>
          <h1 className="mt-6 font-serif text-4xl font-medium tracking-tight text-ink md:text-6xl">
            Everything your conversation{" "}
            <span className="italic text-primary-accent">was quietly keeping.</span>
          </h1>
          <p className="mt-4 text-base text-text-secondary md:text-xl">
            Discover, relive, and create with the moments already inside your WhatsApp chats.
          </p>
        </div>

        <div className="mt-20 space-y-20">
          {groups.map((group) => (
            <div key={group.title} className="rounded-3xl border border-gray-200/60 bg-white/70 p-6 md:p-10 shadow-soft">
              <div className="text-center max-w-xl mx-auto">
                <span className="rounded-full bg-primary-accent/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-primary">
                  {group.title}
                </span>
                <h2 className="mt-3 font-serif text-2xl font-bold text-ink">{group.subtitle}</h2>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {group.features.map((feature, i) => (
                  <FeatureCard key={feature.title} feature={feature} index={i} />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Coming Next Module */}
        <div className="mt-20 rounded-3xl border border-gray-200/60 bg-white/50 p-6 md:p-10 shadow-soft">
          <div className="text-center max-w-xl mx-auto">
            <span className="rounded-full bg-soft-sage/40 px-3 py-1 text-xs font-bold uppercase tracking-widest text-ink">
              Future Roadmap
            </span>
            <h2 className="mt-3 font-serif text-2xl font-bold text-ink">Coming Next</h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {comingSoon.map((feature, i) => (
              <ComingCard key={feature.title} feature={feature} index={i} />
            ))}
          </div>
        </div>

        <div className="mt-16 text-center">
          <Button href="https://app.memoryos.com" size="lg" className="shadow-glow">
            Create Our Story
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({ feature, index }: { feature: typeof groups[0]["features"][0]; index: number }) {
  const { ref, isInView } = useReveal();
  const IconComponent = feature.icon;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay: index * 0.08 }}
      className="group rounded-2xl border border-gray-200/60 bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-medium flex flex-col justify-between"
    >
      <div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/5 text-primary group-hover:bg-primary group-hover:text-white transition-colors">
          <IconComponent className="h-5 w-5" />
        </div>
        <h3 className="mt-4 font-serif text-base font-bold text-ink">{feature.title}</h3>
        <p className="mt-2 text-xs leading-relaxed text-text-secondary">{feature.desc}</p>
      </div>

      <div className="mt-4 border-t border-gray-100 pt-3 text-[10px] font-semibold text-primary-accent flex items-center gap-1">
        <CheckCircle2 className="h-3.5 w-3.5" /> Included in MVP 0
      </div>
    </motion.div>
  );
}

function ComingCard({ feature, index }: { feature: typeof comingSoon[0]; index: number }) {
  const { ref, isInView } = useReveal();
  const IconComponent = feature.icon;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay: index * 0.08 }}
      className="rounded-2xl border border-gray-200/60 bg-white p-6 shadow-soft opacity-85"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-text-muted">
        <IconComponent className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-serif text-base font-bold text-ink">{feature.title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">{feature.desc}</p>
      <span className="mt-4 inline-block rounded-full bg-gray-100 px-3 py-1 text-[10px] font-bold text-text-muted">
        Planned Milestone
      </span>
    </motion.div>
  );
}
