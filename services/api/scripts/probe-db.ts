import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.log('NO_DATABASE_URL');
    process.exit(3);
  }
  const client = postgres(connectionString, { max: 1 });
  try {
    const r = await client`select 1 as ok`;
    console.log('CONNECTED', r[0]?.ok);
    const t = await client`select id, is_active, source_types, required_fields from studio_templates limit 8`;
    console.log('TEMPLATES', JSON.stringify(t));
    const th = await client`select id, is_active from studio_themes limit 8`;
    console.log('THEMES', JSON.stringify(th));
  } catch (e: any) {
    console.log('CONNECT_ERROR', e?.message || String(e));
    process.exit(2);
  } finally {
    await client.end();
  }
}

main();
