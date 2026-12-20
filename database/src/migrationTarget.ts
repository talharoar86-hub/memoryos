export interface MigrationTargetEnv {
  MEMORYOS_DISPOSABLE_DATABASE?: string;
  DATABASE_URL?: string;
}

export interface DisposableDatabaseTarget {
  host: string;
  database: string;
}

/**
 * Canonical migrations may run only against a named local disposable database.
 * The connection string is never included in the thrown error.
 */
export function assertDisposableMigrationTarget(env: MigrationTargetEnv): DisposableDatabaseTarget {
  if (env.MEMORYOS_DISPOSABLE_DATABASE !== '1') {
    throw new Error('Refusing to migrate without MEMORYOS_DISPOSABLE_DATABASE=1.');
  }
  if (!env.DATABASE_URL) {
    throw new Error('Refusing to migrate without DATABASE_URL for the disposable database.');
  }
  let host = '';
  let database = '';
  try {
    const parsed = new URL(env.DATABASE_URL.replace(/^postgres(ql)?:\/\//, 'http://'));
    host = parsed.hostname;
    database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  } catch {
    throw new Error('Refusing to migrate because DATABASE_URL could not be parsed.');
  }
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error('Refusing to migrate because the host is not a local disposable database.');
  }
  if (database !== 'memoryos_migration_check') {
    throw new Error('Refusing to migrate because the database is not memoryos_migration_check.');
  }
  return { host, database };
}
