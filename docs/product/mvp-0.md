# MVP 0 — Authentication Foundation

## Goal

Establish the secure foundation on which all future MVPs will be implemented.

## Scope

### In Scope

- [x] Clerk authentication (sign-up, sign-in, email, Google)
- [x] Protected routes
- [x] User synchronization (Clerk → MemoryOS database)
- [x] `/me` endpoint
- [x] Welcome screen after authentication
- [x] Fastify auth foundation
- [x] PWA-ready app shell
- [x] Mobile-first responsive base
- [x] Shared API client
- [x] Production error handling
- [x] Loading states

### Out of Scope

- WhatsApp parser
- AI Memory extraction
- Story generation
- Wrapped engine
- Map
- Timeline
- Manual Memories
- Memory Graph
- Couple Space
- Advanced Studio
- AI videos
- Print system
- Notification system

## User Flow

```
Sign Up
    ↓
Clerk OAuth / Email
    ↓
MemoryOS User Sync
    ↓
Welcome Screen
    ↓
Continue → Home (empty state)
```

## Routes

| Route | Description |
|-------|-------------|
| `/sign-in` | Sign in page |
| `/sign-up` | Sign up page |
| `/forgot-password` | Password reset |
| `/welcome` | Post-auth welcome screen |
| `/home` | Dashboard home (empty state) |
| `/memories` | Memories (placeholder) |
| `/stories` | Stories (placeholder) |
| `/wrapped` | Wrapped (placeholder) |
| `/studio` | Studio (placeholder) |
| `/settings` | Settings (placeholder) |

## API Endpoints

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/health` | GET | No | Health check |
| `/api/auth/sync` | POST | Yes | Sync MemoryOS user with Clerk |
| `/api/me` | GET | Yes | Get current user profile |

## Environment Variables

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_API_URL=
DATABASE_URL=
CLERK_WEBHOOK_SECRET=
```