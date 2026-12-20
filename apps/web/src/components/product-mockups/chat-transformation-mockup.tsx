"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Sparkles, Heart, Lock, CheckCircle2, ShieldCheck } from "lucide-react";

export function ChatTransformationMockup() {
  return (
    <div className="relative mx-auto w-full max-w-4xl">
      {/* Background Soft Glow */}
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-primary-accent/20 via-muted-lavender/15 to-soft-peach/25 blur-2xl -z-10" />

      <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* Layer 1: WhatsApp Chat Window (Left / Top) */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="lg:col-span-5 rounded-3xl border border-white/70 bg-white/90 p-5 shadow-elevated backdrop-blur-xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-primary to-primary-accent text-white font-bold text-sm shadow-soft">
                S
                <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-ink">Sara ❤️</h4>
                <p className="text-[11px] text-text-muted">Online • 28,421 messages</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3 w-3" />
              WhatsApp Export
            </div>
          </div>

          {/* Chat Bubble Sequence */}
          <div className="mt-4 space-y-3 text-xs leading-relaxed">
            <div className="flex justify-start">
              <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-gray-100/90 px-3.5 py-2.5 text-ink shadow-subtle">
                Hey, packing my bags! Remember that weekend trip to Lahore? ✈️
                <span className="mt-1 block text-[9px] text-text-muted text-right">11:42 PM</span>
              </div>
            </div>

            <div className="flex justify-end">
              <motion.div
                animate={{ scale: [1, 1.02, 1] }}
                transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary/10 border border-primary-accent/30 px-3.5 py-2.5 text-ink shadow-soft relative"
              >
                <div className="absolute -left-2 top-2 h-2 w-2 rounded-full bg-primary-accent animate-ping" />
                Of course! That was the exact night we realized this is forever 🥺💖
                <span className="mt-1 block text-[9px] text-primary-accent font-semibold text-right">11:45 PM</span>
              </motion.div>
            </div>

            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-gray-100/90 px-3.5 py-2.5 text-ink shadow-subtle">
                I still re-read those messages late at night.
                <span className="mt-1 block text-[9px] text-text-muted text-right">11:48 PM</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Layer 2 & 3: Transformation Connector & AI Discovery Tag (Middle) */}
        <div className="hidden lg:col-span-2 lg:flex lg:flex-col lg:items-center lg:justify-center">
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="flex flex-col items-center gap-2"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-primary-accent/30 shadow-glow text-primary-accent">
              <Sparkles className="h-6 w-6" />
            </div>
            <span className="rounded-full bg-primary-accent/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
              AI Discovery
            </span>
          </motion.div>
        </div>

        {/* Layer 4 & 5: Generated Memory Card & Story Book Cover (Right / Bottom) */}
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="lg:col-span-5 relative"
        >
          {/* Main Memory Card */}
          <div className="rounded-3xl border border-primary-accent/20 bg-white p-6 shadow-floating backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-accent/10 px-3 py-1 text-xs font-semibold text-primary">
                <Sparkles className="h-3.5 w-3.5 text-primary-accent" />
                Meaningful Moment Found
              </span>
              <span className="text-xs font-medium text-text-muted">March 14, 2024</span>
            </div>

            <div className="mt-4 rounded-2xl bg-gradient-to-br from-primary/5 via-primary-accent/5 to-soft-peach/20 p-4 border border-primary-accent/15">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-soft text-2xl">
                  ✈️
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-ink">Our First Trip Together</h3>
                  <p className="text-xs text-text-secondary">Lahore • 732 Days Ago</p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-text-secondary italic">
                "That was the exact night we realized this is forever..."
              </p>
            </div>

            {/* Micro Story Cover Overlay preview */}
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <div className="h-6 w-6 rounded-lg bg-primary text-white flex items-center justify-center text-[10px] font-serif font-bold">
                  01
                </div>
                Chapter 01: The Beginning
              </div>
              <span className="text-[11px] font-medium text-primary-accent underline underline-offset-2">
                View Keepsake →
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
