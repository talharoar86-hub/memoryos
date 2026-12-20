export type StudioCategory = 'POSTER' | 'WALLPAPER' | 'CARD' | 'SOCIAL' | 'WRAPPED' | 'PRINT';

export type StudioTemplateType =
  | 'MINIMAL'
  | 'CINEMATIC'
  | 'POLAROID'
  | 'SCRAPBOOK'
  | 'ROMANTIC'
  | 'RETRO'
  | 'EDITORIAL'
  | 'TIMELINE'
  | 'ANNIVERSARY'
  | 'BIRTHDAY'
  | 'LOVE_LETTER'
  | 'TRAVEL';

export type StudioSourceType = 'MEMORY' | 'STORY' | 'WRAPPED' | 'MANUAL';

export type StudioCreationStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';

export type StudioOutputType = 'IMAGE' | 'VIDEO' | 'PDF';

export type StudioJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface StudioTheme {
  id: string;
  name: string;
  description?: string | null;
  previewUrl?: string | null;
  typography: Record<string, any>;
  colors: Record<string, any>;
  spacing: Record<string, any>;
  effects: Record<string, any>;
  borderRadius: Record<string, any>;
  animation: Record<string, any>;
  config: Record<string, any>;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface StudioTemplate {
  templateId: string;
  name: string;
  slug: string;
  description?: string | null;
  category: StudioCategory;
  type: StudioTemplateType;
  thumbnailUrl?: string | null;
  previewUrl?: string | null;
  themeId?: string | null;
  schemaVersion: number;
  templateDefinition: Record<string, any>;
  requiredFields: string[];
  optionalFields: string[];
  sourceTypes: StudioSourceType[];
  isFree: boolean;
  isPremium: boolean;
  price?: number | null;
  currency: string;
  discountPercent: number;
  finalPrice?: number | null;
  isNew: boolean;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
