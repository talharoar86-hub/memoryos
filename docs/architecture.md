# MemoryOS Architecture Guide

This document describes the high-level architecture of MemoryOS, detailing layers, modules, and execution rules.

## Core Architectural Goal
MemoryOS is designed as a **Modular Monolith** inside a **Monorepo**. It achieves high scalability and future microservices readiness without the initial overhead of separate network-called services. 

All code is isolated into boundaries that prohibit circular dependencies, making it simple for AI coding agents to reason about specific domains.

---

## Workspace Structure

The monorepo is split into four root-level directories:

```
memoryos/
├── apps/               # Deployable user interfaces (web, mobile, admin)
├── packages/           # Shared business logic engines, types, styling, & libraries
├── services/           # Backend monolith API and functional sub-services
└── database/           # PostgreSQL definitions, seeds, and migrations using Drizzle ORM
```

---

## 1. Apps Layer (`apps/*`)
Each folder represents a single product frontend built using specific client frameworks. Apps contain presentation layouts, templates, and basic state variables. They do **not** calculate stats, verify permissions, or hit databases directly.

* **`apps/web` (Marketing & Landing)**
  * *Tech*: HTML / Vanilla CSS / Light JS or static Next.js.
  * *Purpose*: Conversions, explaining features, blogging, and pricing.
* **`apps/app` (Product Web Application)**
  * *Tech*: Next.js (mobile-first, PWA ready).
  * *Purpose*: The primary product site. WhatsApp uploads, memory timeline, and customization canvas.
* **`apps/mobile` (Native Application)**
  * *Tech*: Expo / React Native (TypeScript).
  * *Purpose*: iOS and Android builds sharing components and types from packages.
* **`apps/admin` (Backoffice Dashboard)**
  * *Tech*: Next.js (restricted access).
  * *Purpose*: Moderation, processing job control, template configuration, and auditing.

---

## 2. Shared Packages (`packages/*`)
Framework-agnostic domain code. Modules can be imported into other packages or frontends, provided they respect the dependency guidelines.

* **`packages/memory-engine`**: Shared domain logic for memories (source types: AI, Manual). Matches schemas, formats metadata, and filters tags.
* **`packages/story-engine`**: Combines memories into chronological chapters, stories, and theme templates.
* **`packages/wrapped-engine`**: Aggregates conversation statistics into insights.
* **`packages/studio-engine`**: Handles the design layout schemas, wallpapers/posters templates config, and composition rules.
* **`packages/themes`**: Houses design tokens (fonts, colors, gradients) for both web CSS and React Native styles.
* **`packages/ui`**: Cross-platform visual components.
* **`packages/api-client`**: SDK layer containing typescript client interfaces and TanStack query hooks.
* **`packages/auth`**: Permission gates, role definitions (`USER`, `ADMIN`), and session handling wrappers.
* **`packages/types` & `packages/schemas`**: Raw types and runtime Zod schemas.

---

## 3. Services Layer (`services/*`)
Represent isolated backend service systems. In early stages, they compile into a single Fastify bundle run inside `services/api`. However, their boundaries are clean enough that each can be split into a serverless function or container if scaling demands it.

* **`services/api`**: Monolith entrance gate; acts as an HTTP API router, auth gateway, and request forwarder. Built with Fastify.
* **`services/whatsapp`**: Parse raw `.txt` / `.zip` WhatsApp chats, extract emojis, calculate streaks, and normalize timestamps.
* **`services/ai`**: Versioned prompts and JSON parsers that handle LLM calls safely.
* **`services/media`**: Generates signed upload URLs, optimizes images, and structures asset assets.
* **`services/search`**: General database search and future vector embedding searches.
* **`services/notifications`**: Handles push notifications (Expo), emails, and SMS.
* **`services/billing`**: Integration wrapper for subscriptions and premium locks.

---

## 4. Database Layer (`database/`)
Persists data via PostgreSQL.
* Utilizes **Drizzle ORM** for developer flexibility and modular configuration.
* Tables are structured into multiple files under `database/schema/` (e.g. `users.ts`, `memories.ts`) to avoid AI-merge conflicts on single large schemas.

---

## Dependency Verification
To maintain modularity:
* Frontend apps must NEVER import packages/modules from `services/*` or `database/*` directly.
* Packages in `packages/*` must not import modules from `apps/*`.
* Engine logic must remain framework-free (e.g. no Next.js headers or Expo-specific native libraries inside `packages/memory-engine`).
