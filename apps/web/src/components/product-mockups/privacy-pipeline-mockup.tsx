"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Lock, ShieldCheck, Sparkles, Check, EyeOff, Trash2, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function PrivacyPipelineMockup() {
  const [activeStep, setActiveStep] = React.useState<number>(1);

  const steps = [
    {
      id: 1,
      title: "Your Conversation",
      subtitle: "TXT / ZIP Upload",
      icon: Lock,
      badge: "Encrypted",
      desc: "WhatsApp chat export is uploaded directly to your isolated session.",
    },
    {
      id: 2,
      title: "Private Processing",
      subtitle: "Local / In-Memory",
      icon: ShieldCheck,
      badge: "Protected",
      desc: "Message parsing runs in a zero-retention private environment.",
    },
    {
      id: 3,
      title: "AI Analysis",
      subtitle: "Pattern Recognition",
      icon: Sparkles,
      badge: "Surfacing",
      desc: "AI identifies meaningful dates, trips, firsts, and inside jokes.",
    },
    {
      id: 4,
      title: "User Review & Control",
      subtitle: "Keep, Hide, Delete",
      icon: Check,
      badge: "You Decide",
      desc: "You have 100% control to keep memories or hide private chats.",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl">
      {/* Pipeline Nodes */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, idx) => {
          const IconComponent = step.icon;
          const isSelected = activeStep === step.id;
          return (
            <motion.div
              key={step.id}
              onClick={() => setActiveStep(step.id)}
              whileHover={{ scale: 1.02 }}
              className={cn(
                "cursor-pointer rounded-2xl border p-5 transition-all duration-300 relative overflow-hidden",
                isSelected
                  ? "border-primary-accent/40 bg-white shadow-medium"
                  : "border-gray-200/60 bg-white/70 shadow-soft hover:bg-white"
              )}
            >
              {isSelected && (
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-primary-accent" />
              )}

              <div className="flex items-center justify-between">
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                    isSelected ? "bg-primary text-white" : "bg-primary/5 text-primary"
                  )}
                >
                  <IconComponent className="h-5 w-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary-accent">
                  {step.badge}
                </span>
              </div>

              <h4 className="mt-4 font-serif text-base font-bold text-ink">{step.title}</h4>
              <p className="mt-0.5 text-xs text-text-muted">{step.subtitle}</p>
              <p className="mt-3 text-xs leading-relaxed text-text-secondary">{step.desc}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Interactive Control Sandbox */}
      <div className="mt-8 rounded-3xl border border-white/80 bg-white/95 p-6 shadow-soft backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h4 className="font-serif text-base font-bold text-ink flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Privacy Assurance Guarantee
            </h4>
            <p className="text-xs text-text-secondary mt-0.5">
              MemoryOS processes your conversations exclusively to build your memory story.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" /> No Ad Tracking
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
              <Lock className="h-3.5 w-3.5" /> Full User Control
            </span>
          </div>
        </div>

        {/* Control Buttons Demo */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
          <div className="rounded-xl border border-gray-200/60 bg-warm-ivory p-3">
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 mb-1.5">
              <Check className="h-4 w-4" />
            </div>
            <h5 className="text-xs font-bold text-ink">Keep</h5>
            <p className="text-[10px] text-text-muted mt-0.5">Save loved moments</p>
          </div>

          <div className="rounded-xl border border-gray-200/60 bg-warm-ivory p-3">
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 mb-1.5">
              <EyeOff className="h-4 w-4" />
            </div>
            <h5 className="text-xs font-bold text-ink">Hide</h5>
            <p className="text-[10px] text-text-muted mt-0.5">Keep private chats quiet</p>
          </div>

          <div className="rounded-xl border border-gray-200/60 bg-warm-ivory p-3">
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-700 mb-1.5">
              <Sparkles className="h-4 w-4" />
            </div>
            <h5 className="text-xs font-bold text-ink">Review</h5>
            <p className="text-[10px] text-text-muted mt-0.5">Inspect all AI tags</p>
          </div>

          <div className="rounded-xl border border-gray-200/60 bg-warm-ivory p-3">
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700 mb-1.5">
              <Trash2 className="h-4 w-4" />
            </div>
            <h5 className="text-xs font-bold text-ink">Delete</h5>
            <p className="text-[10px] text-text-muted mt-0.5">1-click complete wipe</p>
          </div>
        </div>
      </div>
    </div>
  );
}
