import { customType } from 'drizzle-orm/pg-core';

/**
 * jsonb column that persists real JSON objects.
 *
 * drizzle-orm 0.30's built-in `jsonb` pre-stringifies values (`mapToDriverValue`
 * = JSON.stringify), while postgres.js JSON-encodes jsonb parameters itself.
 * The combination double-encodes every write: the column ends up holding a
 * jsonb *string* (jsonb_typeof = 'string') whose content is the serialized
 * JSON, which breaks raw SQL consumers (`settings->>'key'`, GIN indexes, etc.).
 *
 * This custom type passes the raw value through so postgres.js performs the
 * single, correct encoding, and normalizes any legacy double-encoded values
 * (stored as jsonb strings by earlier writes) on the way out so readers see a
 * consistent object shape either way.
 */
export function jsonbObject<T>() {
  return customType<{ data: T; driverData: T }>({
    dataType() {
      return 'jsonb';
    },
    toDriver(value: T): T {
      return value;
    },
    fromDriver(value: T): T {
      if (typeof value === 'string') {
        try {
          return JSON.parse(value) as T;
        } catch {
          return value;
        }
      }
      return value;
    },
  });
}
