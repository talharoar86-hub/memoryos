import type { Config } from "tailwindcss";

const config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#3B1F38",
        "primary-accent": "#E89AAE",
        background: "#FFF9F7",
        ink: "#171318",
        "muted-lavender": "#C9B7D8",
        "soft-peach": "#F5D8D0",
        "soft-sage": "#AFC8B7",
        "warm-ivory": "#FFF9F7",
        "text-primary": "#171318",
        "text-secondary": "#6B655A",
        "text-muted": "#A8A49B",
      },
      fontFamily: {
        sans: ["Segoe UI", "sans-serif"],
        serif: ["Segoe UI", "sans-serif"],
      },
      borderRadius: {
        xl: "28px",
        lg: "24px",
        md: "16px",
        sm: "12px",
        pill: "9999px",
      },
      boxShadow: {
        subtle: "0 2px 10px rgba(23, 19, 24, 0.03)",
        soft: "0 4px 20px rgba(23, 19, 24, 0.05)",
        medium: "0 8px 30px rgba(23, 19, 24, 0.08)",
        elevated: "0 16px 40px rgba(23, 19, 24, 0.12)",
        glow: "0 0 40px rgba(232, 154, 174, 0.2)",
        "glow-plum": "0 0 40px rgba(59, 31, 56, 0.15)",
        floating: "0 20px 50px -10px rgba(23, 19, 24, 0.15)",
      },
      animation: {
        "fade-in": "fadeIn 0.6s ease-out forwards",
        "slide-up": "slideUp 0.7s ease-out forwards",
        pulse: "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        float: "float 6s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
