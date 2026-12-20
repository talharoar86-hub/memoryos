import { z } from 'zod';

export const StudioCategorySchema = z.enum([
  'POSTER',
  'WALLPAPER',
  'CARD',
  'SOCIAL',
  'WRAPPED',
  'PRINT',
]);

export const StudioTemplateTypeSchema = z.enum([
  'MINIMAL',
  'CINEMATIC',
  'POLAROID',
  'SCRAPBOOK',
  'ROMANTIC',
  'RETRO',
  'EDITORIAL',
  'TIMELINE',
  'ANNIVERSARY',
  'BIRTHDAY',
  'LOVE_LETTER',
  'TRAVEL',
]);

export const StudioSourceTypeSchema = z.enum([
  'MEMORY',
  'STORY',
  'WRAPPED',
  'MANUAL',
]);

export const StudioCreationStatusSchema = z.enum([
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'EXPIRED',
]);

export const StudioOutputTypeSchema = z.enum([
  'IMAGE',
  'VIDEO',
  'PDF',
]);

export const StudioJobStatusSchema = z.enum([
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
]);
