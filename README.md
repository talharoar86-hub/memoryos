# MemoryOS Monorepo

Production-level monorepo for MemoryOS — an AI-powered memory management platform.

## Structure

```
apps/
  web/          — Public marketing web app (memoryos.com)
  app/          — Main user application + PWA (app.memoryos.com)
  mobile/       — React Native mobile app
  admin/        — Admin dashboard

packages/
  types/        — Core TypeScript types
  schemas/      — Zod validation schemas
  memory-engine/ — Memory CRUD & search orchestration
  story-engine/  — Story generation & chapter synthesis
  wrapped-engine/ — Wrapped/recap generation
  studio-engine/ — Studio media processing
  themes/        — Design tokens & themes
  ui/            — Shared React components
  api-client/    — API client SDK
  auth/          — Auth utilities & role definitions
  utils/         — Shared utilities

services/
  api/           — REST API server (Fastify)
  whatsapp/      — WhatsApp ingestion service
  ai/            — AI classification & synthesis service
  media/         — Media processing service
  search/        — Search indexing service
  notifications/ — Notification service
  billing/       — Billing & subscription service

database/        — Drizzle ORM schema, migrations, seed
```

## Getting Started

### Prerequisites

- Node.js >= 18
- pnpm >= 9
- PostgreSQL (for database)
- Clerk account (for authentication)

### Install

```bash
pnpm install
```

### Configure Environment

Copy `.env.example` to `.env` and fill in your values.

### Develop

```bash
pnpm dev
```

### Build

```bash
pnpm build
```

### Lint

```bash
pnpm lint
```

## Stack

- **Runtime**: Node.js >= 18
- **Language**: TypeScript
- **Package Manager**: pnpm >= 9
- **Monorepo Tool**: Turborepo
- **Frontend**: Next.js 14 (App Router, React 18)
- **PWA**: Next.js PWA architecture (manifest + service worker)
- **Authentication**: Clerk
- **Backend Framework**: Fastify (REST API)
- **ORM**: Drizzle ORM
- **Database**: Supabase PostgreSQL
- **Validation**: Zod
- **API Client**: Fetch + TanStack Query
- **Client State**: Zustand where required
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **Animation**: Framer Motion, GSAP where needed
- **Icons**: Lucide

## Architecture

All clients share one backend:

```
Web (apps/web)        → memoryos.com
Product + PWA (apps/app) → app.memoryos.com
Future Mobile (apps/mobile)
Future Admin (apps/admin)
          ↓
     Shared API (services/api) — Fastify
          ↓
     Domain Services (services/*)
          ↓
     Drizzle ORM → Supabase PostgreSQL
```

Frontend apps must NEVER import directly from `services/*` or `database/*`. They communicate exclusively through `packages/api-client`.

## Authentication

Clerk owns identity. MemoryOS owns application data.

```
Clerk (Identity)
    ↓
Next.js Web + PWA
    ↓
  api-client
    ↓
Fastify Shared API
    ↓
Drizzle ORM
    ↓
Supabase PostgreSQL
```

## Documentation

See `docs/` for architecture, domain model, API, AI, database, security, and deployment docs.

## License

Private — MemoryOS