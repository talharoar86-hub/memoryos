import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

import { createClerkClient } from '@clerk/backend';

async function main() {
  const client = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY! });
  const session = await client.sessions.createSession({ userId: 'user_3HzC4PFqIv7tI54wJGerKaLDfno' });
  const token = await client.sessions.getToken(session.id);
  console.log((token as any).jwt);
}

main().catch(console.error);
