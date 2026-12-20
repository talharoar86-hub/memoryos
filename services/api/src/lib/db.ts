import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@memoryos/database/src/schema';
import { env } from '../config/env';

const connectionString = env.databaseUrl;

const isSupabase = connectionString.includes('supabase.co') || connectionString.includes('pooler.supabase.com');

const client = postgres(connectionString, {
  prepare: false,
  // Supabase free-tier / cold pooler connections often take 5–15s to open.
  // A 10s cutoff surfaced as "write CONNECT_TIMEOUT undefined:undefined".
  max: 5,
  idle_timeout: 20,
  max_lifetime: 60 * 10,
  connect_timeout: 30,
  ...(isSupabase ? { ssl: 'require' as const } : {}),
});

process.on('SIGINT', async () => {
  await client.end();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await client.end();
  process.exit(0);
});

export const db = drizzle(client, { schema });

export type Database = typeof db;
