"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { STORY_CHAPTERS, ChapterItem } from "@/lib/data/marketing-data";
import { BookOpen, ChevronRight, ChevronLeft, Heart, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function StoryReaderMockup() {
  const [activeChapterId, setActiveChapterId] = React.useState<number>(1);
  const activeChapter: ChapterItem =
    STORY_CHAPTERS.find((c) => c.id === activeChapterId) || STORY_CHAPTERS[0];

  const handleNext = () => {
    setActiveChapterId((prev) => (prev < STORY_CHAPTERS.length ? prev + 1 : 1));
  };

  const handlePrev = () => {
    setActiveChapterId((prev) => (prev > 1 ? prev - 1 : STORY_CHAPTERS.length));
  };

  return (
    <div className="mx-auto w-full max-w-4xl">
      {/* Chapter Tabs Header */}
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        {STORY_CHAPTERS.map((chapter) => {
          const isActive = chapter.id === activeChapterId;
          return (
            <button
              key={chapter.id}
              onClick={() => setActiveChapterId(chapter.id)}
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-300",
                isActive
                  ? "bg-primary text-white shadow-soft scale-[1.03]"
                  : "bg-white/80 text-text-secondary border border-gray-200/60 hover:bg-white hover:text-ink"
              )}
            >
              <span className={cn("font-serif text-xs", isActive ? "text-primary-accent" : "text-text-muted")}>
                {chapter.number}
              </span>
              <span>{chapter.title}</span>
            </button>
          );
        })}
      </div>

      {/* Main Book Reader Container */}
      <div className="relative rounded-3xl border border-white/70 bg-white/90 shadow-floating backdrop-blur-xl overflow-hidden p-6 md:p-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeChapter.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.4 }}
            className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-center"
          >
            {/* Visual Cover / Image side */}
            <div className="md:col-span-5">
              <div
                className={cn(
                  "relative aspect-[4/5] w-full rounded-2xl p-6 shadow-medium flex flex-col justify-between overflow-hidden bg-gradient-to-br border border-white/60",
                  activeChapter.bgGradient
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white/80 backdrop-blur-md px-3 py-1 text-[11px] font-bold tracking-widest text-primary uppercase">
                    Chapter {activeChapter.number}
                  </span>
                  <span className="text-xs font-medium text-text-muted">{activeChapter.dateRange}</span>
                </div>

                <div className="my-auto text-center">
                  <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-3xl bg-white/80 shadow-soft text-4xl backdrop-blur-md">
                    {activeChapter.imageEmoji}
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-ink">{activeChapter.title}</h3>
                  <p className="mt-1 text-xs text-text-secondary">{activeChapter.subtitle}</p>
                </div>

                <div className="flex items-center justify-between border-t border-black/5 pt-3 text-[11px] text-text-muted font-medium">
                  <span>MemoryOS Keepsake</span>
                  <span>{activeChapter.number} / 05</span>
                </div>
              </div>
            </div>

            {/* Editorial Content side */}
            <div className="md:col-span-7 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-primary-accent uppercase tracking-wider mb-2">
                  <BookOpen className="h-4 w-4" />
                  Relationship Story Reader
                </div>
                <h2 className="font-serif text-3xl font-bold text-ink md:text-4xl leading-tight">
                  {activeChapter.title}
                </h2>
                <p className="mt-1 text-sm font-medium text-text-muted italic">{activeChapter.subtitle}</p>

                <div className="my-6 rounded-2xl bg-warm-ivory/80 p-5 border border-primary-accent/15">
                  <p className="font-serif text-base leading-relaxed text-ink/90 italic">
                    "{activeChapter.excerpt}"
                  </p>
                </div>
              </div>

              {/* Navigation Controls */}
              <div className="flex items-center justify-between border-t border-gray-100 pt-4 mt-2">
                <button
                  onClick={handlePrev}
                  className="flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-ink transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous Chapter
                </button>

                <div className="flex items-center gap-1">
                  {STORY_CHAPTERS.map((c) => (
                    <span
                      key={c.id}
                      className={cn(
                        "h-2 rounded-full transition-all duration-300",
                        c.id === activeChapterId ? "w-6 bg-primary-accent" : "w-2 bg-gray-200"
                      )}
                    />
                  ))}
                </div>

                <button
                  onClick={handleNext}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-accent transition-colors"
                >
                  Next Chapter <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
