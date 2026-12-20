# Security, performance, and testing

Defensive review of source. No exploit payloads were sent. No dependency CVE scan was run, so there is no vulnerability count from `npm audit`. Findings below are code evidence. Items marked "not exploit-tested" are confirmed dangerous shapes, not demonstrated breaches.

## Findings

### F-01 High — Import creation skips collection authorization

`verifyRelationshipOwnership` in `services/api/src/services/import.ts` (line 350) returns 403 unless `user1Id` or `user2Id` matches. `POST /api/imports` (line 409) never calls it. It inserts `relationshipId` from the multipart field.

Impact: an authenticated user who knows a collection UUID can queue an import into that collection.

Preconditions: valid Clerk session, knowledge of the target id. UUIDs are not sequential. They appear in collection URLs for members.

Fix: call `assertCollectionAccess` before insert. Add an HTTP test that user A receives 403 for user B's collection.

### F-02 High — Public avatar route can leave the storage directory

`isPublicRoute` allows `GET /api/avatars/`. `routes/assets.ts` lines 45–53 decode the wildcard and call `storageProvider.retrieve`. Unlike collection covers (line 59), avatars do not reject `..`. `LocalStorageProvider.retrieve` uses `path.join(base, key)`, which normalizes `..`.

Impact: with `STORAGE_PROVIDER` unset or `local`, an unauthenticated request can try to read files outside the storage root, limited by the process's filesystem rights.

Not exploit-tested.

Fix: resolve the path and require it to stay under the avatar directory. Prefer authenticated or signed URLs.

### F-03 High — Import queue is process-local

`LocalJobQueue` (`packages/job-queue/src/local.ts`) stores jobs in an array. `import.ts` line 33 creates one queue in the API process. Retries exist in memory (tests show 3 attempts). `processing_jobs` is updated only through the in-process callback.

Impact: restart or crash drops queued work. The database row can remain `QUEUED` with nothing polling it.

Fix: recover `QUEUED` rows on boot, or move the queue to a durable store.

### F-04 Medium — Privacy and AI preferences are not enforced

Defined on `users.preferences`. Saved by settings pages. Not read in `services/api/src`. Composer initial visibility is `SHARED` (`MemoryComposer.tsx`). Kept candidates are `PRIVATE` regardless of the preference.

Impact: the privacy setting does not mean new memories are private. AI tone and auto-suggest do not change generation.

P1 status (12 October 2026): PARTIAL. Manual create now uses the saved default when visibility is omitted, and an explicit PRIVATE or SHARED value still wins. A collection default of PRIVATE is stricter than the user default. Imported-candidate keep remains PRIVATE. Validated AI tone is prepended on the Gemini memory, story, and Wrapped prompts; missing or unknown tones use warm. `autoSuggestMemories: false` skips candidate generation and a later retry. `defaultSharing` applies only when a share omits visibility. `inAppNotifications: false` drops that recipient. `defaultCollectionId` is checked for collection access when it is saved. `defaultMemberPermission` is not applied, because collection roles on the server are only OWNER and MEMBER. Email toggles are labeled as saved preferences; no mail is sent.

### F-05 Medium — Collection invite and tone settings are display-only

`allowMemberInvites` is merged into `relationships.settings`. `canInvite` (`collaborationRules.ts` line 34) allows only an ACTIVE owner. `toneOverride` is not read by `storyGeneration.ts`. `allowMemberMediaUploads` has no API reference. `customPromptRules` has no writer UI and no prompt use.

`allowMemberStoryContributions` is read by the story editor. That one is wired.

P1 status (12 October 2026): PARTIAL. `allowMemberInvites` is enforced in `canInvite` and invite creation. Owners can still invite. Members can invite only when the saved value is true. `allowMemberMediaUploads` is enforced in `addUserMedia` before insert. Story generation uses a collection tone override only when it is one of warm, nostalgic, concise, or poetic; otherwise it uses the user tone, then warm. `customPromptRules` is still incomplete: the settings UI shows a count and there is no editor, so the strings are not added to prompts.

### F-06 Medium — ZIP expansion is unbounded inside the 50 MB cap

Multipart `fileSize` is 50 MB. `extractWhatsAppZip` buffers every supported file. No entry count or uncompressed total was found. Path traversal inside the ZIP is blocked.

Not exploit-tested. A compression bomb is a realistic risk class for this shape.

P1 status (12 October 2026): FIXED for the extractor. Defaults are a 50 MB compressed upload, 500 entries, 15 MB per extracted file, and 80 MB total uncompressed. Declared size and bytes actually read both count, including skipped entries. A violation throws `ZIP_LIMIT_EXCEEDED` before a successful import result. The import worker marks the import failed and deletes that import's stored archive. Path traversal checks remain.

### F-07 Medium — No application rate limit

Auth, import, generation, and public token routes have no throttle in `app.ts`.

### F-08 Medium — Studio files without an ownership row are still served

`routes/studio.ts` lines 227–255. If a `studio_creations` row exists and `userId` differs, the handler returns 403. If no row matches, it still calls `serveStudioFile`. `..` is stripped by string replace, which is weaker than a resolved-path check.

Not exploit-tested. Requires a signed-in user and a usable key.

P1 status (12 October 2026): FIXED. A generated file is served only when a `studio_creations` row matches and belongs to the caller. No row returns 404. Another user's row returns 403. The key is resolved under the studio directory; traversal, absolute paths, and empty segments are rejected. Template, theme, and category routes stay separate.

### F-09 Low — Collection covers are anonymous

`GET /api/collection-cover/*` is public. `..` is rejected. Anyone with the key can fetch the image. Product intent (public cover versus private photo) was not confirmed.

### F-10 Low — Billing and non-Gemini providers are stubs

`GET /api/billing/plans` returns `[]`. `GET /api/billing/subscription` returns free/active for any signed-in caller and does not read `subscriptions`. OpenAI and Anthropic methods throw. `packages/billing` entitlement numbers are unused by the API.

### F-11 Medium — Migration journal and SQL files disagree

See `02-models-and-data-inventory.md`. A Drizzle migrate from the journal can skip columns the API selects. The custom runner is a partial, non-idempotent script. Not executed.

P1 status (12 October 2026): PARTIAL. The Drizzle journal is now the only runner. Every SQL file has one journal entry, `0003_nifty_wallow` is ordered before `0003_throbbing_forest`, and `0025_forward_unjournaled` repeats the previously omitted idempotent SQL for databases that already recorded `0024`. The old subset runner no longer executes SQL. Both entry points refuse to connect unless `MEMORYOS_DISPOSABLE_DATABASE=1` and the database name is `memoryos_migration_check` on localhost. Empty-database execution was not run: nothing was listening on 127.0.0.1:5432. Duplicate `0003` filename prefixes were kept so previously recorded tags do not change.

### F-12 Low — Settings privacy copy overclaims

`settings/privacy/page.tsx` states zero ad tracking, encryption at rest, and TLS 1.3. Storage code does not implement encryption. Transport TLS depends on the host, which was not inspected.

### F-13 Informational — No row-level security

Migrations contain no RLS policies. A missed `where` in the API is a cross-user read. The database user in `DATABASE_URL` is not constrained by these migrations.

### F-14 Low — Studio tests fail

Run on 12 October 2026 in `packages/studio-engine`:

- `should not include empty optional fields` expected the SVG not to contain `Your Photo`.
- `should throw for unsupported template` expected `No renderer found for template` and received `template is not defined`.

8 other renderer tests passed.

### F-15 Informational — Scaffolds described as services

Admin page is static text. Mobile `App` returns null. Search, notifications, and media packages document themselves as mocks. The API does not import the notifications sender.

## Additional notes that are not separate exploits

- Helmet CSP is disabled.
- CORS is an allow-list, not `*`.
- Clerk webhook verifies signatures when the secret is set.
- `GET /api/media/chat/:id` checks collection access before reading bytes. That path is in better shape than avatars.
- Memory shares use a unique token column. Contract tests cover revoked and private shares at the decision-function layer.
- Default `env.databaseUrl` in `services/api/src/config/env.ts` is a local `postgres:postgres` URL if `DATABASE_URL` is unset. That is a dev fallback, not a printed secret.
- Logging of import lines includes filename and file size, not file body. Auth logs mask the Clerk id to 8 characters. Chat text is still sent to the AI provider when a key is configured.

## Performance and reliability (no timings invented)

Proven by code or tests:

- API unit test `ai-pipeline.test.ts` logs chunk counts for synthetic chats: 200 messages → 1 chunk, 500 → 3, 1000 → 5, 5000 → 25. That is the chunker, not a model latency.
- Memory list schema has owner/date and relationship/date indexes (`memories.ts` indexes, migration `0020_memory_list_indexes.sql`). Whether 0020 is applied depends on F-11.
- Collection list uses grouped counts rather than a per-row query in `listCollectionsForUser`.
- ZIP and uploads are fully buffered.
- AI calls are synchronous inside the worker, with concurrency default 3. The HTTP request returns after enqueue, so the upload itself is not held for the model. The worker blocks the process event loop to the extent the provider and `fs` sync storage calls block. `LocalStorageProvider` uses `readFileSync` / `writeFileSync`.
- Studio renderer builds SVG strings in process.
- Service worker (`apps/app/public/sw.js`) network-first for navigations and `/api/`, `/create-story`, `/memories`, `/stories`, `/wrapped`. Other GETs are cache-first. Collection routes are not in the dynamic list, so collection HTML can be cached. Runtime cache behavior was not measured.
- No CI workflow directory exists (`.github` absent). No Playwright config was found. Root `package.json` depends on `@playwright/test` and does not script it.

Inferred, not measured: large memory lists that call `getMemories()` without a page size on the storage screen; N+1 risk was not proven from a single query log. Memory list API does parse a page query (`memoryListQuery.ts`, 5 unit tests passed).

## Test coverage

| Suite | Command | Result |
| --- | --- | --- |
| WhatsApp parser | `pnpm exec vitest run` in `services/whatsapp` | 11 passed |
| Local storage | `packages/storage` | 4 passed |
| Job queue | `packages/job-queue` | 4 passed |
| Studio renderer | `packages/studio-engine` | 8 passed, 2 failed |
| AI providers | `services/ai` | 22 passed, Gemini mocked |
| API unit | `services/api` default vitest | 142 passed |

Executed total: 193 tests, 191 passed, 2 failed.

Excluded and not run (`services/api/vitest.config.ts`): `collaboration-e2e.test.ts`, `settings-e2e.test.ts`, `settings-jsonb.test.ts`, `import-batch.test.ts`, `__tests__/e2e/**`.

`zip-import.test.ts` returns without assertions when its on-disk ZIP fixture is missing, so a pass does not prove a ZIP was parsed.

Not run: browser, auth against Clerk, live Gemini, migrations, account deletion, import of a real chat, load test, `npm audit`.

## Accessibility and responsive layout

Not runtime-checked. Source shows a bottom nav, immersive routes that hide it, loading and error components, and some `aria-label`s (settings back buttons, Create button, primary nav `aria-current`). A full keyboard and screen-reader pass was not done. Status: NEEDS VERIFICATION.
