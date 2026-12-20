import dotenv from 'dotenv';
import path from 'path';
import sharp from 'sharp';
import { studioTemplates, studioThemes, memories } from '@memoryos/database/src/schema';
import { getTemplateById, mapSourceToTemplatePayload, studioRenderer } from '@memoryos/studio-engine';

dotenv.config({ path: path.join(process.cwd(), '..', '..', '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env.local') });

let db: any;

function toStudioTheme(row: any) {
  return {
    ...row,
    colors: (row.colors as Record<string, any>) || {},
    typography: (row.typography as Record<string, any>) || {},
    spacing: (row.spacing as Record<string, any>) || {},
    borderRadius: (row.borderRadius as Record<string, any>) || {},
    effects: (row.effects as Record<string, any>) || {},
    animation: (row.animation as Record<string, any>) || {},
    config: (row.config as Record<string, any>) || {},
    createdAt: row.createdAt ?? new Date(),
    updatedAt: row.updatedAt ?? new Date(),
  };
}

async function main() {
  db = (await import('../src/lib/db')).db;
  const mem = (await db.select().from(memories).limit(300)).find(
    (m: any) => m.title && m.date && Array.isArray(m.quotes) && m.quotes[0]?.text
  );
  const [themeRow] = await db.select().from(studioThemes).limit(1);
  const theme = toStudioTheme(themeRow);
  console.log('THEME colors keys', Object.keys(theme.colors));
  console.log('THEME background', theme.colors.background);

  for (const id of ['anniversary-card', 'minimal-quote-wallpaper']) {
    const tpl = getTemplateById(id)!;
    const payload = mapSourceToTemplatePayload({ templateId: id, sourceType: 'MEMORY', sourceId: mem.id, memory: mem });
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
