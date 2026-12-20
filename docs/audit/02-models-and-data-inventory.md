# Models and data inventory

Two different uses of "model" are separated below. Database entities come from Drizzle `pgTable` definitions. AI models come from provider constructors and env overrides. Live database contents were not inspected.

## A. Database entities

35 tables. Schema files live in `database/src/schema`. No `CREATE POLICY` or `ENABLE ROW LEVEL SECURITY` statement was found in `database/src/migrations`. Access control is in the API.

Relationships are collections. `relationships.user1Id` is required. `relationships.user2Id` is optional. Members live in `collection_members` with roles observed in code as `OWNER` and `MEMBER`.

### Identity and collections

| Table | Purpose | Notable fields | Writes |
| --- | --- | --- | --- |
| `users` | Clerk-mapped profile | `clerkUserId` unique, `email` unique, `preferences` jsonb, `role` default `USER` | `GET/PATCH /api/me`, avatar upload, Clerk webhook |
| `relationships` | Collection | `partnerName`, `settings` jsonb, `coverImageUrl`, `anniversaryDate`, `status` | Relationship create, collection settings |
| `collection_members` | Membership | `role`, `status`, `permissions` jsonb | Invite accept, owner bootstrap, remove, leave |
| `collection_invites` | Share link | `token` unique, `status`, `expiresAt`, `revokedAt` | Create, revoke, accept |
| `subscriptions` | Billing row | `planId`, `stripeSubscriptionId` unique | No API write found. Billing routes ignore the table. |

`UserPreferences` (`database/src/schema/users.ts` lines 4–31) defaults: theme `system`, date format `MMM D, YYYY`, email flags true, visibility `SHARED`, member permission `CONTRIBUTOR`, sharing `INVITE_ONLY`, AI tone `warm`, auto-suggest true.

`CollectionSettings` (`database/src/schema/relationships.ts` lines 4–25) defaults: visibility `SHARED`, member invites false, story contributions true, media uploads true.

The preference enums `CONTRIBUTOR | VIEWER | ADMIN` are not the member-role enum used in `collaborationRules.ts` (`OWNER | MEMBER`).

### Memories

| Table | Purpose | Notes |
| --- | --- | --- |
| `memories` | Saved memory | `source` AI or MANUAL, `visibility` default `PRIVATE`, `status` default `saved`, `datePrecision`, `confidence`, soft-delete timestamps |
| `memory_media` | Attached media | Optional `chatMediaId`, `isCover`, `sortOrder` |
| `memory_messages` | Evidence join | Ordered excerpts of chat messages |
| `memory_people` | People | Unique per memory display name. Optional `userId` |
| `tags` / `memory_tags` | Tags | Normalized name unique |
| `memory_perspectives` | "Your side" | Visibility `SHARED` or `PRIVATE` |
| `memory_questions` / `memory_question_answers` | Prompts | One answer per user per question |
| `user_added_media` | Member uploads | Separate from imported `chat_media` |
| `memory_shares` | Token share | `visibility`, `selection` jsonb, `expiresAt`, `revokedAt` |
| `memory_exports` | Export job | `tier`, `format` default `image`, `progress` |

`canAccessMemory` (`services/api/src/services/collaboration.ts` lines 316–327) allows the owner always, denies other viewers when visibility is `PRIVATE`, and otherwise requires collection access.

Kept candidates are inserted as `PRIVATE` (`services/api/src/services/memoryCandidates.ts` around the keep handlers). The user preference `defaultMemoryVisibility` is not read there.

Manual create uses the body visibility, defaulting to `SHARED` when the body is not `PRIVATE` (`memoryExperience.ts` around line 332). The composer also initializes state to `SHARED`.

### Stories and Wrapped

| Table | Purpose | Notes |
| --- | --- | --- |
| `stories` | Story document | `status` GENERATING/READY/PARTIAL/FAILED, `publication` CURRENT/DRAFT/VERSION/ARCHIVED, `lineageId`, `version`, `style`, `length`, `narrativePerspective` |
| `chapters` | Chapters | `narrative`, `summary`, `memoryIds`, `mediaIds`, `heroKind` |
| `story_contributions` | Member additions | `TEXT/NOTE/MEDIA`, visibility, optional source memory |
| `wrapped` | Recap | `sourceImportId` indexed, not unique. Many Wrapped rows per import. |
| `wrapped_slides` | Slides | `orderIndex`, `type`, `stats` jsonb |

Story editor access (`storyEditor.ts` lines 127–138): owner can always edit; other members can edit when `allowMemberStoryContributions` is not false. Delete and moderate are owner-only.

### Import and jobs

| Table | Purpose | Notes |
| --- | --- | --- |
| `chat_imports` | Upload record | `fileType`, `status`, `analysisMetadata`, `storageKey` |
| `chat_participants` | Identity map | `originalName` preserved, `displayName`, `isCurrentUser`, `isSelected` |
| `chat_messages` | Parsed lines | Indexed by import and `sentAt` |
| `chat_media` | ZIP media | `mediaType`, `storageReference`, `processingStatus` |
| `memory_candidates` | Review queue | `score`, `confidence`, `status`, `sourceMessageIds`, `mediaIds` |
| `candidate_chunk_cache` | AI chunk cache | Unique `chunkKey` |
| `processing_jobs` | Job row | Status string. The worker queue itself is in memory. |
| `activity_events` | Audit-style feed | Collection scoped |
| `notifications` | In-app bell | `readAt`. Not the mock email package. |

Import statuses referenced in the duplicate check: `QUEUED`, `ANALYZING`, `PARSING`, `CHUNKING`, `MERGING`, `SCORING`, `CANDIDATES_READY`, `PARTIAL`.

Duplicate detection matches user, collection, filename, and an in-progress status. It is not a content hash.

### Studio

`studio_themes`, `studio_templates`, `studio_creations`, `studio_generation_jobs`. Creations belong to `userId`. Templates include `isPremium` and price fields. Billing does not consult them.

## Migrations

SQL files on disk run from `0000_past_karen_page.sql` through `0024_story_editor.sql`, with two files numbered 0003 (`0003_nifty_wallow.sql` and `0003_throbbing_forest.sql`).

`database/src/migrations/meta/_journal.json` records 0000, 0001, 0002, `0003_throbbing_forest`, 0005, 0006, 0007, 0010, 0013, 0014, 0016, 0021, 0022, 0023, 0024. It skips 0004, 0008, 0009, 0011, 0012, 0015, 0017, 0018, 0019, and 0020. Journal index 10 is missing and several entries repeat version `"5"`.

`database/src/run-pending-migrations.ts` applies only 0011–0016, uses `client.unsafe`, and does not record success. It was not executed.

Status of the live schema: **NEEDS VERIFICATION**. The files and the journal do not describe the same sequence.

## B. AI providers

Selection is in import, story generation, Wrapped, and memory analysis. Pattern: `process.env.AI_PROVIDER || 'gemini'`, then `GEMINI_API_KEY` / `GEMINI_MODEL`, `OPENAI_API_KEY` / `OPENAI_MODEL`, or `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL`.

| Provider | Default model string in code | What the code does |
| --- | --- | --- |
| Gemini | `gemini-3.5-flash` | `generateContent` with JSON schema, temperature 0.2. Candidate calls are not wrapped in the retry helper. Analysis uses `callWithRetry` for 503s, up to 3 attempts, backoff capped at 8 seconds. |
| OpenAI | `gpt-4o-mini` | Every generate method throws `NOT_IMPLEMENTED`. |
| Anthropic | `claude-3-5-haiku-20241022` | Every generate method throws `NOT_IMPLEMENTED`. |

Prompt families in `services/ai`: memory candidates, memory analysis, story chapters, story plan, chapter narrative, Wrapped editorial. Prompt versions seen in the Gemini client include `memory-v1`, `analysis-v1`, and `story-v1`.

Chunking (`packages/memory-engine/src/pipelineConfig.ts`): default 200 messages per chunk, overlap 12, gap 120 minutes, minimum 12, concurrency 3, chunk retries 3. Env names: `CHUNK_MAX_MESSAGES`, `CHUNK_OVERLAP_MESSAGES`, `CHUNK_GAP_MINUTES`, `CHUNK_MIN_MESSAGES`, `AI_CHUNK_CONCURRENCY`, `AI_CHUNK_MAX_RETRIES`.

Candidate generation sends message text, sender names, timestamps, media references, and participant names to the provider. That is chat content leaving the server when Gemini is configured. User AI tone and collection tone override are not included. No token budget or cost cap was found beyond chunk size and concurrency.

Zod validators reject malformed candidate, analysis, story, and Wrapped payloads (`services/ai/src/provider.ts` exports). A failed chunk is a provider error, not a silent accept.

`services/ai` tests mock `@google/genai`. They do not prove a live model name works.

## Lifecycle map

```
TXT or ZIP
  -> chat_imports + processing_jobs
  -> chat_messages / chat_participants / chat_media
  -> memory_candidates
  -> keep -> memories (+ memory_messages, memory_media)
  -> stories / chapters
  -> wrapped / wrapped_slides
  -> studio_creations
```

Collections group those rows by `relationshipId`. Sharing is `memory_shares` plus `collection_invites`. Neither is a full public profile.
