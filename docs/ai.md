# MemoryOS AI Engine Design

This document details the AI pipeline structures, prompt versioning systems, and schema enforcement strategies built under `services/ai`.

---

## AI Extraction Architecture

The AI engine extracts meaningful milestones from WhatsApp conversation blocks. Because LLM outputs are unpredictable, the system employs schema constraints and validation loops.

```
Raw Chat Block 
  ──> LLM Request (with structured JSON schema instructions)
  ──> Receive JSON response
  ──> Zod Validation Schema (packages/schemas)
  ──> Sanitization Filter (sanitize HTML, strip keys)
  ──> Validated Domain Objects (packages/memory-engine)
```

---

## 1. Prompt Versioning
Prompts must NEVER be hard-coded into logic or functions. They are organized into distinct files within `services/ai/prompts/` to ensure tracking, linting, and rollback safety.

```
services/ai/prompts/
├── memory/
│   ├── extract-milestones-v1.txt
│   └── extract-milestones-v2.txt
├── story/
│   └── synthesize-chapters-v1.txt
├── wrapped/
│   └── analyze-dynamics-v1.txt
└── classification/
    └── categorize-source-v1.txt
```

### Prompt Loading Rule
Engine modules import prompts dynamically by version string.
```typescript
import { loadPrompt } from '../prompt-loader';

const systemPrompt = loadPrompt('memory/extract-milestones-v2');
```

---

## 2. LLM Schema Enforcement
All AI calls requesting structured data MUST use JSON output modes.

* Schema validation is enforced immediately upon receiving responses using schemas from `packages/schemas`.
* If validation fails:
  * The system falls back to a retry strategy (up to 2 times), passing the error description back to the model for correction.
  * If the retry also fails, the job status is logged as `FAILED_VALIDATION` for administrator review.

---

## 3. Server-Side Keys Security
* LLM API keys (OpenAI, Anthropic, Gemini) must **never** be exposed in client bundles.
* The API keys must be loaded via server-side process environments and accessed only within `services/ai`.
* Client apps send raw requests to `/api/imports/whatsapp/upload` or trigger AI processing requests via the `api-gateway` which handles the background LLM calls asynchronously.
