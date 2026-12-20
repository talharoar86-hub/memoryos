"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { WRAPPED_STATS } from "@/lib/data/marketing-data";
import { BarChart3, Heart, MessageSquare, Clock, Calendar, Sparkles } from "lucide-react";

export function WrappedActivityChart() {
  const [hoveredBar, setHoveredBar] = React.useState<number | null>(5); // Default to Saturday

  return (
    <div className="w-full space-y-6">
      {/* SVG Interactive Activity Chart */}
      <div className="relative rounded-3xl border border-gray-200/60 bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-primary-accent">
              Message Density
            </span>
            <h4 className="text-base font-semibold text-ink">Weekly Conversation Rhythm</h4>
          </div>
          <span className="rounded-full bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
            Peak: Saturday (1.4k)
          </span>
        </div>

        <div className="relative h-44 w-full">
          <svg viewBox="0 0 400 160" className="h-full w-full overflow-visible">
            <defs>
              <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E89AAE" stopOpacity="1" />
                <stop offset="100%" stopColor="#3B1F38" stopOpacity="0.8" />
              </linearGradient>
              <linearGradient id="barGradHighlight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E89AAE" stopOpacity="1" />
                <stop offset="100%" stopColor="#E89AAE" stopOpacity="0.4" />
              </linearGradient>
            </defs>

            {/* Grid Lines */}
            {[40, 80, 120].map((y, idx) => (
              <line
                key={idx}
                x1="0"
                y1={y}
                x2="400"
                y2={y}
                stroke="#F0ECE9"
                strokeDasharray="4 4"
              />
            ))}

            {/* Bar Charts */}
            {WRAPPED_STATS.weeklyActivity.map((item, i) => {
              const x = 30 + i * 54;
              const maxVal = 160;
              const barHeight = (item.count / maxVal) * 110;
              const y = 130 - barHeight;
              const isSelected = hoveredBar === i;

              return (
                <g
                  key={item.day}
                  onMouseEnter={() => setHoveredBar(i)}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  {/* Hover tooltip indicator */}
                  {isSelected && (
                    <g>
                      <rect
                        x={x - 22}
                        y={y - 24}
                        width={44}
                        height={18}
                        rx={6}
                        fill="#171318"
                      />
                      <text
                        x={x}
                        y={y - 12}
                        textAnchor="middle"
                        fill="#FFF"
                        fontSize="9"
                        fontWeight="bold"
                      >
                        {item.label}
                      </text>
                    </g>
                  )}

                  {/* Main Bar */}
                  <rect
                    x={x - 14}
                    y={y}
                    width={28}
                    height={barHeight}
                    rx={8}
                    fill={isSelected ? "url(#barGradHighlight)" : "url(#barGrad)"}
                    className="transition-all duration-300"
                    opacity={isSelected ? 1 : 0.75}
                  />

                  {/* X Axis Label */}
                  <text
                    x={x}
                    y={150}
                    textAnchor="middle"
                    className={`text-[11px] font-sans font-medium ${
                      isSelected ? "fill-primary font-bold" : "fill-text-muted"
                    }`}
                  >
                    {item.day}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <p className="mt-2 text-center text-xs text-text-muted italic">
          Hover over bars to inspect daily message totals
        </p>
      </div>
    </div>
  );
}
