import dotenv from 'dotenv';
import path from 'path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { memories } from '@memoryos/database/src/schema';
import { getTemplateById, getActiveThemes, mapSourceToTemplatePayload, studioRenderer } from '@memoryos/studio-engine';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

let db: any;

async function main() {
  db = (await import('../src/lib/db')).db;
  const rows = await db.select().from(memories).limit(200);
  const mem = rows.find((m: any) => m.title && m.date && Array.isArray(m.quotes) && m.quotes[0]?.text) || rows[0];
  console.log('MEM', JSON.stringify({ title: mem.title, date: mem.date, quotes: mem.quotes?.slice(0,1), media: mem.media, location: mem.location }));

  for (const id of ['anniversary-card', 'minimal-quote-wallpaper']) {
    const tpl = getTemplateById(id)!;
    const theme = getActiveThemes()[0];
    const payload = mapSourceToTemplatePayload({ templateId: id, sourceType: 'MEMORY', sourceId: mem.id, memory: mem });
    console.log(`${id} payload`, JSON.stringify(payload).slice(0, 300));
    const res = studioRenderer.render(tpl as any, theme as any, payload);
    console.log(`${id} svgLen=${res.svg.length}`);
    try {
      const png = await sharp(Buffer.from(res.svg)).png().toBuffer();
      console.log(`${id} pngLen=${png.length}`);
    } catch (e: any) {
      console.log(`${id} SHARP ERROR`, e?.message);
    }
  }
  await (db as any).$client?.end?.();
  process.exit(0);
}
main().catch((e) => { console.error('ERR', e); process.exit(2); });
