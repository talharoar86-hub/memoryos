# MemoryOS Vibe-Coding / AI Coding Rules

This document outlines strict constraints that all AI coding agents MUST follow when modifying or adding code to the MemoryOS monorepo.

---

## ⚠️ CRITICAL COMPLIANCE RULES

1. **No Unapproved Structural Modifications**:
   * Never modify the monorepo architecture structure (e.g. adding new top-level directories, converting package patterns to microservices) without explicit human architect approval.
2. **Zero Logic Duplication**:
   * Never duplicate business calculations, analytical formulas, theme tokens, or authorization checks between Web, Mobile, and Admin.
   * If you need a domain function, implement it once inside `packages/` or `services/` and import it.
3. **No Direct Database access in Clients**:
   * Frontend applications (`apps/web`, `apps/app`, `apps/mobile`, `apps/admin`) and shared packages (except database/services) must NEVER import files or execute code from `database/*` or `services/*`.
4. **Data-Driven Templates Only**:
   * Never hardcode Memory Studio templates or themes directly into UI pages or screen files. Add them as schema-validated configurations in `packages/studio-engine/templates/`.
5. **Enforce Server-Side Checks**:
   * Never rely on client-side verification for premium tier checks or permissions gates. All sensitive operations must verify entitlements and subscription status on the server.
6. **Keep Credentials Local**:
   * Never expose LLM provider API keys, Stripe secret keys, or JWT secrets to client-side bundles. They must reside in server environment variables.
7. **No Unnecessary Dependencies**:
   * Do not install npm dependencies or helper packages unless absolutely necessary. Check if an existing workspace tool covers the requirement first.
8. **Enforce Strict TypeScript**:
   * All code files must use TypeScript (`.ts` or `.tsx`). Avoid using `any`. Define interface definitions inside `packages/types`.
9. **Use Runtime Schemas**:
   * All inputs received from external clients, third-party hooks, or LLM integrations must be parsed and verified immediately using Zod schemas located in `packages/schemas`.
10. **Respect Component Boundaries**:
    * When writing code to complete a feature, do not touch unrelated files or refactor surrounding packages unless explicitly asked.
    * Before creating new configuration folders, check whether an existing domain package owns that responsibility.
11. **Comprehensive UI States**:
    * Every visual interface card or screen must implement appropriate Loading, Error, Empty, and Success states.
12. **Database Schema Migrations**:
    * Never modify database tables or configurations on active databases without producing corresponding migration files via Drizzle commands.
13. **Do Not Over-Engineer**:
    * Keep implementations simple. Do not introduce message brokers, graph databases, caching clusters (Redis), or search clusters unless the current roadmap explicitly specifies them.
14. **Maintain Existing Logic**:
    * Never delete or modify core functionalities or parser scripts to make a new feature work. Ensure backward compatibility.
