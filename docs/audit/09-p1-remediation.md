# P1 remediation evidence — 12 October 2026

This note records what the P1 pass changed. The original findings in `05-security-performance-testing.md` are unchanged above each new status line.

## Starting state

The workspace is not a git repository, so P0 exists only in the working tree. Those changes were left in place: collection checks before import creation, avatar path containment, and single-process import recovery. P1 edits `services/api/src/services/import.ts` only by adding suggestion and tone behavior and a ZIP failure cleanup. The authorization check and recovery claim were not reverted.

No Postgres server was listening on 127.0.0.1:5432, so migrations were not executed.

## Preference enforcement

| Setting | Status | Behavior |
| --- | --- | --- |
| `defaultMemoryVisibility` | Enforced | Omitted visibility on manual create uses the user default. Explicit PRIVATE or SHARED wins. Collection PRIVATE overrides a user SHARED default. Candidate keep stays PRIVATE. |
| `aiTone` | Enforced | Gemini memory analysis, candidate generation, story plan, chapter narrative, story draft assist, and Wrapped prepend a validated tone. Absent or unknown values use `warm`. |
| `autoSuggestMemories` | Enforced | `false` completes the import after parsing and does not call candidate generation. Retry returns `SUGGESTIONS_DISABLED`. Existing candidates are not deleted. |
| `defaultSharing` | Enforced | Used only when a new share omits visibility: INVITE_ONLY private, LINK_SHARING link, PUBLIC external. |
| `inAppNotifications` | Enforced | `false` excludes that user from in-app notification inserts. |
| `defaultCollectionId` | Partial | Saving a collection id requires access to that collection. It does not change home routing. |
| `defaultMemberPermission` | Inactive | Server membership is OWNER or MEMBER. CONTRIBUTOR, VIEWER, and ADMIN are not mapped onto invites. |
| `emailWeeklyDigest`, `emailActivity` | Inactive | Values are still saved. The notifications page says no email is sent. |
| `allowMemberInvites` | Enforced | Owners can invite. Members can invite only when the saved value is true. |
| `allowMemberMediaUploads` | Enforced | Checked in `addUserMedia` before insert. Owners can upload. Members can upload unless the value is false. |
| `toneOverride` | Enforced | Story prompts use it only when it is warm, nostalgic, concise, or poetic. Otherwise the user tone, then warm. |
| `customPromptRules` | Incomplete | The UI shows a count and has no editor. The strings are not inserted into prompts. |
| `allowMemberStoryContributions` | Already enforced | Unchanged. The story editor already reads it. |

## ZIP limits

Defined in `services/whatsapp/src/zip.ts` as `ZIP_LIMITS`:

- Compressed upload: 50 MB, the existing multipart cap.
- Entries: 500.
- One extracted file: 15 MB uncompressed.
- All accepted entries: 80 MB uncompressed.

Declared uncompressed size is counted before a read. Bytes actually returned by the ZIP library are counted again. Skipped and rejected entries still consume the budget. The error code is `ZIP_LIMIT_EXCEEDED`. The import row is set to FAILED and that import's stored archive is deleted.

## Studio output

`GET /api/studio/output/*` requires a `studio_creations` row. The owner receives the file. Another user receives 403. No row, or a row whose file is missing, returns 404. The key must resolve inside the studio directory. `/api/studio/templates` remains the public catalog route.

## Migrations

Canonical command: `database/src/migrate.ts`, which calls Drizzle's migrator after `assertDisposableMigrationTarget`. `run-pending-migrations.ts` calls that same function and no longer runs a hardcoded subset with `client.unsafe`.

The journal lists all 27 SQL files. `0003_nifty_wallow` stays ahead of `0003_throbbing_forest`. Databases that already recorded `0024_story_editor` skip the newly inserted older timestamps and apply `0025_forward_unjournaled.sql`, which repeats the omitted idempotent statements. Historical SQL files were not rewritten. The two `0003` filenames were not renamed.

Validation against an empty database: **NOT RUN**.

## Tests recorded from this pass

- `services/api`: `pnpm exec vitest run` — 28 files, 173 passed.
- `services/whatsapp`: `pnpm exec vitest run` — 2 files, 20 passed.
- `services/ai`: `pnpm exec vitest run` — 3 files, 24 passed.
- `services/api` migration journal test re-run after index renumbering — 3 passed.

The notifications and collection-settings copy changes were not opened in a browser.
