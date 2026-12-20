import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '..', '..', '.env.local') });

async function verify() {
  const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/memoryos';
  const client = postgres(connectionString, { max: 1 });

  console.log('Verifying database schema...\n');

  // Check tables
  const tables = await client`
    SELECT table_name FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name
  `;
  console.log('Tables:');
  tables.forEach((r: any) => console.log(' -', r.table_name));

  // Check chat_media table
  const chatMediaCols = await client`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'chat_media' 
    ORDER BY ordinal_position
  `;
  console.log('\nchat_media columns:');
  chatMediaCols.forEach((r: any) => console.log(' -', r.column_name, '(', r.data_type, ')'));

  // Check memory_media.chat_media_id
  const memMediaCol = await client`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = 'memory_media' AND column_name = 'chat_media_id'
  `;
  console.log('\nmemory_media.chat_media_id:', memMediaCol.length > 0 ? '✓ EXISTS' : '✗ MISSING');

  // Check memory_candidates.score
  const memCandCol = await client`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = 'memory_candidates' AND column_name = 'score'
  `;
  console.log('memory_candidates.score:', memCandCol.length > 0 ? '✓ EXISTS' : '✗ MISSING');

  // Check memory_messages table
  const memMessages = await client`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_name = 'memory_messages'
  `;
  console.log('memory_messages table:', memMessages.length > 0 ? '✓ EXISTS' : '✗ MISSING');

  await client.end();
  process.exit(0);
}

verify().catch((error) => {
  console.error('Verification failed:', error);
  process.exit(1);
});
