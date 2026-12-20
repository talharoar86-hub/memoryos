export interface ThemeTokens {
  name: string;
  colors: {
    primary: string;
    primaryAccent: string;
    background: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    cardBackground: string;
    border: string;
    borderSubtle: string;
    secondaryLavender: string;
    secondaryPeach: string;
    success: string;
    dark: string;
  };
  gradients: {
    canvas: string;
    romantic?: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    editorialFont: string;
  };
  logo: {
    src: string;
    alt: string;
    width: number;
    height: number;
  };
  favicon: {
    src: string;
    sizes: string[];
  };
  pwa: {
    icon: string;
    maskableIcon: string;
    themeColor: string;
    backgroundColor: string;
  };
  og: {
    image: string;
    width: number;
    height: number;
  };
  watermark: {
    src: string;
    opacity: number;
  };
}

const brandAssets = {
  logo: {
    src: '/assets/images/logo-sm.png',
    alt: 'MemoryOS',
    width: 240,
    height: 160,
  },
  favicon: {
    src: '/favicon.ico',
    sizes: ['16x16', '32x32', '48x48', '180x180', '192x192', '512x512'],
  },
  og: {
    image: '/og-image.png',
    width: 1200,
    height: 630,
  },
  watermark: {
    src: '/watermark.png',
    opacity: 0.08,
  },
};

export const themes: Record<string, ThemeTokens> = {
  memoryLuxury: {
    name: 'Memory Luxury',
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
    gradients: {
      canvas: 'linear-gradient(135deg, #FFF9F7 0%, #FFF5F2 100%)',
      romantic: 'linear-gradient(to right, #3B1F38, #E89AAE)',
    },
    typography: {
      headingFont: 'Manrope, DM Sans, sans-serif',
      bodyFont: 'Manrope, DM Sans, sans-serif',
      editorialFont: 'Playfair Display, Georgia, serif',
    },
    ...brandAssets,
    pwa: {
      icon: '/android-chrome-192x192.png',
      maskableIcon: '/android-chrome-512x512.png',
      themeColor: '#3B1F38',
      backgroundColor: '#FFF9F7',
    },
  },
  romantic: {
    name: 'Romantic Storybook',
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
    gradients: {
      canvas: 'linear-gradient(135deg, #FFF9F7 0%, #FFF5F2 100%)',
      romantic: 'linear-gradient(to right, #3B1F38, #E89AAE)',
    },
    typography: {
      headingFont: 'Manrope, DM Sans, sans-serif',
      bodyFont: 'Manrope, DM Sans, sans-serif',
      editorialFont: 'Playfair Display, Georgia, serif',
    },
    ...brandAssets,
    pwa: {
      icon: '/android-chrome-192x192.png',
      maskableIcon: '/android-chrome-512x512.png',
      themeColor: '#3B1F38',
      backgroundColor: '#FFF9F7',
    },
  },
  minimal: {
    name: 'Cinematic Minimalist',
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
    gradients: {
      canvas: 'linear-gradient(180deg, #FFF9F7 0%, #F5F2EE 100%)',
    },
    typography: {
      headingFont: 'Manrope, DM Sans, sans-serif',
      bodyFont: 'Manrope, DM Sans, sans-serif',
      editorialFont: 'Playfair Display, Georgia, serif',
    },
    ...brandAssets,
    pwa: {
      icon: '/android-chrome-192x192.png',
      maskableIcon: '/android-chrome-512x512.png',
      themeColor: '#171318',
      backgroundColor: '#FFF9F7',
    },
  },
  retro: {
    name: '80s Vintage Retro',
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
    gradients: {
      canvas: 'linear-gradient(135deg, #FFF9F7 0%, #FFF5F2 100%)',
      romantic: 'linear-gradient(to right, #3B1F38, #E89AAE)',
    },
    typography: {
      headingFont: 'Manrope, DM Sans, sans-serif',
      bodyFont: 'Manrope, DM Sans, sans-serif',
      editorialFont: 'Playfair Display, Georgia, serif',
    },
    ...brandAssets,
    pwa: {
      icon: '/android-chrome-192x192.png',
      maskableIcon: '/android-chrome-512x512.png',
      themeColor: '#3B1F38',
      backgroundColor: '#FFF9F7',
    },
  },
};

export const defaultTheme = themes.memoryLuxury;
