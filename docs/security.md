# MemoryOS Security & Privacy Architecture

This document describes how MemoryOS protects user privacy, enforces data security, and handles sensitive WhatsApp records.

---

## 1. Sensitive WhatsApp Data Handling
Raw WhatsApp conversation logs contain highly private details. The following rules are mandatory:

* **In-Memory Parsing**:
  * Uploaded chat files must be parsed in-memory or in isolated, temporary local execution environments.
  * Once analytics are aggregated and AI memories are extracted, the raw `.txt` / `.zip` source files MUST be immediately deleted.
  * System logs must never output raw conversation snippets or personal text strings.
* **No Public Upload S3 Buckets**:
  * All raw uploads are directed to non-public cloud buckets with strict expiration tags (e.g. automatically purge after 1 hour).
  * Only processed Memory media and Studio outputs are allowed to be saved in persistent storage buckets.

---

## 2. Media Files Protection
* User-uploaded photographs, audio files, and generated posters must be stored in secure, private buckets.
* Frontend applications access media files via **temporary pre-signed URLs** with brief lifetimes (e.g. expires in 15 minutes). No direct public access links.

---

## 3. Data Purge Compliance (Right to be Forgotten)
When a user decides to delete their relationship history or account:
1. Trigger cascading SQL deletes across tables (`memories`, `stories`, `jobs`).
2. Dispatch media cleanup tasks to storage containers to physically erase all linked images, audio notes, and posters.
3. Clean up the database connection pool immediately.

---

## 4. API Rate Limiting & Verification
* Core backend endpoints must use request rate limiters, especially `/api/imports/whatsapp/upload` and `/api/studio/generate`, to prevent high-cost API attacks.
* File sizes for WhatsApp uploads are restricted to a maximum of 50MB. File types are restricted to `.txt` and `.zip`.
* Input parameters for all API endpoints must be validated using Zod schema controls at the API gateway layer (`services/api`).
