# MemoryOS Development Guide

This document describes the environment settings, package installation rules, and commands needed to develop inside this monorepo.

---

## Technical Stack Requirements
* **Node.js**: v20.x or higher
* **Package Manager**: pnpm v9.x or higher
* **Task Runner**: Turborepo

---

## 1. Environment Variables Setup
Each service or application directory holds a `.env.example` file. Create a corresponding local `.env` inside the relevant sub-folder before running the apps.

### Gateway API Config (`services/api/.env`)
```env
PORT=4000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/memoryos
JWT_SECRET=super_secret_signing_key
MEDIA_STORAGE_BUCKET=memoryos-dev-storage
```

### AI Integration Config (`services/ai/.env`)
```env
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=ai-...
```

---

## 2. Standard Commands Workspace Execution
Run commands from the root directory to target individual packages or trigger global builds:

### Initialize Workspace Dependencies
```bash
pnpm install
```

### Run Active Development Servers
```bash
# Run all workspace apps concurrently
pnpm dev

# Run only the product web application
pnpm --filter @memoryos/app dev
```

### Compile Code Across Packages
```bash
pnpm build
```

### Run Tests Suite
```bash
pnpm test
```

---

## 3. Testing Principles
* **WhatsApp Parser Unit Tests**: Exists in `services/whatsapp/__tests__/`. We use fixed chat text fixtures (`.txt` logs) to verify parsing correctness.
* **Integrations Verification**: AI model outputs must be mocked when running tests to avoid API costs.
* **Client Interface Tests**: Frontend UI testing uses Playwright E2E tests inside `tests/` pointing to the localhost ports.
