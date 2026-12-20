# Database Architecture

## Overview

MemoryOS uses Supabase PostgreSQL as its database provider, accessed through Drizzle ORM.

## Key Principles

- **Supabase = PostgreSQL infrastructure only**
- **No Supabase Auth** — Clerk handles authentication
- **No direct Supabase client from Next.js** — All data access goes through Fastify API
- **Drizzle = schema and query abstraction**

## Technology

- **Provider**: Supabase PostgreSQL
- **ORM**: Drizzle ORM
- **Migration**: Drizzle Kit
- **Connection**: Server-side only via `postgres` driver

## Directory Structure

```
database/
├── drizzle.config.ts
├── package.json
├── src/
│   ├── index.ts
│   ├── schema/
│   │   ├── index.ts
│   │   ├── users.ts
│   │   ├── relationships.ts
│   │   ├── memories.ts
│   │   ├── stories.ts
│   │   ├── studio.ts
│   │   ├── billing.ts
│   │   └── jobs.ts
│   ├── migrations/
│   └── seeds/
└── tsconfig.json
```

## User Identity Schema

```typescript
users: {
  id: uuid (primary key, auto-generated)
  clerkUserId: varchar(255) UNIQUE NOT NULL
  email: varchar(255) UNIQUE NOT NULL
  name: varchar(255)
  avatarUrl: varchar(512)
  role: varchar(50) DEFAULT 'USER' NOT NULL
  createdAt: timestamp DEFAULT now() NOT NULL
  updatedAt: timestamp DEFAULT now() NOT NULL
}
```

The `clerkUserId` is the stable foreign key linking Clerk identity to MemoryOS application data.

## Access Pattern

```
Frontend → API Client → Fastify API → Services → Drizzle → Supabase PostgreSQL
```

Frontend must NEVER access the database directly.

## Future Tables (Not Yet Created)

- `memory_media` - Media attached to memories
- `processing_jobs` - AI processing job tracking
- `subscriptions` - Billing and subscription data
- `couple_memberships` - Shared couple space permissions
- `invitations` - Partner invitations
- `memory_connections` - Memory graph edges for MVP 4

## Migrations

All schema changes must use Drizzle migrations:

```bash
pnpm db:generate   # Generate migration from schema changes
pnpm db:migrate    # Apply migrations
pnpm db:seed       # Seed database (development only)
```

## Environment

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/memoryos
```