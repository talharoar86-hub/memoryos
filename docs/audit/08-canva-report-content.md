# MemoryOS — Product & Engineering Audit

Canva-ready slide script. Direct Canva creation was unavailable: this environment has no Canva tool. Do not treat this file as a published design.

Suggested deck: 16:9, warm off-white background, one dark text color, one muted accent. No stock photography. Tables stay left-aligned. Every percentage uses the denominator on the slide.

Statistics below are copied from `07-complete-audit-inventory.json`, generated 12 October 2026.

## Slide 1 — Title

**MemoryOS — Product & Engineering Audit**

12 October 2026

Source review of the current monorepo. Unit tests were run. The app was not clicked. No production data was changed.

## Slide 2 — How to read the status words

| Status | Meaning |
| --- | --- |
| Verified complete | Source shows the behavior, and the behavior does not depend on an unrun service. |
| Partial | Some of the behavior exists. A required part is missing or unused. |
| UI only | A surface exists and does not perform the job. |
| Not found | Searched, and the implementation is absent. |
| Needs verification | Code is present. Runtime was not exercised. |

Unknown items stay in the denominator. They are not dropped to raise a percentage.

## Slide 3 — What was inspected

- `apps/app` product UI, `apps/web` marketing, `apps/admin`, `apps/mobile`
- `services/api` and the domain services it calls
- `services/ai`, `services/whatsapp`, `packages/*`, `database/src/schema`, migrations
- Scaffolds: search, notifications, media, billing

Not inspected live: Clerk dashboard, Supabase project, Gemini account, deployed hosting.

## Slide 4 — Inventory

| Item | Count | Denominator note |
| --- | ---: | --- |
| Screens | 75 | App pages + marketing + admin + mobile + Create hub + composer |
| Tables | 35 | Drizzle `pgTable` definitions |
| API handlers | 148 | Fastify registrations |
| Settings | 20 | Preference and collection controls, plus deletion and disabled export |
| Edit flows | 19 | Distinct save/delete flows |
| Findings | 15 | Evidence-backed |
| Roadmap tasks | 13 | From those findings |

## Slide 5 — Screen status

Denominator: 75 screens.

| Status | Count | Share |
| --- | ---: | ---: |
| Verified complete | 6 | 8.0% |
| Partial | 17 | 22.7% |
| UI only | 2 | 2.7% |
| Not found | 0 | 0% |
| Needs verification | 50 | 66.7% |

The complete six are redirects and two static pages. Admin and mobile are the two UI-only surfaces. Two-thirds of screens still need a runtime pass.

## Slide 6 — What the product actually contains

Present in source:

- Home, Collections, Memories, Studio, and a Create action
- Collection overview, memories, story, Wrapped, timeline, activity, members, settings
- Memory detail, evidence, media, location, share, export
- Story reader and story editor
- WhatsApp TXT and ZIP import, candidate review
- Clerk sign-in and an API that defaults to authenticated routes

Not a separate global product anymore: `/stories` and `/wrapped` redirect into collections.

## Slide 7 — Data model

35 tables. Core chain:

Import → messages, participants, media → candidates → memories → stories and Wrapped → Studio creations.

Collections are `relationships` plus `collection_members`. Shares and invites are token tables. `subscriptions` exists and the billing routes do not read it.

No row-level security policies were found. Authorization is in the API.

Migration journal and the SQL directory do not list the same files. Live schema match: needs verification.

## Slide 8 — AI

| Provider | Code status |
| --- | --- |
| Gemini | Implemented. Default model string `gemini-3.5-flash`. Override `GEMINI_MODEL`. |
| OpenAI | Class exists. Methods throw not implemented. |
| Anthropic | Class exists. Methods throw not implemented. |

Chat text is sent to Gemini when a key is configured. User tone and collection tone are saved and not added to those prompts. Chunk default is 200 messages. Tests mock the Gemini client.

## Slide 9 — Settings honesty

Denominator: 20 settings.

| Status | Count | Share |
| --- | ---: | ---: |
| Partial | 14 | 70% |
| Needs verification | 5 | 25% |
| UI only | 1 | 5% |

Partial means the value is stored, or the control is on screen, and the related job does not use it. Examples: default memory visibility, AI tone, email digest, member invites, collection tone.

The one UI-only setting is Export My Data, which is disabled.

## Slide 10 — Security findings

Denominator: 15 findings.

| Severity | Count |
| --- | ---: |
| High | 3 |
| Medium | 6 |
| Low | 4 |
| Informational | 2 |

High:

1. Import upload does not check collection access.
2. Public avatar download does not block path traversal on local storage.
3. Import jobs disappear when the API process restarts.

These were read in source. They were not exploited.

## Slide 11 — Other confirmed gaps

- ZIP files are fully buffered with no expansion cap inside the 50 MB upload limit.
- No API rate limit.
- Studio output can be served when no ownership row matches.
- Billing always reports a free active plan.
- Privacy settings text claims encryption the storage code does not implement.
- Studio renderer suite: 2 failed, 8 passed.

## Slide 12 — Tests

Executed on 12 October 2026: **193 tests, 191 passed, 2 failed.**

| Area | Result |
| --- | --- |
| WhatsApp parser | 11 passed |
| Storage | 4 passed |
| Job queue | 4 passed |
| AI (mocked) | 22 passed |
| API unit | 142 passed |
| Studio renderer | 8 passed, 2 failed |

Not run: API integration files (excluded in config), Playwright (no config), browser, migrations, live Gemini, account deletion.

## Slide 13 — Roadmap

Do these before new Studio, Wrapped, admin, or mobile scope.

**P0.** Authorize imports. Contain avatar reads. Recover jobs after restart.

**P1.** Enforce or remove privacy and AI preferences. Enforce collection invite and tone settings. Cap ZIP expansion. Require Studio file ownership. Reconcile migrations on an empty database.

**P2.** Rate limits. Fix Studio tests. Runtime-verify the core loop.

**P3.** Label unfinished settings honestly. Only then consider admin and mobile.

13 tasks. 3 are P0, 5 are P1, 3 are P2, 2 are P3.

## Slide 14 — First week

1. Add the collection access check to import create, with a 403 test.
2. Reject avatar keys that resolve outside the avatar directory.
3. On API boot, requeue or fail `QUEUED` import rows.
4. Stop after that. Do not start a new feature in the same change.

## Slide 15 — Limits of this audit

- Screens were counted from routes and two shared flows, not from every modal inside story and memory detail. Those child sheets are covered as edit flows and API routes.
- 50 screens were not clicked.
- A green unit test is not a green import of a real WhatsApp export.
- No CVE scan was run, so dependency risk is unstated rather than zero.
- Canva file was not created.

## Slide 16 — Close

The codebase is a real product skeleton with a large amount of API and UI, not a slide of planned modules.

The next work is to make imports safe, jobs durable, and settings truthful. New surfaces wait on that.
