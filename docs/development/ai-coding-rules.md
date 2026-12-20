# AI Coding Rules — MemoryOS

These rules govern how AI-assisted coding should be performed in this repository.

## Repository Boundaries

- **DO NOT** rebuild the repository from scratch
- **DO NOT** replace the existing architecture unnecessarily
- **DO NOT** remove working code
- **DO** inspect the existing structure before making changes
- **DO** preserve existing functionality

## Stack Decisions

These choices are locked. Do not change them without explicit approval:

- Next.js 14 (App Router)
- React 18
- TypeScript
- Tailwind CSS + shadcn/ui
- Clerk (authentication only)
- Fastify (shared backend)
- Supabase PostgreSQL (database only)
- Drizzle ORM
- TanStack Query
- Zustand (local state only)
- Framer Motion
- Lucide icons

## Code Conventions

- Use existing file structure and naming conventions
- Follow existing import patterns
- Use existing error handling patterns
- Use existing validation patterns (Zod)
- Do not introduce new libraries without approval
- Do not create microservices

## Security Rules

- Never expose `CLERK_SECRET_KEY` to client-side code
- Never trust `userId` from request body
- Never trust `role` from client
- Never trust `premiumStatus` from client
- All database access must go through the backend
- All secrets must be in environment variables

## Database Rules

- All schema changes must use Drizzle migrations
- Do not create Supabase client calls from Next.js client
- Do not create duplicate identity systems
- Use `clerkUserId` as the foreign key, not email

## Feature Boundaries

- Do not implement future MVPs prematurely
- Create clean boundaries for future expansion
- Do not implement WhatsApp parser or AI Memory system until explicitly requested
- Do not implement Map, Timeline, or Manual Memories now

## Testing

- Set up tests for authentication guards
- Set up tests for user synchronization
- Set up tests for `/me` endpoint
- Set up tests for unauthorized access
- Do not overbuild E2E tests

## Documentation

- Update README when stack changes
- Document architecture decisions
- Document environment variables
- Keep docs in `docs/` directory