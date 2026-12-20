"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { PrivacyPipelineMockup } from "@/components/product-mockups/privacy-pipeline-mockup";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Lock, ArrowRight } from "lucide-react";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function PrivacySection() {
  const { ref, isInView } = useReveal();

  return (
    <section ref={ref} className="py-20 md:py-32 relative overflow-hidden">
      <div className="container-custom section-padding">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-emerald-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Privacy & Trust
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            Your memories are{" "}
            <span className="italic text-primary-accent">yours.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            Your personal conversations belong to you. MemoryOS is designed with strict privacy controls so you are always in total command of what stays and what is hidden.
          </p>
        </motion.div>

        {/* Visual Privacy Pipeline */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-14"
        >
          <PrivacyPipelineMockup />
        </motion.div>

        <div className="mt-12 text-center">
          <Button href="/privacy" variant="secondary" className="border-gray-200/80 bg-white">
            Read Full Privacy Policy
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
