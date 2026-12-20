# MemoryOS API & Client-Server Integration

This document lists the core design principles of the API layer and the structure of `packages/api-client`.

---

## Communication Protocol
1. **REST API**: Standard JSON endpoints served over HTTP. Fastify routes are configured under `services/api`.
2. **WebSockets (Optional / Future)**: Real-time notifications or upload progress status.
3. **No Direct Database Querying**: Web, Mobile, and Admin apps must access data only through the defined endpoints.

---

## Client Integration SDK (`packages/api-client`)
To prevent duplicate fetching code across Web and Mobile, all requests are managed by the unified API SDK package.

* The SDK is written using TypeScript and wraps core fetch calls.
* Exposes **React Query (TanStack Query) hooks** that handle loading states, errors, query caching, and mutations.
* Example structure:
  ```typescript
  import { useQuery, useMutation } from '@tanstack/react-query';
  import { apiClient } from './client';
  import { Memory } from '@memoryos/types';

  export const useMemories = (relationshipId: string) => {
    return useQuery<Memory[]>({
      queryKey: ['memories', relationshipId],
      queryFn: () => apiClient.get(`/relationships/${relationshipId}/memories`)
    });
  };
  ```

---

## Core API Routing Paths

### 1. Authentication & Onboarding
* `POST /api/auth/signup` - Register an individual account.
* `POST /api/auth/login` - Authenticate user credentials.
* `POST /api/onboarding/relationship` - Initialize couple space.

### 2. WhatsApp Imports
* `POST /api/imports/whatsapp/upload` - Secure multipart form file upload. Returns a `jobId`.
* `GET /api/imports/whatsapp/jobs/:jobId` - Check processing status (parsing -> AI generation).

### 3. Memories Domain
* `GET /api/relationships/:id/memories` - Fetch memories list (supports source, query, date filters).
* `GET /api/memories/:id` - Retrieve single memory details.
* `POST /api/relationships/:id/memories` - Log a Manual memory.
* `PUT /api/memories/:id` - Update memory parameters.
* `DELETE /api/memories/:id` - Delete memory and purge linked files.

### 4. Memory Studio
* `GET /api/studio/templates` - Fetch list of data-driven design layouts.
* `POST /api/studio/generate` - Generate asset output (renders PDF/PNG/Video). Returns URL of the compiled object.

---

## Authorization & Role Access Rules
Roles are managed server-side and checked via `packages/auth` middleware.

* **`USER`**: Can write and read memories belonging to their associated `relationshipId` or private `ownerId`.
* **`ADMIN`**: Read access to user metadata, system processing jobs, audit logs, and templates dashboard. Cannot read raw user messages unless explicitly authorized for system debug logs (with logs hashed or anonymized).
* **`SUPER_ADMIN`**: Write access to feature flags, subscription parameters, and template engines.
