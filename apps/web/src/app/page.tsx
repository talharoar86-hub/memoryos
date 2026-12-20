"use client";

import * as React from "react";
import { HeroSection } from "@/components/sections/hero-section";
import { TransformationSection } from "@/components/sections/transformation-section";
import { HowItWorksSection } from "@/components/sections/how-it-works-section";
import { AiMemoriesSection } from "@/components/sections/ai-memories-section";
import { StorySection } from "@/components/sections/story-section";
import { WrappedSection } from "@/components/sections/wrapped-section";
import { StudioSection } from "@/components/sections/studio-section";
import { PrivacySection } from "@/components/sections/privacy-section";
import { ExampleStorySection } from "@/components/sections/example-story-section";
import { RoadmapSection } from "@/components/sections/roadmap-section";
import { FinalCtaSection } from "@/components/sections/final-cta-section";

export default function Home() {
  return (
    <div className="relative overflow-hidden bg-warm-ivory">
      <HeroSection />
      <TransformationSection />
      <HowItWorksSection />
      <AiMemoriesSection />
      <StorySection />
      <WrappedSection />
      <StudioSection />
      <PrivacySection />
      <ExampleStorySection />
      <RoadmapSection />
      <FinalCtaSection />
    </div>
  );
}