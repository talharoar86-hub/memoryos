# MemoryOS Product & Roadmap Specification

MemoryOS is a personal relationship-memory platform that transforms conversation transcripts (AI Memories) and user-written milestones (Manual Memories) into rich media, narratives, and printed assets.

---

## 1. Product Core Features

### AI Memories (Imported Chats)
* **Source**: WhatsApp `.txt` or `.zip` file exports.
* **Pipeline**: Parser -> Normalizer -> Analytics Evaluator -> LLM Milestones Extractor -> Memory Object.
* **Outputs**: Relational analytics, emotional highlights, inside jokes, "wrapped" summaries, and Story themes.

### Manual Memories & DreamMap
* **Source**: User entries.
* **Attributes**: Title, date, GPS coordinate location, descriptions, notes, tags, media URLs.
* **Features**: Interactive memory map (DreamMap), custom milestones (e.g. Wedding, Anniversaries), and a chronologically organized timeline.

### Memory Studio
* **Concept**: Configuration-driven design generator. Users input a Memory and compile it into a layout.
* **Themes**: Romantic, Minimal, Cinematic, Vintage, Retro, Vintage, Travel, Scrapbook.
* **Layout formats**: Posters, Cards, Mobile Wallpapers, Instagram Stories, Cinematic slideshow videos, and Photo books.

---

## 2. MVP Roadmap

### MVP 0: Validation & Landing
* **Goal**: Validate user interest in chat-to-memory processing.
* **Features**:
  * Marketing landing page with pricing mockups.
  * Web app auth and relationship onboarding wizard (input partner details).
  * WhatsApp chat uploader with progress tracker.
  * Basic WhatsApp parsing and text-based analytics (emoji count, top dates, peak active times).
  * AI memory extraction showing inside jokes and emotional quotes.
  * Memory Studio Lite: Download single Posters and mobile Wallpapers from processed AI Memories.
  * Mobile-first responsive web design.

### MVP 1: Memory Platform & Timeline
* **Goal**: Enable manual logging, native usage, and interactive visualization.
* **Features**:
  * Manual Memory creator: Add description, date, location (coordinates), tags, and upload photos/audio notes.
  * Chronological Timeline: Merged view of AI memories and Manual memories with search and filters (by source, date, tag).
  * DreamMap: Interactively place memories onto a map layer, cluster pins, and draw travel routes.
  * Native Mobile Apps: iOS and Android applications developed with **Expo + React Native**, consuming the same backend API client.

### MVP 2: Advanced Studio & Premium Subscriptions
* **Goal**: Monetization and advanced export options.
* **Features**:
  * Memory Studio: Templates engine backing Photo Book generation, Cinematic Reels, PDF exports, and print-ready card assets.
  * Theme configurator: Data-driven style selectors (e.g., retro grids, glassmorphism card templates).
  * Subscriptions (Premium tier): Paywalled premium themes, HD PDF printing outputs, unlimited chat parsing uploads, and extended video compilation features.

### MVP 3: Shared Couple Space
* **Goal**: Collaborative relationship accounts.
* **Features**:
  * Partner Invitations: Linking two accounts under one joint "Relationship" model.
  * Shared Memories: Collaborative timelines where both partners can add memories, leave comments, tag each other, and post emoji reactions.
  * Group Permissions: Visibility toggles (e.g. "Only Me" vs. "Shared with Partner").

### MVP 4: AI Memory Graph
* **Goal**: Deep relationship analytics and automatic memory generation.
* **Features**:
  * Semantic Search: Look up memories by abstract queries (e.g. "when did we talk about moving to another city?").
  * AI Memory Graph: Map entities (People, Places, Events, Topics, Emotions) and their links.
  * Automated Discovery: System triggers prompts pointing out connections, such as "You both visit [Place Name] every September."
