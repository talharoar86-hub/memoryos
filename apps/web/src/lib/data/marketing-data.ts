export interface MemoryItem {
  id: string;
  title: string;
  date: string;
  location?: string;
  quote: string;
  category: "firsts" | "travel" | "late-night" | "inside-joke";
  emoji: string;
}

export interface ChapterItem {
  id: number;
  number: string;
  title: string;
  subtitle: string;
  excerpt: string;
  dateRange: string;
  imageEmoji: string;
  bgGradient: string;
}

export interface StudioAsset {
  id: string;
  title: string;
  category: "Poster" | "Wallpaper" | "Card";
  subtitle: string;
  previewEmoji: string;
  badge?: string;
  styles: string[];
}

export interface RoadmapMilestone {
  phase: string;
  title: string;
  description: string;
  status: "current" | "upcoming";
  highlights: string[];
}

export const HERO_DATA = {
  label: "MemoryOS • MVP 0",
  headlinePre: "Your conversations",
  headlineEmphasized: "have a story.",
  subheadline:
    "Turn your WhatsApp relationship into a beautiful story of the moments, messages, and memories you shared.",
  ctaPrimary: "Create Our Story",
  ctaSecondary: "See Example",
  ctaDestination: "https://app.memoryos.com",
};

export const TRANSFORMATION_METRICS = [
  { value: "28,421", label: "Messages", detail: "Exchanged across 2 years" },
  { value: "732", label: "Days", detail: "Of unbroken connection" },
  { value: "156", label: "Memories", detail: "Surfaced automatically by AI" },
  { value: "2", label: "People", detail: "One unforgettable story" },
];

export const DEMO_MEMORIES: MemoryItem[] = [
  {
    id: "mem-1",
    title: "Your First 'I Love You'",
    date: "March 14, 2024",
    location: "11:48 PM • Late Night Chat",
    quote:
      "I didn't know then, but this was the moment everything changed. Three words that would echo through thousands of messages, late-night calls, and a lifetime of memories yet to come.",
    category: "firsts",
    emoji: "💖",
  },
  {
    id: "mem-2",
    title: "Our First Trip Together",
    date: "July 22, 2024",
    location: "Lahore • Weekend Getaway",
    quote: "Packing bags at 2 AM after agreeing 'we should just leave right now.'",
    category: "travel",
    emoji: "✈️",
  },
  {
    id: "mem-3",
    title: "The 7-Hour Phone Call",
    date: "November 3, 2024",
    location: "7h 42m duration",
    quote: "Falling asleep on call while whispering 'are you still awake?'",
    category: "late-night",
    emoji: "🌙",
  },
  {
    id: "mem-4",
    title: "The Chai Inside Joke",
    date: "Repeated 24 times",
    location: "Daily Ritual",
    quote: "'Chai is not a drink, it is emotional support.'",
    category: "inside-joke",
    emoji: "☕",
  },
  {
    id: "mem-5",
    title: "The Rainy Evening Voice Note",
    date: "October 18, 2024",
    location: "4:12 Voice Note",
    quote: "You recorded the sound of rain outside your window just to send it to me.",
    category: "late-night",
    emoji: "🌧️",
  },
];

export const STORY_CHAPTERS: ChapterItem[] = [
  {
    id: 1,
    number: "01",
    title: "The Beginning",
    subtitle: "A simple 'hey' that started it all",
    excerpt:
      "It started with a simple 'hey.' You never knew that one message would turn into thousands of conversations, inside jokes, late-night voice notes, and a story you'd want to keep forever.",
    dateRange: "Spring 2024",
    imageEmoji: "🌱",
    bgGradient: "from-primary/10 via-soft-peach/20 to-primary-accent/10",
  },
  {
    id: 2,
    number: "02",
    title: "Getting Closer",
    subtitle: "When late nights became normal",
    excerpt:
      "Conversations shifted from casual catchups to 2 AM phone calls about dreams, fears, and everything in between. The distance started feeling smaller each day.",
    dateRange: "Summer 2024",
    imageEmoji: "🌙",
    bgGradient: "from-muted-lavender/20 via-primary-accent/10 to-soft-peach/20",
  },
  {
    id: 3,
    number: "03",
    title: "The Inside Jokes",
    subtitle: "A secret language just for two",
    excerpt:
      "Phrases that mean nothing to anyone else became your shared dialect. 18 repeated memes, 42 voice notes of laughter, and endless tea references.",
    dateRange: "Autumn 2024",
    imageEmoji: "✨",
    bgGradient: "from-soft-sage/20 via-primary/5 to-muted-lavender/20",
  },
  {
    id: 4,
    number: "04",
    title: "The Big Moments",
    subtitle: "Trips, celebrations & milestones",
    excerpt:
      "From packing bags for Lahore at 2 AM to celebrating birthdays across screens. The moments that defined the rhythm of your bond.",
    dateRange: "Winter 2024",
    imageEmoji: "🗺️",
    bgGradient: "from-primary-accent/15 via-soft-peach/30 to-primary/10",
  },
  {
    id: 5,
    number: "05",
    title: "Where You Are Now",
    subtitle: "732 days and counting",
    excerpt:
      "Look back at how far you've come. 28,421 messages later, your story is still being written — richer, deeper, and more meaningful than ever.",
    dateRange: "Present Day",
    imageEmoji: "💌",
    bgGradient: "from-primary/15 via-muted-lavender/30 to-primary-accent/20",
  },
];

export const WRAPPED_STATS = {
  daysTogether: 732,
  totalMessages: "28,421",
  longestCall: "7h 42m",
  peakTime: "11 PM – 1 AM",
  topEmoji: "❤️",
  topEmojiCount: 3412,
  mostActiveMonth: "August 2024",
  weeklyActivity: [
    { day: "Mon", count: 45, label: "450 msgs" },
    { day: "Tue", count: 72, label: "720 msgs" },
    { day: "Wed", count: 58, label: "580 msgs" },
    { day: "Thu", count: 90, label: "900 msgs" },
    { day: "Fri", count: 110, label: "1.1k msgs" },
    { day: "Sat", count: 145, label: "1.4k msgs" },
    { day: "Sun", count: 125, label: "1.2k msgs" },
  ],
};

export const STUDIO_ASSETS: StudioAsset[] = [
  {
    id: "poster-1",
    title: "Our First Trip Poster",
    category: "Poster",
    subtitle: "Lahore • March 2024",
    previewEmoji: "🖼️",
    badge: "Popular",
    styles: ["Minimal Editorial", "Cinematic Dark", "Vintage Polaroid"],
  },
  {
    id: "wallpaper-1",
    title: "Lock Screen Keepsake",
    category: "Wallpaper",
    subtitle: "732 Days • One Story",
    previewEmoji: "📱",
    styles: ["Minimal Quote", "Aesthetic Date", "Photo Memory"],
  },
  {
    id: "card-1",
    title: "Anniversary Keepsake Card",
    category: "Card",
    subtitle: "28,421 Messages Together",
    previewEmoji: "💌",
    badge: "New",
    styles: ["Gold Foil Accent", "Matte Rose", "Classic Serif"],
  },
];

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    phase: "MVP 0",
    title: "WhatsApp → Story",
    description: "Export WhatsApp chat, discover memories with AI, read chapter stories, generate Wrapped statistics.",
    status: "current",
    highlights: ["WhatsApp Chat Import", "AI Memory Discovery", "Chapter Book Reader", "Relationship Wrapped"],
  },
  {
    phase: "MVP 1",
    title: "Memory Map & Interactive Timeline",
    description: "Explore your shared history geographically on an interactive map and chronological timeline slider.",
    status: "upcoming",
    highlights: ["Interactive Location Map", "Chronological Timeline", "Manual Memory Additions"],
  },
  {
    phase: "MVP 2",
    title: "Advanced Keepsake Studio & Video Summaries",
    description: "Export high-resolution posters, print-ready books, phone wallpapers, and animated video slideshows.",
    status: "upcoming",
    highlights: ["Print-Ready PDF Books", "Animated Video Summaries", "Custom Theme Engine"],
  },
  {
    phase: "MVP 3",
    title: "Shared Couple Space",
    description: "A joint private digital sanctuary where both partners can contribute memories and notes in real time.",
    status: "upcoming",
    highlights: ["Dual-User Sync", "Shared Memory Vault", "Anniversary Reminders"],
  },
  {
    phase: "MVP 4",
    title: "Memory Graph & AI Relationship Insights",
    description: "Deep natural language connection graphs highlighting communication patterns and emotional milestones.",
    status: "upcoming",
    highlights: ["Sentiment Evolution Graphs", "Communication Milestones", "Personalized Insights"],
  },
];
