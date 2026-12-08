// Single source of truth for Spore-Cast's "kraft paper and spilled coffee" theme.
// Colour tokens are taken verbatim from the design doc.
import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

/** Provided by the store from Settings; screens outside it follow the system. */
export const ThemeModeContext = createContext<ThemeMode>('system');

export const palettes = {
  light: {
    background: '#F3EADB', // unbleached paper
    surface: '#E8D9C1', // kraft
    ink: '#3B2A1E', // dark roast
    inkMuted: '#7A6350', // milk coffee
    accent: '#8B5A2B', // coffee stain
    moss: '#6B7A3C',
    spore: '#C9B8A3',
    warning: '#B5532E', // rust
    onAccent: '#F3EADB',
    shadow: '#3B2A1E',
  },
  dark: {
    background: '#1E1712', // espresso
    surface: '#2B211A', // roast
    ink: '#EFE3D0', // crema
    inkMuted: '#B39C84',
    accent: '#C58A52',
    moss: '#9AAA5E',
    spore: '#5A4A3C',
    warning: '#D9774E',
    onAccent: '#1E1712',
    shadow: '#0F0B08', // never pure black
  },
} as const;

export type Palette = { [K in keyof (typeof palettes)['light']]: string };

export const fonts = {
  heading: 'Fraunces_600SemiBold',
  headingRegular: 'Fraunces_400Regular',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
};

export const radius = 12;
export const spacing = (n: number) => n * 4;

export function useTheme() {
  const system = useColorScheme();
  const mode = useContext(ThemeModeContext);
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  const colors: Palette = isDark ? palettes.dark : palettes.light;
  return {
    isDark,
    colors,
    fonts,
    radius,
    spacing,
    shadow: {
      shadowColor: colors.shadow,
      shadowOpacity: isDark ? 0.4 : 0.12,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 2,
    },
  };
}

export type Theme = ReturnType<typeof useTheme>;
