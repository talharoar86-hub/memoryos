import { StudioTheme } from '../types';

export const studioThemes = [
  {
    id: 'memory-luxury',
    name: 'Memory Luxury',
    description: 'Elegant and timeless with deep plum and soft rose accents.',
    previewUrl: null,
    typography: {
      headingFont: 'Manrope, DM Sans, sans-serif',
      bodyFont: 'Manrope, DM Sans, sans-serif',
      editorialFont: 'Playfair Display, Georgia, serif',
    },
    colors: {
      primary: '#3B1F38',
      primaryAccent: '#E89AAE',
      background: '#FFF9F7',
      textPrimary: '#171318',
      textSecondary: '#6B655A',
      textMuted: '#A8A49B',
      accent: '#E89AAE',
      cardBackground: '#FFFFFF',
      border: '#E4E2DD',
      borderSubtle: '#F0EFEC',
      secondaryLavender: '#C9B7D8',
      secondaryPeach: '#F5D8D0',
      success: '#AFC8B7',
      dark: '#171318',
    },
    spacing: {
      xs: '0.25rem',
      sm: '0.5rem',
      md: '1rem',
      lg: '1.5rem',
      xl: '2rem',
      xxl: '3rem',
    },
    effects: {
      shadow: '0 4px 20px rgba(23, 19, 24, 0.08)',
      glow: '0 0 20px rgba(232, 154, 174, 0.2)',
    },
    borderRadius: {
      sm: '6px',
      md: '12px',
      lg: '16px',
      xl: '24px',
      full: '9999px',
    },
    animation: {
      duration: '250ms',
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    },
    config: {},
    isActive: true,
  },
  {
    id: 'romantic',
    name: 'Romantic Storybook',
    description: 'Soft and dreamy with gentle gradients and rose tones.',
    previewUrl: null,
    typography: {
      headingFont: 'Playfair Display, Georgia, serif',
      bodyFont: 'Manrope, DM Sans, sans-serif',
      editorialFont: 'Playfair Display, Georgia, serif',
    },
    colors: {
      primary: '#3B1F38',
      primaryAccent: '#E89AAE',
      background: '#FFF9F7',
      textPrimary: '#171318',
      textSecondary: '#6B655A',
      textMuted: '#A8A49B',
      accent: '#E89AAE',
      cardBackground: '#FFFFFF',
      border: '#E4E2DD',
      borderSubtle: '#F0EFEC',
      secondaryLavender: '#C9B7D8',
      secondaryPeach: '#F5D8D0',
      success: '#AFC8B7',
      dark: '#171318',
    },
    spacing: {
      xs: '0.25rem',
      sm: '0.5rem',
      md: '1rem',
      lg: '1.5rem',
      xl: '2rem',
      xxl: '3rem',
    },
    effects: {
      shadow: '0 8px 30px rgba(232, 154, 174, 0.15)',
      glow: '0 0 30px rgba(232, 154, 174, 0.3)',
    },
    borderRadius: {
      sm: '8px',
      md: '16px',
      lg: '24px',
      xl: '32px',
      full: '9999px',
    },
    animation: {
      duration: '350ms',
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    },
    config: {},
    isActive: true,
  },
  {
    id: 'minimal',
    name: 'Cinematic Minimalist',
    description: 'Clean, modern, and focused on what matters most.',
    previewUrl: null,
    typography: {
      headingFont: 'Inter, sans-serif',
      bodyFont: 'Inter, sans-serif',
      editorialFont: 'Playfair Display, Georgia, serif',
    },
    colors: {
      primary: '#171318',
      primaryAccent: '#E89AAE',
      background: '#FFF9F7',
      textPrimary: '#171318',
      textSecondary: '#6B655A',
      textMuted: '#A8A49B',
      accent: '#3B1F38',
      cardBackground: '#FFFFFF',
      border: '#E4E2DD',
      borderSubtle: '#F0EFEC',
      secondaryLavender: '#C9B7D8',
      secondaryPeach: '#F5D8D0',
      success: '#AFC8B7',
      dark: '#171318',
    },
    spacing: {
      xs: '0.25rem',
      sm: '0.5rem',
      md: '1rem',
      lg: '1.5rem',
      xl: '2rem',
      xxl: '3rem',
    },
    effects: {
      shadow: '0 2px 12px rgba(23, 19, 24, 0.06)',
      glow: '0 0 15px rgba(23, 19, 24, 0.1)',
    },
    borderRadius: {
      sm: '4px',
      md: '8px',
      lg: '12px',
      xl: '16px',
      full: '9999px',
    },
    animation: {
      duration: '200ms',
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    },
    config: {},
    isActive: true,
  },
] as const;

export function getThemeById(id: string): StudioTheme | undefined {
  return studioThemes.find((theme) => theme.id === id);
}

export function getActiveThemes(): StudioTheme[] {
  return studioThemes.filter((theme) => theme.isActive);
}
