# Prioritized roadmap

These tasks come from findings in `05-security-performance-testing.md`. They are not an invitation to implement them in this audit. Complexity assumes one engineer who already knows this repo. Estimates are judgment, not measurements.

Kind values: Fix existing implementation, Complete a partial feature, Investigate before changing code, Build a new feature.

## P0 — Security and data-loss blockers

### P0-01 Authorize every import

- Kind: Fix existing implementation.
- Problem: F-01. `POST /api/imports` does not call the ownership helper that already exists.
- Outcome: a caller who is not an active member of the collection receives 403 and no row is inserted.
- Dependencies: none.
- Acceptance: user A cannot import into user B's collection id; a member can import into their own collection; duplicate filename behavior is unchanged for allowed callers.
- Tests: API test with two users, or a handler test that stubs `assertCollectionAccess`.
- Complexity: small. The helper exists. Assumption: collection members, not only `user1`/`user2`, should be allowed, matching `assertCollectionAccess`.
- Why first: this writes private chat into the wrong collection.

### P0-02 Contain avatar file reads

- Kind: Fix existing implementation.
- Problem: F-02. Public `GET /api/avatars/*` plus `path.join`.
- Outcome: resolved path must stay inside the avatar directory. Traversal returns 400 and reads nothing outside the root.
- Dependencies: none.
- Acceptance: `..`, encoded `..`, and absolute keys fail. A real avatar key for that user still loads.
- Tests: storage-key unit test and one route test. Do not use a payload aimed at a real secret file; assert against a temp directory.
- Complexity: small.
- Why first: unauthenticated file read on the default storage provider.

### P0-03 Recover import jobs after restart

- Kind: Fix existing implementation.
- Problem: F-03. Queue memory dies with the process while `processing_jobs` can stay `QUEUED`.
- Outcome: boot requeues or fails leftover jobs. A restart during `QUEUED` still finishes or surfaces a failure the UI can show.
- Dependencies: P0-01 so recovered jobs are not unauthorized work.
- Acceptance: create a job, restart the process, observe completion or an explicit failed status. In-flight work does not run twice without an idempotency key.
- Tests: job-queue test with a persisted stub, plus an import status assertion.
- Complexity: medium. Assumption: a single API process is the deployment. A multi-instance deploy needs a lock, which is a larger change.
- Why first: users can lose an import with no error after a deploy.

## P1 — Correctness of privacy, settings, and imports

### P1-01 Make preference toggles true or absent

- Kind: Complete a partial feature.
- Problem: F-04. Eleven user preferences save and do not change product behavior.
- Outcome: `defaultMemoryVisibility` is the visibility used when the client omits one. `autoSuggestMemories` false skips candidate generation. `aiTone` is passed into prompts or the control is removed. Email toggles either gate a real sender or are labeled stored-only.
- Dependencies: none for visibility. Email depends on a sender that does not exist yet; until then, change the label rather than building email.
- Acceptance: tests show a PRIVATE default produces a PRIVATE memory; a search of generation code shows the tone string when the feature stays.
- Tests: memory create unit test and a prompt-assembly test.
- Complexity: medium. Assumption: product wants the controls enforced, not deleted.
- Why here: users are told privacy changed when the write path ignores it.
- P1 status (12 October 2026): PARTIAL. Visibility, tone, auto-suggest, omitted share visibility, and in-app notification delivery are enforced. Email is labeled stored-only. `defaultMemberPermission` remains inactive. `defaultCollectionId` is authorized on save and is not a navigation default.

### P1-02 Align collection settings with enforcement

- Kind: Complete a partial feature.
- Problem: F-05.
- Outcome: `allowMemberInvites` is checked in `canInvite`, or the toggle is removed. `toneOverride` is included in story prompts, or the select is marked inactive. `allowMemberMediaUploads` is checked on `POST /api/memories/:id/media`, or removed from the default object so it is not implied.
- Dependencies: P1-01 if tone should fall back to the user preference.
- Acceptance: owner-off invites return 403 for members. Prompt fixture contains the override when set.
- Tests: extend `collaborationRules.test.ts` and a story prompt test.
- Complexity: medium.
- Why here: collection owners are configuring rules the server does not apply.
- P1 status (12 October 2026): PARTIAL. Invites, member media uploads, and story tone override are enforced. `customPromptRules` has no editor and is not injected into prompts.

### P1-03 Cap ZIP expansion

- Kind: Fix existing implementation.
- Problem: F-06.
- Outcome: documented caps for entry count, per-file uncompressed size, and total uncompressed size. Over-cap imports fail with a status and error code. Path checks stay.
- Dependencies: none.
- Acceptance: a fixture over the cap sets the import to failed and does not retain every expanded buffer.
- Tests: extend WhatsApp zip tests with small synthetic archives, not a real bomb.
- Complexity: medium.
- Why here: one upload can exhaust the API process.
- P1 status (12 October 2026): FIXED in `services/whatsapp/src/zip.ts` and the import failure path. See `09-p1-remediation.md`.

### P1-04 Require an owned Studio file

- Kind: Fix existing implementation.
- Problem: F-08.
- Outcome: missing creation row returns 404. Another user's row returns 403. Path is resolved under the studio directory.
- Dependencies: none.
- Acceptance: route test covers missing row, own row, and other user's row.
- Tests: new route or service test with a temp file.
- Complexity: small.
- P1 status (12 October 2026): FIXED. Missing creation is 404, another user is 403, and the path must stay inside the studio directory.

### P1-05 Reconcile migrations

- Kind: Investigate before changing code.
- Problem: F-11.
- Outcome: one ordered list. Every SQL file is either in that list or deleted. Applying it to an empty database yields the tables in `database/src/schema`. Re-running is safe.
- Dependencies: a disposable database. Do not run this against production during the investigation.
- Acceptance: schema diff is empty after migrate. Journal indexes are unique and sequential.
- Tests: migrate empty database in CI once a database service exists.
- Complexity: medium to large. Assumption: some skipped files were applied by hand in existing databases, so the fix must tolerate objects that already exist.
- Why here: new environments can boot an API that selects columns the migrate path never added.
- P1 status (12 October 2026): PARTIAL. Journal and SQL filenames now match, and the unsafe subset runner is gone. Live empty-database validation was not run.

## P2 — Reliability, tests, and verification

### P2-01 Rate-limit expensive and public routes

- Kind: Fix existing implementation.
- Problem: F-07.
- Outcome: import, story generate, Wrapped generate, Studio generate, and public share/invite/avatar routes return 429 past a documented limit.
- Dependencies: P0 items, so limits are not the only control.
- Acceptance: a burst test receives 429. Normal single-user use does not.
- Tests: Fastify inject loop.
- Complexity: small with `@fastify/rate-limit`, medium if limits must be per user across instances.
- Assumption: single process until the queue is shared.

### P2-02 Repair Studio renderer tests

- Kind: Fix existing implementation.
- Problem: F-14.
- Outcome: `pnpm exec vitest run` in `packages/studio-engine` passes. Empty optional fields and unknown templates match the chosen product rule.
- Dependencies: none.
- Acceptance: 10 tests pass, or the assertions are updated and the renderer error is a typed not-found error.
- Tests: the existing file.
- Complexity: small.

### P2-03 Runtime-verify the core loop

- Kind: Investigate before changing code.
- Problem: 50 of 75 screens are NEEDS VERIFICATION. Integration tests are excluded from the default API run.
- Outcome: a written pass/fail for sign-in, create collection, TXT import, candidate keep, memory edit, story edit publish, share open and revoke, Wrapped generate, Studio generate, and the confirmation screen for deletion without completing deletion on a real account.
- Dependencies: Clerk test user, non-production database, Gemini key or a recorded decision to stop before the model call.
- Acceptance: results appended to this audit or a follow-up note. Failures become new findings, not guesses.
- Tests: the excluded `vitest.integration.config.ts` files if they are safe against that database, plus a browser pass.
- Complexity: medium. Assumption: credentials exist outside this audit. They were not used here.

## P3 — After the above

### P3-01 Stop presenting unfinished controls as active

- Kind: Complete a partial feature, or remove the control.
- Problem: F-05, F-10, F-12, disabled export, coming-soon collection rows, role change, hardcoded billing.
- Outcome: coming-soon rows stay visibly inactive. Billing UI does not imply a paid plan. Privacy copy matches storage. About page does not say production release unless a release process exists.
- Dependencies: P1-01 and P1-02 decide which controls become real.
- Acceptance: every settings control is either enforced or labeled inactive.
- Tests: settings page source or component test for disabled state.
- Complexity: small for copy, medium if billing becomes real. Do not build billing in this task.

### P3-02 Admin and mobile

- Kind: Build a new feature.
- Problem: F-15. Both apps are scaffolds.
- Outcome: only after P0 and P1. No new Studio or Wrapped surface until import authorization, job recovery, and privacy enforcement are done.
- Dependencies: P0-01, P0-02, P0-03, P1-01.
- Acceptance: a defined admin or mobile workflow with API authorization tests.
- Complexity: large. Out of scope until the product API is safe to reuse.

## Order

P0-01 and P0-02 can proceed in parallel. P0-03 after P0-01. P1 items can proceed in parallel after P0-01. P1-05 needs a disposable database before any migrate command. P2-03 should happen before more UI work so NEEDS VERIFICATION items become evidence. P3-02 is last.
