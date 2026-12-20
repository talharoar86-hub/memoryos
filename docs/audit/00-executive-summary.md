# MemoryOS — Executive audit summary

Audit date: 12 October 2026. Method: static reading of the current repository, plus unit tests that do not mutate a database. No application code was changed. No browser session, production database, migration, or destructive flow was run.

Canva: no Canva integration is available in this environment. The slide script is in `08-canva-report-content.md`. A design link was not created.

## What this repository is

MemoryOS is a pnpm/Turborepo monorepo. The product that actually has screens is `apps/app` (Next.js 14, port 3001). `apps/web` is a marketing site. `apps/admin` and `apps/mobile` are scaffolds. The API is Fastify in `services/api`. Data is Drizzle schema against PostgreSQL, with Supabase named in the README. Identity is Clerk. AI generation that is implemented targets Gemini. OpenAI and Anthropic classes exist and throw `NOT_IMPLEMENTED`.

The intended loop is present in code: WhatsApp TXT/ZIP import, candidate review, memories, collections, stories, Wrapped, and Studio. That is source evidence, not a runtime pass.

## Counts

Counting rules are in `07-complete-audit-inventory.json`.

| Inventory | Count | How counted |
| --- | ---: | --- |
| Screens | 75 | Every `apps/app` `page.tsx` (64), 7 marketing pages, admin, mobile entry, Create hub, memory composer. Layouts excluded. |
| Database tables | 35 | Every `pgTable` under `database/src/schema`. |
| API handlers | 148 | Every `fastify.get/post/put/patch/delete` under `services/api/src`. |
| Settings | 20 | User preferences, collection settings, account deletion, disabled data export. |
| Edit flows | 19 | Distinct mutate flows, not individual fields. |
| Findings | 15 | Evidence-backed issues. Exploit attempts were not made. |
| Roadmap tasks | 13 | Drawn only from those findings. |

### Screen status (denominator 75)

| Status | Count | Share |
| --- | ---: | ---: |
| VERIFIED COMPLETE | 6 | 8.0% |
| PARTIAL | 17 | 22.7% |
| UI ONLY | 2 | 2.7% |
| NOT FOUND | 0 | 0% in this screen list |
| NEEDS VERIFICATION | 50 | 66.7% |

The six complete items are unambiguous in source: app root redirect, legacy `/stories` and `/wrapped` list redirects, legacy add-memory redirect, and the static About and Help pages. They were not clicked in a browser.

Admin and mobile are UI ONLY. Seventeen screens are PARTIAL because the source shows a control or pipeline that does not finish the job (preferences that do not change behavior, import limits, Studio coming-soon paths, candidate review tied to the import pipeline). Fifty screens are wired to hooks or Clerk and were not run.

## Verified progress

These exist as implementation, not as a live demo:

- Clerk middleware protects the main app routes (`apps/app/src/middleware.ts`). The API defaults to Clerk verification (`services/api/src/app.ts`).
- Collections, members, invites, activity, timeline, and on-this-day have API routes and pages.
- Memories have list, detail, evidence, media, location, share, and export routes. The composer writes through `apiClient.createCollectionMemory` / `updateMemory`.
- Stories have generation, a reader, and a draft editor with publish, discard, archive, restore, and delete routes.
- Wrapped has generate, list, slides, download, and delete routes, scoped in schema to a source import.
- WhatsApp parsing has tests. ZIP extraction blocks `..` path segments (`services/whatsapp/src/zip.ts`).
- Memory candidates can be kept, hidden, or deleted. Kept rows are inserted with visibility `PRIVATE`.
- Account deletion and collection deletion endpoints exist and require the literal confirmation `DELETE`. They were not executed.

## Most important gaps

1. **Import authorization is missing at the write.** `verifyRelationshipOwnership` is defined and never called. `POST /api/imports` stores the client-supplied `relationshipId`.
2. **Avatar downloads are public and do not reject `..`.** Collection covers reject `..`. Avatars do not. Default storage is the local filesystem.
3. **Import work is an in-memory queue.** Restarting the API drops jobs even if `processing_jobs` still says `QUEUED`.
4. **Saved privacy and AI settings do not drive the backend.** A search of `services/api/src` found no reads of `aiTone`, `autoSuggestMemories`, `defaultMemoryVisibility`, or the email notification flags. The memory composer starts at `SHARED`.
5. **Collection invite and tone controls are stored and not enforced.** Invites are owner-only regardless of `allowMemberInvites`. Generation does not read `toneOverride`.

## What is not in the product

Searched and not found as a working implementation:

- Admin operations, mobile screens, Stripe or RevenueCat checkout, email delivery, semantic search as an API, row-level security, CI workflows, and a Playwright config. `@playwright/test` is a root devDependency only.
- OpenAI and Anthropic generation. Billing routes return a hardcoded free plan and do not read `subscriptions`.
- A full-account data export. The storage page disables it and says coming soon.
- Member role changes. The button is disabled.
- Global Stories and Wrapped libraries. Those routes redirect to Collections. The product surface is collection-scoped.

## Tests actually run

| Command | Result |
| --- | --- |
| `pnpm exec vitest run` in `services/whatsapp` | 11 passed |
| `pnpm exec vitest run` in `packages/storage` | 4 passed |
| `pnpm exec vitest run` in `packages/job-queue` | 4 passed |
| `pnpm exec vitest run` in `packages/studio-engine` | 8 passed, 2 failed |
| `pnpm exec vitest run` in `services/ai` | 22 passed (Gemini client mocked) |
| `pnpm exec vitest run` in `services/api` | 142 passed |

Total executed: 193 tests, 191 passed, 2 failed. API config excludes `collaboration-e2e`, `settings-e2e`, `settings-jsonb`, `import-batch`, and `__tests__/e2e`. Those were not run. No browser pass. No migration. No live AI call.

## Immediate recommendation

Fix import authorization, avatar path handling, and job recovery before adding Studio or Wrapped surface area. Then make each settings control either change server behavior or stop presenting itself as active. Runtime-verify sign-in, import, review, memory edit, story edit, share, and deletion in a non-production environment.

This audit is not exhaustive of runtime behavior. It is exhaustive of the source surfaces listed in the counting rules.
