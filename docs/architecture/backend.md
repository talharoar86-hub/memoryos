# Backend Architecture

## Overview

The shared Fastify backend is the single source of truth for all application data operations.

## Technology

- **Framework**: Fastify
- **Language**: TypeScript
- **Style**: REST
- **Validation**: Zod
- **Security**: Helmet, CORS

## Directory Structure

```
services/api/
├── src/
│   ├── server.ts
│   ├── app.ts
│   ├── config/
│   │   └── env.ts
│   ├── auth/
│   │   ├── clerk.ts
│   │   └── middleware.ts
│   ├── middleware/
│   │   ├── errorHandler.ts
│   │   └── auth.ts
│   ├── routes/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── health/
│   │   └── ...
│   ├── lib/
│   │   └── db.ts
│   └── plugins/
│       ├── cors.ts
│       ├── helmet.ts
│       └── multipart.ts
└── package.json
```

## Request Flow

```
Frontend
    ↓ (Clerk session token in Authorization header)
Fastify API
    ↓ (verify token)
Authenticated principal established
    ↓
Resolve MemoryOS user by clerkUserId
    ↓
Perform operation
    ↓
Return safe response
```

## Protected Endpoints

All protected endpoints use the `authMiddleware` which:
1. Extracts Bearer token from Authorization header
2. Verifies the token using `@clerk/backend`
3. Attaches `clerkUserId`, `email`, `firstName`, `lastName`, `imageUrl` to the request

## Current Endpoints

- `GET /api/health` - Health check (public)
- `POST /api/auth/sync` - Sync MemoryOS user with Clerk identity (authenticated)
- `GET /api/me` - Get current authenticated user (authenticated)

## Error Model

```typescript
interface ApiError {
  code: string;
  message: string;
  requestId?: string;
}
```

Categories: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `INTERNAL_ERROR`

## Security

- Never trust client-provided `userId`
- Never trust client-provided `role`
- All sensitive access verified server-side
- Server-only secrets in environment variables
- Helmet for security headers
- CORS properly configured