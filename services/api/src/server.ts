import './config/envLoader';
import { buildApp } from './app';
import { env } from './config/env';

function assertRequiredEnv() {
  const clerkSecretConfigured = Boolean(env.clerkSecretKey);
  const clerkPublishableConfigured = Boolean(env.clerkPublishableKey);
  const databaseConfigured = Boolean(env.databaseUrl);
  console.log(`[env] CLERK_SECRET_KEY configured=${clerkSecretConfigured}`);
  console.log(`[env] CLERK_PUBLISHABLE_KEY configured=${clerkPublishableConfigured}`);
  console.log(`[env] DATABASE_URL configured=${databaseConfigured}`);
  if (!clerkSecretConfigured) {
    throw new Error('Missing CLERK_SECRET_KEY');
  }
  if (!clerkPublishableConfigured) {
    throw new Error('Missing CLERK_PUBLISHABLE_KEY');
  }
  if (!databaseConfigured) {
    throw new Error('Missing DATABASE_URL');
  }
}

async function main() {
  assertRequiredEnv();
  const app = await buildApp();
  try {
    await app.listen({ port: env.port, host: '0.0.0.0' });
    console.log(`[MemoryOS API] Server is running on http://localhost:${env.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`[MemoryOS API] startup failed:`, (err as Error).message);
  process.exit(1);
});
