import sharp from 'sharp';
import * as fs from 'fs';
import * as path from 'path';

import { getTemplateById } from '../../../packages/studio-engine/src/templates';
import { studioRenderer, RENDERER_NOT_AVAILABLE } from '../../../packages/studio-engine/src/renderer';
import { mapSourceToTemplatePayload, validateRequiredFields } from '../../../packages/studio-engine/src/mapper';
import { getThemeById, getActiveThemes } from '../../../packages/studio-engine/src/themes';
import { LocalStorageProvider } from '../../../packages/storage/src/local';

// Mirror of @memoryos/storage UploadedFile (runtime shape only).
interface UploadedFile {
  filename: string;
  mimeType: string;
  size: number;
  buffer: Buffer;
}

const OUT_DIR = path.join(process.cwd(), 'temp', 'studio-verify');
fs.mkdirSync(OUT_DIR, { recursive: true });
const storage = new LocalStorageProvider(path.join(OUT_DIR, 'storage'));

const results: string[] = [];
let failed = false;

function record(name: string, pass: boolean, detail = '') {
  results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!pass) failed = true;
}

function makeMemory(overrides: Record<string, any> = {}) {
  return {
    id: 'mem_real_001',
    ownerId: 'user_real',
    relationshipId: 'rel_real',
    source: 'MANUAL',
    title: 'Our First & Last "Trip" to Tokyo <3',
    description: 'A day we will never forget',
    date: '2023-06-15T00:00:00.000Z',
    location: { name: 'Tokyo, Japan', latitude: 35.68, longitude: 139.69 },
    tags: ['travel'],
    quotes: [
      {
        text: 'I can\'t believe we did that & it was perfect — "best day ever"',
        speaker: 'Partner',
        timestamp: '12:00',
      },
    ],
    metadata: {},
    visibility: 'PRIVATE',
    createdAt: '2023-06-15T00:00:00.000Z',
    updatedAt: '2023-06-15T00:00:00.000Z',
    media: [
      {
        id: 'm1',
        url: 'https://example.com/photo.jpg',
        mimeType: 'image/jpeg',
        category: null,
        sizeBytes: 12345,
        createdAt: '2023-06-15',
      },
    ],
    ...overrides,
  };
}

async function redDataUri(): Promise<string> {
  const buf = await sharp({
    create: { width: 8, height: 8, channels: 3, background: { r: 200, g: 80, b: 120 } },
  })
    .png()
    .toBuffer();
  return `data:image/png;base64,${buf.toString('base64')}`;
}

async function renderAndStore(
  templateId: string,
  themeId: string,
  memory: any,
  imageAssets: Record<string, string> = {}
) {
  const template = getTemplateById(templateId);
  if (!template) throw new Error(`template ${templateId} missing from catalog`);

  const theme = getThemeById(themeId) || getActiveThemes()[0];
  if (!theme) throw new Error('no theme available');

  const payload = mapSourceToTemplatePayload({
    templateId,
    sourceType: 'MEMORY',
    sourceId: memory.id,
    memory,
  });

  const validation = validateRequiredFields(payload, template);
  if (!validation.valid) {
    throw new Error(`missing required fields: ${validation.missing.join(', ')}`);
  }

  const result = studioRenderer.render(template as any, theme as any, payload, imageAssets);
  if (!result.svg.startsWith('<svg')) throw new Error('svg not produced');

  const png = await sharp(Buffer.from(result.svg)).png().toBuffer();
  const meta = await sharp(png).metadata();

  const key = `verify/${templateId}/${themeId}.png`;
  const file: UploadedFile = {
    filename: `${templateId}.png`,
    mimeType: 'image/png',
    size: png.length,
    buffer: png,
  };
  await storage.upload(file, key);
  const back = await storage.retrieve(key);
  if (!back || back.length !== png.length) throw new Error('storage round-trip mismatch');

  return { result, png, meta, key };
}

async function main() {
  const red = await redDataUri();
  const imageAssets = { heroImage: red };

  // --- Task 4 / 19: renderer registry (rendererKey lookup) ---
  const targetTemplates = [
    'minimal-love-poster',
    'anniversary-card',
    'minimal-quote-wallpaper',
    'instagram-story',
    'cinematic-anniversary',
  ];
  for (const id of targetTemplates) {
    record(`renderer-registered:${id}`, studioRenderer.supportsTemplate(id), studioRenderer.supportsTemplate(id) ? 'rendererKey resolves' : 'no renderer');
  }

  // --- Task 9 / 10 / 11: real render -> real PNG -> local storage ---
  for (const id of targetTemplates) {
    try {
      const template = getTemplateById(id)!;
      const themeId = (template as any).themeId || getActiveThemes()[0].id;
      const { result, png, meta } = await renderAndStore(id, themeId, makeMemory(), imageAssets);
      const okDims = meta.width === result.width && meta.height === result.height;
      const okSize = png.length > 0;
      const okFormat = meta.format === 'png';
      record(
        `render-png:${id}`,
        okDims && okSize && okFormat,
        `png=${png.length}B ${meta.width}x${meta.height} fmt=${meta.format}`
      );
    } catch (e: any) {
      record(`render-png:${id}`, false, e?.message || String(e));
    }
  }

  // --- Task 17: unsupported renderer returns RENDERER_NOT_AVAILABLE ---
  try {
    const unsupported = 'polaroid-memory'; // catalog exists, no renderer registered
    const supports = studioRenderer.supportsTemplate(unsupported);
    let threwCode = '';
    try {
      studioRenderer.render(getTemplateById(unsupported) as any, getActiveThemes()[0] as any, {});
    } catch (e: any) {
      threwCode = e?.message;
    }
    record(
      'unsupported-renderer',
      supports === false && threwCode === RENDERER_NOT_AVAILABLE,
      `supports=${supports} code=${threwCode}`
    );
  } catch (e: any) {
    record('unsupported-renderer', false, e?.message || String(e));
  }

  // --- Task 21: theme tokens alter output ---
  try {
    const tpl = getTemplateById('minimal-love-poster')!;
    const a = studioRenderer.render(tpl as any, getThemeById('romantic') as any, mapSourceToTemplatePayload({ templateId: 'minimal-love-poster', sourceType: 'MEMORY', sourceId: 'x', memory: makeMemory() }) as any);
    const b = studioRenderer.render(tpl as any, getThemeById('minimal') as any, mapSourceToTemplatePayload({ templateId: 'minimal-love-poster', sourceType: 'MEMORY', sourceId: 'x', memory: makeMemory() }) as any);
    record('theme-alters-output', a.svg !== b.svg, 'distinct svg per theme');
  } catch (e: any) {
    record('theme-alters-output', false, e?.message || String(e));
  }

  // --- Task 22: SVG safety with hostile unicode / special chars ---
  try {
    const hostile = makeMemory({
      title: 'A'.repeat(220) + ' & "quotes" <tags> \'apos\' 💖🔥©®',
      quote: 'He said "I & you <3" & we & they — long '.repeat(8),
      location: { name: 'São Paulo & Co. <café> "zürich"', latitude: 0, longitude: 0 },
    });
    const { png, meta } = await renderAndStore('minimal-love-poster', 'romantic', hostile, imageAssets);
    record('svg-safety', png.length > 0 && meta.format === 'png', `rasterized ${meta.width}x${meta.height}`);
  } catch (e: any) {
    record('svg-safety', false, e?.message || String(e));
  }

  // --- Task 28: distinct composition per template (different svg structure) ---
  try {
    const ids = ['minimal-love-poster', 'anniversary-card', 'minimal-quote-wallpaper', 'instagram-story', 'cinematic-anniversary'];
    const svgs = ids.map((id) =>
      studioRenderer.render(getTemplateById(id) as any, getThemeById(getTemplateById(id)!.themeId || 'romantic') as any, mapSourceToTemplatePayload({ templateId: id, sourceType: 'MEMORY', sourceId: 'x', memory: makeMemory() }) as any).svg
    );
    const unique = new Set(svgs).size === svgs.length;
    record('distinct-composition', unique, `${new Set(svgs).size}/${svgs.length} unique`);
  } catch (e: any) {
    record('distinct-composition', false, e?.message || String(e));
  }

  console.log('\n=== STUDIO E2E VERIFICATION (engine + storage) ===');
  for (const r of results) console.log(r);
  console.log(`\n${failed ? 'SOME CHECKS FAILED' : 'ALL ENGINE CHECKS PASSED'}`);

  // Persist a small machine-readable summary for the final report.
  fs.writeFileSync(path.join(OUT_DIR, 'engine-report.json'), JSON.stringify({ failed, results }, null, 2));
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error('HARNESS ERROR', e);
  process.exit(2);
});
