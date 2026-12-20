"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { StoryReaderMockup } from "@/components/product-mockups/story-reader-mockup";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function StorySection() {
  const { ref, isInView } = useReveal();

  return (
    <section ref={ref} className="py-20 md:py-32 bg-white/50 relative overflow-hidden">
      <div className="container-custom section-padding">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Chapter Stories
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            Every relationship{" "}
            <span className="italic text-primary-accent">has chapters.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            Your WhatsApp messages become an immersive digital book, organized into chapters that capture the arc of your journey together.
          </p>
        </motion.div>

        {/* Interactive Story Reader Mockup */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-14"
        >
          <StoryReaderMockup />
        </motion.div>
      </div>
    </section>
  );
}
