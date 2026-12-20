export interface RenderContext {
  template: {
    templateDefinition: Record<string, any>;
  };
  theme: {
    colors: Record<string, any>;
    typography: Record<string, any>;
    spacing: Record<string, any>;
    borderRadius: Record<string, any>;
  };
  payload: Record<string, any>;
  imageAssets?: Record<string, string>;
}

export interface RenderResult {
  svg: string;
  width: number;
  height: number;
}
