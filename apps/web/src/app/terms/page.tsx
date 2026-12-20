"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

const sections = [
  {
    title: "1. Acceptance of terms",
    content:
      "By accessing or using MemoryOS, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use the service.",
  },
  {
    title: "2. Description of service",
    content:
      "MemoryOS is a web platform that transforms exported WhatsApp conversations into digital chapter stories, relationship Wrapped statistics, and visual keepsake assets. The service is provided on an as-is basis and may be updated continuously.",
  },
  {
    title: "3. User responsibilities & content rights",
    content:
      "You are solely responsible for the content you upload. You affirm that you have the right and consent to upload conversation data involving yourself and participating parties. You agree not to upload content that violates third-party rights or applicable laws.",
  },
  {
    title: "4. Intellectual property",
    content:
      "MemoryOS and its original branding, software, designs, and features remain the exclusive property of MemoryOS. Generated stories and keepsakes based on your personal data are yours to keep and share.",
  },
  {
    title: "5. Limitation of liability",
    content:
      "MemoryOS shall not be liable for any indirect, incidental, special, or consequential damages resulting from your use or inability to use the service.",
  },
  {
    title: "6. Changes to terms",
    content:
      "We reserve the right to modify these terms at any time. Notice of material updates will be posted on this page with an updated revision date.",
  },
];

export default function TermsPage() {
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
            Terms of <span className="italic text-primary-accent">Service</span>
          </h1>
          <p className="mt-3 text-sm text-text-secondary">
            Last updated: August 2026 • MemoryOS MVP 0
          </p>

          <div className="mt-10 space-y-6">
            {sections.map((section, idx) => (
              <motion.div
                key={section.title}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="rounded-2xl border border-gray-200/60 bg-white p-6 shadow-soft md:p-8"
              >
                <h3 className="font-serif text-lg font-bold text-ink">{section.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-text-secondary">{section.content}</p>
              </motion.div>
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
