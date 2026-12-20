# API, integrations, and import pipeline

The full handler list is `apis` in `07-complete-audit-inventory.json` (148 handlers). This file groups them and records authorization, validation, and the import pipeline. Handlers were not called over HTTP.

## Process shape

`services/api/src/app.ts` builds one Fastify app:

1. CORS allows localhost 3000, 3001, 3002, 127.0.0.1:3001, and `NEXT_PUBLIC_APP_URL`, with credentials.
2. Multipart limit is 50 MB (`plugins/multipart.ts`).
3. Helmet runs with `contentSecurityPolicy: false`.
4. Every non-OPTIONS request goes through Clerk `authMiddleware` unless `isPublicRoute` matches.
5. `startWorker()` starts the in-process import worker. Failure is logged and the HTTP server still returns.

Public routes (`app.ts` lines 28–47):

- Exact or prefix: `/api/health`, `/api/billing/plans`, `/api/assets`, `/api/studio/templates`, `/api/webhooks/clerk`
- `GET /api/invites/:token` except paths ending in `/accept`
- `GET /api/collection-cover/`
- `GET /api/avatars/`
- `GET /api/shares/:token` and `GET /api/shares/:token/hero`

`/api/billing/subscription` is not public. It still ignores the user and returns `{ plan: 'FREE', status: 'ACTIVE' }`.

There is no rate-limit plugin.

## Handler counts by file

| File | Handlers |
| --- | ---: |
| `routes/collaboration.ts` | 45 |
| `services/storyEditor.ts` | 19 |
| `routes/memoryDetail.ts` | 17 |
| `routes/studio.ts` | 12 |
| `routes/memories.ts` | 11 |
| `services/wrapped.ts` | 8 |
| `services/import.ts` | 7 |
| `services/memoryCandidates.ts` | 6 |
| `services/story.ts` | 5 |
| `routes/users.ts` | 5 |
| `routes/relationships.ts` | 3 |
| `routes/assets.ts` | 3 |
| `routes/health.ts` | 2 |
| `routes/billing.ts` | 2 |
| `routes/media.ts` | 1 |
| `routes/auth.ts` | 1 |
| `webhooks/clerk.ts` | 1 |
| **Total** | **148** |

`routes/stories.ts`, `routes/wrapped.ts`, `routes/imports.ts`, and `routes/memory-candidates.ts` only register the handlers that live in the service files.

## Authorization pattern

Default: Clerk session, then `resolveMemoryOsUser`, then `assertCollectionAccess` or `canAccessMemory`.

`assertCollectionAccess` (`collaboration.ts` lines 117–126) requires an ACTIVE `collection_members` row, with a fallback if `user1Id` or `user2Id` matches. Otherwise 403.

`canAccessMemory` allows the owner, blocks other users when `visibility === 'PRIVATE'`, and otherwise requires collection access.

Exceptions that matter:

| Route | Issue |
| --- | --- |
| `POST /api/imports` | Does not call `verifyRelationshipOwnership` or `assertCollectionAccess` before insert. Finding F-01. |
| `GET /api/avatars/*` | Public. No `..` check. Finding F-02. |
| `GET /api/collection-cover/*` | Public. Rejects `..`. Finding F-09. |
| `GET /api/studio/output/*` | Authenticated. Historical finding F-08: a missing creation row used to be served. P1 status: 404 without a matching creation, 403 for another user, path must resolve inside the studio directory. |
| `GET /api/assets/:id` | Public stub. Returns `https://example.com/assets/{id}`. |
| `GET /api/shares/:token` | Public by design. Revocation and expiry are in `memoryShare.ts` and covered by contract tests, not by an HTTP test. |
| `POST /api/webhooks/clerk` | Svix/Clerk signature via `verifyWebhook`. Returns 400 if `CLERK_WEBHOOK_SECRET` is unset. `user.deleted` deletes the `users` row only. It does not call `deleteAccount`, so storage cleanup on Clerk deletion was not established. |

Import read routes call `verifyImportOwnership`, which requires `chat_imports.userId` to match. A member who did not upload cannot read the import through those routes. That check is separate from the missing check on create.

## Validation

Zod schemas in `packages/schemas` cover user profile, collection settings, and the `DELETE` confirmation token. Memory edits use `memoryExperience` parsers (date precision, emotion allow-list) rather than the older `MemorySchema` alone. AI outputs go through Zod in `services/ai`.

Import file type is the extension `txt` or `zip` only. MIME is not required to match.

## Import pipeline

`POST /api/imports`:

1. Requires Clerk and a resolvable MemoryOS user.
2. Requires multipart file and `relationshipId`.
3. Allows `.txt` and `.zip` up to the 50 MB multipart cap.
4. Buffers the whole file.
5. If the same user, collection, and filename already has an in-progress status, returns that import with `duplicate: true`.
6. Inserts `chat_imports` and `processing_jobs`, stores the object, enqueues `LocalJobQueue`.

Worker (`ImportJobProcessor` in `import.ts`):

- TXT: `decodeWhatsAppBuffer` then `parseWhatsAppChatV2`.
- ZIP: `extractWhatsAppZip` (`services/whatsapp/src/zip.ts`).
- ZIP path policy: reject `..`, absolute paths, and drive prefixes; ignore `__MACOSX` and `._` files; pick a chat TXT by filename score; keep media whose basename matches WhatsApp prefixes or an extension allow-list.
- Media is stored and linked to messages.
- Messages are chunked (default 200, overlap 12).
- Gemini (or the selected provider) returns candidates. Chunk cache table exists.
- Candidates are scored and stored. Names can be rewritten from the participant map without another model call (`refreshCandidateNames`).

Not found:

- Uncompressed-size cap or entry-count cap (F-06). P1 added those caps in the WhatsApp extractor; see `09-p1-remediation.md`.
- Durable queue or startup recovery (F-03). `processing_jobs` is updated by a status callback while the process lives.
- Use of `autoSuggestMemories`. Candidates are produced whenever the worker runs.
- Streaming parse. The upload is `toBuffer()`.

`POST /api/imports/:id/retry-analysis` exists and is owner-checked via `verifyImportOwnership`.

Candidate routes: list, get, keep, hide, keep-all, delete. Keep creates a memory with visibility `PRIVATE`.

## Other external systems

| System | Where | Behavior in this repo |
| --- | --- | --- |
| Clerk | App middleware, API `auth/clerk.ts`, webhook | Session verification. Webhook upserts or deletes `users`. |
| Gemini | `services/ai/src/providers/gemini.ts` | Only implemented generator. |
| OpenAI, Anthropic | Provider classes | Throw `NOT_IMPLEMENTED`. |
| PostgreSQL | `services/api/src/lib/db.ts`, Drizzle | Connection string from `DATABASE_URL`. Code fallback is a local postgres URL in `env.ts` and the migration script. Values from `.env.local` were not printed. |
| Storage | `packages/storage` | `local` default, or R2 when `STORAGE_PROVIDER=r2`. Local `retrieve` joins the key to the base path. |
| Stripe / RevenueCat | Comments in `services/billing` | Not called. API billing is a stub. |
| Email / push | `services/notifications` | Mock `console.log`. Not referenced by `services/api/src`. |
| Search | `services/search` | In-memory filter over an array the caller passes. No API route uses it. |

Env names seen, values omitted: `PORT`, `NODE_ENV`, `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `CLERK_WEBHOOK_SECRET`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `AI_PROVIDER`, `STORAGE_PROVIDER`, `LOCAL_STORAGE_PATH`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT`, `CHUNK_MAX_MESSAGES`, `CHUNK_OVERLAP_MESSAGES`, `CHUNK_GAP_MINUTES`, `CHUNK_MIN_MESSAGES`, `AI_CHUNK_CONCURRENCY`, `AI_CHUNK_MAX_RETRIES`.

## Tests that touch this layer

API unit tests (142 passed) cover identity, memory domain rules, share/export helper decisions, collaboration rules, settings schema, ZIP inspection that skips when a fixture file is absent, and chunk-count benchmarks without a model call. HTTP integration tests are excluded by `services/api/vitest.config.ts` and were not run.

WhatsApp parser tests: 11 passed. They do not prove a 50 MB ZIP import against the API.
