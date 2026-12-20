# Authentication Architecture

## Overview

Clerk is the sole identity provider for MemoryOS. All authentication, sessions, and identity management are delegated to Clerk.

## Key Principles

- **Clerk owns identity**: sign-up, sign-in, sessions, email verification, OAuth, password auth
- **MemoryOS owns application data**: profiles, relationships, memories, stories, subscriptions
- **No custom auth**: Do not implement JWT, password hashing, or custom OAuth
- **No Supabase Auth**: Supabase is used only for PostgreSQL database infrastructure

## Authentication Flow

```
Visitor
    ↓
app.memoryos.com
    ↓
Sign Up / Sign In (Clerk UI)
    ↓
Clerk Session
    ↓
MemoryOS User Synchronization (/api/auth/sync)
    ↓
Welcome Screen (/welcome)
    ↓
Future Onboarding
```

## Environment Variables

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

Never expose `CLERK_SECRET_KEY` to client-side code.

## User Identity Relationship

Clerk User → `clerkUserId` → MemoryOS User → Memories / Stories / Wrapped / Studio

The MemoryOS `users` table contains `clerkUserId` with a unique constraint. Email is NOT the primary identity relationship.

## User Synchronization

When an authenticated user reaches the application:

1. Get the authenticated Clerk user ID from the session token
2. Find MemoryOS user by `clerkUserId`
3. If missing, create the MemoryOS user
4. If present, update only necessary profile fields
5. Never create duplicate users

This is implemented in `services/api/src/auth/clerk.ts` and `services/api/src/auth/middleware.ts`.

## Social Providers

MVP 0:
- Google (recommended)
- Email/password or email-based authentication

Optional:
- GitHub

Do not enable Facebook unless explicitly requested.

## Authorization

Authentication answers "Who are you?" (Clerk).
Authorization answers "What are you allowed to access?" (MemoryOS backend).

All protected endpoints must verify the authenticated identity from the verified Clerk token. Never trust `userId` from the request body.

## Future Webhooks

The system is architected to support Clerk webhooks for:
- `user.created`
- `user.updated`
- `user.deleted`

Webhook handlers should be placed in `services/api/src/webhooks/` when implemented.