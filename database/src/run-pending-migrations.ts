import { runDisposableMigrations } from './migrate';

runDisposableMigrations().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'unknown error';
  console.error('Migration failed:', message);
  process.exit(1);
});
