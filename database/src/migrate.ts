import path from 'path';
import { fileURLToPath } from 'url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import dotenv from 'dotenv';
import { assertDisposableMigrationTarget } from './migrationTarget';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '..', '.env.local') });

export async function runDisposableMigrations(): Promise<void> {
  const target = assertDisposableMigrationTarget(process.env);
  if (target.database !== 'memoryos_migration_check') {
    throw new Error('Refusing to migrate because the database identity check failed.');
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Refusing to migrate without DATABASE_URL for the disposable database.');
  }
  const client = postgres(connectionString, { max: 1 });
  const db = drizzle(client);
  try {
    console.log('Running migrations on the disposable database memoryos_migration_check.');
    await migrate(db, { migrationsFolder: path.resolve(__dirname, 'migrations') });
    console.log('Migrations completed');
  } finally {
    await client.end();
  }
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  runDisposableMigrations().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'unknown error';
    console.error('Migration failed:', message);
    process.exit(1);
  });
}
