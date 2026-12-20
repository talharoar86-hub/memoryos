"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useInView } from "framer-motion";
import { ArrowRight, Check, Sparkles, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const plans = [
  {
    name: "Free Experience",
    badge: "MVP 0 Standard",
    price: "$0",
    period: "forever free",
    cta: "Create Free Story",
    href: "https://app.memoryos.com",
    featured: false,
    description: "Everything you need to turn your WhatsApp export into a story.",
    features: [
      "Import 1 WhatsApp chat export",
      "Full conversation parsing & statistics",
      "AI memory discovery & review",
      "Chapter book story reader",
      "Relationship Wrapped stats",
      "Basic studio visual outputs",
    ],
  },
  {
    name: "Keepsake Premium",
    badge: "Coming Soon",
    price: "$9",
    period: "one-time per story",
    cta: "Join Waitlist",
    href: "https://app.memoryos.com",
    featured: true,
    description: "Expanded themes, ultra high-resolution prints, and video exports.",
    features: [
      "Everything in Free Experience",
      "Unlimited AI memory extraction",
      "Premium story design themes",
      "High-resolution printable posters (PDF)",
      "Phone wallpaper & lock screen widgets",
      "Physical keepsake greeting card export",
      "HD video slideshow summary",
    ],
  },
];

function useReveal(threshold = 0.1) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export default function PricingPage() {
  return (
    <div className="pt-32 pb-24 bg-warm-ivory">
      <div className="container-custom section-padding">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Transparent Pricing
          </span>
          <h1 className="mt-6 font-serif text-4xl font-medium tracking-tight text-ink md:text-6xl">
            Simple pricing,{" "}
            <span className="italic text-primary-accent">beautiful memories.</span>
          </h1>
          <p className="mt-4 text-base text-text-secondary md:text-xl">
            Start completely free. Upgrade only when you want high-res printable keepsakes.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:max-w-4xl lg:mx-auto items-stretch">
          {plans.map((plan, i) => (
            <PricingCard key={plan.name} plan={plan} index={i} />
          ))}
        </div>

        <div className="mt-14 text-center">
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-text-muted">
            <ShieldCheck className="h-4 w-4 inline-block text-emerald-600 mr-1" />
            Zero subscription traps. MemoryOS processes your export privately without requiring recurring payment details.
          </p>
        </div>
      </div>
    </div>
  );
}

function PricingCard({ plan, index }: { plan: typeof plans[0]; index: number }) {
  const { ref, isInView } = useReveal();

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay: index * 0.15 }}
      className={cn(
        "relative flex flex-col justify-between rounded-3xl border p-8 shadow-soft transition-all duration-300 hover:shadow-floating",
        plan.featured
          ? "border-primary-accent/40 bg-white shadow-medium"
          : "border-gray-200/60 bg-white/80"
      )}
    >
      {plan.featured && (
        <span className="absolute -top-3.5 left-8 rounded-full bg-gradient-to-r from-primary to-primary-accent px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-soft">
          Recommended Keepsake
        </span>
      )}

      <div>
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-2xl font-bold text-ink">{plan.name}</h3>
          <span className="rounded-full bg-gray-100 px-3 py-1 text-[10px] font-bold text-text-muted uppercase">
            {plan.badge}
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-text-secondary">{plan.description}</p>

        <div className="mt-6 flex items-baseline gap-2 border-b border-gray-100 pb-6">
          <span className="font-serif text-5xl font-bold text-ink">{plan.price}</span>
          <span className="text-xs text-text-muted font-medium">{plan.period}</span>
        </div>

        <ul className="mt-6 space-y-3">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-3 text-xs leading-relaxed text-ink/90">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 flex-shrink-0 mt-0.5">
                <Check className="h-3 w-3" />
              </div>
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 pt-4">
        <Button
          href={plan.href}
          variant={plan.featured ? "primary" : "secondary"}
          className="w-full justify-center shadow-soft"
        >
          {plan.cta}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </motion.div>
  );
}
