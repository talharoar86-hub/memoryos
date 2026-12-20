import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import dotenv from 'dotenv';
import path from 'path';
import { studioThemes, studioTemplates } from './schema';
import { studioThemes as engineThemes, allTemplates } from '@memoryos/studio-engine';

dotenv.config({ path: path.join(__dirname, '..', '..', '.env.local') });

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/memoryos';
const client = postgres(connectionString, { max: 1 });
const db = drizzle(client);

async function seed() {
  console.log('Seeding studio themes...');
  for (const theme of engineThemes) {
    await db.insert(studioThemes).values({
      id: theme.id,
      name: theme.name,
      description: theme.description ?? null,
      previewUrl: theme.previewUrl ?? null,
      typography: theme.typography ?? {},
      colors: theme.colors ?? {},
      spacing: theme.spacing ?? {},
      effects: theme.effects ?? {},
      borderRadius: theme.borderRadius ?? {},
      animation: theme.animation ?? {},
      config: theme.config ?? {},
      isActive: theme.isActive,
    }).onConflictDoNothing({ target: studioThemes.id });
  }

  console.log('Seeding studio templates...');
  for (const template of allTemplates) {
    await db.insert(studioTemplates).values({
      id: template.templateId,
      name: template.name,
      slug: template.slug,
      description: template.description ?? null,
      category: template.category,
      type: template.type,
      thumbnailUrl: template.thumbnailUrl ?? null,
      previewUrl: template.previewUrl ?? null,
      themeId: template.themeId ?? null,
      schemaVersion: template.schemaVersion,
      templateDefinition: template.templateDefinition ?? {},
      requiredFields: template.requiredFields ?? [],
      optionalFields: template.optionalFields ?? [],
      sourceTypes: template.sourceTypes ?? [],
      isFree: template.isFree,
      isPremium: template.isPremium,
      price: template.price ?? null,
      currency: template.currency,
      discountPercent: template.discountPercent,
      finalPrice: template.finalPrice ?? null,
      isNew: template.isNew,
      isPopular: template.isPopular,
      isActive: template.isActive,
      sortOrder: template.sortOrder,
    }).onConflictDoNothing({ target: studioTemplates.id });
  }

  console.log('Seeding completed');
  await client.end();
  process.exit(0);
}

seed().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
