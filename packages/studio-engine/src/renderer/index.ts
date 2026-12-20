import { StudioTemplate, StudioTheme } from '../types';
import { RenderContext, RenderResult } from './types';
import { renderMinimalLovePoster } from './templates/minimal-love-poster';
import { renderAnniversaryCard } from './templates/anniversary-card';
import { renderMinimalQuoteWallpaper } from './templates/minimal-quote-wallpaper';
import { renderInstagramStory } from './templates/instagram-story';
import { renderCinematicAnniversary } from './templates/cinematic-anniversary';

export const RENDERER_NOT_AVAILABLE = 'RENDERER_NOT_AVAILABLE';

type TemplateRenderer = (ctx: RenderContext) => RenderResult;

const renderers: Record<string, TemplateRenderer> = {
  'minimal-love-poster': renderMinimalLovePoster,
  'anniversary-card': renderAnniversaryCard,
  'minimal-quote-wallpaper': renderMinimalQuoteWallpaper,
  'instagram-story': renderInstagramStory,
  'cinematic-anniversary': renderCinematicAnniversary,
};

export class StudioRenderer {
  render(template: StudioTemplate, theme: StudioTheme, payload: Record<string, any>, imageAssets?: Record<string, string>): RenderResult {
    const renderer = this.resolve(template.templateId);
    if (!renderer) {
      throw new Error(RENDERER_NOT_AVAILABLE);
    }

    const ctx: RenderContext = {
      template,
      theme,
      payload,
      imageAssets,
    };

    return renderer(ctx);
  }

  renderImage(template: StudioTemplate, theme: StudioTheme, payload: Record<string, any>, imageAssets?: Record<string, string>): RenderResult {
    return this.render(template, theme, payload, imageAssets);
  }

  supportsTemplate(templateId: string): boolean {
    return templateId in renderers;
  }

  private resolve(templateId: string): TemplateRenderer | undefined {
    return renderers[templateId];
  }
}

export function renderStudioTemplate(
  template: StudioTemplate,
  theme: StudioTheme,
  payload: Record<string, any>,
  imageAssets?: Record<string, string>
): RenderResult {
  return new StudioRenderer().render(template, theme, payload, imageAssets);
}

export const studioRenderer = new StudioRenderer();
export {
  renderMinimalLovePoster,
  renderAnniversaryCard,
  renderMinimalQuoteWallpaper,
  renderInstagramStory,
  renderCinematicAnniversary,
};
export type { RenderContext, RenderResult } from './types';
