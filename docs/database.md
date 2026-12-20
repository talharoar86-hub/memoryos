# MemoryOS Database Specifications

This document defines database setup policies, migrations pipelines, and relational architectures.

---

## Modular Schema Design (Drizzle ORM)

To avoid conflict situations where multiple AI coding agents overwrite the same database schema file, MemoryOS splits table structures into domain modules under `database/schema/`.

```
database/
├── schema/
│   ├── index.ts               # Exporter linking all tables
│   ├── users.ts               # Users, Profiles, Permissions
│   ├── relationships.ts       # Couples relationship records
│   ├── memories.ts            # Core Memory, MemoryMedia, Quotes
│   ├── stories.ts             # Stories and Chapters
│   ├── studio.ts              # Templates and Themes configs
│   ├── billing.ts             # Subscriptions and Invoices
│   └── jobs.ts                # AI processing jobs status logs
├── migrations/                # Generated SQL migration files
├── seeds/                     # Fixtures & mock setups
├── package.json
└── drizzle.config.ts          # Orchestrator parameters
```

---

## Essential Relations Configuration

```mermaid
erDiagram
    USERS {
        UUID id PK
        String email
        String role
    }
    RELATIONSHIPS {
        UUID id PK
        UUID user1_id FK
        UUID user2_id FK
        String status
    }
    MEMORIES {
        UUID id PK
        UUID owner_id FK
        UUID relationship_id FK
        String source
        String title
        DateTime date
    }
    MEMORY_MEDIA {
        UUID id PK
        UUID memory_id FK
        String url
        String mime_type
    }
    STORIES {
        UUID id PK
        UUID relationship_id FK
        String title
        UUID theme_id
    }
    PROCESSING_JOBS {
        UUID id PK
        UUID relationship_id FK
        String status
        String error_log
    }

    USERS ||--o{ RELATIONSHIPS : joins
    RELATIONSHIPS ||--o{ MEMORIES : owns
    MEMORIES ||--o{ MEMORY_MEDIA : contains
    RELATIONSHIPS ||--o{ STORIES : owns
    RELATIONSHIPS ||--o{ PROCESSING_JOBS : runs
```

---

## Migrations Execution Pipeline
* **No Manual Modifications**: Production tables are never changed via manual queries.
* **Migration Scripts**:
  * Generate a new migration file: `pnpm --filter database db:generate`
  * Apply migrations to database: `pnpm --filter database db:migrate`
* **Pruning and Privacy Verification**:
  * Deleting a `relationship` record must cascadingly delete associated `memories`, `memory_media`, `stories`, and `processing_jobs` records.
