# MemoryOS Domain Model

This document outlines the core domain model concepts of MemoryOS. This model must be implemented inside `packages/memory-engine` and validated at runtime using schemas from `packages/schemas`.

---

## The Unified Memory Model

To prevent duplicate codebases, **AI Memories** (extracted from WhatsApp chats) and **Manual Memories** (logged by users) inherit from a unified `Memory` domain model.

```mermaid
classDiagram
    class Memory {
        +UUID id
        +MemorySource source
        +UUID ownerId
        +UUID relationshipId
        +String title
        +String description
        +DateTime date
        +Location location
        +String[] tags
        +Quote[] quotes
        +Media[] media
        +JSON metadata
        +Visibility visibility
        +DateTime createdAt
        +DateTime updatedAt
    }

    class MemorySource {
        <<enumeration>>
        AI
        MANUAL
    }

    class Visibility {
        <<enumeration>>
        PRIVATE
        SHARED
    }

    class Location {
        +String name
        +Float latitude
        +Float longitude
    }

    class Quote {
        +String text
        +String speaker
        +DateTime timestamp
    }

    class Media {
        +UUID id
        +String url
        +String mimeType
        +String category
        +Integer sizeBytes
    }

    Memory --> MemorySource
    Memory --> Visibility
    Memory --> Location
    Memory --> Quote
    Memory --> Media
```

---

## Entities Specification

### 1. User & Relationship
* **User**: Repesents an individual account.
  * Fields: `id`, `email`, `role` (`USER`, `ADMIN`), `createdAt`.
* **Relationship / Couple**: A logical grouping linking two users.
  * Fields: `id`, `user1Id`, `user2Id`, `status` (`PENDING`, `ACTIVE`), `anniversaryDate`, `createdAt`.
  * *Note*: All memories are associated with a `relationshipId` (if shared) or default to the individual `ownerId` (if private).

### 2. Memory Properties
* **source**: `AI` or `MANUAL`. Defines the origin.
  * `AI` memories carry additional details in `metadata` containing the source WhatsApp conversation hash, message index ranges, and parsed sentiment tags.
  * `MANUAL` memories can hold files uploaded directly by the user (photos, audio files).
* **location**: A Geo-coordinate object (`latitude`, `longitude`, and descriptive `name`). This supports cluster mapping in MVP 1.
* **quotes**: Array of dialogue snippets. Crucial for AI memories to reference actual text lines from parsed files.
* **media**: Array of media asset links. This maps to the raw media library.
* **visibility**: `PRIVATE` (visible only to the owner) or `SHARED` (visible to both partners in a relationship).

### 3. Story
Stories represent processed groupings of memories.
* **Story**:
  * Fields: `id`, `relationshipId`, `title`, `coverImageUrl`, `chapters: Chapter[]`, `themeId`, `createdAt`.
* **Chapter**:
  * Fields: `title`, `description`, `memoryIds: UUID[]`, `orderIndex`.

### 4. Wrapped
Relationships insights calculated periodically.
* **Wrapped**:
  * Fields: `id`, `relationshipId`, `year`, `data: JSON` (insights on top words, emojis, streaks, active hours), `createdAt`.
