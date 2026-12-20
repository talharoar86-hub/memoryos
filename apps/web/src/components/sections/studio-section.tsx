"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import { StudioCollageMockup } from "@/components/product-mockups/studio-collage-mockup";

function useReveal(threshold = 0.15) {
  const ref = React.useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: threshold });
  return { ref, isInView };
}

export function StudioSection() {
  const { ref, isInView } = useReveal();

  return (
    <section ref={ref} className="py-20 md:py-32 bg-white/60 relative overflow-hidden">
      <div className="container-custom section-padding">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            Memory Studio
          </span>
          <h2 className="mt-6 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl md:text-5xl">
            Turn your memories into{" "}
            <span className="italic text-primary-accent">something you can keep.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-text-secondary md:text-lg">
            MemoryOS Studio transforms your favorite moments into printable wall posters, phone lock screen wallpapers, and physical keepsake cards.
          </p>
        </motion.div>

        {/* Visual Studio Collage Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="mt-14"
        >
          <StudioCollageMockup />
        </motion.div>
      </div>
    </section>
  );
}
