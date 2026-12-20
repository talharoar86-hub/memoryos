import { renderStudioTemplate, RENDERER_NOT_AVAILABLE } from '@memoryos/studio-engine';
import type { StudioTemplate, StudioTheme } from '@memoryos/api-client';

export function renderTemplatePreview(
  template: StudioTemplate | null,
  theme: StudioTheme | null,
  payload: Record<string, any> | null
): { svg: string | null; supported: boolean } {
  if (!template || !theme || !payload) {
    return { svg: null, supported: true };
  }

  try {
    const result = renderStudioTemplate(template as any, theme as any, payload);
    return { svg: result.svg, supported: true };
  } catch (e: any) {
    const unsupported = e?.message === RENDERER_NOT_AVAILABLE;
    return { svg: null, supported: !unsupported };
  }
}
