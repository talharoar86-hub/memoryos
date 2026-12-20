import { describe, it, expect } from 'vitest';
import { renderMinimalLovePoster, studioRenderer } from '../src/renderer';
import { getThemeById } from '../src/themes';
import { getTemplateById } from '../src/templates';

describe('Minimal Love Poster Renderer', () => {
  const template = getTemplateById('minimal-love-poster')!;
  const theme = getThemeById('minimal')!;

  it('should render SVG with valid structure', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'Test Title',
        subtitle: 'Test Subtitle',
        quote: 'Test quote here',
        date: 'January 1, 2024',
        location: 'Paris',
        heroImage: '',
      },
    });

    expect(result.svg).toContain('<svg');
    expect(result.svg).toContain('</svg>');
    expect(result.width).toBe(1080);
    expect(result.height).toBe(1350);
  });

  it('should include title in SVG', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'My Title',
        subtitle: '',
        quote: '',
        date: '',
        location: '',
        heroImage: '',
      },
    });

    expect(result.svg).toContain('My Title');
  });

  it('should include quote when provided', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'Title',
        subtitle: '',
        quote: 'A beautiful quote',
        date: '',
        location: '',
        heroImage: '',
      },
    });

    expect(result.svg).toContain('A beautiful quote');
  });

  it('should not include empty optional fields', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'Title',
        subtitle: '',
        quote: '',
        date: '',
        location: '',
        heroImage: '',
      },
    });

    expect(result.svg).not.toContain('Your Photo');
  });

  it('should show placeholder when no hero image', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'Title',
        subtitle: '',
        quote: '',
        date: '',
        location: '',
        heroImage: '',
      },
    });

    expect(result.svg).toContain('Your Photo');
  });

  it('should use theme colors', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'Title',
        subtitle: '',
        quote: '',
        date: '',
        location: '',
        heroImage: '',
      },
    });

    expect(result.svg).toContain(theme.colors.background);
    expect(result.svg).toContain(theme.colors.textPrimary);
  });

  it('should escape XML special characters in text', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'Title <with> & "quotes"',
        subtitle: '',
        quote: '',
        date: '',
        location: '',
        heroImage: '',
      },
    });

    expect(result.svg).not.toContain('<with>');
    expect(result.svg).toContain('&lt;with&gt;');
  });

  it('should include MemoryOS mark', () => {
    const result = renderMinimalLovePoster({
      template,
      theme: theme as any,
      payload: {
        title: 'Title',
        subtitle: '',
        quote: '',
        date: '',
        location: '',
        heroImage: '',
      },
    });

    expect(result.svg).toContain('MEMORYOS');
  });
});

describe('StudioRenderer', () => {
  it('should throw for unsupported template', () => {
    expect(() => {
      studioRenderer.renderImage(
        { ...template, templateId: 'unknown-template' } as any,
        theme as any,
        {}
      );
    }).toThrow('No renderer found for template');
  });

  it('should support known template', () => {
    expect(studioRenderer.supportsTemplate('minimal-love-poster')).toBe(true);
    expect(studioRenderer.supportsTemplate('unknown')).toBe(false);
  });
});
