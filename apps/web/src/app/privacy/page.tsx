"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronDown, ShieldCheck, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const sections = [
  {
    title: "1. What data we process",
    content:
      "When you use MemoryOS, you upload your WhatsApp conversation export (.txt or .zip). We process these messages to parse timelines, calculate statistics (days, message counts, top emojis), and surface meaningful memories. We process only the conversation data you voluntarily upload.",
  },
  {
    title: "2. How your conversation is used",
    content:
      "Your conversation data is used solely to generate your MemoryOS story, Wrapped statistics, and visual keepsake assets. We do not sell your personal data, rent your conversations, or use your chat text for third-party advertising.",
  },
  {
    title: "3. User control & privacy review",
    content:
      "You retain full control over your memories. Before any story or keepsake is generated, you can review surfaced memories and choose to keep or hide any specific chat highlight. Hidden memories will never appear in exported outputs.",
  },
  {
    title: "4. Data retention & deletion",
    content:
      "We retain uploaded chat files only for the active duration of your generation session. You may request immediate deletion of your processed data at any time.",
  },
  {
    title: "5. Processing security",
    content:
      "We implement industry-standard encryption in transit and at rest to protect your uploads. Processing occurs in isolated, zero-retention environments.",
  },
  {
    title: "6. Contact & Data Officer",
    content:
      "If you have questions regarding your data privacy or wish to request data deletion, please contact privacy@memoryos.com.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="pt-32 pb-24 bg-warm-ivory">
      <div className="container-custom section-padding">
        <div className="mx-auto max-w-3xl">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-text-muted hover:text-primary mb-6 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>

          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink md:text-6xl">
            Privacy <span className="italic text-primary-accent">Policy</span>
          </h1>
          <p className="mt-3 text-sm text-text-secondary">
            Last updated: August 2026 • Effective for all MemoryOS users
          </p>

          <div className="mt-10 rounded-2xl bg-white p-6 border border-emerald-200/60 shadow-soft flex items-center gap-4">
            <ShieldCheck className="h-8 w-8 text-emerald-600 flex-shrink-0" />
            <p className="text-xs leading-relaxed text-text-secondary">
              <strong className="text-ink font-semibold">Privacy First Guarantee:</strong> Your WhatsApp exports are used exclusively to create your memory story. We never sell your data or display third-party ads.
            </p>
          </div>

          <div className="mt-10 space-y-4">
            {sections.map((section, idx) => (
              <PrivacyAccordionItem key={section.title} section={section} index={idx} />
            ))}
          </div>

          <div className="mt-12">
            <Button href="/" variant="secondary" className="border-gray-200">
              <ArrowLeft className="mr-2 h-4 w-4" /> Return to MemoryOS
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PrivacyAccordionItem({ section, index }: { section: typeof sections[0]; index: number }) {
  const [open, setOpen] = React.useState<boolean>(index < 2); // First 2 open by default for readability

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      className="rounded-2xl border border-gray-200/60 bg-white shadow-soft overflow-hidden"
    >
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between p-6 text-left hover:bg-gray-50/50 transition-colors"
      >
        <h3 className="font-serif text-lg font-bold text-ink">{section.title}</h3>
        <ChevronDown
          className={cn(
            "h-5 w-5 text-text-muted transition-transform duration-300",
            open && "rotate-180 text-primary-accent"
          )}
        />
      </button>
      {open && (
        <div className="px-6 pb-6 text-sm leading-relaxed text-text-secondary border-t border-gray-100 pt-4">
          {section.content}
        </div>
      )}
    </motion.div>
  );
}
