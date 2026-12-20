import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { assertDisposableMigrationTarget } from '../../../database/src/migrationTarget';

const migrationsDir = path.resolve(__dirname, '../../../database/src/migrations');

describe('migration journal reconciliation', () => {
  const journal = JSON.parse(readFileSync(path.join(migrationsDir, 'meta', '_journal.json'), 'utf8')) as {
    entries: Array<{ tag: string; when: number }>;
  };
  const sqlFiles = readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort();

  it('lists every SQL file once, with chat imports before the import foreign key', () => {
    const tags = journal.entries.map((entry) => entry.tag);
    expect(new Set(tags).size).toBe(tags.length);
    expect(tags.map((tag) => `${tag}.sql`).sort()).toEqual(sqlFiles);
    expect(tags.indexOf('0003_nifty_wallow')).toBeLessThan(tags.indexOf('0003_throbbing_forest'));
    expect(tags.at(-1)).toBe('0027_collaboration_constraints');
  });

  it('refuses to migrate unless the target is the named local disposable database', () => {
    expect(() => assertDisposableMigrationTarget({})).toThrow(/MEMORYOS_DISPOSABLE_DATABASE/);
    expect(() => assertDisposableMigrationTarget({
      MEMORYOS_DISPOSABLE_DATABASE: '1',
      DATABASE_URL: 'postgresql://postgres:secret@db.example.com:5432/memoryos_migration_check',
    })).toThrow(/local disposable/);
    expect(() => assertDisposableMigrationTarget({
      MEMORYOS_DISPOSABLE_DATABASE: '1',
      DATABASE_URL: 'postgresql://postgres:secret@127.0.0.1:5432/memoryos',
    })).toThrow(/memoryos_migration_check/);
    const target = assertDisposableMigrationTarget({
      MEMORYOS_DISPOSABLE_DATABASE: '1',
      DATABASE_URL: 'postgresql://postgres:secret@127.0.0.1:5432/memoryos_migration_check',
    });
    expect(target).toEqual({ host: '127.0.0.1', database: 'memoryos_migration_check' });
  });

  it('does not keep the partial unsafe runner or an implicit production default', () => {
    const runner = readFileSync(path.resolve(__dirname, '../../../database/src/run-pending-migrations.ts'), 'utf8');
    const migrate = readFileSync(path.resolve(__dirname, '../../../database/src/migrate.ts'), 'utf8');
    expect(runner).not.toContain('client.unsafe');
    expect(runner).not.toContain('All migrations completed');
    expect(migrate).toContain('assertDisposableMigrationTarget');
    expect(migrate).not.toContain('localhost:5432/memoryos');
  });
});
