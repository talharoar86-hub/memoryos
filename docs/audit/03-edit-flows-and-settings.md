# Edit flows and settings

Persistence was read from source. None of these forms were submitted in a browser. "Stored" means the API writes a column or jsonb field. "Applied" means later product code reads that field when doing the related job.

## Settings inventory

Twenty controls. Status counts: 14 PARTIAL, 5 NEEDS VERIFICATION, 1 UI ONLY. Denominator 20.

### Account

| ID | Control | Stored | Applied | Status |
| --- | --- | --- | --- | --- |
| SET-profile | Name, bio, avatar | `users` via `PATCH /api/me` and `POST /api/me/avatar` | Profile reads `GET /api/me` | NEEDS VERIFICATION |
| SET-account | Email, Clerk id, member since | Clerk and `users` | Email is displayed, not edited here. Button opens Clerk user profile. | NEEDS VERIFICATION |
| SET-delete-account | Type `DELETE` | `DELETE /api/me` calls `deleteAccount` | Destructive path exists. Not run. | NEEDS VERIFICATION |

Profile page disables at least one field (email is not an app-local edit). Avatar upload stores under `avatars/{userId}/{uuid}.ext` and saves a URL of `/api/avatars/...`. That URL is publicly fetchable. See finding F-02.

### Preferences that save and do not change behavior

All of these call `useUpdateProfile`, which `PATCH`es `/api/me`. `UpdateUserProfileSchema` accepts them. A search of `services/api/src` found no later read.

| ID | Control | Default in schema | Gap |
| --- | --- | --- | --- |
| SET-theme | system / light / dark | system | Settings hub prints the label. No `document` theme switch was found. |
| SET-date-format | date format string | `MMM D, YYYY` | No API consumer found. |
| SET-email-digest | weekly digest | true | `services/notifications` is a console mock and is not called from the API. |
| SET-email-activity | collaboration email | true | Same. |
| SET-inapp | in-app bell toggle | true | `emitCollaborationEvent` inserts notifications without reading the flag. |
| SET-default-visibility | SHARED or PRIVATE | SHARED | Composer state starts `SHARED`. Manual API defaults to SHARED unless the body says PRIVATE. Kept imports are hardcoded PRIVATE. |
| SET-default-collection | collection id | null | No create-flow read found. |
| SET-default-permission | CONTRIBUTOR, VIEWER, ADMIN | CONTRIBUTOR | Invites do not copy this. Member roles are OWNER or MEMBER. |
| SET-default-sharing | INVITE_ONLY, LINK_SHARING, PUBLIC | INVITE_ONLY | Invite creation does not read it. |
| SET-ai-tone | warm, nostalgic, concise, poetic | warm | Prompts do not receive it. |
| SET-auto-suggest | boolean | true | Import still generates candidates. |

Privacy page also shows "Zero Ad Tracking" and "Encrypted at Rest & in Transit" / TLS 1.3. Those sentences are static copy. Local disk is the default storage provider. No at-rest encryption implementation was found in `packages/storage`.

### Collection settings

Owner-only update (`updateCollectionSettings` checks `member.role === 'OWNER'`). Patches merge into existing jsonb, including nested `aiDirectives`, so a single toggle does not wipe the rest.

| ID | Control | Applied? |
| --- | --- | --- |
| Title, description, cover, anniversary, category | Yes, written onto `relationships` | NEEDS VERIFICATION at runtime |
| SET-coll-contributions | `allowMemberStoryContributions` | Read by story editor access |
| SET-coll-visibility | `defaultVisibility` | Saved. Candidate keep path does not use it. |
| SET-coll-invites | `allowMemberInvites` | Saved. `canInvite` is owner-only and ignores the flag. UI treats a missing value as allowed (`!== false`) while the schema default is false. |
| SET-coll-media | `allowMemberMediaUploads` | On the type and default object. No API reference found. |
| SET-coll-tone | `aiDirectives.toneOverride` | Saved from a select. `storyGeneration.ts` does not read it. |
| SET-coll-rules | `customPromptRules` | Count can display. No rule editor and no prompt injection of the rules were found. |
| Require approval, imported-memory handling, story style, story perspective, AI memory suggestions | Not saved | UI ONLY, labeled Coming soon |
| Member role change | Not saved | Button disabled, "Role change coming soon" |
| Remove member, leave, delete collection | API exists | NEEDS VERIFICATION. Delete requires confirmation `DELETE`. |
| SET-export-data | Not saved | Disabled, "coming soon" |

`defaultVisibility` is also editable from the global Collections settings page as a user preference. That is a second control with the same words and a different store (`users.preferences` versus `relationships.settings`).

### Storage

`/settings/storage` loads `apiClient.getMemories()` and sums `media.sizeBytes` in the browser. It does not ask the server for a quota. Stories and Wrapped bytes are shown as zero placeholders when no media category matches. Export My Data is disabled.

### Help and About

Static. About says "Version 1.0.0 (Production Release)". That string is copy, not a release check.

## Edit flows

Nineteen flows. Four are PARTIAL because a reviewed gap is in the save path. Fifteen are implemented in source and NEEDS VERIFICATION at runtime.

### Memory composer

`EditMemoryModal` and add-memory both render `MemoryComposer`.

Fields: title (required, max 255), description, date with precision day/month/year/unknown, people, place, emotion, tags, visibility SHARED or PRIVATE, and "your side" which calls `saveMemoryPerspective`.

Save calls `apiClient.updateMemory` or `apiClient.createCollectionMemory`. Empty title is blocked client-side. `busy` blocks a second submit. Cache keys for the collection list and home are invalidated after success.

No `beforeunload` guard was found on the composer. Closing the modal drops unsaved edits. Refresh reloads server data.

Server `applyMemoryEdit` updates visibility only when the body is `PRIVATE` or `SHARED`. People and tags are replaced through `replaceMemoryPeople` and `replaceMemoryTags`.

Favorite and delete are separate hooks (`useUpdateMemoryFavorite`, `useDeleteMemory`).

### Memory detail actions

Detail screen composes evidence, media, location, share, and export child routes. Share create/revoke and export jobs have API handlers and unit tests for pure helpers (`shareFlow.test.ts`, `exportPhase.test.ts`, `memoryDetailContract.test.ts`). Those tests do not hit HTTP.

### Story editor

`StoryEditor` loads `GET /api/stories/:id/editor`. Chapter title, summary, and narrative auto-save with `PATCH` when they differ from the loaded chapter. `beforeunload` is registered.

Server routes cover draft clone, chapter create/update/delete/duplicate/reorder, AI assist, regenerate, publish, discard, restore, archive, unarchive, delete lineage, memory picker, and cover upload. Publish and discard delete or replace draft rows inside the lineage. Owner is required for delete and moderate.

Assist actions in code: concise, expand, playful, romantic, regenerate, custom.

Unsaved-token behavior across a crash mid-PATCH was not run.

### Import and review

Create-story pages upload TXT or ZIP, edit participant display names, and poll import status. Review page can keep, hide, or keep-all candidates. Keep writes a memory. This flow was PARTIAL because import authorization, in-memory jobs, and ZIP expansion limits were incomplete (F-01, F-03, F-06). P1 status: ZIP expansion limits are now enforced in the extractor. F-01 and F-03 were addressed in the earlier P0 pass.

### Collaboration

Invite create, revoke, and accept exist. Accept requires auth. Preview of `GET /api/invites/:token` is public. Member removal and leave exist. Role change does not.

### Studio

Generate, poll job, delete creation. Template pages contain coming-soon markers. Renderer tests are failing (F-14). Generation was not run.

### Wrapped

Generate and delete exist. Global list routes redirect. Player and processing pages exist and were not run.

## Cross-screen consistency

- Global privacy visibility and collection default visibility are different fields. Neither is applied to kept memories.
- Global AI tone and collection tone override are different fields. Neither is sent to Gemini.
- Notification preferences and the notifications table are different mechanisms. The table is written. The preferences are not consulted. Email is not sent.
- Story contributions permission is the collection setting that the editor actually reads.
